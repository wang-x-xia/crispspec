/**
 * The development mainline.
 *
 * The mainline is the *order of work* — but it is not a chain.  It is a
 * network, and it is drawn as a hierarchy:
 *
 *   阶段  软件定义 / 软件设计 / 软件开发 / 软件集成 / 软件运营
 *     任务  意图捕获 / 解析Draft / …              ← 阶段里的可交付步骤
 *       连接  制品与制品之间的真实关系边            ← 把任务与任务连起来
 *
 * Three levels, three jobs:
 *
 *   阶段  粗粒度的一段工作——回答「这一大块在干什么」
 *   任务  阶段里的一个可交付步骤——回答「这一步在干什么」
 *   连接  制品与制品之间的真实关系边——回答「这一步怎么接到下一步」
 *
 * The connections are the point.  They are real edges from
 * `schema/edges.yaml`, so the mainline can never drift away from the
 * artifact system.  A connection is classified by where it leads:
 *
 *   flow      往前推进——下一步消费这一步的产出
 *   feedback  回头补——后面的工作回头改前面的东西
 *   semantic  语义对齐——业务概念映射到内部制品
 *   lateral   横切——与贯穿全程的关注点相连
 *   wiring    内部接线——两端都在同一个任务里
 *
 * A task's inputs and outputs carry a *role*: not just "this step
 * consumes X", but "X is here because ...".  A role is free text —
 * the mainline says what it means, the schema says what it is.
 *
 * This file is code, not configuration: how the mainline is expressed
 * (how stages are grouped, how tasks are annotated, how the net is
 * drawn) is still moving, and a YAML file would freeze it.
 */

import type { Connection, ConnectionKind, Stage, Task } from '../types.ts';

