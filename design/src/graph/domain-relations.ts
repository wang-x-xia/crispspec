/**
 * The relations between domains.
 *
 * The relation edges are defined between artifacts.  Take the domain of
 * both ends and you get a relation between domains: the same relation
 * name, one pair of domains, and the number of artifact-level edges it
 * stands for.
 */

import type { Artifact, DomainRelation, Edge, RelationType } from '../types.ts';

/**
 * Aggregate the artifact-level edges into domain-level relations.
 *
 * @param artifacts     The artifacts the edges connect.
 * @param edges         The artifact-level edges.
 * @param relationTypes The relation types — they carry the meaning and
 *                       the cardinality of each relation.
 */
export function buildDomainRelations(
  artifacts: Artifact[],
  edges: Edge[],
  relationTypes: RelationType[],
): DomainRelation[] {
  const domainOf = new Map(artifacts.map((artifact) => [artifact.id, artifact.domain]));
  const meta = new Map(relationTypes.map((type) => [type.name, type]));
  const map = new Map<string, DomainRelation>();

  for (const edge of edges) {
    const from = domainOf.get(edge.source);
    const to = domainOf.get(edge.target);
    if (!from || !to) continue;
    const key = `${edge.relation}|${from}|${to}`;
    const existing = map.get(key);
    if (existing) {
      existing.count += 1;
      existing.pairs.push({ source: edge.source, target: edge.target });
      existing.mainline = existing.mainline || edge.mainline;
      continue;
    }
    const info = meta.get(edge.relation);
    map.set(key, {
      relation: edge.relation,
      from,
      to,
      count: 1,
      meaning: info?.meaning ?? '',
      cardinality: info?.cardinality ?? '',
      pairs: [{ source: edge.source, target: edge.target }],
      mainline: edge.mainline,
      internal: from === to,
    });
  }

  return [...map.values()].sort(
    (a, b) =>
      b.count - a.count ||
      a.relation.localeCompare(b.relation) ||
      a.from.localeCompare(b.from) ||
      a.to.localeCompare(b.to),
  );
}
