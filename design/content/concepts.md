# Structured Artifacts — 制品体系概览

> 📊 **想看图？** [制品图谱（交互网页）](../) 是本文件的交互式版本：
> 全部节点 + 全部边，可筛选、可搜索、可点开看字段定义。

## 这套体系是什么

**一套图数据库的 schema。** 节点是制品的类型（Requirement、Entity、Pipeline……），
边是它们之间的关系（`DESCRIBED_BY`、`CONTAINS`、`TESTED_BY`……）。
整个体系就三样东西：

| | 是什么 | 放在哪 |
|---|---|---|
| **节点** | 一种制品的结构——字段、枚举、子结构、ID 规则 | [`schema/nodes/`](../schema/nodes/) |
| **边** | 一种关系的定义——连的是谁、单向还是双向、边自己带什么 | [`schema/edges.yaml`](../schema/edges.yaml) |
| **来龙去脉** | 每种制品为什么存在、怎么用、经历过什么 | [`content/`](../content/) 每种制品一份文档 |

**结构化的东西进 YAML，描述性的东西进 Markdown。**
一条规则贯穿全仓库：结构化定义只写一遍，说明文档不再抄一遍。
所以文档里的字段表、关系表都被删掉了——它们搬到了 schema 里。

## 设计原则

1. **两个描述性字段**：每种制品最多包含 `name`（短标题）和 `description`（一句话说明）两个自由文本字段。
2. **其余字段皆结构化**：所有非描述性字段必须是可枚举（enum）、可验证（typed reference / pattern）、或可计算的（number / boolean / datetime）。
3. **ID 即引用**：制品之间通过 typed ID 互相引用，形成可追溯的知识图谱。
4. **单向熵减**：信息从非结构化（Draft）逐层转化为严格结构化制品，不允许反向退化。

---

## 关系在哪

**关系全部外置。** 一条边由三样东西决定：关系名、起点、终点。
它们声明在 [`schema/edges.yaml`](../schema/edges.yaml) 里：

```yaml
- name: DECOMPOSES_INTO
  from: requirement
  to: user-story
  direction: one-way
  cardinality: "1 : N"
  meaning: 这条需求在交互层面拆成这些可操作步骤
```

同一个关系名可以连不同的两端——这时用 `pairs` 显式列出：

```yaml
- name: TESTED_BY
  direction: one-way
  cardinality: "1 : N"
  meaning: 这个制品由哪种测试制品验证
  pairs:
    - { from: requirement, to: acceptance-test }
    - { from: user-story, to: scenario-test }
```

字段表里**不出现**指向其它节点的字段（`xxx_id`、`xxx_ids`）——
那是同一件事的重复表述：一边是"边表里的一行"，一边是"字段表里的一列"。
每件制品的字段表只回答一个问题：**这件东西自己有哪些数据**。

| | 表达在 | 例子 |
|---|---|---|
| 这件制品**自己**的数据 | 字段表 | `Entity.fields`、`Interface.protocol`、`User Story.story_points` |
| 这件制品**和谁**有关系 | 边表 | `Module -[CONTAINS]-> Entity`、`User Story -[IMPLEMENTED_BY]-> Interface` |

> 实例级的引用（"这条配置覆盖了哪个配置项""这个故事实现了哪个接口的具体实例"）
> 目前还没有落点——它既不是字段，也不是类型级的关系。

---

## 域模型

制品按关注点划分为若干域，Module 作为跨域的组织容器将它们分组管理：

