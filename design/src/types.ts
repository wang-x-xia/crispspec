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
  domainRelations: DomainRelation[];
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
