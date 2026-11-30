/**
 * The graph of domains.
 *
 * The artifact graph answers "which artifact relates to which";
 * this one answers the same question one level up: "which domain
 * relates to which".  The nodes are the domains, the edges are the
 * artifact-level relations aggregated by the domain pair.
 *
 * The physics is d3-force — repulsion, springs and collision are not
 * written by hand.  The React layer renders the model and pushes the
 * positions into the DOM, so the simulation never goes through React's
 * render cycle.
 */

import {
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  forceX,
  forceY,
  type Simulation,
} from 'd3-force';

import { edgePath } from './geometry';
import type { Artifact, Domain, DomainRelation } from '../types';

/** A domain in the graph. */
export interface DomainSimNode {
  /** 域的键。 */
  id: string;
  label: string;
  color: string;
  /** 域内有多少种制品。 */
  count: number;
  radius: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fx: number | null;
  fy: number | null;
  domain: Domain;
}

/** A relation between two domains. */
export interface DomainSimEdge {
  source: DomainSimNode;
  target: DomainSimNode;
  relation: string;
  /** 这条关系牵出多少条制品级的边。 */
  count: number;
  mainline: boolean;
  slot: number;
  siblings: number;
}

export interface DomainGraphModel {
  nodes: DomainSimNode[];
  edges: DomainSimEdge[];
  /** 域的键 → 节点。 */
  byKey: Map<string, DomainSimNode>;
}

/** 力导向的参数。 */
const REST = 230; // 边的静止长度
const SPRING = 0.05; // 边的强度
const CHARGE = -2600; // 斥力
const DAMP = 0.85; // 速度衰减
const ALPHA_DECAY = 0.03;
const ALPHA_MIN = 0.005;

/** Build the simulation model of the domain graph. */
export function buildDomainGraph(
  domains: Domain[],
  relations: DomainRelation[],
  artifactsByDomain: Map<string, Artifact[]>,
): DomainGraphModel {
  const nodes: DomainSimNode[] = domains.map((domain) => {
    const count = artifactsByDomain.get(domain.key)?.length ?? 0;
    return {
      id: domain.key,
      label: domain.label,
      color: domain.color,
      count,
      radius: 24 + Math.min(14, count * 2),
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      fx: null,
      fy: null,
      domain,
    };
  });

  const byKey = new Map(nodes.map((node) => [node.id, node]));

  const edges: DomainSimEdge[] = [];
  for (const relation of relations) {
    const source = byKey.get(relation.from);
    const target = byKey.get(relation.to);
    if (!source || !target) continue;
    edges.push({
      source,
      target,
      relation: relation.relation,
      count: relation.count,
      mainline: relation.mainline,
      slot: 0,
      siblings: 1,
    });
  }

  // 同一对域之间的多条边会重叠——把它们分开。
  const pairs = new Map<string, number>();
  for (const edge of edges) {
    const key = pairKey(edge);
    pairs.set(key, (pairs.get(key) ?? 0) + 1);
  }
  const taken = new Map<string, number>();
  for (const edge of edges) {
    const key = pairKey(edge);
    const slot = taken.get(key) ?? 0;
    edge.slot = slot;
    edge.siblings = pairs.get(key) ?? 1;
    taken.set(key, slot + 1);
  }

  return { nodes, edges, byKey };
}

function pairKey(edge: DomainSimEdge): string {
  return edge.source.id < edge.target.id
    ? `${edge.source.id}|${edge.target.id}`
    : `${edge.target.id}|${edge.source.id}`;
}

/** Place the nodes on a circle — the starting point of the simulation. */
export function seedDomainPositions(model: DomainGraphModel, width: number, height: number): void {
  model.nodes.forEach((node, index) => {
    const angle = (index / Math.max(1, model.nodes.length)) * Math.PI * 2 - Math.PI / 2;
    const radius = Math.min(width, height) * 0.36;
    node.x = width / 2 + Math.cos(angle) * radius;
    node.y = height / 2 + Math.sin(angle) * radius;
    node.vx = 0;
    node.vy = 0;
    node.fx = null;
    node.fy = null;
  });
}

/** Create the simulation of the domain graph. */
export function createDomainSimulation(
  model: DomainGraphModel,
  width: number,
  height: number,
): Simulation<DomainSimNode, DomainSimEdge> {
  return forceSimulation<DomainSimNode>(model.nodes)
    .velocityDecay(DAMP)
    .alphaDecay(ALPHA_DECAY)
    .alphaMin(ALPHA_MIN)
    .force(
      'link',
      forceLink<DomainSimNode, DomainSimEdge>(model.edges)
        .id((node) => node.id)
        .distance(REST)
        .strength(SPRING),
    )
    .force('charge', forceManyBody<DomainSimNode>().strength(CHARGE))
    .force('collide', forceCollide<DomainSimNode>().radius((node) => node.radius + 24))
    .force('x', forceX<DomainSimNode>(width / 2).strength(0.02))
    .force('y', forceY<DomainSimNode>(height / 2).strength(0.02));
}

/** Re-aim the size-dependent forces after a resize. */
export function resizeDomainSimulation(
  simulation: Simulation<DomainSimNode, DomainSimEdge>,
  width: number,
  height: number,
): void {
  simulation
    .force('x', forceX<DomainSimNode>(width / 2).strength(0.02))
    .force('y', forceY<DomainSimNode>(height / 2).strength(0.02));
  simulation.alpha(Math.max(simulation.alpha(), 0.3)).restart();
}

/** The path of an edge in the domain graph. */
export function domainEdgeGeometry(edge: DomainSimEdge): { d: string; mx: number; my: number } {
  return edgePath(edge.source, edge.target, edge.slot, edge.siblings);
}