| 域 | 关注点 | 核心问题 |
|----|--------|---------|
| **产品定义域** | 用户视角的产品定义 | 用户要什么？怎么拆成可交付的单元？ |
| **数据定义域** | 数据形状 | 数据长什么样？实体、事件与错误怎么定义？ *(Module 内部域)* |
| **接口定义域** | 程序化定义 | 对外提供哪些接口？流程与状态怎么走？ *(Module 内部域)* |
| **交互定义域** | 产品交互方式 | 产品通过哪些方式与使用者交互？HTTP、命令行还是 Web？ |
| **代码域** | 实现映射 | 代码在哪个仓库？逻辑制品怎么映射到物理代码？ *(Module 内部域)* |
| **产物域** | 工程产物 | 工程中会产出哪些产物？（暂不定义制品） |
| **故障域** | 故障与恢复 | 出了什么事？怎么恢复？ *(Module 内部域)* |
| **集成域** | 持续集成 | 代码怎么持续集成？流水线怎么定义？ |
| **部署域** | 环境与配置 | 部署到哪？配置怎么管？ |
| **性能定义域** | 性能与度量口径 | 性能怎么度量？指标口径是什么？ |
| **依赖域** | 第三方依赖 | 用了哪些第三方依赖？ |
| **运营域** | 持续运营 | 软件定义和实现之后，怎么持续运营？（暂不定义制品） |
| **访问控制域** | 身份与授权 | 谁能访问什么？权限怎么判定？ |
| **测试域** | 行为证明 | 怎么证明这个制品是对的？ |

> **Module** 不属于任何域——它是跨域的组织容器，类似文件夹，将数据定义域、接口定义域、代码域和故障域的制品按服务边界分组。它不推进任何一步，也不归属任何域；它与域的关系只体现在边上：由于模块会随项目演进经历拆分与合并，Module 与 Repository 之间存在 M:N 映射——同一 Module 的代码可能散布在多个 Repository 中，同一 Repository 也可能包含多个 Module 的代码。所有非需求、非性能、非依赖的制品都通过 `CONTAINS` 边归属于某个 Module。