export const STAGES: Stage[] = [
  {
    id: 'definition',
    label: '软件定义',
    question: '这个软件是什么？为谁而做？要做成什么样？',
    note:
      '把人类的原始意图变成可执行的需求与可交付的单元：先捕获、再解析、再分解、最后指派入口模块。' +
      '这一阶段的产物横跨整个软件——它们描述的是软件本身，而不是某一个模块。',
    lateral: false,
    tasks: [
      {
        id: 'intent',
        label: '意图捕获',
        question: '人类给出的原始输入是什么？',
        note: '这一步只做保存，不做加工：关于软件产品的原始文本原样存成 Draft——不解释、不结构化、不补全。',
        inModule: false,
        inputs: [],
        outputs: [{ id: 'draft', role: '原始文本原样存下来——后面所有加工都从它出发' }],
      },
      {
        id: 'parse',
        label: '解析Draft',
        question: '原始输入该怎么读成精确的需求？',
        note:
          '用业务概念给 Draft 里的每个说法定名，再把 Draft 转成精确的 Requirement——原始输入里那些"自认为的信息"必须被写明。' +
          '业务概念就是项目的字典；歧义消不尽，这一步也可能回头改业务概念。',
        inModule: false,
        inputs: [
          { id: 'draft', role: '待解析的原始输入' },
          { id: 'business-concept', role: '项目字典——可能早已备好，也可能在这里补全' },
        ],
        outputs: [
          { id: 'requirement', role: '读成精确的需求：每个说法都要能在字典里查到唯一定义' },
          { id: 'business-concept', role: '给 Draft 里的每个概念定名' },
        ],
      },
      {
        id: 'story',
        label: '需求分解',
        question: '一个复杂流程拆成多少步可操作的？',
        note:
          '分解发生在交互层面——一条需求往往是一个复杂流程，分解要回答的是它在可操作的范畴下有哪几步，每一步一个 User Story。' +
          '解析 Draft 时需求已被扩展，所以拆分过程中可能带出新的业务概念——一个支付流程里的异步通知，就是独立的另一个 User Story（当支付成功时，会收到通知）。',
        inModule: false,
        inputs: [
          { id: 'requirement', role: '待分解的精确需求' },
          { id: 'business-concept', role: '分解中带出的新概念要补进字典' },
        ],
        outputs: [
          { id: 'user-story', role: '每一处可操作的步骤——可交付、可验收的最小单元' },
          { id: 'business-concept', role: '分解过程中出现的新概念' },
        ],
      },
      {
        id: 'assign',
        label: '入口模块',
        question: '每个 User Story 由哪个模块负责开发？',
        note:
          '为每个 User Story 选一个入口模块——前端模块、命令行模块等等；大型项目里前端本身还会拆成多个模块。' +
          '一个 User Story 只对应一个模块，这条关系表明该模块负责开发这条 User Story。模块通常先规划出来，所以它既是这一步的输入，也是这一步的产出。',
        inModule: false,
        inputs: [
          { id: 'user-story', role: '待指派的故事' },
          { id: 'module', role: '模块通常先规划出来' },
        ],
        outputs: [{ id: 'module', role: '承担这条故事的模块——故事从这里进' }],
      },
    ],
  },
  {
    id: 'design',
    label: '软件设计',
    question: '每个模块长什么样？又怎么证明它是对的？',
    note:
      '设计是模块内部的事：数据、接口与行为一起定下来，它们是同一个模块的两面。' +
      '验证与设计同时进行——每一种制品都配对到一种测试制品，测试不是事后补的。',
    lateral: false,
    tasks: [
      {
        id: 'module-design',
        label: '模块设计',
        question: '这个模块长什么样？接口、数据与行为怎么定？',
        note:
          '数据与行为是同一个模块设计的两面——里面有什么数据、对外提供什么接口、状态怎么变、多个接口怎么协调。' +
          '实体与接口先定下来，行为就在它们之上展开，所以它们既是这一步的输入，也是这一步的产出；错误目录通常先攒出来，同样如此。' +
          '模块里的东西不是一袋散件：接口用实体、返回错误，流程在实体上转换并触发事件，编排组合接口，反应器监听事件、定时任务作用于实体——这些接线一起构成这个模块。',
        inModule: true,
        inputs: [
          { id: 'user-story', role: '这个模块要实现的那些故事' },
          { id: 'module', role: '正在设计的模块' },
          { id: 'interface', role: '对外提供什么接口——先定下来' },
          { id: 'entity', role: '里面有什么数据' },
          { id: 'event', role: '状态变化与跨模块的通知' },
          { id: 'error', role: '错误目录通常先攒出来' },
        ],
        outputs: [
          { id: 'interface', role: '对外提供什么接口' },
          { id: 'http', role: '接口走 HTTP 时的形态' },
          { id: 'cli', role: '接口走命令行时的形态' },
          { id: 'web', role: '接口走 Web 时的形态' },
          { id: 'entity', role: '模块里有什么数据' },
          { id: 'event', role: '状态怎么变、怎么通知别人' },
          { id: 'error', role: '可能返回哪些错误' },
          { id: 'process', role: '状态机：状态怎么变' },
          { id: 'orchestration', role: '多个接口怎么协调' },
          { id: 'reaction', role: '事件来了要做什么' },
          { id: 'schedule', role: '定时要做的事' },
        ],
      },
      {
        id: 'verification',
        label: '验证闭环',
        question: '怎么证明这个制品是对的？',
        note:
          '每一种制品都配对到一种测试制品：需求配验收测试，故事配场景测试，接口配契约测试，状态机配转换测试，模块配集成测试；' +
          '基准测试则用性能定义域的指标来量。验证与设计并行——设计出来的东西同时给出证明它的方式。',
        inModule: true,
        inputs: [
          { id: 'requirement', role: '需求配验收测试' },
          { id: 'user-story', role: '故事配场景测试' },
          { id: 'interface', role: '接口配契约测试' },
          { id: 'process', role: '状态机配转换测试' },
          { id: 'module', role: '模块配集成测试' },
          { id: 'metric', role: '基准测试量的是哪个指标——口径通常早就备好了' },
        ],
        outputs: [
          { id: 'acceptance-test', role: '需求怎么算被满足了' },
          { id: 'scenario-test', role: '这条故事在场景里怎么走' },
          { id: 'contract-test', role: '接口答应的事怎么被盯住' },
          { id: 'transition-test', role: '状态怎么变才合法' },
          { id: 'integration-test', role: '模块之间怎么对上' },
          { id: 'benchmark', role: '用哪个指标量、量到什么程度' },
        ],
      },
    ],
  },
  {
    id: 'development',
    label: '软件开发',
    question: '设计怎么变成跑得起来的代码？',
    note:
      '逻辑制品映射到物理代码：一条 Code Ref 指向一个仓库里的一个符号。' +
      '仓库先建起来，之后才往里面映射——代码不是起点，制品才是。',
    lateral: false,
    tasks: [
      {
        id: 'code',
        label: '代码落地',
        question: '逻辑制品对应哪些源码？',
        note: '把逻辑制品锚定到物理代码上：一条 Code Ref 指向一个仓库里的一个符号。仓库先建起来，之后才往里面映射。',
        inModule: true,
        inputs: [
          { id: 'module', role: '代码属于哪个模块' },
          { id: 'repository', role: '仓库先建起来' },
        ],
        outputs: [
          { id: 'code-ref', role: '一条逻辑制品到一段源码的锚点' },
          { id: 'repository', role: '承载代码的仓库' },
        ],
      },
    ],
  },
  {
    id: 'integration',
    label: '软件集成',
    question: '怎么把各模块拼成一个能交付的整体？',
    note:
      '流水线把模块构建出来、部署到环境；环境、配置与密钥通常由运维预先备好，不是写流水线时顺手产生的。' +
      '集成出来的结果会回流——配置作用于哪些模块、流水线构建了谁，都回过头指着模块。',
    lateral: false,
    tasks: [
      {
        id: 'delivery',
        label: '交付上线',
        question: '部署到哪？配置怎么管？',
        note: '环境、配置与密钥通常由运维预先备好，不是写流水线时顺手产生的——它们既是这一步的输入，也是这一步已经就位的东西。',
        inModule: true,
        inputs: [
          { id: 'module', role: '要上线的是哪些模块' },
          { id: 'environment', role: '部署到哪——通常由运维预先备好' },
          { id: 'config-set', role: '配置集合' },
          { id: 'configuration', role: '配置项' },
          { id: 'secret', role: '敏感信息' },
        ],
        outputs: [
          { id: 'pipeline', role: '构建与部署的流水线' },
          { id: 'environment', role: '部署到哪' },
          { id: 'config-set', role: '配置怎么分组管' },
          { id: 'configuration', role: '配置项本身' },
          { id: 'secret', role: '敏感信息' },
        ],
      },
    ],
  },
  {
    id: 'operation',
    label: '软件运营',
    question: '上线之后怎么持续可用？',
    note:
      '故障有标准化的定义，恢复有标准化的操作；多故障的应急场景由预案串起来。' +
      '运营的结果会回流到设计——被影响的是实体，要改的也是设计里的实体。',
    lateral: false,
    tasks: [
      {
        id: 'operation',
        label: '运维反馈',
        question: '出了什么事？怎么恢复？',
        note: '故障有标准化的定义，恢复有标准化的操作；多故障的应急场景由预案串起来。',
        inModule: true,
        inputs: [{ id: 'entity', role: '故障落在哪个实体上——实体是事故的落点' }],
        outputs: [
          { id: 'incident', role: '一次故障的标准化描述' },
          { id: 'runbook', role: '这类故障怎么恢复' },
          { id: 'playbook', role: '多个故障一起发生时怎么办' },
        ],
      },
    ],
  },
  {
    id: 'lateral',
    label: '横切关注点',
    question: '贯穿全程的横向关注点是什么？',
    note:
      '它们不推进主线，但贯穿全程——产出都是早已备好的东西，到用到的时候已经就位。' +
      '它们与主线上的任务相连，却不属于其中任何一个阶段。',
    lateral: true,
    tasks: [
      {
        id: 'performance',
        label: '性能定义',
        question: '性能怎么度量？',
        note: '横切关注点：贯穿主线全程，不推进任何一步。指标与度量口径通常早就备好了。',
        inModule: false,
        inputs: [{ id: 'metric', role: '指标与度量口径——通常早就备好了' }],
        outputs: [{ id: 'metric', role: '指标与度量口径' }],
      },
      {
        id: 'dependency',
        label: '依赖管理',
        question: '用了哪些第三方依赖？',
        note: '横切关注点：贯穿主线全程，不推进任何一步。第三方依赖台账通常早就备好了。',
        inModule: false,
        inputs: [
          { id: 'module', role: '模块之间的依赖' },
          { id: 'dependency', role: '第三方依赖台账' },
        ],
        outputs: [{ id: 'dependency', role: '第三方依赖台账' }],
      },
      {
        id: 'access',
        label: '访问控制',
        question: '谁能访问什么？',
        note: '横切关注点：贯穿主线全程。角色与权限通常早就备好了。',
        inModule: false,
        inputs: [
          { id: 'interface', role: '受保护的接口' },
          { id: 'secret', role: '受保护的敏感信息' },
          { id: 'role', role: '角色通常早就备好了' },
          { id: 'permission', role: '权限条目' },
        ],
        outputs: [
          { id: 'role', role: '谁' },
          { id: 'permission', role: '能做什么' },
        ],
      },
    ],
  },
];

