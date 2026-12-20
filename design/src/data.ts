import raw from './generated/content.json';
import { CONNECTIONS, STAGES, TASKS, mainlineEdgeKeys, owningTask, stageOf } from './mainline/plan';
import type {
  Artifact,
  Connection,
  ContentData,
  Doc,
  Domain,
  DomainRelation,
  Edge,
  Stage,
  Stats,
  Task,
} from './types';

/** The compiled content — the single source the UI renders from. */
export const content = raw as unknown as ContentData;

export const domains: Domain[] = content.domains;

/** The development mainline — code, not configuration. See `mainline/plan.ts`. */
export const stages: Stage[] = STAGES;
export const tasks: Task[] = TASKS;
/** The net — every relation between artifacts, and so every way work moves. */
export const connections: Connection[] = CONNECTIONS;

/**
 * The mainline decides who owns an artifact: the first task that
 * delivers it.  An artifact can be delivered by more than one task —
 * a dictionary of business concepts is built while parsing the draft
 * and extended while decomposing it — but it belongs to the first.
 */
function withMainline(artifact: Artifact): Artifact {
  const keys = mainlineEdgeKeys();
  const task = owningTask(artifact.id);
  const stage = task ? stageOf(task.id) : undefined;
  return {
    ...artifact,
    task: task ? task.id : null,
    stage: stage ? stage.id : null,
    lateral: stage ? stage.lateral : false,
    outgoing: artifact.outgoing.map((relation) => ({
      ...relation,
      mainline: keys.has(`${artifact.id}|${relation.target}|${relation.relation}`),
    })),
    incoming: artifact.incoming.map((relation) => ({
      ...relation,
      mainline: keys.has(`${relation.source}|${artifact.id}|${relation.relation}`),
    })),
  };
}

export const artifacts: Artifact[] = content.artifacts.map(withMainline);

export const edges: Edge[] = content.edges.map((edge) => ({
  ...edge,
  mainline: mainlineEdgeKeys().has(`${edge.source}|${edge.target}|${edge.relation}`),
}));

export const relationTypes = content.relationTypes;

export const docs: Doc[] = content.docs;

export const artifactById = new Map(artifacts.map((artifact) => [artifact.id, artifact]));
export const domainByKey = new Map(domains.map((domain) => [domain.key, domain]));
export const taskById = new Map(tasks.map((task) => [task.id, task]));
export const stageById = new Map(stages.map((stage) => [stage.id, stage]));
export const docById = new Map(docs.map((doc) => [doc.id, doc]));

/** 域 → 该域里的制品。 */
export const artifactsByDomain = new Map<string, Artifact[]>();
for (const artifact of artifacts) {
  const list = artifactsByDomain.get(artifact.domain) ?? [];
  list.push(artifact);
  artifactsByDomain.set(artifact.domain, list);
}

/**
 * 域间关系——独立声明的描述性关系。
 *
 * 它们不从制品级的关系边聚合而来：精确的说法在 edges.yaml 里，
 * 这里只用一个短关系词说两个域之间在发生什么。
 */
export const domainRelations: DomainRelation[] = content.domainRelations;

/** 每个域的关系：往外的、进来的。 */
export const domainRelationsByDomain = new Map<
  string,
  { outgoing: DomainRelation[]; incoming: DomainRelation[] }
>();
for (const domain of domains) {
  domainRelationsByDomain.set(domain.key, {
    outgoing: domainRelations.filter((relation) => relation.from === domain.key),
    incoming: domainRelations.filter((relation) => relation.to === domain.key),
  });
}

export const stats: Stats = {
  ...content.stats,
  stages: stages.length,
  tasks: tasks.length,
  lateralTasks: tasks.filter((task) => stageOf(task.id)?.lateral).length,
  connections: connections.length,
};

/** The colour of a domain. */
export function domainColor(domainKey: string): string {
  return domainByKey.get(domainKey)?.color ?? '#64748b';
}

/** The documents that are not artifact definitions, grouped for the index. */
export function isArtifactDoc(doc: Doc): boolean {
  return artifacts.some((artifact) => artifact.definition === doc.id);
}

/** The documents that explain one domain. */
export function isDomainDoc(doc: Doc): boolean {
  return domains.some((domain) => domain.doc === doc.id);
}

/** Domain of a document — the folder it lives in. */
export function docGroupLabel(group: string): string {
  const labels: Record<string, string> = {
    overview: '总览',
    domains: '域',
    requirement: '产品定义域',
    data: '数据定义域',
    interface: '接口定义域',
    interaction: '交互定义域',
    artifact: '产物域',
    code: '代码域',
    module: 'Module',
    integration: '集成域',
    delivery: '部署域',
    performance: '性能定义域',
    dependency: '依赖域',
    operation: '运营域',
    access: '访问控制域',
    incident: '故障域',
    test: '测试域',
  };
  return labels[group] ?? group;
}
