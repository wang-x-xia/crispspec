# CrispSpec Design — 图数据库 schema 与它的交互式前端

这个目录是 CrispSpec 的**全部工程**：

- `schema/` —— **图数据库的 schema**：节点类型（字段、枚举、子结构）与边类型（连的是谁、单向还是双向）。
- `content/` —— **说明文档**：每个节点一份，讲它的来龙去脉。
- `src/` —— **交互式前端**：把上面两样东西摊开给人看。

```bash
npm install       # 安装依赖
npm run dev       # 本地开发服务器（http://localhost:5173）
npm run build     # 编译内容 + 类型检查 + 生产构建（输出到 dist/）
npm run preview   # 预览生产构建
npm test          # 体系一致性测试
npm run lint      # ESLint
```

## 目录

| 路径 | 内容 |
|------|------|
| `schema/system.yaml` | 系统级定义：meta 与跨节点复用的值类型（Condition / Assertion / TypedField） |
| `schema/domains.yaml` | 域——关注点的横向切分 |
| `schema/nodes/*.yaml` | 节点类型——一个域一份文件（不属于任何域的制品单独一份） |
| `schema/edges.yaml` | 边类型——关系名、起点、终点、方向、基数、边自己的字段 |
| `schema/domain-relations.yaml` | 域之间的关系——描述性的，一条短关系讲两个域之间在发生什么 |
| `content/` | 说明文档——每个节点一份，外加每个域一份 |
| `src/mainline/` | **开发主线**——用代码表达，不是配置 |
| `scripts/` | 构建脚本：把 schema + 文档编译成前端消费的 JSON |
| `tests/` | 体系一致性测试 |
| `src/` | 前端应用（React + TypeScript + Vite） |
| `src/generated/content.json` | 编译产物（构建时生成，不入库） |

## 数据是怎么流动的

```
schema/**/*.yaml  ┐
                  ├─→ scripts/build-content.mjs ─→ src/generated/content.json ─→ src/ (React)
content/**/*.md   ┘
```

构建脚本校验 schema 自身的一致性，再解析文档里的「目标」，
把节点、边、文档一起编译出来。
**图、清单、详情面板都是从这些数据生成的**——没有第二份手写的数据。

## 三条规矩

1. **结构化的东西只写一遍。** 节点有哪些字段、边连的是谁、单向还是双向——
   全部在 `schema/` 里。说明文档里不出现字段表、枚举表、关系表。
   （构建会检查：文档里还有 `## 字段定义` / `## 子结构定义` / `## 关联` 就直接失败。）