/** 全部任务——按阶段次序排开。 */
export const TASKS: Task[] = STAGES.flatMap((stage) => stage.tasks);

/** 主线阶段——推进主线的那些。 */
export const MAINLINE_STAGES = STAGES.filter((stage) => !stage.lateral);

/** 横切阶段——贯穿全程的那些。 */
export const LATERAL_STAGES = STAGES.filter((stage) => stage.lateral);

/** 任务 → 它所属的阶段。 */
export const STAGE_OF = new Map<string, Stage>();
for (const stage of STAGES) {
  for (const task of stage.tasks) STAGE_OF.set(task.id, stage);
}

export const TASK_BY_ID = new Map(TASKS.map((task) => [task.id, task]));
export const STAGE_BY_ID = new Map(STAGES.map((stage) => [stage.id, stage]));

/** 任务在主线里的次序——横切任务排在最后。 */
const TASK_ORDER = new Map(TASKS.map((task, index) => [task.id, index]));

/** 声明一组共享同一个关系名的连接。 */
function group(relation: string, pairs: [string, string][], note?: string): Connection[] {
  return pairs.map(([source, target]) => ({ relation, source, target, note }));
}

/**
 * The net — every relation between artifacts, and so every way work
 * moves from one task to another.
 *
 * Each entry is a real edge from `schema/edges.yaml`; the build checks
 * it.  The note says what the connection means *in the workflow*,
 * which the schema's `meaning` does not.
 */
