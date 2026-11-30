/**
 * The graph model and its layouts.
 *
 * The model is a plain simulation: nodes have a position and a velocity,
 * edges reference their endpoints.  The React layer renders the model
 * and pushes the positions into the DOM, so the simulation never goes
 * through React's render cycle.
 */

import type { Artifact, Edge } from '../types';

export interface SimNode {
  /** 节点类型键。 */
  id: string;
  /** 视图里的唯一键。 */
  key: string;
  label: string;
  prefix: string;
  domain: string;
  radius: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fx: number | null;
  fy: number | null;
  phase: string | null;
  lateral: boolean;
  artifact: Artifact;
}

export interface SimEdge {
  source: SimNode;
  target: SimNode;
  relation: string;
  bidirectional: boolean;
  mainline: boolean;
  origin: string;
  slot: number;
  siblings: number;
}

export interface GraphModel {
  nodes: SimNode[];
  edges: SimEdge[];
  /** 制品类型键 → 节点（多个副本时取第一个）。 */
  byId: Map<string, SimNode>;
  /** 唯一键 → 节点。 */
  byKey: Map<string, SimNode>;
  size: { width: number; height: number };
}

/** Force layout constants. */
const REPULSION = 52000;
const SPRING = 0.03;
const REST = 210;
const DAMP = 0.85;
const MAXV = 24;

/** Build the simulation model of the artifact graph. */
export function buildGraph(artifacts: Artifact[], edges: Edge[]): GraphModel {
  const nodes: SimNode[] = artifacts.map((artifact) => ({
    id: artifact.id,
    key: artifact.id,
    label: artifact.name,
    prefix: artifact.prefix,
    domain: artifact.domain,
    radius: 15 + Math.min(9, artifact.fields.length * 1.1),
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    fx: null,
    fy: null,
    phase: artifact.phase,
    lateral: artifact.lateral,
    artifact,
  }));

  const byId = new Map<string, SimNode>();
  const byKey = new Map<string, SimNode>();
  for (const node of nodes) {
    byKey.set(node.key, node);
    if (!byId.has(node.id)) byId.set(node.id, node);
  }

  const simEdges: SimEdge[] = [];
  for (const edge of edges) {
    const source = byId.get(edge.source);
    const target = byId.get(edge.target);
    if (!source || !target) continue;
    simEdges.push({
      source,
      target,
      relation: edge.relation,
      bidirectional: edge.bidirectional,
      mainline: edge.mainline,
      origin: edge.origin,
      slot: 0,
      siblings: 1,
    });
  }

  // Parallel edges between the same pair of nodes would overlap, so
  // they are spread apart.
  const pairs = new Map<string, number>();
  for (const edge of simEdges) {
    const key = pairKey(edge);
    pairs.set(key, (pairs.get(key) ?? 0) + 1);
  }
  const taken = new Map<string, number>();
  for (const edge of simEdges) {
    const key = pairKey(edge);
    const slot = taken.get(key) ?? 0;
    edge.slot = slot;
    edge.siblings = pairs.get(key) ?? 1;
    taken.set(key, slot + 1);
  }

  return { nodes, edges: simEdges, byId, byKey, size: { width: 0, height: 0 } };
}

function pairKey(edge: SimEdge): string {
  return edge.source.id < edge.target.id
    ? `${edge.source.id}|${edge.target.id}`
    : `${edge.target.id}|${edge.source.id}`;
}

/** Place the nodes on a circle — the starting point of the simulation. */
export function seedPositions(model: GraphModel, width: number, height: number): void {
  model.nodes.forEach((node, index) => {
    const angle = (index / Math.max(1, model.nodes.length)) * Math.PI * 2;
    const radius = Math.min(width, height) * 0.4;
    node.x = width / 2 + Math.cos(angle) * radius;
    node.y = height / 2 + Math.sin(angle) * radius;
    node.vx = 0;
    node.vy = 0;
    node.fx = null;
    node.fy = null;
  });
}

