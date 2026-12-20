/**
 * The layout of the development mainline.
 *
 * The chart is a hierarchy: a stage is a band, a task is a card inside
 * it, and the connections between tasks are the net that runs through
 * the whole thing.
 *
 * Positions are *targets*, the same approach as `domain-layout.ts`:
 * d3-force pulls every node towards its place, so the chart settles
 * into shape instead of jumping there.
 *
 * Edges are routed in three ways:
 *
 *   同一阶段内    从左边那张卡走到右边那张卡
 *   相邻阶段      从上面那张卡垂直落到下面那张卡
 *   跨过别的阶段  绕到右侧的通道里走——从通道回到目标卡的右边
 *
 * The last one is what keeps the long-range connections readable: the
 * channel on the right is the wiring harness of the whole mainline.
 */

import { forceSimulation, type Simulation } from 'd3-force';

import { MAINLINE_STAGES, connectionKind, taskNumber } from '../mainline/plan.ts';
import type { Connection, ConnectionKind, Stage, Task } from '../types.ts';

/** The left margin of the canvas. */
const MARGIN = 48;
/** The width of a stage band. */
const BAND_W = 1120;
/** The height of the stage header strip. */
const HEADER_H = 52;
/** The padding between a band and the cards inside it. */
const BAND_PAD = 18;
/** The gap between two bands. */
const BAND_GAP = 34;
/** The size of a task card. */
const TASK_W = 232;
const TASK_H = 84;
/** The gap between two task cards. */
const TASK_GAP = 16;
/** The distance from the band's right edge to the routing channel. */
const CHANNEL = 30;
/** The distance between two lines in the routing channel. */
const LANE = 10;
/** The right margin of the canvas. */
const RIGHT = 40;

/** A task, as a card on the chart. */
export interface FlowNode {
  id: string;
  label: string;
  question: string;
  /** 「阶段.任务」——横切任务没有编号。 */
  number: string | null;
  stageId: string;
  stageLabel: string;
  /** Which band the card sits in. */
  stageIndex: number;
  lateral: boolean;
  width: number;
  height: number;
  inputs: number;
  outputs: number;
  /** Where the card wants to be. */
  targetX: number;
  targetY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  fx: number | null;
  fy: number | null;
}

/** A line of the net — one or more relations between the same two tasks. */
export interface FlowEdge {
  id: string;
  from: string;
  to: string;
  kind: ConnectionKind;
  /** The relations this line carries. */
  connections: Connection[];
  /** Which lane of the routing channel it uses — -1 when it does not use one. */
  lane: number;
}

/** A stage, as a band on the chart. */
export interface FlowStage {
  id: string;
  label: string;
  question: string;
  note: string;
  lateral: boolean;
  /** The stage number — the lateral one has none. */
  number: number | null;
  /** Which band this is, counted from the top. */
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
  /** The tasks inside this band. */
  tasks: string[];
}

export interface FlowModel {
  nodes: FlowNode[];
  edges: FlowEdge[];
  stages: FlowStage[];
  byId: Map<string, FlowNode>;
  size: { width: number; height: number };
}

/** The kind of a grouped edge — the strongest one it carries wins. */
const KIND_PRIORITY: ConnectionKind[] = ['flow', 'feedback', 'lateral', 'semantic', 'wiring'];

function strongest(kinds: ConnectionKind[]): ConnectionKind {
  for (const kind of KIND_PRIORITY) {
    if (kinds.includes(kind)) return kind;
  }
  return 'flow';
}

/** Build the model of the flow chart. */
export function buildFlow(
  stages: Stage[],
  tasks: Task[],
  connections: Connection[],
): FlowModel {
  // 制品 → 产出它的任务（第一个产出它的那个）。
  const taskOfArtifact = new Map<string, string>();
  for (const task of tasks) {
    for (const output of task.outputs) {
      if (!taskOfArtifact.has(output.id)) taskOfArtifact.set(output.id, task.id);
    }
  }

  const nodes: FlowNode[] = [];
  const stageBoxes: FlowStage[] = [];

  // ── Bands and cards ────────────────────────────────────────────────
  let bandY = 0;

  stages.forEach((stage, stageIndex) => {
    if (stage.lateral) bandY += BAND_GAP; // 横切的那一栏离远一点

    const count = stage.tasks.length;
    const tasksWidth = count * TASK_W + Math.max(0, count - 1) * TASK_GAP;
    const bandWidth = Math.max(BAND_W, tasksWidth + BAND_PAD * 2);
    const startX = MARGIN + (bandWidth - tasksWidth) / 2;
    const cardY = bandY + HEADER_H + BAND_PAD + TASK_H / 2;

    stage.tasks.forEach((task, taskIndex) => {
      nodes.push({
        id: task.id,
        label: task.label,
        question: task.question,
        number: taskNumber(task.id),
        stageId: stage.id,
        stageLabel: stage.label,
        stageIndex,
        lateral: stage.lateral,
        width: TASK_W,
        height: TASK_H,
        inputs: task.inputs.length,
        outputs: task.outputs.length,
        targetX: startX + taskIndex * (TASK_W + TASK_GAP) + TASK_W / 2,
        targetY: cardY,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        fx: null,
        fy: null,
      });
    });

    stageBoxes.push({
      id: stage.id,
      label: stage.label,
      question: stage.question,
      note: stage.note,
      lateral: stage.lateral,
      number: MAINLINE_STAGES.findIndex((item) => item.id === stage.id) + 1 || null,
      index: stageIndex,
      x: MARGIN,
      y: bandY,
      width: bandWidth,
      height: HEADER_H + BAND_PAD * 2 + TASK_H,
      tasks: stage.tasks.map((task) => task.id),
    });

    bandY += HEADER_H + BAND_PAD * 2 + TASK_H + BAND_GAP;
  });

  const byId = new Map(nodes.map((node) => [node.id, node]));

  // ── The net ─────────────────────────────────────────────────────────
  const grouped = new Map<string, { from: string; to: string; connections: Connection[] }>();
  for (const connection of connections) {
    const from = taskOfArtifact.get(connection.source);
    const to = taskOfArtifact.get(connection.target);
    if (!from || !to || from === to) continue; // 内部接线画在任务卡上
    const key = `${from}->${to}`;
    const entry = grouped.get(key) ?? { from, to, connections: [] };
    entry.connections.push(connection);
    grouped.set(key, entry);
  }

  const edges: FlowEdge[] = [...grouped.values()].map((entry) => ({
    id: `${entry.from}->${entry.to}`,
    from: entry.from,
    to: entry.to,
    kind: strongest(entry.connections.map((connection) => connectionKind(connection))),
    connections: entry.connections,
    lane: -1,
  }));

  // 走通道的线各占一条道，互不重叠。
  let laneCount = 0;
  for (const edge of edges) {
    if (takesChannel(edge, byId)) edge.lane = laneCount++;
  }

  const bandRight = MARGIN + Math.max(BAND_W, ...stageBoxes.map((stage) => stage.width));
  const width = bandRight + CHANNEL + laneCount * LANE + RIGHT;
  const height = bandY + MARGIN;

  return { nodes, edges, stages: stageBoxes, byId, size: { width, height } };
}

