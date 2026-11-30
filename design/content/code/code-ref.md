# Code Ref — 代码引用制品

## 目标

定义制品到源码位置的追溯引用——仓库、文件路径、导出符号。Code Ref 把逻辑制品（[Entity](../contract/entity.md)、[Interface](../contract/interface.md)、[Process](../behavior/process.md) 等）锚定到物理代码上，是"结构化制品驱动代码"这条链路里唯一的物理落点。

每个 Code Ref 指向一个制品在一个仓库中的一个符号。因为 Module 与 Repository 是 M:N 映射，同一个制品可能在多个仓库中各有实现，此时为每个实现各建一条 Code Ref。

---

## 一条 Code Ref 指向一个符号

逻辑制品常常在多个仓库里各有实现——这时为每个实现各建一条 Code Ref。
追溯要精确到符号，否则"这个制品到底落在哪段代码上"永远说不清。
