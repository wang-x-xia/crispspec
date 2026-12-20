import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import clsx from 'clsx';
import { select } from 'd3-selection';
import { zoom, zoomIdentity, type D3ZoomEvent, type ZoomBehavior } from 'd3-zoom';

import {
  type FlowEdge,
  type FlowModel,
  type FlowNode,
  buildFlow,
  createFlowSimulation,
  flowEdgePath,
  seedFlowPositions,
} from '../graph/mainline-layout';
import { CONNECTIONS, CONNECTION_KINDS, STAGES, TASKS } from './plan';
import type { ConnectionKind } from '../types';

export interface MainlineProps {
  selectedTask: string | null;
  onSelectTask: (id: string | null) => void;
  /** Which kinds of connection are drawn. */
  visibleKinds: Set<ConnectionKind>;
  /** The search needle — tasks that do not match are dimmed. */
  query?: string;
}

/**
 * The mainline, drawn.
 *
 * The plan itself lives in `plan.ts` — this component only decides how
 * it looks.  A stage is a band, a task is a card inside it, and the
 * lines between the cards are the net: real relations between real
 * artifacts, not a decorative chain.
 */
export function Mainline({ selectedTask, onSelectTask, visibleKinds, query = '' }: MainlineProps) {
  const model = useMemo(() => buildFlow(STAGES, TASKS, CONNECTIONS), []);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const viewportRef = useRef<SVGGElement | null>(null);
  const nodeRefs = useRef(new Map<string, SVGGElement>());
  const edgeRefs = useRef(new Map<string, SVGPathElement>());
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const autoFitRef = useRef(true);
  const sizeRef = useRef({ width: 1200, height: 800 });

  // ── Painting ────────────────────────────────────────────────────────
  const paint = useCallback(() => {
    const needle = query.trim().toLowerCase();

    for (const node of model.nodes) {
      const element = nodeRefs.current.get(node.id);
      if (!element) continue;
      element.setAttribute('transform', `translate(${node.x},${node.y})`);
      const matched =
        !needle ||
        node.label.toLowerCase().includes(needle) ||
        node.question.toLowerCase().includes(needle) ||
        node.stageLabel.toLowerCase().includes(needle);
      element.setAttribute(
        'class',
        clsx(
          'flow-node',
          node.lateral && 'lateral',
          selectedTask === node.id && 'selected',
          selectedTask && selectedTask !== node.id && 'dim',
          needle && !matched && 'dim',
        ),
      );
    }

    for (const edge of model.edges) {
      const path = edgeRefs.current.get(edge.id);
      if (!path) continue;
      const from = model.byId.get(edge.from);
      const to = model.byId.get(edge.to);
      if (!from || !to) continue;

      path.setAttribute('d', flowEdgePath(from, to, edge.lane, model));
      const visible = visibleKinds.has(edge.kind);
      path.style.display = visible ? '' : 'none';
      if (!visible) continue;

      const touches = selectedTask === edge.from || selectedTask === edge.to;
      path.setAttribute(
        'class',
        clsx('flow-edge', edge.kind, selectedTask && !touches && 'dim', touches && 'hot'),
      );
      path.setAttribute(
        'marker-end',
        touches ? 'url(#flow-arrow-hot)' : `url(#flow-arrow-${edge.kind})`,
      );
    }
  }, [model, selectedTask, visibleKinds, query]);

  // ── Viewport ────────────────────────────────────────────────────────
  const fitToView = useCallback(() => {
    const svg = svgRef.current;
    const behavior = zoomRef.current;
    if (!svg || !behavior) return;
    const { width, height } = sizeRef.current;
    const modelWidth = model.size.width;
    const modelHeight = model.size.height;
    const k = Math.max(
      0.15,
      Math.min(1.4, Math.min((width - 48) / modelWidth, (height - 48) / modelHeight)),
    );
    const tx = width / 2 - (modelWidth / 2) * k;
    const ty = height / 2 - (modelHeight / 2) * k;
    select(svg).call(behavior.transform, zoomIdentity.translate(tx, ty).scale(k));
  }, [model.size]);

  const frame = useCallback(() => {
    paint();
    if (autoFitRef.current) fitToView();
  }, [fitToView, paint]);

  const frameRef = useRef(frame);
  useEffect(() => {
    frameRef.current = frame;
  }, [frame]);

  // ── Layout ──────────────────────────────────────────────────────────
  useLayoutEffect(() => {
    seedFlowPositions(model, sizeRef.current.width, sizeRef.current.height);
    const simulation = createFlowSimulation(model);
    autoFitRef.current = true;
    simulation.on('tick', () => frameRef.current());
    simulation.alpha(1).restart();

    return () => {
      simulation.on('tick', null);
      simulation.stop();
    };
  }, [model]);

  useEffect(() => {
    const element = svgRef.current;
    if (!element) return undefined;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      sizeRef.current = { width: Math.max(320, width), height: Math.max(240, height) };
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // ── Pan & zoom ──────────────────────────────────────────────────────
  useEffect(() => {
    const svg = svgRef.current;
    const viewport = viewportRef.current;
    if (!svg || !viewport) return undefined;

    const behavior = zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.12, 3])
      .extent(() => {
        const { width, height } = sizeRef.current;
        return [
          [0, 0],
          [width, height],
        ];
      })
      .filter((event) => {
        if (event.type === 'wheel') return !event.ctrlKey;
        if (event.button !== 0) return false;
        const target = event.target as Element | null;
        return !target?.closest?.('.flow-node');
      })
      .on('zoom', (event: D3ZoomEvent<SVGSVGElement, unknown>) => {
        viewport.setAttribute('transform', event.transform.toString());
        if (event.sourceEvent) autoFitRef.current = false;
      });

    select(svg).call(behavior);
    select(svg).on('dblclick.zoom', null);
    zoomRef.current = behavior;

    return () => {
      select(svg).on('.zoom', null);
      zoomRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const active = document.activeElement;
      if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) return;
      if (event.key === 'f' || event.key === 'F') fitToView();
      if (event.key === 'Escape') onSelectTask(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fitToView, onSelectTask]);

  useEffect(() => {
    paint();
  }, [paint]);

  const onClick = useCallback(
    (event: React.MouseEvent<SVGSVGElement>) => {
      const target = event.target as Element;
      if (!target.closest?.('.flow-node')) onSelectTask(null);
    },
    [onSelectTask],
  );

  return (
    <div className="flowchart">
      <svg
        id="mainline"
        ref={svgRef}
        xmlns="http://www.w3.org/2000/svg"
        onClick={onClick}
        aria-label="开发主线流程图"
      >
        <defs>
          <Marker id="flow-arrow-flow" color="var(--accent)" />
          <Marker id="flow-arrow-feedback" color="#c084fc" />
          <Marker id="flow-arrow-lateral" color="#94a3b8" />
          <Marker id="flow-arrow-semantic" color="#64748b" />
          <Marker id="flow-arrow-hot" color="#fbbf24" />
        </defs>

        <g ref={viewportRef}>
          <g className="flow-bands">
            {model.stages.map((stage) => (
              <rect
                key={stage.id}
                className={clsx('band-bg', stage.lateral && 'lateral')}
                x={stage.x}
                y={stage.y}
                width={stage.width}
                height={stage.height}
                rx={18}
              />
            ))}
          </g>

          <g className="flow-edges">
            {model.edges.map((edge) => (
              <path
                key={edge.id}
                ref={(element) => {
                  if (element) edgeRefs.current.set(edge.id, element);
                  else edgeRefs.current.delete(edge.id);
                }}
                className="flow-edge"
              >
                <title>{edgeTitle(edge)}</title>
              </path>
            ))}
          </g>

          <g className="flow-nodes">
            {model.nodes.map((node) => (
              <Card
                key={node.id}
                node={node}
                selected={selectedTask === node.id}
                onSelect={onSelectTask}
                register={(element) => {
                  if (element) nodeRefs.current.set(node.id, element);
                  else nodeRefs.current.delete(node.id);
                }}
              />
            ))}
          </g>

          {/* The stage headers sit above the net — the lines must not run over the words. */}
          <g className="flow-heads">
            {model.stages.map((stage) => (
              <BandHead key={stage.id} stage={stage} />
            ))}
          </g>
        </g>
      </svg>

      <div className="flow-legend">
        <span className="legend-hint muted small">滚轮缩放 · 拖拽平移 · 单击任务看详情 · F 适应视图</span>
        {CONNECTION_KINDS.map((item) => (
          <span key={item.kind} className={clsx('legend-item', item.kind, !visibleKinds.has(item.kind) && 'off')}>
            <i className="legend-line" />
            <b>{item.label}</b>
            <span className="muted small">{item.hint}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** One stage — the header it wears. */
function BandHead({ stage }: { stage: FlowModel['stages'][number] }) {
  return (
    <g className={clsx('flow-band', stage.lateral && 'lateral')} transform={`translate(${stage.x},${stage.y})`}>
      <g className="band-head">
        <rect className="band-badge" x={0} y={0} width={30} height={30} rx={9} />
        <text className="band-num" x={15} y={21}>
          {stage.number ?? '横'}
        </text>
        <text className="band-label" x={42} y={21}>
          {stage.label}
        </text>
        <text className="band-question" x={stage.width - 18} y={21} textAnchor="end">
          {stage.question}
        </text>
      </g>
    </g>
  );
}

/** One task — the card it is drawn as. */
function Card({
  node,
  selected,
  onSelect,
  register,
}: {
  node: FlowNode;
  selected: boolean;
  onSelect: (id: string | null) => void;
  register: (element: SVGGElement | null) => void;
}) {
  const left = -node.width / 2;
  const top = -node.height / 2;

  return (
    <g
      data-key={node.id}
      ref={register}
      className="flow-node"
      onClick={(event) => {
        event.stopPropagation();
        onSelect(selected ? null : node.id);
      }}
    >
      <title>{`${node.stageLabel} · ${node.label}\n${node.question}`}</title>
      <rect className="card" x={left} y={top} width={node.width} height={node.height} rx={12} />
      <rect className="card-badge" x={left + 12} y={top + 10} width={26} height={18} rx={6} />
      <text className="card-num" x={left + 25} y={top + 23}>
        {node.number ?? '横'}
      </text>
      <text className="card-label" x={left + 46} y={top + 24}>
        {node.label}
      </text>
      <text className="card-question" x={left + 13} y={top + 45}>
        {clip(node.question, 19)}
      </text>
      <text className="card-tags" x={left + 13} y={top + 67}>
        {`${node.stageLabel} · ${node.inputs} 输入 · ${node.outputs} 产出`}
      </text>
    </g>
  );
}

/** An arrow head. */
function Marker({ id, color }: { id: string; color: string }) {
  return (
    <marker id={id} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
      <path d="M 0 0 L 10 5 L 0 10 z" style={{ fill: color }} />
    </marker>
  );
}

/** The tooltip of an edge — the relations it carries. */
function edgeTitle(edge: FlowEdge): string {
  return edge.connections
    .map((connection) => `${connection.relation}：${connection.source} → ${connection.target}`)
    .join('\n');
}

/** Cut a long text short. */
function clip(text: string, length: number): string {
  return text.length > length ? `${text.slice(0, length)}…` : text;
}
