# Pipeline — 流水线制品

## 目标

定义交付流程——从代码提交到生产上线的完整阶段序列、质量关卡、触发条件。Pipeline 是环境与配置域的核心制品，它将 Module、Environment 和 Constraint 串联成可执行的交付链路。

---

## 流水线是模块与环境之间的桥

一条流水线把 Module 构建出来、部署到 Environment，
并受 Constraint 的质量关卡约束——底线不是写在文档里的，是卡在流水线上的。
