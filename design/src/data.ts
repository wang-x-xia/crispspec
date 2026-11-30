import raw from './generated/content.json';
import { buildDomainRelations } from './graph/domain-relations';
import { MAINLINE, mainlineEdgeKeys, owningPhase } from './mainline/plan';
import type {
  Artifact,
  ContentData,
  Doc,
  Domain,
  DomainRelation,
  Edge,
  Phase,
  Stats,
} from './types';

/** The compiled content — the single source the UI renders from. */
export const content = raw as unknown as ContentData;

export const domains: Domain[] = content.domains;

/** The development mainline — code, not configuration. See `mainline/plan.ts`. */
export const phases: Phase[] = MAINLINE;

/**
 * The mainline decides who owns an artifact: the first phase that
 * delivers it.  An artifact can be delivered by more than one phase —
 * a dictionary of business concepts is built while parsing the draft
 * and extended while decomposing it — but it belongs to the first.
 */
function withMainline(artifact: Artifact): Artifact {
  const keys = mainlineEdgeKeys();
  const phase = owningPhase(artifact.id);
  return {
    ...artifact,
    phase: phase ? phase.id : null,
    lateral: phase ? phase.lateral : false,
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
export const phaseById = new Map(phases.map((phase) => [phase.id, phase]));
export const docById = new Map(docs.map((doc) => [doc.id, doc]));

/** 域 → 该域里的制品。 */
export const artifactsByDomain = new Map<string, Artifact[]>();
for (const artifact of artifacts) {
  const list = artifactsByDomain.get(artifact.domain) ?? [];
  list.push(artifact);
  artifactsByDomain.set(artifact.domain, list);
}

/**
 * 域间关系——由制品级的关系边聚合而来。
 *
 * 关系边定义在制品之间；把两端制品各自的域拿出来，就得到域之间的关系。
 * 同一对域之间的同一种关系聚合成一条，边数记在 count 里。
 */
export const domainRelations: DomainRelation[] = buildDomainRelations(
  artifacts,
  edges,
  relationTypes,
);

/** 只看跨域的那些——域内的边不画进域关系图。 */
export const crossDomainRelations: DomainRelation[] = domainRelations.filter(
  (relation) => !relation.internal,
);

/** 每个域的关系：往外的、进来的、域内的。 */
export const domainRelationsByDomain = new Map<
  string,
  { outgoing: DomainRelation[]; incoming: DomainRelation[]; internal: DomainRelation[] }
>();
for (const domain of domains) {
  domainRelationsByDomain.set(domain.key, {
    outgoing: crossDomainRelations.filter((relation) => relation.from === domain.key),
    incoming: crossDomainRelations.filter((relation) => relation.to === domain.key),
    internal: domainRelations.filter((relation) => relation.internal && relation.from === domain.key),
  });
}

export const stats: Stats = {
  ...content.stats,
  phases: phases.length,
  lateralPhases: phases.filter((phase) => phase.lateral).length,
  handoffs: phases.reduce((total, phase) => total + phase.handoff.length, 0),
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
    requirement: '需求域',
    contract: '契约域',
    behavior: '行为域',
    code: '代码域',
    module: '组织单元',
    governance: '治理域',
    access: '访问控制域',
    delivery: '交付域',
    incident: '故障域',
    test: '验证域',
    meta: '元制品',
  };
  return labels[group] ?? group;
}
