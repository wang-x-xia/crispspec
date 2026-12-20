# AGENTS.md — 给 AI 协作者的工作说明

> 本项目处于**设计期**：仓库里没有实现代码，只有制品体系与展示它的前端。
> 改动前先读 [`README.md`](README.md) 与 [`design/content/concepts.md`](design/content/concepts.md)。

---

## 仓库结构

```
crispspec/
├── README.md          项目入口
├── AGENTS.md          本文
└── design/            图数据库的 schema + 它的交互式前端
    ├── schema/        节点、边与域关系的定义（YAML）
    ├── content/       说明文档——每个节点一份，每个域一份
    ├── scripts/       编译脚本（schema + 文档 → 前端数据）
    ├── tests/         体系一致性测试
    └── src/           前端应用（React + TypeScript + Vite）
        └── mainline/  开发主线——用代码表达
```

---

## 环境准备

```bash
cd design
npm install
```

---

## 代码检查

CI（`.github/workflows/design.yml`）执行以下三步，本地可用同样的命令验证：

```bash
cd design
npm run build     # 编译内容 + 类型检查 + 生产构建（编译内容时会校验体系一致性）
npm test          # 体系一致性测试
npm run lint      # ESLint
```

> **改完 schema 或设计文档，一定要跑 `npm run build`。**
> 它会重新编译 `schema/` + `content/`，并检查体系是否自洽——
> 改了关系却忘了改主线、链接指向不存在的文件，都会在这里报错。

---

## 五条约定

### 1. design 是一套图数据库的 schema

节点是制品的类型，边是它们之间的关系。
整个设计只有三样东西：

| | 是什么 | 放在哪 |
|---|---|---|
| **节点** | 一种制品的结构——字段、枚举、子结构、ID 规则 | `design/schema/nodes/` |
| **边** | 一种关系的定义——连的是谁、单向还是双向、边自己带什么 | `design/schema/edges.yaml` |
| **域关系** | 两个域之间在发生什么——描述性的，一条短关系 | `design/schema/domain-relations.yaml` |
| **来龙去脉** | 每种制品为什么存在、怎么用、经历过什么 | `design/content/` 每个节点一份文档 |

### 2. 结构化的 metadata 放在 YAML 里

节点需要哪些字段、边需要哪些字段、边是单向还是双向——
这些**结构化**的东西都在 `design/schema/` 下，按域分成若干个文件：

```
schema/
  system.yaml        meta + 跨节点复用的值类型
  domains.yaml       域
  nodes/*.yaml       节点类型——一个域一份
  edges.yaml         边类型
  domain-relations.yaml  域之间的关系（描述性，与制品关系各自独立声明）
```

**YAML 要精简、要能一眼读懂**：字段用行内写法，枚举用 `值: 含义` 的映射，
子结构用命名的字段列表。写完自己读一遍——读不顺就是写错了。

### 3. 说明文档只讲描述性的内容

每个节点一份 Markdown，讲它的来龙去脉：为什么存在、怎么用、经历过什么。

**不要把 metadata 罗列进去**——文档里不出现字段表、枚举表、关系表。
构建会检查：文档里还有 `## 字段定义` / `## 子结构定义` / `## 关联` 就直接失败。