/** One step of the force simulation. */
export function stepForce(model: GraphModel, alpha: number, width: number, height: number): void {
  const { nodes, edges } = model;
  for (let i = 0; i < nodes.length; i += 1) {
    for (let j = i + 1; j < nodes.length; j += 1) {
      const first = nodes[i];
      const second = nodes[j];
      let dx = second.x - first.x;
      let dy = second.y - first.y;
      let squared = dx * dx + dy * dy;
      if (squared < 1) {
        dx = Math.random() - 0.5;
        dy = Math.random() - 0.5;
        squared = 1;
      }
      const distance = Math.sqrt(squared);
      const force = (REPULSION / squared) * alpha;
      const ux = dx / distance;
      const uy = dy / distance;
      first.vx -= ux * force;
      first.vy -= uy * force;
      second.vx += ux * force;
      second.vy += uy * force;
    }
  }

  for (const edge of edges) {
    const dx = edge.target.x - edge.source.x;
    const dy = edge.target.y - edge.source.y;
    const distance = Math.max(0.01, Math.sqrt(dx * dx + dy * dy));
    const force = (distance - REST) * SPRING * alpha;
    const ux = dx / distance;
    const uy = dy / distance;
    edge.source.vx += ux * force;
    edge.source.vy += uy * force;
    edge.target.vx -= ux * force;
    edge.target.vy -= uy * force;
  }

  for (const node of nodes) {
    node.vx += (width / 2 - node.x) * 0.006 * alpha;
    node.vy += (height / 2 - node.y) * 0.006 * alpha;
  }

  for (const node of nodes) {
    if (node.fx !== null && node.fy !== null) {
      node.x = node.fx;
      node.y = node.fy;
      node.vx = 0;
      node.vy = 0;
      continue;
    }
    node.vx *= DAMP;
    node.vy *= DAMP;
    node.vx = Math.max(-MAXV, Math.min(MAXV, node.vx));
    node.vy = Math.max(-MAXV, Math.min(MAXV, node.vy));
    node.x += node.vx;
    node.y += node.vy;
  }
}

/** Cluster the nodes by domain. */
export function layoutDomain(model: GraphModel, width: number, height: number): void {
  const groups = new Map<string, SimNode[]>();
  for (const node of model.nodes) {
    const list = groups.get(node.domain) ?? [];
    list.push(node);
    groups.set(node.domain, list);
  }
  const keys = [...groups.keys()];
  const centerX = width / 2;
  const centerY = height / 2;
  const ring = Math.min(width, height) * 0.33;
  keys.forEach((key, groupIndex) => {
    const angle = (groupIndex / keys.length) * Math.PI * 2 - Math.PI / 2;
    const groupX = centerX + Math.cos(angle) * ring;
    const groupY = centerY + Math.sin(angle) * ring;
    const list = groups.get(key) ?? [];
    const inner = Math.min(width, height) * 0.13;
    list.forEach((node, index) => {
      if (node.fx !== null) return;
      const nodeAngle = (index / Math.max(1, list.length)) * Math.PI * 2;
      node.x = groupX + Math.cos(nodeAngle) * inner;
      node.y = groupY + Math.sin(nodeAngle) * inner;
      node.vx = 0;
      node.vy = 0;
    });
  });
}

/** Place the nodes on a circle. */
export function layoutRadial(model: GraphModel, width: number, height: number): void {
  const centerX = width / 2;
  const centerY = height / 2;
  const ring = Math.min(width, height) * 0.38;
  const count = model.nodes.length;
  model.nodes.forEach((node, index) => {
    if (node.fx !== null) return;
    const angle = (index / Math.max(1, count)) * Math.PI * 2;
    node.x = centerX + Math.cos(angle) * ring;
    node.y = centerY + Math.sin(angle) * ring;
    node.vx = 0;
    node.vy = 0;
  });
}

/** The path of an edge in the schema view. */
export function edgeGeometry(edge: SimEdge): { d: string; mx: number; my: number } {
  const source = edge.source;
  const target = edge.target;
  if (source === target) {
    const radius = source.radius + 14;
    return {
      d:
        `M ${source.x - radius * 0.4} ${source.y - radius} ` +
        `C ${source.x - radius * 2.4} ${source.y - radius * 3.2}, ` +
        `${source.x + radius * 2.4} ${source.y - radius * 3.2}, ` +
        `${source.x + radius * 0.4} ${source.y - radius}`,
      mx: source.x,
      my: source.y - radius * 2.1,
    };
  }
  const dx = target.x - source.x;
  const dy = target.y - source.y;
  const distance = Math.max(0.01, Math.sqrt(dx * dx + dy * dy));
  const ux = dx / distance;
  const uy = dy / distance;
  const sx = source.x + ux * (source.radius + 1);
  const sy = source.y + uy * (source.radius + 1);
  const tx = target.x - ux * (target.radius + 7);
  const ty = target.y - uy * (target.radius + 7);
  const spread = edge.siblings > 1 ? edge.slot - (edge.siblings - 1) / 2 : 0;
  const curve = Math.min(52, distance * 0.11) * (1 + spread * 0.55);
  const cx = (sx + tx) / 2 - uy * curve;
  const cy = (sy + ty) / 2 + ux * curve;
  return { d: `M ${sx} ${sy} Q ${cx} ${cy} ${tx} ${ty}`, mx: cx, my: cy };
}

/** The path of an edge in the schema view. */
