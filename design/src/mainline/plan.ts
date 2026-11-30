/**
 * The development mainline.
 *
 * The mainline is the *order of work*: from a human's rough input to
 * something running in production.  It is not a configuration file —
 * it is code, because how the mainline is expressed (how phases are
 * grouped, annotated, expanded) is still moving, and a YAML file would
 * freeze it.
 *
 * So it lives here, next to the component that draws it
 * (`Mainline.tsx`), and it is plain data you can read top to bottom:
 *
 *   inputs   what this step consumes — upstream artifacts, or things that
 *            were already prepared and happen to be needed right now
 *   outputs  what this step delivers — created here, or already in place
 *            by the time this step happens
 *   handoff  the edges between this step and the rest of the mainline
 *   wiring   the edges *inside* this step — how its own artifacts fit
 *            together
 *
 * An artifact listed in both `inputs` and `outputs` was prepared early:
 * a dictionary of business concepts, a catalogue of errors, a repository
 * that was created before anything was mapped into it.
 */

import type { Phase } from '../types.ts';

export const MAINLINE: Phase[] = [
  {
    id: 'intent',
    label: '意图捕获',
    question: '人类给出的原始输入是什么？',
    note: '这一步只做保存，不做加工：关于软件产品的原始文本原样存成 Draft——不解释、不结构化、不补全。',
    inModule: false,
    lateral: false,
    inputs: [],
    outputs: ['draft'],
    handoff: [],
    wiring: [],
  },
  {
    id: 'parse',
    label: '解析Draft',
    question: '原始输入该怎么读成精确的需求？',
    note: '用业务概念给 Draft 里的每个说法定名，再把 Draft 转成精确的 Requirement——原始输入里那些"自认为的信息"必须被写明。业务概念就是项目的字典；歧义消不尽，这一步也可能回头改业务概念。',
    inModule: false,
    lateral: false,
    // 业务概念可以预先定义好，也可以在解析 Draft 时创建或修改——它既是输入，也是产出
    inputs: ['draft', 'business-concept'],
    outputs: ['requirement', 'business-concept'],
    handoff: [{ relation: 'DISAMBIGUATED_INTO', source: 'draft', target: 'requirement' }],
    wiring: [{ relation: 'DESCRIBED_BY', source: 'requirement', target: 'business-concept' }],
  },
  {
    id: 'story',
    label: '需求分解',
    question: '一个复杂流程拆成多少步可操作的？',
    note: '分解发生在交互层面——一条需求往往是一个复杂流程，分解要回答的是它在可操作的范畴下有哪几步，每一步一个 User Story。解析 Draft 时需求已被扩展，所以拆分过程中可能带出新的业务概念——一个支付流程里的异步通知，就是独立的另一个 User Story（当支付成功时，会收到通知）。',
    inModule: false,
    lateral: false,
    inputs: ['requirement', 'business-concept'],
    outputs: ['user-story', 'business-concept'],
    handoff: [{ relation: 'DECOMPOSES_INTO', source: 'requirement', target: 'user-story' }],
    wiring: [],
  },
  {
    id: 'assign',
    label: '入口模块',
    question: '每个 User Story 由哪个模块负责开发？',
    note: '为每个 User Story 选一个入口模块——前端模块、命令行模块等等；大型项目里前端本身还会拆成多个模块。一个 User Story 只对应一个模块，这条关系表明该模块负责开发这条 User Story。模块通常先规划出来，所以它既是这一步的输入，也是这一步的产出。',
    inModule: false,
    lateral: false,
    inputs: ['user-story', 'module'],
    outputs: ['module'],
    handoff: [{ relation: 'ASSIGNED_TO', source: 'user-story', target: 'module' }],
    wiring: [],
  },
  {
    id: 'design',
    label: '模块设计',
    question: '这个模块长什么样？接口、数据与行为怎么定？',
    note: '契约与行为是同一个模块设计的两面——对外提供什么接口、里面有什么数据、状态怎么变、多个接口怎么协调。接口与实体先定下来，行为就在它们之上展开，所以它们既是这一步的输入，也是这一步的产出；错误目录通常先攒出来，同样如此。模块里的东西不是一袋散件：接口用实体、返回错误，流程在实体上转换并触发事件，编排组合接口，反应器监听事件、定时任务作用于实体——这些接线一起构成这个模块。',
    inModule: true,
    lateral: false,
    inputs: ['user-story', 'module', 'interface', 'entity', 'event', 'error'],
    outputs: [
      'interface',
      'entity',
      'event',
      'error',
      'process',
      'orchestration',
      'reaction',
      'schedule',
    ],
    handoff: [
      { relation: 'IMPLEMENTED_BY', source: 'user-story', target: 'interface' },
      { relation: 'IMPLEMENTED_BY', source: 'user-story', target: 'orchestration' },
      { relation: 'IMPLEMENTED_BY', source: 'user-story', target: 'reaction' },
      { relation: 'IMPLEMENTED_BY', source: 'user-story', target: 'schedule' },
      { relation: 'CONTAINS', source: 'module', target: 'interface' },
      { relation: 'CONTAINS', source: 'module', target: 'process' },
      { relation: 'CONTAINS', source: 'module', target: 'event' },
    ],
    // 模块里的东西是互相咬合的：接口用实体、返回错误，流程在实体上转换并触发事件，
    // 编排组合接口，反应器监听事件、定时任务作用于实体。
    wiring: [
      { relation: 'USES_TYPE', source: 'interface', target: 'entity' },
      { relation: 'RETURNS', source: 'interface', target: 'error' },
      { relation: 'PROJECTS_FROM', source: 'entity', target: 'entity' },
      { relation: 'TRANSITIONS', source: 'process', target: 'entity' },
      { relation: 'TRIGGERS', source: 'process', target: 'event' },
      { relation: 'COMPOSES', source: 'orchestration', target: 'interface' },
      { relation: 'LISTENS_TO', source: 'reaction', target: 'event' },
      { relation: 'TARGETS', source: 'reaction', target: 'entity' },
      { relation: 'TARGETS', source: 'schedule', target: 'entity' },
    ],
  },
  {
    id: 'code',
    label: '代码落地',
    question: '逻辑制品对应哪些源码？',
    note: '把逻辑制品锚定到物理代码上：一条 Code Ref 指向一个仓库里的一个符号。仓库先建起来，之后才往里面映射。',
    inModule: true,
    lateral: false,
    inputs: ['module', 'repository'],
    outputs: ['code-ref', 'repository'],
    handoff: [{ relation: 'CONTAINS', source: 'module', target: 'code-ref' }],
    wiring: [{ relation: 'LOCATED_IN', source: 'code-ref', target: 'repository' }],
  },
  {
    id: 'verification',
    label: '验证闭环',
    question: '怎么证明这个制品是对的？',
    note: '每一种制品都配对到一种测试制品：需求配验收测试，故事配场景测试，接口配契约测试，状态机配转换测试，模块配集成测试，约束配基准测试。',
    inModule: true,
    lateral: false,
    inputs: ['requirement', 'user-story', 'interface', 'process', 'module', 'constraint'],
    outputs: [
      'acceptance-test',
      'scenario-test',
      'contract-test',
      'transition-test',
      'integration-test',
      'benchmark',
    ],
    handoff: [
      { relation: 'TESTED_BY', source: 'requirement', target: 'acceptance-test' },
      { relation: 'TESTED_BY', source: 'user-story', target: 'scenario-test' },
      { relation: 'TESTED_BY', source: 'interface', target: 'contract-test' },
      { relation: 'TESTED_BY', source: 'process', target: 'transition-test' },
      { relation: 'TESTED_BY', source: 'module', target: 'integration-test' },
      { relation: 'TESTED_BY', source: 'constraint', target: 'benchmark' },
    ],
    wiring: [],
  },
  {
    id: 'delivery',
    label: '交付上线',
    question: '部署到哪？配置怎么管？',
    note: '环境、配置与密钥通常由运维预先备好，不是写流水线时顺手产生的——它们既是这一步的输入，也是这一步已经就位的东西。',
    inModule: true,
    lateral: false,
    inputs: ['module', 'environment', 'config-set', 'configuration', 'secret'],
    outputs: ['pipeline', 'environment', 'config-set', 'configuration', 'secret'],
    handoff: [{ relation: 'BUILDS', source: 'pipeline', target: 'module' }],
    wiring: [
      { relation: 'DEPLOYS_TO', source: 'pipeline', target: 'environment' },
      { relation: 'USES_CONFIG', source: 'environment', target: 'config-set' },
      { relation: 'OVERRIDES', source: 'config-set', target: 'configuration' },
      { relation: 'REQUIRES', source: 'environment', target: 'secret' },
    ],
  },
  {
    id: 'operation',
    label: '运维反馈',
    question: '出了什么事？怎么恢复？',
    note: '故障有标准化的定义，恢复有标准化的操作；多故障的应急场景由预案串起来。',
    inModule: true,
    lateral: false,
    inputs: ['entity'],
    outputs: ['incident', 'runbook', 'playbook'],
    handoff: [{ relation: 'AFFECTS', source: 'incident', target: 'entity' }],
    wiring: [
      { relation: 'RESOLVED_BY', source: 'incident', target: 'runbook' },
      { relation: 'HANDLES', source: 'playbook', target: 'incident' },
    ],
  },
  {
    id: 'governance',
    label: '治理约束',
    question: '底线是什么？依赖了谁？',
    note: '横切关注点：贯穿主线全程，不推进任何一步。约束、指标与依赖通常早就备好了。',
    inModule: false,
    lateral: true,
    inputs: ['module', 'constraint', 'metric', 'dependency'],
    outputs: ['constraint', 'metric', 'dependency'],
    handoff: [
      { relation: 'CONSTRAINED_BY', source: 'module', target: 'constraint' },
      { relation: 'DEPENDS_ON', source: 'module', target: 'dependency' },
    ],
    wiring: [{ relation: 'MEASURES', source: 'constraint', target: 'metric' }],
  },
  {
    id: 'access',
    label: '访问控制',
    question: '谁能访问什么？',
    note: '横切关注点：贯穿主线全程。角色与权限通常早就备好了。',
    inModule: false,
    lateral: true,
    inputs: ['interface', 'secret', 'role', 'permission'],
    outputs: ['role', 'permission'],
    handoff: [
      { relation: 'AUTHORIZED_BY', source: 'interface', target: 'role' },
      { relation: 'AUTHORIZED_BY', source: 'secret', target: 'permission' },
    ],
    wiring: [{ relation: 'HAS_PERMISSION', source: 'role', target: 'permission' }],
  },
  {
    id: 'meta',
    label: '制品结构',
    question: '每个制品的结构由谁定义？',
    note: '横切关注点：贯穿主线全程。Type Def 描述制品本身的结构。',
    inModule: false,
    lateral: true,
    inputs: ['type-def'],
    outputs: ['type-def'],
    handoff: [],
    wiring: [],
  },
];

/** The phases that push the mainline forward. */
export const MAINLINE_PHASES = MAINLINE.filter((phase) => !phase.lateral);

/** The lateral concerns — they run alongside the mainline. */
export const LATERAL_PHASES = MAINLINE.filter((phase) => phase.lateral);

/**
 * The phase that owns an artifact.
 *
 * An artifact can be delivered by more than one phase (a dictionary of
 * business concepts is built while parsing the draft and extended while
 * decomposing it), but it belongs to the *first* phase that delivers it.
 */
export function owningPhase(artifactId: string): Phase | undefined {
  return MAINLINE.find((phase) => phase.outputs.includes(artifactId));
}

/** Every phase that delivers an artifact. */
export function producingPhases(artifactId: string): Phase[] {
  return MAINLINE.filter((phase) => phase.outputs.includes(artifactId));
}

/** The edges that carry the mainline — the hand-offs and the wiring. */
export function mainlineEdgeKeys(): Set<string> {
  const keys = new Set<string>();
  for (const phase of MAINLINE) {
    for (const edge of [...phase.handoff, ...phase.wiring]) {
      keys.add(`${edge.source}|${edge.target}|${edge.relation}`);
    }
  }
  return keys;
}