每个域为什么这样切、边界在哪，写在 [`content/domains/`](../content/domains/) 的域说明里；
域与域之间的完整关系见[域关系图](#/domains)——那份关系是**描述性**的，
只用一条短关系说明两个域之间在发生什么（如「产品定义域 -定义-> 数据定义域」），
独立声明在 [`schema/domain-relations.yaml`](../schema/domain-relations.yaml) 里，
不从制品级的关系边聚合而来。

制品类型清单在 [`schema/nodes/`](../schema/nodes/)（一个域一份文件），
每种制品的字段、枚举与子结构都在那里；每种制品的来历在
[`content/`](../content/) 里同名的那份文档。

---

## 产品定义域的结构

产品定义域是整个体系的入口，它只有三件东西：

```
Draft（唯一允许非结构化的输入）
  │  DISAMBIGUATED_INTO
  ▼
Requirement ──── DESCRIBED_BY ────▶ 多个 Business Concept
  │                                        │ AS
  │  DECOMPOSES_INTO                       ▼
  ▼                                  多个内部制品
多个 User Story ──── ASSIGNED_TO ────▶ 一个 Module（入口模块）
             └──── IMPLEMENTED_BY ────▶ （Interface / Orchestration / …）
```

| 关系 | 基数 | 谁声明 |
|------|------|--------|
| `DISAMBIGUATED_INTO` | 1 → 1 | Draft 的下游：解析后成为一条 Requirement |
| `DESCRIBED_BY` | 多 → 多 | 一条需求由若干个业务概念描述 |
| `DECOMPOSES_INTO` | 1 → 多 | 一条需求在交互层面拆成若干个用户故事 |
| `ASSIGNED_TO` | 1 → 1 | 一个用户故事指派给一个模块，由它负责开发 |
| `AS` | 多 → 多 | Business Concept 映射到哪些内部制品 |

**「解析Draft」这一步做两件事**：给 Draft 里提到的每个概念定名（Business Concept），
再把 Draft 读成精确的 Requirement——原始输入里"自认为的信息"必须被写明，
每个词都要能在字典里查到唯一定义。详见 [Business Concept](requirement/business-concept.md)。

**需求不区分概念的语义位置。** 执行者、条件、动作、结果这些角色，
由每个 Business Concept 自己的 `AS` 映射决定：
映射到 Role 的是执行者，映射到 Entity 字段的是条件，映射到 Interface 的是动作。
需求只负责说"这句话涉及这些概念"，剩下的交给业务概念自己解释。

因此一条需求的出向关系只有四条：`DESCRIBED_BY`、`DECOMPOSES_INTO`、
`ACTED_BY`（执行角色）、`TESTED_BY`（验收测试）。

---

## 开发主线

域是"关注点"的横向切分，主线是"工作顺序"的纵向推进——两者正交。
但主线不是一条链——它是一张网：软件开发里，后面的工作总会回头改前面的东西，
贯穿全程的关注点也从旁边搭着话。

主线分两级：

- **阶段** —— 一大块工作，回答"这一块在干什么"
- **任务** —— 阶段里一个可交付的步骤，回答"这一步在干什么"

| # | 阶段 | 回答什么 | 任务 |
|---|------|---------|------|
| 1 | 软件定义 | 这个软件是什么？为谁而做？要做成什么样？ | 意图捕获 → 解析Draft → 需求分解 → 入口模块 |
| 2 | 软件设计 | 每个模块长什么样？又怎么证明它是对的？ | 模块设计、验证闭环 |
| 3 | 软件开发 | 设计怎么变成跑得起来的代码？ | 代码落地 |
| 4 | 软件集成 | 怎么把各模块拼成一个能交付的整体？ | 交付上线 |
| 5 | 软件运营 | 上线之后怎么持续可用？ | 运维反馈 |

原先的四个阶段——意图捕获、解析Draft、需求分解、入口模块——现在成了
「软件定义」这一个阶段里的四个任务：定义软件本来就是一件事，
把它切成四个阶段只是把一件事说成四遍。

主线不写在 YAML 里——它是**一段前端代码**：
[`design/src/mainline/`](../src/mainline/) 里的 `plan.ts` 描述阶段、任务与连接，
`Mainline.tsx` 把它画成一张分级流程图。
这不只是实现细节的转移：主线的表达方式（阶段怎么分组、任务怎么标注、连线怎么画）
还在演进，用配置文件会把它钉死；写成组件，想怎么表达就怎么表达。

### 每个任务的两份清单

- **输入** —— 这一步消费的东西：上游交付的制品，或是早已备好、此时正好用上的东西
- **产出** —— 这一步交付的东西

清单上的每一件制品都带一句**角色**——不只是"这一步消费了 X"，
而是"X 在这一步里起什么作用"。角色是一句自由文本：
主线说清它是什么意思，schema 说清它长什么样。

**一件制品既在输入又在产出里**，说明它可以提前准备：
业务概念可以半年前就定义好，错误目录通常先攒出来，仓库先建起来再往里映射，
环境与密钥由运维预先备好——它既是这一步的输入，也是这一步已经就位的东西。
主线不规定它们何时产生，只说它们在这一步已经就位。

第一步「意图捕获」只做**保存**：关于软件产品的原始文本原样存成 Draft，
不解释、不结构化、不补全——加工从「解析Draft」那一步才开始。

### 任务之间怎么连起来

连线不是装饰——**每一条都是制品与制品之间真实存在的关系边**
（[`schema/edges.yaml`](../schema/edges.yaml)）。
一条连接把两个任务连起来，它有五种走法：

| 类别 | 说的是什么 | 例子 |
|------|-----------|------|
| **推进** | 下一步消费这一步的产出 | 意图捕获 → 解析Draft（`DISAMBIGUATED_INTO`） |
| **回流** | 后面的工作回头改前面的东西 | 运维反馈 → 模块设计（故障影响的是实体） |
| **横切** | 与贯穿全程的关注点相连 | 模块设计 → 访问控制（谁能访问这个接口） |
| **语义对齐** | 业务概念映射到内部制品 | 解析Draft → 模块设计（`AS` 边） |
| **内部接线** | 两端都在同一个任务里 | 模块设计内部的接口—实体—流程 |

**先定入口模块，再设计模块。** 每个 User Story 恰好对应一个模块
（`ASSIGNED_TO`，基数 1 → 1）——这条故事从哪个模块进、由谁开发。
前端模块、命令行模块等等；大型项目里前端本身还会拆成多个模块。
模块通常先规划出来，所以它既是这一步的输入，也是这一步的产出。

**数据与行为本来就是一回事的两面**，所以它们合成了一个「模块设计」任务：
对外提供什么接口、里面有什么数据、状态怎么变、多个接口怎么协调——
都是同一个模块的设计。接口与实体先定下来，行为就在它们之上展开，
所以它们既是这一步的输入，也是这一步的产出。

**模块里的东西不是一袋散件。** 一个任务有两类边：

- **连接** —— 这一步与别的任务之间的边
- **内部接线** —— 两端都是这一步自己的产出，它们怎么互相咬合

「模块设计」的内部接线，就是这个模块的骨架：

| 起点 | 关系 | 终点 | 说的是什么 |
|------|------|------|-----------|
| Interface | `USES_TYPE` | Entity | 接口用到的数据 |
| Interface | `RETURNS` | Error | 接口可能返回的错误 |
| Entity | `PROJECTS_FROM` | Entity | 投影实体 → 主实体（多模块共享概念） |
| Process | `TRANSITIONS` | Entity | 状态机作用在哪个实体上 |
| Process | `TRIGGERS` | Event | 状态转换触发的事件 |
| Orchestration | `COMPOSES` | Interface | 编排组合了哪些接口 |
| Reaction | `LISTENS_TO` | Event | 反应器监听的事件 |
| Reaction | `TARGETS` | Entity | 反应器作用的实体 |
| Schedule | `TARGETS` | Entity | 定时任务作用的实体 |

**从「模块设计」起进入模块范畴。** 模块设计、代码落地……
这些任务都发生在**某一个模块内部**——同一个模块的数据、行为、代码与运维制品是成套的。
「软件定义」里的四个任务是跨模块的：需求是全局的，指派只是把故事分派到各个模块；
横切任务则贯穿全程，不属于任何一个模块。

横切关注点——它们不推进主线，但贯穿主线全程：
它们的产出都是早已备好的东西（产出 ⊆ 输入），所以不往前推任何一步。

| 任务 | 回答什么 |
|------|---------|
| 性能定义 | 性能怎么度量？ |
| 依赖管理 | 用了哪些第三方依赖？ |
| 访问控制 | 谁能访问什么？ |

> "语义对齐"曾经是主线上的一个独立阶段，但它其实不交付任何制品——
> 业务概念到技术制品的映射是一条**边**（`AS`），不是一件东西。
> 所以它不进主线：它只是主线这张网上的一种连接。

## 制品关系图

> 下面的静态图是 [制品图谱（交互网页）](../) 的简化版——
> 网页版由 [`schema/edges.yaml`](../schema/edges.yaml) 自动生成，
> 能看到关系类型、出入方向，以及 Business Concept 的映射边（本图里没有）。

### 跨域总览

```mermaid
graph LR
    RD["产品定义域"] -->|定义| DD["数据定义域"]
    RD -->|定义| BD["接口定义域"]
    RD -->|定义| ID["交互定义域"]
    RD -->|定义| AC["访问控制域"]
    RD -->|定义| PD["性能定义域"]
    RD -->|定义| OD["运营域"]
    RD -->|验收| VD["测试域"]
    DD -->|支撑| BD
    CD["代码域"] -->|依赖| DEP["依赖域"]
    ED["集成域"] -->|集成| CD
    ED -->|产出| AD["产物域"]
    ED -->|部署| DL["部署域"]
    PD -->|约束| BD
    AC -->|授权| DD
    OD -->|管理| INC["故障域"]
    OD -->|管理| DL
```

### 完整制品关系

```mermaid
graph TD
    subgraph requirement["产品定义域"]
        DRAFT["Draft"] -->|DISAMBIGUATED_INTO| REQ["Requirement"]
        REQ -->|DECOMPOSES_INTO| US["User Story"]
        BC["Business Concept"]
        REQ -.->|DESCRIBED_BY| BC
    end

    subgraph module_boundary["Module（组织边界）"]
        MOD["Module"]

        subgraph data["数据定义域"]
            ENT["Entity"] -->|PROJECTS_FROM| ENT
            ERR["Error"]
            EVT["Event"]
        end

        subgraph interface["接口定义域"]
            API["Interface"] -->|USES_TYPE| ENT
            API -->|RETURNS| ERR
            PROC["Process"]
            ORCH["Orchestration"]
            SUB["Reaction"]
            SCH["Schedule"]
        end

        subgraph code["代码域"]
            CREF["Code Ref"] -->|LOCATED_IN| REPO["Repository"]
        end

        subgraph incident["故障域"]
            INC["Incident"] -->|RESOLVED_BY| RB["Runbook"]
            PB["Playbook"] -->|HANDLES| INC
            PB -->|EXECUTES| RB
        end

        %% Module 是容器：归属只有一条边
        MOD -->|CONTAINS| API & ENT & EVT & ERR
        MOD -->|CONTAINS| PROC & ORCH & SUB & SCH
        MOD -->|CONTAINS| CREF
        MOD -->|CONTAINS| INC & RB & PB
    end

    subgraph interaction["交互定义域"]
        HTTP["HTTP"]
        CLI["CLI"]
        WEB["Web"]
    end

    subgraph performance["性能定义域"]
        MET["Metric"]
    end

    subgraph dependency["依赖域"]
        DEP["Dependency"]
    end

    subgraph access["访问控制域"]
        ROLE["Role"] -->|HAS_PERMISSION| PERM["Permission"]
    end

    subgraph integration["集成域"]
        PIPE["Pipeline"]
    end

    subgraph delivery["部署域"]
        ENV["Environment"]
        ENV -->|USES_CONFIG| CSET["Config Set"]
        CSET -->|OVERRIDES| CONF["Configuration"]
        SEC["Secret"]
    end

    %% 需求 → 实现
    US -->|ASSIGNED_TO| MOD
    US -->|IMPLEMENTED_BY| API
    US -->|IMPLEMENTED_BY| ORCH

    %% 行为 → 数据
    PROC -->|TRANSITIONS| ENT
    PROC -->|TRIGGERS| EVT
    ORCH -->|COMPOSES| API
    SUB -->|LISTENS_TO| EVT

    %% 数据/行为 → 代码
    API -.->|IMPLEMENTS| CREF
    PROC -.->|IMPLEMENTS| CREF

    %% 业务概念的映射（as）
    BC -->|AS| API & ENT & EVT & ERR
    BC -->|AS| ROLE & MOD

    %% → 访问控制
    REQ -->|ACTED_BY| ROLE
    API -->|AUTHORIZED_BY| ROLE

    %% → 依赖
    module_boundary -->|DEPENDS_ON| DEP

    %% → 故障域
    INC -->|AFFECTS| ENT

    %% 集成
    PIPE -->|BUILDS| module_boundary
    PIPE -->|DEPLOYS_TO| ENV
```

### 测试配对

| 被测制品 | 测试制品 | 验证目标 |
|---------|---------|---------|
| Requirement | Acceptance Test | 需求验收 |
| User Story | Scenario Test | 场景覆盖 |
| Module | Integration Test | 模块间交互 |
| Interface | Contract Test | 接口契约 |
| Process | Transition Test | 状态转换 |
| Metric | Benchmark | 指标达标 |

---

## ID 规范

- **格式**：`{TYPE_PREFIX}-{NUMBER}`，序号为不限位数的正整数（如 `REQ-1`、`MOD-42`、`ENT-10086`）
- **不可复用**：ID 一旦分配永不回收，即使制品被废弃
- **引用表示**：在其他制品中通过完整 ID 字符串（如 `"MOD-10"`）引用

---

## TODO — 待扩展域

- [ ] **可观测域** — 生产系统的可观测性支撑（告警、监控面板、日志、链路追踪等），复杂度高，暂不定义具体制品
- [ ] **变更域** — 企业级系统的变更管理（变更请求、版本发布、回滚策略等），涉及风险管控和审批流程，复杂度高，暂不定义具体制品
