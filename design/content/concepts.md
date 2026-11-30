# Structured Artifacts — 制品体系概览

> 📊 **想看图？** [制品图谱（交互网页）](../) 是本文件的交互式版本：
> 全部制品 + 全部关系，可筛选、可搜索、可点开看字段定义。

## 设计原则

1. **两个描述性字段**：每个制品最多包含 `name`（短标题）和 `description`（一句话说明）两个自由文本字段。
2. **其余字段皆结构化**：所有非描述性字段必须是可枚举（enum）、可验证（typed reference / pattern）、或可计算的（number / boolean / datetime）。
3. **ID 即引用**：制品之间通过 typed ID 互相引用，形成可追溯的知识图谱。
4. **单向熵减**：信息从非结构化（Draft）逐层转化为严格结构化制品，不允许反向退化。

---

## 关系在哪

**关系全部外置。** 制品与制品之间的关系只出现在定义文档末尾的 `## 关联` 表里：

| 方向 | 边类型 | 目标制品 |
|------|--------|---------|
| `出 →` | `RELATION_NAME` | `目标制品.md` |
| `← 入` | `RELATION_NAME` | `来源制品.md` |
| `出 ↔` | `RELATION_NAME` | 双向 |

字段表里**不出现**指向其它制品的字段（`xxx_id`、`xxx_ids`）——
那是同一件事的重复表述：一边是“关系表里的一行”，一边是“字段表里的一列”。
每件制品的字段表只回答一个问题：**这件东西自己有哪些数据**。

| | 表达在 | 例子 |
|---|---|---|
| 这件制品**自己**的数据 | 字段表 | `Entity.fields`、`Interface.protocol`、`User Story.story_points` |
| 这件制品**和谁**有关系 | `## 关联` 表 | `Entity ← Module.CONTAINS`、`User Story → Interface.IMPLEMENTED_BY` |

> 实例级的引用（“这条配置覆盖了哪个配置项”“这个故事实现了哪个接口的具体实例”）
> 目前还没有落点——它既不是字段，也不是类型级的关系。


---

## 域模型

制品按关注点划分为若干域，Module 作为跨域的组织容器将它们分组管理：

| 域 | 关注点 | 核心问题 |
|----|--------|---------|
| **需求域** | 意图与交付 | 用户要什么？怎么拆成可交付的单元？ |
| **契约域** | 结构与通信 | 数据长什么样？模块间怎么通信？ *(Module 内部域)* |
| **行为域** | 状态与编排 | 状态怎么变？多个接口怎么协调？ *(Module 内部域)* |
| **代码域** | 实现映射 | 代码在哪个仓库？逻辑制品怎么映射到物理代码？ *(Module 内部域)* |
| **故障域** | 故障与恢复 | 出了什么事？怎么恢复？ *(Module 内部域)* |
| **治理域** | 约束与依赖 | 性能底线是什么？用了哪些第三方依赖？ |
| **访问控制域** | 身份与授权 | 谁能访问什么？权限怎么判定？ |

> **Module** 不是一个域，而是组织单元——类似文件夹，将契约域、行为域、代码域和故障域的制品按服务边界分组。由于模块会随项目演进经历拆分与合并，Module 与 Repository 之间存在 M:N 映射——同一 Module 的代码可能散布在多个 Repository 中，同一 Repository 也可能包含多个 Module 的代码。所有非需求、非治理制品都通过 `CONTAINS` 边归属于某个 Module。

---

## 制品总览

### 需求域

| 制品类型 | ID 模式 | 文件 | 用途 |
|---------|---------|------|------|
| [Draft](requirement/draft.md) | `DRAFT-\d+` | `requirement/draft.md` | 唯一的非结构化入口——未经任何加工的原始输入文本 |
| [Requirement](requirement/requirement.md) | `REQ-\d+` | `requirement/requirement.md` | 解析 Draft 得到的精确需求——由多个业务概念描述，向下拆分成多个用户故事 |
| [User Story](requirement/user-story.md) | `US-\d+` | `requirement/user-story.md` | 需求在交互层面拆出的可操作步骤——每一步一个可独立验收的行为切片 |
| [Business Concept](requirement/business-concept.md) | `BC-\d+` | `requirement/business-concept.md` | 项目的字典——给每一个被提及的概念一个唯一定义 |

