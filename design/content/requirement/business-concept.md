# Business Concept — 业务概念

## 目标

定义业务概念，以及它与内部技术制品的**对应关系**——一个业务概念被映射为哪些内部制品。

业务概念是项目的**字典**：Draft 与需求里提到的每一个概念都在这里定名，
让同一个词在内部沟通中只有一种解释。

---

## 字段定义

| 字段 | 类型 | 约束 | 说明 |
|------|------|------|------|
| `id` | string | `BC-\d+` | 唯一标识符 |
| `name` | string | ≤ 80 字符 | **描述性** — 简短标题 |
| `description` | string | 自由文本 | **描述性** — 一句话说明这个业务概念 |
| `defined` | boolean | — | 是否已完成消歧（未完成的概念可以被引用，但不可被映射） |

> **映射不在字段里。** “这个业务概念被映射为哪些内部制品”是关系，不是字段——
> 它统一写在下面的 `## 关联` 表里（边类型 `AS`）。
> 下面几节讲的是这条关系**怎么设计**，不是它存在哪张表。

---

## 一、基于 SDS 实际制品的映射

根据 SDS 制品体系的实际设计，映射应直接对应到现有制品：

**SDS 现有制品**：
- **访问控制域**：Role, Permission
- **治理域**：Constraint, Dependency
- **契约域**：Entity, Interface, Event, Error
- **行为域**：Process, Orchestration, Reaction, Schedule
- **组织单元**：Module

---

## 二、映射关系：`AS`

业务概念只有一种映射关系：**`AS`**——它被映射为哪些内部制品。

```yaml
# 关系的形态（不是字段表的一部分）
AS:
  - {artifact_type: ENTITY, artifact_id: "ENT-3"}
  - {artifact_type: INTERFACE, artifact_id: "API-20"}
  - {artifact_type: ROLE, artifact_id: "ROLE-1"}
```

三个要点：

1. **是一个列表，不是七个固定槽位。** 一个业务概念可以同时被多个内部制品实现——
   "退款单"可能既是 Entity，也对应 Interface，还对应一个 Role。
2. **`artifact_type` 决定它落在哪个技术制品上。** 取值是
   `ROLE` / `MODULE` / `ENTITY` / `INTERFACE` / `ORCHESTRATION` / `REACTION` /
   `SCHEDULE` / `EVENT` / `ERROR`，以及四种非制品类型的落点
   （`ENTITY_FIELD` / `STATE_CHANGE` / `INTERFACE_RESPONSE` / `SIDE_EFFECT`）。
3. **映射不表达时间。** `as` 只说“它被映射成了什么”，不说“谁先存在”。
   业务概念可以早在需求之前就定义好；也可以在需要时才建。

> 早期版本把映射拆成 `as_actor` / `as_object` / `as_action` / `as_event` /
> `as_attribute` / `as_result` / `as_error` 七个语义位置，每个位置只能填一个目标。
> 但“语义位置”并不是制品体系的区分维度——同一个概念同时是 actor 和 object
> 并不矛盾，拆成七个槽位反而限制了能表达的东西，还让“同一个概念只能有一个目标”
> 这个约束凭空出现。合并成 `as` 之后，位置只是目标制品的属性。

---

## 三、解析 Draft：用业务概念把 Draft 读成需求

### 3.1 为什么要"解析"一遍

原始输入里塞满了**自认为的信息**——写的人以为大家都知道的背景知识。
对软件产品而言，这些必须被写明：同一个词只能有一种解释。

Draft 写的是"能解析 JSON"。直接拿它去做需求，等于把一堆猜测留给了实现者。
解析 Draft 分三步：

1. **梳理概念**：JSON 是不是一个业务概念？它指代某个具体规范，还是只是某种共识？
2. **补上行为**：解析本身是什么？形态是一个命令行工具，那么"解析"就是一个业务概念——
   通过命令行交互，把文本输入转成文本输出。
3. **扩展出需求**：把"字符串""解析"成"JSON"。
   如果认为"解析"在这里不合适，就换成把"字符串"用"命令行工具""转换"成"JSON"。

### 3.2 字典长什么样

业务概念给**每一个被提及的概念**下定义：

| 业务概念 | 一句话定义 | 在需求里扮演什么 |
|----------|-----------|------------------|
| JSON | 团队约定的某种共识（不是某个具体规范） | 被解析的目标 |
| 字符串 | 待解析的文本输入 | 源 |
| 解析 | 通过命令行交互，把文本输入转成文本输出 | 动作 |

需求于是变成一句没有歧义的话：**把"字符串""解析"成"JSON"**。
每个词都能在字典里查到它的定义——需求不再依赖读者的背景知识。

### 3.3 字典会被改写

