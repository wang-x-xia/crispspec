# 访问控制域 — RBAC 子系统

## 目标

访问控制域回答"**谁能访问什么**"——它把执行主体（Role）和授权条目（Permission）
从治理域中拆了出来，与"性能底线 / 第三方依赖"这类约束与依赖的节点分开。

- **域内节点**：[Role](role.md)、[Permission](permission.md)
- **不归本域**：Constraint / Metric / Dependency（治理域）——约束"必须做到什么"，
  与"谁被允许做什么"是两件事

## 设计原则

本子系统遵循 NIST RBAC 模型（含角色继承），为主体系提供"谁可以做什么"的结构化定义。

1. **RBAC1（层级模型）**：Role 之间可以单继承，子角色自动获得父角色的全部 Permission（关系 `INHERITS_FROM`）。
2. **Permission = Action × Resource**：每条 Permission 精确到一个动作（INVOKE / READ / WRITE / DELETE）在一个资源（Interface / Entity）上的效果（ALLOW / DENY）。
3. **显式否定优先**：同一 Role 对同一资源同时存在 ALLOW 和 DENY 时，DENY 优先。
4. **引用主体系节点**：Permission 的受控资源就是主体系里的 Interface / Entity（关系 `ON_RESOURCE`），不另建资源目录。

这些关系的起点、终点与方向声明在
[`schema/edges.yaml`](../../schema/edges.yaml) 里；节点的字段在
[`schema/nodes/access.yaml`](../../schema/nodes/access.yaml)。

---

## 关系图

```mermaid
graph LR
    ROLE["Role"] -->|HAS_PERMISSION| PERM["Permission"]
    ROLE -->|INHERITS_FROM| ROLE
    ROLE -->|IDENTIFIED_BY| ENT["Entity (主体系)"]
    PERM -->|ON_RESOURCE| RES["Interface / Entity (主体系)"]
```

---

## 与主体系的接口

| 主体系节点 | 关系 | 说明 |
|-----------|---------|------|
| [Requirement](../requirement/requirement.md) | `Requirement -[ACTED_BY]-> Role` | 需求的执行角色 |
| [User Story](../requirement/user-story.md) | `User Story -[ACTED_BY]-> Role` | 用户故事的执行角色 |
| [Interface](../contract/interface.md) | `Interface -[AUTHORIZED_BY]-> Role` | 接口的授权角色 |
| [Secret](../delivery/secret.md) | `Secret -[AUTHORIZED_BY]-> Permission` | 敏感信息的访问控制 |
| [Entity](../contract/entity.md) | `Role -[IDENTIFIED_BY]-> Entity` | 角色身份实体 |
| [Interface](../contract/interface.md) | `Permission -[ON_RESOURCE]-> Interface` | 受控接口 |
