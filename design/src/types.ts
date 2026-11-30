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
 * 关系边定义在制品之间；把两端制品各自的域拿出来，就得到域之间的关系。
 * 同一对域之间的同一种关系聚合成一条，边数记在 count 里。
 */
export interface DomainRelation {
  /** 关系名。 */
  relation: string;
  /** 起点域。 */
  from: string;
  /** 终点域。 */
  to: string;
  /** 跨了多少条制品级的边。 */
  count: number;
  /** 这条关系在说什么。 */
  meaning: string;
  /** 基数。 */
  cardinality: string;
  /** 这条关系牵出的制品对。 */
  pairs: { source: string; target: string }[];
  /** 是不是主线交接。 */
  mainline: boolean;
  /** 两端在同一个域里——这样的边不画进域关系图。 */
  internal: boolean;
}

export interface Field {
  name: string;
  type: string;
  constraint: string;
  description: string;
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
  columns: string[];
  rows: string[][];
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
  /** 主线归属——由 src/mainline/plan.ts 算出。 */
  phase: string | null;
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

export interface Handoff {
  relation: string;
  source: string;
  target: string;
}

export interface Phase {
  id: string;
  label: string;
  question: string;
  /** 这一阶段到底在干什么——职责边界的一句话说明。 */
  note: string;
  /** 这一步是否发生在某个模块内部。 */
  inModule: boolean;
  /** 这一步消费的东西。 */
  inputs: string[];
  /** 这一步交付的东西。 */
  outputs: string[];
  lateral: boolean;
  /** 交接：这一步与其它阶段之间的边。 */
  handoff: Handoff[];
  /** 接线：这一步内部的制品怎么互相咬合。 */
  wiring: Handoff[];
}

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
  artifacts: Artifact[];
  edges: Edge[];
  relationTypes: RelationType[];
  docs: Doc[];
  stats: ContentStats;
}

/** The statistics the UI shows — the compiled ones plus the mainline. */
export interface Stats extends ContentStats {
  /** 主线阶段数。 */
  phases: number;
  /** 横切阶段数。 */
  lateralPhases: number;
  /** 主线交接数。 */
  handoffs: number;
}
