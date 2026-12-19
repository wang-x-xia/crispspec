# Orchestration — 编排制品

## 目标

定义跨模块的 Interface 编排——多个模块的接口按什么顺序调用、失败时如何补偿回滚。Orchestration 是 Interface 的高阶组合器，适用于分布式事务、多步业务流程等需要跨服务协调的场景。

与 [Process](process.md) 的分工：Process 管"单个实体的状态怎么变"，Orchestration 管"多个 Interface 怎么编排"。

---

## 与 Process 的分工

Process 管"单个实体的状态怎么变"，Orchestration 管"多个接口怎么编排"。
两者都是行为，但一个在模块内部、一个跨模块。

编排的难处不在顺序，在失败：前一步成了后一步败了怎么办？
所以编排必须说清补偿策略——是逆序补偿，还是前向重试。