### 契约域

| 制品类型 | ID 模式 | 文件 | 用途 |
|---------|---------|------|------|
| [Entity](contract/entity.md) | `ENT-\d+` | `contract/entity.md` | 数据结构契约——实体与字段定义 |
| [Interface](contract/interface.md) | `API-\d+` | `contract/interface.md` | 同步 API 契约——请求、响应、错误码 |
| [Event](contract/event.md) | `EVT-\d+` | `contract/event.md` | 异步通信契约——领域事件 |
| [Error](contract/error.md) | `ERR-\d+` | `contract/error.md` | 错误目录——统一错误码、状态码、重试策略 |

### 行为域

| 制品类型 | ID 模式 | 文件 | 用途 |
|---------|---------|------|------|
| [Process](behavior/process.md) | `PROC-\d+` | `behavior/process.md` | 单实体状态机——状态集合、转换规则、守卫条件 |
| [Orchestration](behavior/orchestration.md) | `ORCH-\d+` | `behavior/orchestration.md` | 跨模块 Interface 编排——分布式事务、多步协调 |
| [Reaction](behavior/reaction.md) | `SUB-\d+` | `behavior/reaction.md` | 事件反应器——模块响应领域事件自动执行 |
| [Schedule](behavior/schedule.md) | `SCH-\d+` | `behavior/schedule.md` | 定时任务——按 cron 或固定间隔周期执行 |

### 代码域

| 制品类型 | ID 模式 | 文件 | 用途 |
|---------|---------|------|------|
| [Repository](code/repository.md) | `REPO-\d+` | `code/repository.md` | 代码仓库——URL、默认分支、语言栈 |
| [Code Ref](code/code-ref.md) | `CREF-\d+` | `code/code-ref.md` | 代码映射——制品到源码位置（仓库、文件路径、符号）的追溯引用 |

### 故障域

| 制品类型 | ID 模式 | 文件 | 用途 |
|---------|---------|------|------|
| [Incident](incident/incident.md) | `INC-\d+` | `incident/incident.md` | 故障定义——故障类型、影响范围、处理流程 |
| [Runbook](incident/runbook.md) | `RB-\d+` | `incident/runbook.md` | 运维手册——标准化操作步骤 |
| [Playbook](incident/playbook.md) | `PB-\d+` | `incident/playbook.md` | 应急响应预案——故障场景、处置步骤 |
### 治理域

| 制品类型 | ID 模式 | 文件 | 用途 |
|---------|---------|------|------|
| [Constraint](governance/constraint.md) | `CON-\d+` | `governance/constraint.md` | 性能、安全、合规等可验证约束 |
| [Metric](governance/metric.md) | `MET-\d+` | `governance/metric.md` | 度量指标——单位、聚合方式、优化方向 |
| [Dependency](governance/dependency.md) | `DEP-\d+` | `governance/dependency.md` | 第三方依赖——包名、版本范围、许可证 |

### 访问控制域

| 制品类型 | ID 模式 | 文件 | 用途 |
|---------|---------|------|------|
| [Role](access/role.md) | `ROLE-\d+` | `access/role.md` | 参与者角色——身份条件、权限集合、继承关系 |
| [Permission](access/permission.md) | `PERM-\d+` | `access/permission.md` | 授权条目——动作 × 资源 × 效果 |

> 访问控制域原为治理域下的 RBAC 子系统，因“身份与授权”和“约束与依赖”关注点不同而独立。
> 模型设计（RBAC 层级、显式否定优先）见 [RBAC — 访问控制子系统](access/concepts.md)。

### 组织单元

| 制品类型 | ID 模式 | 文件 | 用途 |
|---------|---------|------|------|
| [Module](module/module.md) | `MOD-\d+` | `module/module.md` | 组织容器——按服务边界将制品分组、声明依赖、映射源码 |

### 环境与配置域

