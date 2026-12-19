# Transition Test — 状态转换测试

## 目标

验证 [Process](../interface/process.md) 的状态机行为——合法转换是否生效、守卫条件是否正确拦截、禁止路径是否被阻断。每个 Transition Test 聚焦一条状态转换（或一条禁止路径）。

---

## 状态转换要单独测

守卫条件、禁止路径这些边界，光靠端到端用例很难覆盖到。
Transition Test 一次只盯一条转换：合法转换、守卫拦截、禁止路径，各有用例。
