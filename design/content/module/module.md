# Module — 模块制品

## 目标

定义系统的组织单元——按服务边界把制品分组。Module 类似文件夹：
它自己只声明身份（名字、类型、版本、负责人、状态），
“管哪些制品”“依赖谁”“对应哪些代码”全部由关系表达。

Module 也是**入口**：每个 User Story 恰好指派给一个模块，
由这个模块负责开发（`ASSIGNED_TO`）。

> **Module 是一个容器，不是一个普通节点。** 它把属于同一个服务边界的制品收在一起，
> 所以图上它画成一个框，而不是一个圆点。
> 归属关系统一用一条边 `CONTAINS` 表达——“这个制品属于这个模块”——
> 不再按制品类型分成 `EXPOSES` / `PUBLISHES` / `GOVERNED_BY` / `OWNS` / `MAPPED_TO` /
> `MANAGES` 等一堆同义反复的谓词。
> 归属只出现在边里：制品侧不声明 `module_id`，Module 侧也不维护反向列表。

---

## 为什么归属只用一条边

早先按制品类型分成了 EXPOSES / PUBLISHES / GOVERNED_BY / OWNS / MAPPED_TO / MANAGES
等一堆同义反复的谓词——同一个意思，换了个说法，图却没法读了。
现在归属只有一条 CONTAINS：这个制品属于这个模块。