| 制品类型 | ID 模式 | 文件 | 用途 |
|---------|---------|------|------|
| [Environment](delivery/environment.md) | `ENV-\d+` | `delivery/environment.md` | 部署目标——类型（dev / staging / prod）、地域、URL、配置基线 |
| [Pipeline](delivery/pipeline.md) | `PIPE-\d+` | `delivery/pipeline.md` | 交付流程——从提交到上线的阶段序列、质量关卡、触发条件 |
| [Configuration](delivery/configuration.md) | `CONF-\d+` | `delivery/configuration.md` | 配置项——键名、类型、默认值、验证规则 |
| [Config Set](delivery/config-set.md) | `CSET-\d+` | `delivery/config-set.md` | 配置集合——按环境/模块分组的配置项及覆盖值 |
| [Secret](delivery/secret.md) | `SEC-\d+` | `delivery/secret.md` | 敏感信息——密码、密钥、证书、API Token |

> 环境与配置域是全局的，不受单个 Module 管辖。Pipeline 通过 `BUILDS` 引用 Module，通过 `DEPLOYS_TO` 引用 Environment，通过 `GATES_ON` 引用治理域的 Constraint 作为质量关卡。Environment 通过 `USES_CONFIG` 引用 Config Set，Config Set 通过 `OVERRIDES` 引用 Configuration。

### 验证（测试制品）

| 配对域 | 制品类型 | ID 模式 | 文件 | 验证对象 |
|--------|---------|---------|------|---------|
| 需求 | [Acceptance Test](test/acceptance-test.md) | `AT-\d+` | `test/acceptance-test.md` | Requirement |
| 需求 | [Scenario Test](test/scenario-test.md) | `ST-\d+` | `test/scenario-test.md` | User Story |
| 组织 | [Integration Test](test/integration-test.md) | `IT-\d+` | `test/integration-test.md` | Module 间交互 |
| 契约 | [Contract Test](test/contract-test.md) | `CT-\d+` | `test/contract-test.md` | Interface 契约 |
| 行为 | [Transition Test](test/transition-test.md) | `TT-\d+` | `test/transition-test.md` | Process 状态转换 |
| 治理 | [Benchmark](test/benchmark.md) | `BM-\d+` | `test/benchmark.md` | Constraint 指标达标 |

---

## 需求域的结构

需求域是整个体系的入口，它只有三件东西：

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
由每个 Business Concept 自己的 `as` 映射决定：
映射到 Role 的是执行者，映射到 Entity 字段的是条件，映射到 Interface 的是动作。
需求只负责说"这句话涉及这些概念"，剩下的交给业务概念自己解释。

因此一条需求的出向关系只有四条：`DESCRIBED_BY`、`DECOMPOSES_INTO`、
`ACTED_BY`（执行角色）、`TESTED_BY`（验收测试）。

---

## 开发主线

域是"关注点"的横向切分，主线是"工作顺序"的纵向推进——两者正交。
全部制品被主线阶段串成一条不重不漏的链，每一步都由一条**真实存在的关系边**交接。

每个阶段有两份清单：

- **输入** —— 这一步消费的东西：上游阶段交付的制品，或是早已备好、此时正好用上的东西
- **产出** —— 这一步交付的东西：本阶段创建的，以及此时已经就位的东西

**一件制品既在输入又在产出里**，说明它可以提前准备：
业务概念可以半年前就定义好，错误目录通常先攒出来，仓库先建起来再往里映射，
环境与密钥由运维预先备好——它既是这一步的输入，也是这一步已经就位的东西。
主线不规定它们何时产生，只说它们在这一步已经就位。

第一步「意图捕获」只做**保存**：关于软件产品的原始文本原样存成 Draft，
不解释、不结构化、不补全——加工从「解析Draft」那一步才开始。

