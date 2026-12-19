# 访问控制域 — RBAC 子系统

## 目标

访问控制域回答"**谁能访问什么**"——它把执行主体（Role）和授权条目（Permission）
单独划成一个域，与"性能口径 / 第三方依赖"这类关注点分开。

这个域回答的是**授权**问题，不是**能力**问题：
性能定义域说"怎么度量"，权限说"谁被允许做什么"，
两者是不同维度的关注点，混在一起就说不清谁在管什么。

## 设计原则

本子系统遵循 NIST RBAC 模型（含角色继承），为主体系提供"谁可以做什么"的结构化定义。

1. **RBAC1（层级模型）**：Role 之间可以单继承，子角色自动获得父角色的全部 Permission。
2. **Permission = Action × Resource**：每条 Permission 精确到一个动作（INVOKE / READ / WRITE / DELETE）
   在一个资源（Interface / Entity）上的效果（ALLOW / DENY）。
3. **显式否定优先**：同一 Role 对同一资源同时存在 ALLOW 和 DENY 时，DENY 优先。
4. **引用主体系节点**：Permission 的受控资源就是主体系里的 Interface / Entity，
   不另建资源目录。

## 边界

本域只有两件东西：

- **Role**——参与者角色：身份条件、权限集合、继承关系。
- **Permission**——授权条目：动作 × 资源 × 效果。

它**不管**资源的形状（数据定义域）、资源被怎么调用（接口定义域）、
系统怎么度量性能（性能定义域）。

需求与用户故事里的"执行主体"落到 Role 上，
接口与密钥的访问控制也落到 Role / Permission 上——
主体系不再各自维护一份内联的权限枚举。

## 域内制品

- [Role](../access/role.md)——参与者角色：身份条件、权限集合、继承关系。
- [Permission](../access/permission.md)——授权条目：动作 × 资源 × 效果。

这些关系的起点、终点与方向声明在
[`schema/edges.yaml`](../../schema/edges.yaml) 里；节点的字段在
[`schema/nodes/access.yaml`](../../schema/nodes/access.yaml)。

## 与其它域的关系

访问控制域是**横切**的：它不推进主线任何一步，只是一直在场。
产品定义域与用户故事指向它，说明"谁来执行"；
接口定义域的接口指向它，说明"谁能调用"；
部署域的密钥指向它，说明"谁能取用敏感信息"；
它自己再把权限落到接口定义域的接口与数据定义域的实体上。

> 域与域之间的完整关系见[域关系图](#/domains)。

## 相关

- [`schema/nodes/access.yaml`](../../schema/nodes/access.yaml)——本域的节点定义。