export const CONNECTIONS: Connection[] = [
  // ── 从意图到需求 ─────────────────────────────────────────────────────
  {
    relation: 'DISAMBIGUATED_INTO',
    source: 'draft',
    target: 'requirement',
    note: '原始输入被读成精确的需求',
  },
  {
    relation: 'DESCRIBED_BY',
    source: 'requirement',
    target: 'business-concept',
    note: '需求里的每个说法都要在字典里查到唯一定义',
  },
  {
    relation: 'DECOMPOSES_INTO',
    source: 'requirement',
    target: 'user-story',
    note: '一条需求拆成若干可操作的步骤',
  },
  {
    relation: 'ASSIGNED_TO',
    source: 'user-story',
    target: 'module',
    note: '这条故事从哪个模块进、由谁开发',
  },

  // ── 故事落到制品上 ───────────────────────────────────────────────────
  ...group(
    'IMPLEMENTED_BY',
    [
      ['user-story', 'interface'],
      ['user-story', 'orchestration'],
      ['user-story', 'reaction'],
      ['user-story', 'schedule'],
    ],
    '一条故事由这些制品实现',
  ),

  // ── 模块的归属 ───────────────────────────────────────────────────────
  ...group(
    'CONTAINS',
    [
      ['module', 'entity'],
      ['module', 'error'],
      ['module', 'event'],
      ['module', 'interface'],
      ['module', 'process'],
      ['module', 'orchestration'],
      ['module', 'reaction'],
      ['module', 'schedule'],
    ],
    '这些制品属于这个模块',
  ),
  { relation: 'CONTAINS', source: 'module', target: 'code-ref', note: '代码也属于模块' },
  ...group(
    'CONTAINS',
    [
      ['module', 'incident'],
      ['module', 'runbook'],
      ['module', 'playbook'],
    ],
    '故障制品也属于模块',
  ),

  // ── 模块内部怎么咬合 ─────────────────────────────────────────────────
  { relation: 'USES_TYPE', source: 'interface', target: 'entity', note: '接口用到的数据' },
  { relation: 'RETURNS', source: 'interface', target: 'error', note: '接口可能返回的错误' },
  {
    relation: 'PROJECTS_FROM',
    source: 'entity',
    target: 'entity',
    note: '投影实体指向主实体——多个模块共享同一个现实概念',
  },
  { relation: 'TRANSITIONS', source: 'process', target: 'entity', note: '状态机作用在哪个实体上' },
  { relation: 'TRIGGERS', source: 'process', target: 'event', note: '状态转换触发了哪些事件' },
  { relation: 'COMPOSES', source: 'orchestration', target: 'interface', note: '编排组合了哪些接口' },
  { relation: 'LISTENS_TO', source: 'reaction', target: 'event', note: '反应器监听哪些事件' },
  { relation: 'TARGETS', source: 'reaction', target: 'entity', note: '反应器作用在哪个实体上' },
  { relation: 'TARGETS', source: 'schedule', target: 'entity', note: '定时任务作用在哪个实体上' },

  // ── 代码 ─────────────────────────────────────────────────────────────
  { relation: 'LOCATED_IN', source: 'code-ref', target: 'repository', note: '这段代码在哪个仓库里' },
  ...group(
    'IMPLEMENTS',
    [
      ['code-ref', 'entity'],
      ['code-ref', 'interface'],
      ['code-ref', 'error'],
      ['code-ref', 'event'],
      ['code-ref', 'process'],
      ['code-ref', 'orchestration'],
      ['code-ref', 'reaction'],
      ['code-ref', 'schedule'],
    ],
    '这段代码实现了哪个逻辑制品',
  ),

  // ── 验证 ─────────────────────────────────────────────────────────────
  { relation: 'TESTED_BY', source: 'requirement', target: 'acceptance-test', note: '需求配验收测试' },
  { relation: 'TESTED_BY', source: 'user-story', target: 'scenario-test', note: '故事配场景测试' },
  { relation: 'TESTED_BY', source: 'interface', target: 'contract-test', note: '接口配契约测试' },
  { relation: 'TESTED_BY', source: 'process', target: 'transition-test', note: '状态机配转换测试' },
  { relation: 'TESTED_BY', source: 'module', target: 'integration-test', note: '模块配集成测试' },
  { relation: 'MEASURES', source: 'benchmark', target: 'metric', note: '基准测试用哪个指标来量' },

  // ── 交付 ─────────────────────────────────────────────────────────────
  { relation: 'BUILDS', source: 'pipeline', target: 'module', note: '流水线构建哪些模块' },
  { relation: 'DEPLOYS_TO', source: 'pipeline', target: 'environment', note: '部署到哪个环境' },
  { relation: 'USES_CONFIG', source: 'environment', target: 'config-set', note: '这个环境用哪些配置集合' },
  { relation: 'OVERRIDES', source: 'config-set', target: 'configuration', note: '覆盖了哪些配置项' },
  { relation: 'APPLIES_TO', source: 'config-set', target: 'module', note: '这套配置作用于哪些模块' },
  { relation: 'REQUIRES', source: 'environment', target: 'secret', note: '环境需要哪些敏感信息' },
  { relation: 'REQUIRES', source: 'module', target: 'secret', note: '模块需要哪些敏感信息' },

  // ── 运营 ─────────────────────────────────────────────────────────────
  {
    relation: 'AFFECTS',
    source: 'incident',
    target: 'entity',
    note: '这次故障影响了哪个实体——运营的结果回流到设计',
  },
  { relation: 'RESOLVED_BY', source: 'incident', target: 'runbook', note: '这类故障按哪本手册恢复' },
  { relation: 'HANDLES', source: 'playbook', target: 'incident', note: '这份预案应对哪些故障' },
  { relation: 'EXECUTES', source: 'playbook', target: 'runbook', note: '这份预案调用哪些手册' },

  // ── 横切 ─────────────────────────────────────────────────────────────
  { relation: 'DEPENDS_ON', source: 'module', target: 'module', note: '模块之间的依赖——拆分与合并都会改它' },
  { relation: 'DEPENDS_ON', source: 'module', target: 'dependency', note: '用了哪些第三方依赖' },
  { relation: 'ACTED_BY', source: 'requirement', target: 'role', note: '谁来执行' },
  { relation: 'ACTED_BY', source: 'user-story', target: 'role', note: '谁来执行' },
  { relation: 'AUTHORIZED_BY', source: 'interface', target: 'role', note: '谁能访问它' },
  { relation: 'AUTHORIZED_BY', source: 'secret', target: 'permission', note: '谁能访问它' },
  { relation: 'HAS_PERMISSION', source: 'role', target: 'permission', note: '这个角色拥有哪些授权条目' },
  { relation: 'INHERITS_FROM', source: 'role', target: 'role', note: '子角色继承父角色的全部权限' },
  { relation: 'IDENTIFIED_BY', source: 'role', target: 'entity', note: '这个角色对应哪个主体实体' },
  { relation: 'ON_RESOURCE', source: 'permission', target: 'interface', note: '授权作用在哪个资源上' },
  { relation: 'ON_RESOURCE', source: 'permission', target: 'entity', note: '授权作用在哪个资源上' },
  { relation: 'CONSUMED_BY', source: 'event', target: 'module', note: '哪个模块消费这个事件——跨模块的依赖' },
  { relation: 'COORDINATES', source: 'orchestration', target: 'module', note: '参与这次编排的模块' },
  { relation: 'HOSTS', source: 'repository', target: 'module', note: '这个仓库承载哪些模块的代码' },

  // ── 语义对齐 ─────────────────────────────────────────────────────────
  ...group(
    'AS',
    [
      ['business-concept', 'role'],
      ['business-concept', 'module'],
      ['business-concept', 'entity'],
      ['business-concept', 'interface'],
      ['business-concept', 'orchestration'],
      ['business-concept', 'reaction'],
      ['business-concept', 'schedule'],
      ['business-concept', 'event'],
      ['business-concept', 'error'],
    ],
    '这个业务概念被映射成了哪些内部制品',
  ),
];