| # | 阶段 | 回答什么 | 输入 | 产出 | 交接 | 内部接线 |
|---|------|---------|------|------|------|--------|
| 1 | 意图捕获 | 人类给出的原始输入是什么？ | — | Draft | — | — |
| 2 | 解析Draft | 原始输入该怎么读成精确的需求？ | Draft / Business Concept | Requirement / Business Concept | `DISAMBIGUATED_INTO` | `DESCRIBED_BY` |
| 3 | 需求分解 | 一个复杂流程拆成多少步可操作的？ | Requirement / Business Concept | User Story / Business Concept | `DECOMPOSES_INTO` | — |
| 4 | 入口模块 | 每个 User Story 由哪个模块负责开发？ | User Story / Module | Module | `ASSIGNED_TO` | — |
| 5 | 模块设计 | 这个模块长什么样？接口、数据与行为怎么定？ | User Story / Module / Interface / Entity / Event / Error | Interface / Entity / Event / Error / Process / Orchestration / Reaction / Schedule | `IMPLEMENTED_BY`、`CONTAINS` | `USES_TYPE`、`RETURNS`、`PROJECTS_FROM`、`TRANSITIONS`、`TRIGGERS`、`COMPOSES`、`LISTENS_TO`、`TARGETS` |
| 6 | 代码落地 | 逻辑制品对应哪些源码？ | Module / Repository | Code Ref / Repository | `CONTAINS` | `LOCATED_IN` |
| 7 | 验证闭环 | 怎么证明这个制品是对的？ | Requirement / User Story / Interface / Process / Module / Constraint | Acceptance / Scenario / Contract / Transition / Integration Test、Benchmark | `TESTED_BY` | — |
| 8 | 交付上线 | 部署到哪？配置怎么管？ | Module / Environment / Config Set / Configuration / Secret | Pipeline / Environment / Config Set / Configuration / Secret | `BUILDS` | `DEPLOYS_TO`、`USES_CONFIG`、`OVERRIDES`、`REQUIRES` |
| 9 | 运维反馈 | 出了什么事？怎么恢复？ | Entity | Incident / Runbook / Playbook | `AFFECTS` | `RESOLVED_BY`、`HANDLES` |

**先定入口模块，再设计模块。** 每个 User Story 恰好对应一个模块
（`ASSIGNED_TO`，基数 1 → 1）——这条故事从哪个模块进、由谁开发。
前端模块、命令行模块等等；大型项目里前端本身还会拆成多个模块。
模块通常先规划出来，所以它既是这一步的输入，也是这一步的产出。

**契约与行为本来就是一回事的两面**，所以它们合成了一个「模块设计」阶段：
对外提供什么接口、里面有什么数据、状态怎么变、多个接口怎么协调——
都是同一个模块的设计。接口与实体先定下来，行为就在它们之上展开，
所以它们既是这一步的输入，也是这一步的产出。

**模块里的东西不是一袋散件。** 每个阶段有两类关系边：

- **交接** —— 这一步与上游（或其它阶段）的接口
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

**从第 5 步起进入模块范畴。** 模块设计、代码落地……
这些步骤都发生在**某一个模块内部**——同一个模块的契约、行为、代码与运维制品是成套的
（前端「开发主线」视图里用一个框框住它们）。
前 4 步是跨模块的：需求是全局的，指派只是把故事分派到各个模块；
横切阶段则贯穿全程，不属于任何一个模块。

横切关注点——它们不推进主线，但贯穿主线全程：
它们的产出都是早已备好的东西（产出 ⊆ 输入），所以不往前推任何一步。

| 阶段 | 回答什么 | 输入 | 产出 | 交接 |
|------|---------|------|------|------|
| 治理约束 | 底线是什么？依赖了谁？ | Module / Constraint / Metric / Dependency | Constraint / Metric / Dependency | `CONSTRAINED_BY`、`MEASURES`、`DEPENDS_ON` |
| 访问控制 | 谁能访问什么？ | Interface / Secret / Role / Permission | Role / Permission | `AUTHORIZED_BY`、`HAS_PERMISSION` |
| 制品结构 | 每个制品的结构由谁定义？ | Type Def | Type Def | — |

> “语义对齐”曾经是主线上的一个独立阶段，但它其实不交付任何制品——
> 业务概念到技术制品的映射是一条**关系**（`AS`），不是一件东西。
> 所以它不进主线：语义对齐在「体系图」里表达，主线只管工作顺序。

> 主线声明在 [`artifacts.yaml`](../data/artifacts.yaml) 的 `mainline:` 段，
> 可视化页面里的「开发主线」视图就是它——
> **只呈现骨架**：阶段、输入、产出与每个阶段的交接清单；
> 关系边属于体系图，不画在这里。
> 三条约束由构建脚本保证：**每种制品恰好归属于一个阶段**（第一个产出它的阶段），
> **每个输入都真的被某个阶段产出**，
> **每条交接都是真实存在的关系边**——改了关系却忘了改主线，前端就构建不过。

---

## 制品关系图

