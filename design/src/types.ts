/**
 * The shape of the compiled content.
 *
 * `scripts/build-content.mjs` writes this JSON from `schema/` (the graph
 * database schema) and the documents below `content/`.  Nothing here is
 * written by hand.
 *
 * The development mainline is *not* in here — it is code, in
 * `src/mainline/plan.ts`, and the frontend derives the rest from it.
 */

export interface Domain {
  key: string;
  label: string;
  question: string;
  color: string;
  /** 说明文档的 id——content/ 下的相对路径，去掉 .md。 */
  doc: string;
  /** 说明文档的文件路径。 */
  definitionFile: string;
  /** 说明文档里「目标」那一段。 */
  goal: string;
}

/**
 * 一条域间关系。
 *
 * 域关系是描述性的：只用一个短关系词说明两个域之间在发生什么，
 * 读作「起点域 -关系-> 终点域」，没有基数。精确的说法在制品级的关系边里。
 * 两者各自独立声明，域关系不从制品关系里聚合出来。
 */
export interface DomainRelation {
  /** 起点域。 */
  from: string;
  /** 终点域。 */
  to: string;
  /** 连接两个域的短关系词。 */
  relation: string;
}

export interface Field {
  name: string;
  type: string;
  constraint: string;
  /** 字段的说明。 */
  desc: string;
}

export interface EnumValue {
  value: string;
  meaning: string;
}

export interface EnumTable {
  name: string;
  values: EnumValue[];
}

export interface StructTable {
  name: string;
  /** 这个子结构是什么。 */
  desc: string;
  /** 子结构里的字段。 */
  fields: Field[];
}

export interface SharedType {
  name: string;
  desc: string;
  fields: Field[];
}

export interface OutgoingRelation {
  relation: string;
  target: string;
  origin: string;
  /** Is this edge one of the mainline hand-offs? */
  mainline: boolean;
}

export interface IncomingRelation {
  relation: string;
  source: string;
  origin: string;
  /** Is this edge one of the mainline hand-offs? */
  mainline: boolean;
}

export interface Artifact {
  id: string;
  name: string;
  prefix: string;
  idPattern: string;
  domain: string;
  domainLabel: string;
  definition: string;
  definitionFile: string;
  purpose: string;
  goal: string;
  fields: Field[];
  enums: EnumTable[];
  structs: StructTable[];
  outgoing: OutgoingRelation[];
  incoming: IncomingRelation[];
  /** 主线归属——产出它的那个任务（由 src/mainline/plan.ts 算出）。 */
  task: string | null;
  /** 归属的阶段。 */
  stage: string | null;
  /** 这件制品是不是属于横切关注点。 */
  lateral: boolean;
}

export interface Edge {
  source: string;
  target: string;
  relation: string;
  bidirectional: boolean;
  mainline: boolean;
  origin: string;
}

/**
 * 一件制品在某个任务里的角色。
 *
 * 主线不只说"这一步消费了 X、交付了 Y"——它还要说清楚
 * X 在这一步里起什么作用。角色是一句自由文本，写法不受约束。
 */
export interface ArtifactRef {
  /** 制品类型键。 */
  id: string;
  /** 它在这一步里起什么作用。 */
  role?: string;
}

/**
 * 任务——阶段里一个可交付的步骤。
 *
 * 任务是主线的第二级：阶段说"这一大块在干什么"，
 * 任务说"这一步具体在干什么"。
 */
export interface Task {
  id: string;
  label: string;
  question: string;
  /** 这一步到底在干什么——职责边界的一句话说明。 */
  note: string;
  /** 这一步是否发生在某个模块内部。 */
  inModule: boolean;
  /** 输入——这一步消费的东西，以及它们各自的作用。 */
  inputs: ArtifactRef[];
  /** 产出——这一步交付的东西，以及它们各自的作用。 */
  outputs: ArtifactRef[];
}

/**
 * 阶段——一组任务构成的一段工作。
 *
 * 阶段是主线的第一级。横切阶段不推进主线，它贯穿全程。
 */
export interface Stage {
  id: string;
  label: string;
  question: string;
  /** 这一阶段到底在干什么——职责边界的一句话说明。 */
  note: string;
  /** 横切阶段：贯穿全程，不推进主线。 */
  lateral: boolean;
  tasks: Task[];
}

/**
 * 一条连接——制品与制品之间真实存在的关系边。
 *
 * 连接是主线的第三级：它把两个任务连起来。
 * 每一条连接都必须是 `schema/edges.yaml` 里真实存在的关系边。
 */
export interface Connection {
  /** 关系名。 */
  relation: string;
  /** 起点制品。 */
  source: string;
  /** 终点制品。 */
  target: string;
  /** 这条连接在说什么。 */
  note?: string;
}

/**
 * 连接的类别——它把工作往哪儿带。
 *
 * - `flow`     往前推进：下一步消费这一步的产出
 * - `feedback` 回头补：后面的工作回头改前面的东西
 * - `semantic` 语义对齐：业务概念映射到内部制品
 * - `lateral`  横切：与贯穿全程的关注点相连
 * - `wiring`   内部接线：两端都在同一个任务里
 */
export type ConnectionKind = 'flow' | 'feedback' | 'semantic' | 'lateral' | 'wiring';

export interface RelationType {
  name: string;
  count: number;
  /** 这条边在说什么。 */
  meaning: string;
  /** 基数，写成 "1 : N" 这样的可读形式。 */
  cardinality: string;
  /** 边的整体方向：one-way / two-way。 */
  direction: string;
  /** 边自己带的字段。 */
  fields: Field[];
}

export interface DocHeading {
  level: number;
  text: string;
  slug: string;
}

export interface MermaidDiagram {
  id: string;
  code: string;
}

export interface Doc {
  id: string;
  title: string;
  group: string;
  file: string;
  html: string;
  headings: DocHeading[];
  mermaid: MermaidDiagram[];
}

export interface ContentStats {
  artifacts: number;
  edges: number;
  relations: number;
  domains: number;
  docs: number;
  fields: number;
  types: number;
}

export interface ContentData {
  meta: Record<string, unknown> & { updated?: string; phase?: string };
  types: SharedType[];
  domains: Domain[];
  domainRelations: DomainRelation[];
  artifacts: Artifact[];
  edges: Edge[];
  relationTypes: RelationType[];
  docs: Doc[];
  stats: ContentStats;
}

/** The statistics the UI shows — the compiled ones plus the mainline. */
export interface Stats extends ContentStats {
  /** 阶段数。 */
  stages: number;
  /** 任务数。 */
  tasks: number;
  /** 横切任务数。 */
  lateralTasks: number;
  /** 连接数。 */
  connections: number;
}