**暂时也不写字段的写法与样例。** 字段怎么写、样例长什么样，
这些还在演进，先不进文档——文档只留散文。
将来要写样例的时候，标成 ` ```yaml instance `，
构建会核对样例里的字段名都在 schema 里，漂移了直接失败。

### 4. 主线用前端组件表达

开发主线（工作顺序）**不是配置文件**，是代码：

- `design/src/mainline/plan.ts` —— 阶段、任务、连接（三级）
- `design/src/mainline/Mainline.tsx` —— 把它画成分级流程图
- `design/src/graph/mainline-layout.ts` —— 流程图的布局与连线的走向

未来的自由度会比较高，配置文件的表达力不够用。
**但组件要保留可读性**——这是推荐，不是硬性要求。

主线分三级：**阶段**（一大块工作）→ **任务**（阶段里一个可交付的步骤）
→ **连接**（制品与制品之间真实存在的关系边，把两个任务连起来）。
连接有五种走法——推进、回流、横切、语义对齐、内部接线——
类别由它连接的两个任务在主线里的位置自动判定，不必手写。

### 5. 前端只用成熟组件，不自己造轮子

交互控件一律用 **Radix UI**（`@radix-ui/react-*`），
图标一律用 **`@radix-ui/react-icons`**，
图的布局与交互一律用 **d3**（`d3-force` / `d3-zoom` / `d3-drag`）。

| 要做什么 | 用什么 |
|---|---|
| 标签页 | `@radix-ui/react-tabs` |
| 分段筛选 | `@radix-ui/react-toggle-group` |
| 勾选框 | `@radix-ui/react-checkbox` |
| 开关 | `@radix-ui/react-switch` |
| 下拉选择 | `@radix-ui/react-select` |
| 提示气泡 | `@radix-ui/react-tooltip` |
| 图标 | `@radix-ui/react-icons` |
| 图的布局 | `d3-force` |
| 平移、缩放、拖拽 | `d3-zoom`、`d3-drag` |
| 组合类名 | `clsx` |

**不许拿 Unicode 字形当图标**（`◆` `⌕` `◐` `◑` 这类）——
它们跨平台字形不一致、不能跟随主题色、读屏软件也读不出来。
要图标就去 `@radix-ui/react-icons` 里挑。

**不自己写力导向，也不自己算缩放矩阵**——
`design/src/graph/layout.ts` 用 `d3-force`，
`design/src/components/GraphCanvas.tsx` 用 `d3-zoom` 与 `d3-drag`。

**`className` 用 `clsx` 组合**，不写模板字符串拼接：

```tsx
// 不要
className={`phase-row${selected ? ' active' : ''}`}
// 要
className={clsx('phase-row', selected && 'active')}
```


---

## 改动的规矩

### 加一种节点

1. 在 `design/schema/nodes/<domain>.yaml` 里登记它：
   类型键、名字、域、ID 前缀与模式、说明文档路径、用途、字段、枚举、子结构。
   跨域的容器（不属于任何域，如 Module）可以不写 `domain`，单独放一份文件。
2. 在 `design/schema/edges.yaml` 里声明它与别人的关系（如果它有）。
3. 在 `design/content/<domain>/<artifact>.md` 写说明文档——
   至少有 `## 目标`，讲清楚它为什么存在、怎么用（暂时不写样例）。
4. 在 `design/content/domains/<domain>.md` 里把它点一遍——
   域的说明文档必须提到域内的每一种制品（构建会查）。
5. 在 `design/src/mainline/plan.ts` 里把它放进某个任务的 `outputs`，
   需要在这一步消费的还要写进 `inputs`（既是输入又是产出 = 可以提前准备）；
   最后在 `CONNECTIONS` 里写清它与别人的关系边。
6. `npm run build`。

### 改关系

改 `design/schema/edges.yaml` 就行——
但要记得检查主线：每一条关系边都必须在 `src/mainline/plan.ts` 的 `CONNECTIONS` 里
出现一次，否则测试会报"关系边没有出现在主线的连接里"。

### 改域关系

域之间的关系与制品关系**各自独立声明**：
制品关系精确（关系名、基数、方向），域关系描述性（只说两个域之间在发生什么）。

改 `design/schema/domain-relations.yaml` 就行——写 `from`、`to`、`relation`。
`relation` 是一个短关系词，读作「起点域 -关系-> 终点域」（如「产品定义域 -定义-> 数据定义域」）。
不谈基数；也不从制品关系里聚合。

### 改主线

改 `design/src/mainline/plan.ts`——它就是一段普通的 TypeScript，
分**阶段 → 任务 → 连接**三级。改完跑 `npm test`：
主线与 schema 对不上，测试会告诉你。

### 改前端

- 视图组件在 `design/src/components/`
- 主线组件在 `design/src/mainline/`
- 域关系图在 `design/src/components/DomainView.tsx`，
  布局算法在 `design/src/graph/domain-layout.ts`——同样用 `d3-force`
- 布局算法（力导向、域聚类）在 `design/src/graph/layout.ts`——用 `d3-force`
- 主线流程图的布局在 `design/src/graph/mainline-layout.ts`——同样用 `d3-force`
- 路由在 `design/src/router.ts`
- 控件用 Radix UI，图标用 `@radix-ui/react-icons`（见「约定 5」）
- 数据是 `design/src/generated/content.json` 的类型化外壳（`design/src/data.ts`），
  **由构建脚本生成，不要手改**

---

## 约定

- **页面是生成物，不是手写文件。** 改了 schema 或说明文档后必须重新构建，
  `design/tests/` 里有测试锁定内容与源文件不漂移。
- **页面自包含**：不引用 CDN、不联网，构建产物可以直接双击打开。
- **中文优先**：界面文案、文档、注释都用中文；代码标识符用英文。
- **不引入实现期代码**：设计期不写 Python/后端代码，也不加实现期的流水线。
