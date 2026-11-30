# Benchmark — 基准测试

## 目标

验证 [Constraint](../governance/constraint.md) 中定义的量化指标是否达标——在指定负载和环境下测量实际值并与阈值比较。Benchmark 与 Constraint 一一对应：Constraint 说"不得超过 300ms"，Benchmark 就是那个拿着秒表去量的测试。

---

## 约束要有人拿秒表

Constraint 说"不得超过 300ms"，Benchmark 就是那个拿着秒表去量的测试。
它复述约束的运算符与阈值（两者必须一致），并说清在什么负载、什么环境里量。