/**
 * The kinds of connection — and how the legend names them.
 *
 * The kind says where the work goes: forward, backward, sideways or
 * nowhere at all (inside one task).
 */
export const CONNECTION_KINDS: { kind: ConnectionKind; label: string; hint: string }[] = [
  { kind: 'flow', label: '推进', hint: '下一步消费这一步的产出' },
  { kind: 'feedback', label: '回流', hint: '后面的工作回头改前面的东西' },
  { kind: 'lateral', label: '横切', hint: '与贯穿全程的关注点相连' },
  { kind: 'semantic', label: '语义对齐', hint: '业务概念映射到内部制品' },
];

/**
 * The task that owns an artifact.
 *
 * An artifact can be delivered by more than one task (a dictionary of
 * business concepts is built while parsing the draft and extended while
 * decomposing it), but it belongs to the *first* task that delivers it.
 */
export function owningTask(artifactId: string): Task | undefined {
  return TASKS.find((task) => task.outputs.some((output) => output.id === artifactId));
}

/** Every task that delivers an artifact. */
export function producingTasks(artifactId: string): Task[] {
  return TASKS.filter((task) => task.outputs.some((output) => output.id === artifactId));
}

/** The stage a task belongs to. */
export function stageOf(taskId: string): Stage | undefined {
  return STAGE_OF.get(taskId);
}