2. **文档只讲来龙去脉。** 每份说明文档回答"这个节点为什么存在、怎么用、
   经历过什么"。文档里不出现字段表、枚举表、关系表，
   **暂时也不写字段的写法与样例**——那些还在演进。
   （将来要写样例时标成 ` ```yaml instance `，构建会核对样例里的字段名。）

3. **主线是代码，不是配置。** 开发主线写在 `src/mainline/plan.ts`，
   由 `src/mainline/Mainline.tsx` 画出来。配置文件的表达力不够用——
   主线怎么分组、怎么标注、怎么连，还在演进。

## 体系不变量

下面这些不一致会让 `npm run build` 直接失败：

- 每种节点都有说明文档、用途、字段和 ID 规则
- 每个域都有说明文档，且文档里点到域内的每一种制品
- `id` 字段的约束与节点的 ID 模式一致
- 每条边的两端都是已知节点；同一对节点之间只有一个关系名（归属 `CONTAINS` 除外）
- 每条域间关系都有短关系词，两端都是已知域，同一对域只声明一次
- 字段表里不出现指向其它节点的引用字段（关系是外置的）
- 每种节点恰好归属于一个主线任务（归给第一个产出它的任务）
- 每个主线输入都真的被某个任务产出，且不晚于消费它的任务
- 每条主线连接都是真实存在的关系边，且覆盖了体系里的每一条边
- 横切任务不产出新节点（产出 ⊆ 输入）
- 文档内部的相对链接都指向存在的文件

`npm test` 会再查一遍同样的事，并额外检查主线与 schema 是否对得上。

## 前端用的库

前端不自己造轮子：控件用成熟的无样式组件库，图标用图标集，图的布局与交互用 d3。

| 库 | 干什么 |
|---|---|
| `@radix-ui/react-tabs` | 顶栏的视图切换 |
| `@radix-ui/react-toggle-group` | 制品清单的域筛选 |
| `@radix-ui/react-checkbox` | 体系图侧栏的域/关系筛选 |
| `@radix-ui/react-switch` | 体系图侧栏的开关 |
| `@radix-ui/react-select` | 体系图侧栏的布局算法 |
| `@radix-ui/react-tooltip` | 图标按钮的说明 |
| `@radix-ui/react-icons` | 全部图标（**不用 Unicode 字形当图标**） |
| `d3-force` | 体系的力导向布局（`src/graph/layout.ts`）与主线的布局（`src/graph/mainline-layout.ts`） |
| `d3-zoom` / `d3-drag` | 体系图的平移、缩放、拖拽（`src/components/GraphCanvas.tsx`）；主线流程图的平移与缩放（`src/mainline/Mainline.tsx`） |
| `clsx` | 组合 `className` |
| `marked` | 构建时把 Markdown 渲染成 HTML |
| `mermaid` | 文档里的图 |

样式是手写的 CSS（`src/styles.css`），但控件的行为、键盘操作与可访问性交给 Radix。

## 前端的六个视图

| 视图 | 路由 | 内容 |
|------|------|------|
| 概览 | `#/` | 愿景、域模型、节点总览（带用途）、主线一览 |
| 体系图 | `#/graph` | 节点全景关系图，可筛选、可搜索、可聚焦 |
| 域关系 | `#/domains` | 域之间的关系图与关系表——独立声明的描述性关系 |
| 开发主线 | `#/mainline` | 分级流程图：阶段与任务两级，任务之间按真实的关系边连成一张网 |
| 制品 | `#/artifacts` | 节点清单 → 单品详情（字段 / 枚举 / 子结构 / 关系 / 全文） |
| 文档 | `#/docs` | 全部说明文档，带目录 |

## 加一种节点

1. 在 `schema/nodes/<domain>.yaml` 里登记它：
   类型键、名字、域、ID 前缀与模式、说明文档路径、用途、字段、枚举、子结构。
   跨域的容器（不属于任何域）可以不写 `domain`，单独放一份文件。
2. 在 `schema/edges.yaml` 里声明它与别人的关系（如果它有）。
3. 在 `content/<domain>/<artifact>.md` 写说明文档——
   至少有 `## 目标`，讲清楚它为什么存在、怎么用（暂时不写样例）。
4. 在 `content/domains/<domain>.md` 里把它点一遍——
   域的说明文档必须提到域内的每一种制品（构建会查）。
5. 在 `src/mainline/plan.ts` 里把它放进某个任务的 `outputs`，
   需要在这一步消费的还要写进 `inputs`（并写一句它在这里起什么作用）；
   再在 `CONNECTIONS` 里写清它与别人的关系边。
6. `npm run build` —— 不一致会在这里报错。

## 加一种关系

1. 在 `schema/edges.yaml` 里声明：关系名、`from` / `to`（或 `pairs`）、
   `direction`、`cardinality`、`meaning`。
2. 如果这条边自带数据（像 `AS` 那样带 `artifact_type` / `artifact_id`），
   在同一个条目里写 `fields:`。
3. `npm run build`。

## 加一种域间关系

域之间的关系与制品关系**各自独立声明**：制品关系精确（关系名、基数、方向），
域关系描述性（只用一个短关系词说两个域之间在发生什么）。

1. 在 `schema/domain-relations.yaml` 里写一条：
   `from`（起点域）、`to`（终点域）、`relation`（短关系词，如 `定义`）。
2. `npm run build` —— 两端不是已知域、两端在同一个域、同一对域重复声明，都会报错。

## 改主线

主线在 `src/mainline/plan.ts` 里——它就是一段普通的 TypeScript，分三级：

- **阶段**（`STAGES`）—— 一大块工作
- **任务**（阶段里的 `tasks`）—— 阶段里一个可交付的步骤，
  带 `inputs` / `outputs`（每一项都有一句角色说明）
- **连接**（`CONNECTIONS`）—— 制品与制品之间真实存在的关系边，
  它把两个任务连起来；类别由 `connectionKind` 自动判定

改完跑 `npm test`：主线与 schema 对不上，测试会告诉你。
流程图长什么样由 `src/graph/mainline-layout.ts` 决定。