自然语言不可能一次消尽歧义：解析 Draft 的过程中，可能发现某个业务概念定得不对，
于是**回头修改它**（新增、拆分、合并、改定义）。
字典是活的——它的目标是让每个词只有一种解释，而不是让每个词从此不变。

---

## 四、业务概念层设计

### 4.1 为什么需要业务概念层？

**现实问题**：业务概念与技术概念的不对齐

```
业务概念                    技术概念
VIP会员        →?→    User.role_type IN ('GOLD', 'DIAMOND')
退款单         →?→    Refund 实体 + RefundLineItem 实体
退款SLA        →?→    Refund.expected_completion_time
```

**不对齐的原因**：
1. 一对多：一个业务"订单"可能拆分为多个技术实体
2. 多对一：业务"用户"和"会员"在技术上可能是同一个表
3. 语义漂移：技术重构时，Entity 名称变了，但业务概念不变

### 4.2 业务概念层的设计

```yaml
# BusinessConcept 制品 Schema
id: "BC-\d+"
name: string
description: string         # 一句话说明
defined: boolean             # 是否已定义

# 映射到哪些内部制品（可多个，可为空）
as:
  - artifact_type: ENTITY | MODULE | INTERFACE | ORCHESTRATION | REACTION
    | SCHEDULE | EVENT | ERROR | ENTITY_FIELD | STATE_CHANGE
    | INTERFACE_RESPONSE | SIDE_EFFECT
```

### 4.3 渐进式引用策略

| 阶段 | 引用类型 | 示例 |
|------|---------|------|
| **Draft** | 无引用 | "VIP用户可以优先退款" |
| **Structured Draft** | 软引用（自然语言标识） | "Given [actor:VIP会员] When [action:发起退款]" |
| **Requirement** | 强引用（typed ID） | `concept_ids: ["BC-001", "BC-004"]` |
| **User Story** | 强引用 | `when: "API-20"` |

---

## 五、映射的设计约束

> 这一节是**设计约束**，不是实现计划。具体的存储与接口形态属于实现期，
> 等制品体系定稿后再定。

### 5.1 允许的映射目标

业务概念可映射到的制品类型由制品登记表声明（`design/data/artifacts.yaml`
的 `mapping_targets`），当前为：

| 目标制品 | 类型键 | 含义 |
|----------|--------|------|
| Role | `role` | 这个概念是一个参与者的身份 |
| Module | `module` | 这个概念归属某个组织单元 |
| Entity | `entity` | 这个概念有独立的数据结构 |
| Interface | `interface` | 这个概念对外暴露为接口 |
| Orchestration | `orchestration` | 这个概念由跨模块流程实现 |
| Reaction | `reaction` | 这个概念由事件反应实现 |
| Schedule | `schedule` | 这个概念由定时任务实现 |
| Event | `event` | 这个概念是一个领域事件 |
| Error | `error` | 这个概念对应一类错误 |

### 5.2 约束

1. **映射是一个列表，不是固定槽位。** 一个业务概念可以同时被多个内部制品实现。
2. **映射只说"被映射成了什么"，不说"谁先存在"。** 映射不表达时间顺序。
3. **映射目标必须真实存在。** 映射到的制品必须在制品库中存在——
   这是跨制品引用校验层的职责（实现期）。
4. **同一个目标不可重复映射。** 同一对（类型, ID）只能出现一次。
5. **映射是业务概念唯一的结构化落点。** 它没有第二处需要填写"这个概念对应哪个技术制品"。

### 5.3 校验规则（待实现期落地）

| 规则 | 现状 |
|------|------|
| 映射目标的类型在允许集合内 | ✅ 已在制品登记表中声明 |
| 映射目标的 ID 格式合法（`{PREFIX}-\d+`） | ⏸ 待实现 |
| 映射目标指向的制品存在 | ⏸ 待实现（需要跨制品引用校验层） |
| 同一目标不重复 | ⏸ 待实现 |
| 映射可以为空 | ✅ 设计如此——业务概念可以先定义，映射后补 |

---

## 关联

| 方向 | 边类型 | 目标制品 |
|------|--------|---------|
| ← 入 | `DESCRIBED_BY` | [Requirement](../requirement/requirement.md)（多个） |
| 出 → | `AS` | [Role](../access/role.md) / [Module](../module/module.md) / [Entity](../contract/entity.md) / [Interface](../contract/interface.md) / [Orchestration](../behavior/orchestration.md) / [Reaction](../behavior/reaction.md) / [Schedule](../behavior/schedule.md) / [Event](../contract/event.md) / [Error](../contract/error.md) |

> `AS` 是**多对多**的：一个业务概念可以同时映射到多个制品，
> 多个业务概念也可以映射到同一个制品。登记表 `mapping_targets` 里声明的
> 就是这张表的目标集合，两者必须一致（构建时会核对）。