/** Is this task part of a lateral concern? */
export function isLateralTask(taskId: string): boolean {
  return STAGE_OF.get(taskId)?.lateral ?? false;
}

/**
 * The number of a task — 「阶段.任务」, or null for a lateral one.
 *
 * The numbers are what the flow chart shows in the corner of each card.
 */
export function taskNumber(taskId: string): string | null {
  const stage = STAGE_OF.get(taskId);
  if (!stage || stage.lateral) return null;
  const stageIndex = MAINLINE_STAGES.findIndex((item) => item.id === stage.id);
  const taskIndex = stage.tasks.findIndex((item) => item.id === taskId);
  if (stageIndex < 0 || taskIndex < 0) return null;
  return `${stageIndex + 1}.${taskIndex + 1}`;
}

/** The number of a stage — null for the lateral one. */
export function stageNumber(stageId: string): number | null {
  const index = MAINLINE_STAGES.findIndex((stage) => stage.id === stageId);
  return index < 0 ? null : index + 1;
}

/**
 * What kind of connection this is.
 *
 * The kind says where the work goes: forward, backward, sideways or
 * nowhere at all (inside one task).
 */
export function connectionKind(connection: Connection): ConnectionKind {
  const from = owningTask(connection.source);
  const to = owningTask(connection.target);
  if (!from || !to) return 'flow';
  if (from.id === to.id) return 'wiring';
  if (connection.relation === 'AS') return 'semantic';
  if (isLateralTask(from.id) || isLateralTask(to.id)) return 'lateral';
  return TASK_ORDER.get(to.id)! < TASK_ORDER.get(from.id)! ? 'feedback' : 'flow';
}

