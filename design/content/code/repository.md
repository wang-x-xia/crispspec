# Repository — 代码仓库制品

## 目标

定义代码仓库——地址、默认分支、语言栈。Repository 是代码域的物理容器，回答"代码实际存在哪里"这个问题。

Module 与 Repository 之间是 **M:N** 映射：同一个 Module 的代码可能散布在多个 Repository 中（monorepo 拆分、微服务多仓），同一个 Repository 也可能包含多个 Module 的代码（monorepo）。这层映射由关系 `HOSTS` 表达，不落在字段里。

---

## 为什么模块与仓库是多对多

同一个模块的代码可能散布在多个仓库里（monorepo 拆分、微服务多仓），
同一个仓库也可能装着多个模块的代码（monorepo）。
所以这两者之间是 M:N 映射——它由边表达，不落在字段里。
