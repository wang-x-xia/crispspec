import raw from './generated/content.json';
import { MAINLINE, mainlineEdgeKeys, owningPhase } from './mainline/plan';
import type { Artifact, ContentData, Doc, Domain, Edge, Phase, Stats } from './types';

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

/** Domain of a document — the folder it lives in. */
export function docGroupLabel(group: string): string {
  const labels: Record<string, string> = {
    overview: '总览',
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