/** The connections that belong to one task — the ones it hands over, and the ones inside it. */
export function connectionsOfTask(taskId: string): {
  incoming: Connection[];
  outgoing: Connection[];
  wiring: Connection[];
} {
  const incoming: Connection[] = [];
  const outgoing: Connection[] = [];
  const wiring: Connection[] = [];

  for (const connection of CONNECTIONS) {
    const from = owningTask(connection.source);
    const to = owningTask(connection.target);
    if (!from || !to) continue;
    if (from.id === to.id) {
      if (from.id === taskId) wiring.push(connection);
      continue;
    }
    if (to.id === taskId) incoming.push(connection);
    if (from.id === taskId) outgoing.push(connection);
  }

  return { incoming, outgoing, wiring };
}

/**
 * The edges that carry the mainline forward.
 *
 * Feedback, lateral and semantic connections are part of the net, but
 * they do not *push* the mainline along — so the artifact graph only
 * highlights the ones that do.
 */
export function mainlineEdgeKeys(): Set<string> {
  const keys = new Set<string>();
  for (const connection of CONNECTIONS) {
    const kind = connectionKind(connection);
    if (kind === 'feedback' || kind === 'lateral' || kind === 'semantic') continue;
    keys.add(`${connection.source}|${connection.target}|${connection.relation}`);
  }
  return keys;
}
