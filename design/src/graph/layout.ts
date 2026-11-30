/**
 * The graph model and its layouts.
 *
 * The model is a plain simulation: nodes have a position and a velocity,
 * edges reference their endpoints.  The React layer renders the model
 * and pushes the positions into the DOM, so the simulation never goes
 * through React's render cycle.
 *
 * The physics is d3-force — repulsion, springs and collision are not
 * written by hand here.  The two deterministic layouts (clustered by
 * domain, arranged in a circle) are expressed as target positions that
 * a force pulls the nodes towards, so switching layouts is an animated
 * transition rather than a jump.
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

import type { Artifact, Edge } from '../types';

/** How the nodes are arranged. */
export type LayoutMode = 'force' | 'domain' | 'radial';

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

/** 力导向的参数。 */
const REST = 210; // 边的静止长度
const SPRING = 0.06; // 边的强度（d3 按两端度数分摊，故比"全给两端"小）
const CHARGE = -1500; // 斥力——d3 的 manyBody 是 1/d 律
const DAMP = 0.85; // 速度衰减：每步保留 85%
const ALPHA_DECAY = 0.03;
const ALPHA_MIN = 0.005;
/** 确定型布局把节点拉向目标位置的力度。 */

/** 目标位置（域聚类与同心圆）。 */
type Point = { x: number; y: number };

/**
 * A force that pulls every node towards a fixed target.
 *
 * The two deterministic layouts are not physics — they are a drawing.
 * So the nodes travel straight to their places instead of oscillating
 * around them, and switching layouts reads as a transition.
 */
function pullForce(model: GraphModel, targets: Map<string, Point>) {
  return (alpha: number) => {
    for (const node of model.nodes) {
      if (node.fx !== null || node.fy !== null) continue; // 用户拖过的节点留在原处
      const target = targets.get(node.id);
      if (!target) continue;
      node.x += (target.x - node.x) * alpha * 0.8;
      node.y += (target.y - node.y) * alpha * 0.8;
      node.vx = 0;
      node.vy = 0;
    }
  };
}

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

/** Where each node goes when the graph is clustered by domain. */
export function domainTargets(model: GraphModel, width: number, height: number): Map<string, Point> {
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
  const inner = Math.min(width, height) * 0.13;
  const targets = new Map<string, Point>();
  keys.forEach((key, groupIndex) => {
    const angle = (groupIndex / keys.length) * Math.PI * 2 - Math.PI / 2;
    const groupX = centerX + Math.cos(angle) * ring;
    const groupY = centerY + Math.sin(angle) * ring;
    const list = groups.get(key) ?? [];
    list.forEach((node, index) => {
      const nodeAngle = (index / Math.max(1, list.length)) * Math.PI * 2;
      targets.set(node.id, {
        x: groupX + Math.cos(nodeAngle) * inner,
        y: groupY + Math.sin(nodeAngle) * inner,
      });
    });
  });
  return targets;
}

/** Where each node goes when the graph is arranged in a circle. */
export function radialTargets(model: GraphModel, width: number, height: number): Map<string, Point> {
  const centerX = width / 2;
  const centerY = height / 2;
  const ring = Math.min(width, height) * 0.38;
  const count = model.nodes.length;
  const targets = new Map<string, Point>();
  model.nodes.forEach((node, index) => {
    const angle = (index / Math.max(1, count)) * Math.PI * 2;
    targets.set(node.id, {
      x: centerX + Math.cos(angle) * ring,
      y: centerY + Math.sin(angle) * ring,
    });
  });
  return targets;
}

/**
 * Create the simulation for one layout.
 *
 * The force-directed layout is d3-force proper.  The two deterministic
 * layouts pull every node towards a fixed target — the same engine,
 * just a different set of forces.
 */
export function createSimulation(
  model: GraphModel,
  mode: LayoutMode,
  width: number,
  height: number,
): Simulation<SimNode, SimEdge> {
  const simulation = forceSimulation<SimNode>(model.nodes)
    .velocityDecay(DAMP)
    .alphaDecay(ALPHA_DECAY)
    .alphaMin(ALPHA_MIN);

  if (mode === 'force') {
    simulation
      .force(
        'link',
        forceLink<SimNode, SimEdge>(model.edges)
          .id((node) => node.id)
          .distance(REST)
          .strength(SPRING),
      )
      .force('charge', forceManyBody<SimNode>().strength(CHARGE))
      .force('collide', forceCollide<SimNode>().radius((node) => node.radius + 6))
      .force('x', forceX<SimNode>(width / 2).strength(0.01))
      .force('y', forceY<SimNode>(height / 2).strength(0.01));
  } else {
    const targets = mode === 'domain' ? domainTargets(model, width, height) : radialTargets(model, width, height);
    simulation.force('pull', pullForce(model, targets));
  }

  return simulation;
}

/**
 * Re-aim the size-dependent forces after a resize.
 *
 * The layout itself is not restarted — the graph keeps its shape and
 * only re-balances.
 */
export function resizeSimulation(
  simulation: Simulation<SimNode, SimEdge>,
  model: GraphModel,
  mode: LayoutMode,
  width: number,
  height: number,
): void {
  if (mode === 'force') {
    simulation
      .force('x', forceX<SimNode>(width / 2).strength(0.01))
      .force('y', forceY<SimNode>(height / 2).strength(0.01));
  } else {
    const targets = mode === 'domain' ? domainTargets(model, width, height) : radialTargets(model, width, height);
    simulation.force('pull', pullForce(model, targets));
  }
  simulation.alpha(Math.max(simulation.alpha(), 0.3)).restart();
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