/**
 * Does this edge have to go around the bands?
 *
 * Only edges between neighbouring bands can be drawn straight down;
 * everything else takes the channel on the right.
 */
function takesChannel(edge: FlowEdge, byId: Map<string, FlowNode>): boolean {
  const from = byId.get(edge.from);
  const to = byId.get(edge.to);
  if (!from || !to) return false;
  if (from.stageId === to.stageId) return false;
  return to.stageIndex - from.stageIndex !== 1;
}

/** The x of the routing channel for a lane. */
export function channelX(lane: number, model: FlowModel): number {
  const right = MARGIN + Math.max(BAND_W, ...model.stages.map((stage) => stage.width));
  return right + CHANNEL + lane * LANE;
}

/**
 * The path of an edge.
 *
 * Three shapes: sideways inside a band, straight down between
 * neighbouring bands, and around the channel for everything else.
 */
export function flowEdgePath(
  from: FlowNode,
  to: FlowNode,
  lane: number,
  model: FlowModel,
): string {
  const dx = to.x - from.x;

  // 同一个阶段里：从左边那张卡走到右边那张卡。
  if (from.stageId === to.stageId) {
    const right = dx >= 0;
    const x0 = right ? from.x + from.width / 2 : from.x - from.width / 2;
    const x1 = right ? to.x - to.width / 2 : to.x + to.width / 2;
    const c = Math.max(20, Math.abs(x1 - x0) / 2);
    return `M${x0},${from.y} C${x0 + (right ? c : -c)},${from.y} ${x1 - (right ? c : -c)},${to.y} ${x1},${to.y}`;
  }

  // 相邻的阶段：垂直落下去。
  if (!takesChannel({ from: from.id, to: to.id, lane, connections: [], kind: 'flow', id: '' }, model.byId)) {
    const y0 = from.y + from.height / 2;
    const y1 = to.y - to.height / 2;
    const c = Math.max(18, Math.abs(y1 - y0) / 2);
    return `M${from.x},${y0} C${from.x},${y0 + c} ${to.x},${y1 - c} ${to.x},${y1}`;
  }

  // 跨过别的阶段：绕到右侧的通道里。
  const bus = channelX(lane, model);
  const x0 = from.x + from.width / 2;
  const x1 = to.x + to.width / 2;
  const r = 22;
  return [
    `M${x0},${from.y}`,
    `C${x0 + r},${from.y} ${bus - r},${from.y} ${bus},${from.y + r}`,
    `L${bus},${to.y - r}`,
    `C${bus},${to.y} ${bus - r},${to.y} ${x1 + r},${to.y}`,
    `${x1},${to.y}`,
  ].join(' ');
}

/** Place the cards in the middle of the canvas — they fly out to their places. */
export function seedFlowPositions(model: FlowModel, width: number, height: number): void {
  const centerX = width / 2;
  const centerY = height / 2;
  model.nodes.forEach((node, index) => {
    const angle = (index / Math.max(1, model.nodes.length)) * Math.PI * 2;
    const radius = Math.min(width, height) * 0.2;
    node.x = centerX + Math.cos(angle) * radius;
    node.y = centerY + Math.sin(angle) * radius;
    node.vx = 0;
    node.vy = 0;
    node.fx = null;
    node.fy = null;
  });
}

/** Create the simulation that pulls the cards into their bands. */
export function createFlowSimulation(model: FlowModel): Simulation<FlowNode, undefined> {
  const simulation = forceSimulation<FlowNode>(model.nodes)
    .velocityDecay(0.85)
    .alphaDecay(0.03)
    .alphaMin(0.005);

  simulation.force('pull', (alpha: number) => {
    for (const node of model.nodes) {
      if (node.fx !== null || node.fy !== null) continue;
      node.x += (node.targetX - node.x) * alpha * 0.8;
      node.y += (node.targetY - node.y) * alpha * 0.8;
      node.vx = 0;
      node.vy = 0;
    }
  });

  return simulation;
}