> 下面的静态图是 [制品图谱（交互网页）](../) 的简化版——
> 网页版由每份制品定义的 `## 关联` 表自动生成，能看到关系类型、出入方向，
> 以及 Business Concept 的映射边（本图里没有）。

### 跨域总览

```mermaid
graph LR
    RD["需求域"] -->|IMPLEMENTED_BY| CD["契约域"]
    RD -->|IMPLEMENTED_BY| BD["行为域"]
    BD -->|COMPOSES / TRANSITIONS / LISTENS_TO| CD
    RD -->|ACTED_BY| AC["访问控制域"]
    CD -->|AUTHORIZED_BY| AC
    GD["治理域"] -->|CONSTRAINED_BY| CD & BD
    DL["环境与配置域"] -->|BUILDS| CD & BD
    DL -->|GATES_ON| GD
```

### 完整制品关系

```mermaid
graph TD
    subgraph requirement["需求域"]
        DRAFT["Draft"] -->|DISAMBIGUATED_INTO| REQ["Requirement"]
        REQ -->|DECOMPOSES_INTO| US["User Story"]
        BC["Business Concept"]
        REQ -.->|DESCRIBED_BY| BC
    end

    subgraph module_boundary["Module（组织边界）"]
        MOD["Module"]

        subgraph contract["契约域"]
            ENT["Entity"] -->|PROJECTS_FROM| ENT
            API["Interface"] -->|USES_TYPE| ENT
            API -->|RETURNS| ERR["Error"]
            EVT["Event"]
        end

        subgraph behavior["行为域"]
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

    subgraph governance["治理域"]
        CON["Constraint"] -->|MEASURES| MET["Metric"]
        DEP["Dependency"]
    end

    subgraph access["访问控制域"]
        ROLE["Role"] -->|HAS_PERMISSION| PERM["Permission"]
    end

    subgraph delivery["环境与配置域"]
        PIPE["Pipeline"] -->|DEPLOYS_TO| ENV["Environment"]
        ENV -->|USES_CONFIG| CSET["Config Set"]
        CSET -->|OVERRIDES| CONF["Configuration"]
        SEC["Secret"]
    end

    %% 需求 → 实现
    US -->|ASSIGNED_TO| MOD
    US -->|IMPLEMENTED_BY| API
    US -->|IMPLEMENTED_BY| ORCH

    %% 行为 → 契约
    PROC -->|TRANSITIONS| ENT
    PROC -->|TRIGGERS| EVT
    ORCH -->|COMPOSES| API
    SUB -->|LISTENS_TO| EVT

    %% 契约/行为 → 代码
    API -.->|MAPPED_TO| CREF
    PROC -.->|MAPPED_TO| CREF

    %% 业务概念的映射（as）
    BC -->|AS| API & ENT & EVT & ERR
    BC -->|AS| ROLE & MOD

    %% → 访问控制
    REQ -->|ACTED_BY| ROLE
    API -->|AUTHORIZED_BY| ROLE

    %% → 治理
    module_boundary -->|DEPENDS_ON| DEP
    
    %% → 故障域
    INC -->|AFFECTS| ENT

    %% 交付
    PIPE -->|BUILDS| module_boundary
    PIPE -->|GATES_ON| CON
```

### 测试配对

| 被测制品 | 测试制品 | 验证目标 |
|---------|---------|---------|
| Requirement | Acceptance Test | 需求验收 |
| User Story | Scenario Test | 场景覆盖 |
| Module | Integration Test | 模块间交互 |
| Interface | Contract Test | 接口契约 |
| Process | Transition Test | 状态转换 |
| Constraint | Benchmark | 指标达标 |

---

## ID 规范

- **格式**：`{TYPE_PREFIX}-{NUMBER}`，序号为不限位数的正整数（如 `REQ-1`、`MOD-42`、`ENT-10086`）
- **不可复用**：ID 一旦分配永不回收，即使制品被废弃
- **引用表示**：在其他制品中通过完整 ID 字符串（如 `"MOD-10"`）引用

---

## TODO — 待扩展域

- [ ] **可观测域** — 生产系统的可观测性支撑（告警、监控面板、日志、链路追踪等），复杂度高，暂不定义具体制品
- [ ] **变更域** — 企业级系统的变更管理（变更请求、版本发布、回滚策略等），涉及风险管控和审批流程，复杂度高，暂不定义具体制品
