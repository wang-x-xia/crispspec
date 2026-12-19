import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import { drag } from 'd3-drag';
import { select } from 'd3-selection';
import { zoom, zoomIdentity, zoomTransform, type D3ZoomEvent, type ZoomBehavior } from 'd3-zoom';
import type { Simulation } from 'd3-force';

import { content } from '../data';
import {
  type GraphModel,
  type LayoutMode,
  type SimEdge,
  type SimNode,
  createSimulation,
  edgeGeometry,
  resizeSimulation,
  seedPositions,
} from '../graph/layout';

export type { LayoutMode };

export interface GraphCanvasProps {
  model: GraphModel;
  layout: LayoutMode;
  showLabels: boolean;
  dimMode: boolean;
  query: string;
  selectedId: string | null;
  visibleDomains: Set<string>;
  visibleRelations: Set<string>;
  onSelectNode: (id: string | null) => void;
}

const CONTAINER_ID = 'module';
/** 取景时四周留出的空白。 */
const PADDING = 90;

/** The interactive canvas of the artifact graph. */
export function GraphCanvas(props: GraphCanvasProps) {
  const {
    model,
    layout,
    showLabels,
    dimMode,
    query,
    selectedId,
    visibleDomains,
    visibleRelations,
    onSelectNode,
  } = props;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const viewportRef = useRef<SVGGElement | null>(null);
  const nodeLayerRef = useRef<SVGGElement | null>(null);
  const nodeRefs = useRef(new Map<string, SVGGElement>());
  const edgeRefs = useRef(new Map<string, SVGPathElement>());
  const labelRefs = useRef(new Map<string, SVGTextElement>());
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const simulationRef = useRef<Simulation<SimNode, SimEdge> | null>(null);
  const autoFitRef = useRef(true);
  const sizeRef = useRef({ width: 1200, height: 800 });

  const [size, setSize] = useState({ width: 1200, height: 800 });

  // ── Painting ────────────────────────────────────────────────────────
  const paint = useCallback(() => {
    const neighbors = new Set<string>();
    if (selectedId) {
      neighbors.add(selectedId);
      for (const edge of model.edges) {
        if (edge.source.id === selectedId) neighbors.add(edge.target.id);
        if (edge.target.id === selectedId) neighbors.add(edge.source.id);
      }
    }
    const needle = query.trim().toLowerCase();
    const hasQuery = needle.length > 0;

    const nodeVisible = (node: SimNode) => visibleDomains.has(node.domain);
    const edgeVisible = (edge: SimEdge) =>
      visibleRelations.has(edge.relation) && nodeVisible(edge.source) && nodeVisible(edge.target);

    for (const node of model.nodes) {
      const element = nodeRefs.current.get(node.key);
      if (!element) continue;
      element.setAttribute('transform', `translate(${node.x},${node.y})`);
      element.style.display = nodeVisible(node) ? '' : 'none';

      const classes = clsx(
        'node',
        node.id === CONTAINER_ID && 'container',
        selectedId && node.id === selectedId && 'selected',
        selectedId && node.id !== selectedId && neighbors.has(node.id) && 'neighbor',
        selectedId && node.id !== selectedId && !neighbors.has(node.id) && dimMode && 'dim',
        hasQuery && dimMode && !matches(node, needle) && 'dim',
      );
      element.setAttribute('class', classes);
    }

    for (const edge of model.edges) {
      const path = edgeRefs.current.get(edgeKey(edge));
      const label = labelRefs.current.get(edgeKey(edge));
      if (!path) continue;
      const visible = edgeVisible(edge);
      path.style.display = visible ? '' : 'none';
      if (label) label.style.display = visible && showLabels ? '' : 'none';
      if (!visible) continue;

      const touches = selectedId !== null && (edge.source.id === selectedId || edge.target.id === selectedId);
      const classes = clsx(
        'edge',
        edge.bidirectional && 'both',
        edge.mainline && 'main',
        edge.relation === 'CONTAINS' && 'contain',
        dimMode && selectedId && !touches && 'dim',
        touches && 'hot',
      );
      path.setAttribute('class', classes);
      if (edge.relation !== 'CONTAINS') {
        path.setAttribute('marker-end', touches ? 'url(#arrow-hot)' : edge.mainline ? 'url(#arrow-main)' : 'url(#arrow)');
      }
      if (label) {
        label.setAttribute(
          'class',
          clsx(
            'edge-label',
            edge.mainline && 'main',
            touches && 'hot',
            !touches && dimMode && selectedId && 'dim',
          ),
        );
      }
    }
  }, [dimMode, model, query, selectedId, showLabels, visibleDomains, visibleRelations]);

  const paintGeometry = useCallback(() => {
    for (const node of model.nodes) {
      const element = nodeRefs.current.get(node.key);
      if (!element) continue;
      element.setAttribute('transform', `translate(${node.x},${node.y})`);
    }
    for (const edge of model.edges) {
      const path = edgeRefs.current.get(edgeKey(edge));
      const label = labelRefs.current.get(edgeKey(edge));
      if (!path) continue;
      const geometry = edgeGeometry(edge);
      path.setAttribute('d', geometry.d);
      if (label) {
        label.setAttribute('x', String(geometry.mx));
        label.setAttribute('y', String(geometry.my));
      }
    }
  }, [model]);

  // ── Viewport ────────────────────────────────────────────────────────
  const fitToView = useCallback(() => {
    const svg = svgRef.current;
    const behavior = zoomRef.current;
    if (!svg || !behavior) return;
    const visible = model.nodes.filter((node) => visibleDomains.has(node.domain));
    if (visible.length === 0) return;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const node of visible) {
      minX = Math.min(minX, node.x - node.radius);
      minY = Math.min(minY, node.y - node.radius);
      maxX = Math.max(maxX, node.x + node.radius);
      maxY = Math.max(maxY, node.y + node.radius);
    }
    const { width, height } = sizeRef.current;
    let k = Math.min(
      (width - PADDING * 2) / Math.max(1, maxX - minX),
      (height - PADDING * 2) / Math.max(1, maxY - minY),
    );
    k = Math.max(0.15, Math.min(2.2, k));
    const tx = width / 2 - ((minX + maxX) / 2) * k;
    const ty = height / 2 - ((minY + maxY) / 2) * k;
    select(svg).call(behavior.transform, zoomIdentity.translate(tx, ty).scale(k));
  }, [model.nodes, visibleDomains]);

  // 每帧要做的事——跟着筛选、选中、尺寸变。
  const frame = useCallback(() => {
    paintGeometry();
    paint();
    if (autoFitRef.current) {
      // 布局还在收敛时，图始终留在视野里。
      fitToView();
    }
  }, [fitToView, paint, paintGeometry]);
  const frameRef = useRef(frame);
  useEffect(() => {
    frameRef.current = frame;
  }, [frame]);

  // ── Layout ──────────────────────────────────────────────────────────
  useLayoutEffect(() => {
    const { width, height } = sizeRef.current;
    for (const node of model.nodes) {
      node.fx = null;
      node.fy = null;
    }
    if (layout === 'force') seedPositions(model, width, height);

    const simulation = createSimulation(model, layout, width, height);
    simulationRef.current = simulation;
    autoFitRef.current = true;
    simulation.on('tick', () => frameRef.current());
    simulation.alpha(1).restart();

    return () => {
      simulation.on('tick', null);
      simulation.stop();
      simulationRef.current = null;
    };
  }, [layout, model]);

  // 尺寸变了：重新瞄准与尺寸相关的力，图本身不重来。
  useEffect(() => {
    const simulation = simulationRef.current;
    if (!simulation) return;
    resizeSimulation(simulation, model, layout, size.width, size.height);
  }, [layout, model, size]);

  useEffect(() => {
    const element = svgRef.current;
    if (!element) return undefined;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const { width, height } = entry.contentRect;
      const next = { width: Math.max(320, width), height: Math.max(240, height) };
      sizeRef.current = next;
      setSize(next);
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
      .scaleExtent([0.15, 4])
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
        // 按在节点上时是拖节点，不是平移画布。
        return !target?.closest?.('.node');
      })
      .on('zoom', (event: D3ZoomEvent<SVGSVGElement, unknown>) => {
        viewport.setAttribute('transform', event.transform.toString());
        if (event.sourceEvent) autoFitRef.current = false;
      });

    select(svg).call(behavior);
    // 双击留给"聚焦节点"，不让 d3 自己放大。
    select(svg).on('dblclick.zoom', null);
    zoomRef.current = behavior;

    return () => {
      select(svg).on('.zoom', null);
      zoomRef.current = null;
    };
  }, []);

  // ── Dragging ────────────────────────────────────────────────────────
  useEffect(() => {
    const layer = nodeLayerRef.current;
    const viewport = viewportRef.current;
    if (!layer || !viewport) return undefined;

    const behavior = drag<SVGGElement, unknown>()
      .container(() => viewport)
      .subject((event) => {
        const target = event.sourceEvent.target as Element | null;
        const element = target?.closest?.('.node') as SVGGElement | null;
        const key = element?.getAttribute('data-key');
        return key ? (model.byKey.get(key) ?? null) : null;
      })
      .on('start', (event) => {
        const node = event.subject as SimNode | null;
        if (!node) return;
        node.fx = node.x;
        node.fy = node.y;
        simulationRef.current?.alphaTarget(0.3).restart();
      })
      .on('drag', (event) => {
        const node = event.subject as SimNode | null;
        if (!node) return;
        node.fx = event.x;
        node.fy = event.y;
      })
      .on('end', (event) => {
        const node = event.subject as SimNode | null;
        if (!node) return;
        node.fx = null;
        node.fy = null;
        simulationRef.current?.alphaTarget(0);
      });

    select(layer)
      .selectAll<SVGGElement, unknown>('.node')
      .call(behavior);

    return () => {
      select(layer)
        .selectAll('.node')
        .on('.drag', null);
    };
  }, [model]);

  // Repaint whenever the filters or the selection change.
  useEffect(() => {
    paint();
  }, [paint]);

  // ── Interaction ─────────────────────────────────────────────────────
  const onClick = useCallback(
    (event: React.MouseEvent<SVGSVGElement>) => {
      const target = event.target as Element;
      const hit = target.closest?.('.node');
      if (!hit) onSelectNode(null);
    },
    [onSelectNode],
  );

  const onDoubleClick = useCallback(
    (event: React.MouseEvent<SVGSVGElement>) => {
      const svg = svgRef.current;
      const behavior = zoomRef.current;
      if (!svg || !behavior) return;
      const target = event.target as Element;
      const nodeElement = target.closest?.('.node');
      if (!nodeElement) return;
      const key = nodeElement.getAttribute('data-key');
      const node = key ? model.byKey.get(key) : undefined;
      if (!node) return;
      const { width, height } = sizeRef.current;
      const k = Math.max(zoomTransform(svg).k, 1.4);
      const tx = width / 2 - node.x * k;
      const ty = height / 2 - node.y * k;
      select(svg).call(behavior.transform, zoomIdentity.translate(tx, ty).scale(k));
      onSelectNode(node.id);
    },
    [model.byKey, onSelectNode],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'f' || event.key === 'F') {
        const active = document.activeElement;
        if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) return;
        fitToView();
      }
      if (event.key === 'Escape') onSelectNode(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fitToView, onSelectNode]);

  // 不属于任何域的容器（Module）没有域颜色——给它一个中性色。
  const domainColor = useMemo(() => {
    const map = new Map(content.domains.map((domain) => [domain.key, domain.color]));
    for (const artifact of content.artifacts) {
      if (!map.has(artifact.domain)) map.set(artifact.domain, '#64748b');
    }
    return map;
  }, []);

  return (
    <svg
      id="graph"
      ref={svgRef}
      xmlns="http://www.w3.org/2000/svg"
      onClick={onClick}
      onDoubleClick={onDoubleClick}
    >
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#6b7fa8" />
        </marker>
        <marker id="arrow-hot" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#4f9dff" />
        </marker>
        <marker id="arrow-main" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#4f9dff" />
        </marker>
      </defs>
      <g ref={viewportRef}>
        <g className="edge-layer">
          {model.edges.map((edge) => (
            <path
              key={edgeKey(edge)}
              ref={(element) => {
                if (element) edgeRefs.current.set(edgeKey(edge), element);
                else edgeRefs.current.delete(edgeKey(edge));
              }}
              className="edge"
            />
          ))}
        </g>
        <g className="label-layer">
          {model.edges.map((edge) => (
            <text
              key={edgeKey(edge)}
              ref={(element) => {
                if (element) labelRefs.current.set(edgeKey(edge), element);
                else labelRefs.current.delete(edgeKey(edge));
              }}
              className="edge-label"
            >
              {edge.relation}
            </text>
          ))}
        </g>
        <g className="node-layer" ref={nodeLayerRef}>
          {model.nodes.map((node) => (
            <g
              key={node.key}
              data-key={node.key}
              ref={(element) => {
                if (element) nodeRefs.current.set(node.key, element);
                else nodeRefs.current.delete(node.key);
              }}
              className="node"
              style={{ ['--domain' as string]: domainColor.get(node.domain) }}
              onClick={(event) => {
                event.stopPropagation();
                onSelectNode(node.id);
              }}
            >
              {node.id === CONTAINER_ID ? (
                <>
                  <rect className="halo" x={-69} y={-27} width={138} height={54} rx={13} />
                  <rect className="body" x={-69} y={-27} width={138} height={54} rx={13} />
                  <text className="prefix" y={-34}>
                    {node.prefix}
                  </text>
                  <text className="title" y={2}>
                    {node.label}
                  </text>
                  <text className="kind" y={40}>
                    组织容器
                  </text>
                </>
              ) : (
                <>
                  <circle className="halo" r={node.radius + 4} />
                  <circle className="body" r={node.radius} fill={domainColor.get(node.domain)} />
                  <text className="prefix" y={4}>
                    {node.prefix}
                  </text>
                  <text className="title" y={node.radius + 14}>
                    {node.label}
                  </text>
                </>
              )}
            </g>
          ))}
        </g>
      </g>
    </svg>
  );
}

/** A stable key for an edge. */
function edgeKey(edge: SimEdge): string {
  return `${edge.source.id}->${edge.target.id}:${edge.relation}`;
}

/** Does the node match the search query? */
function matches(node: SimNode, needle: string): boolean {
  return (
    node.label.toLowerCase().includes(needle) ||
    node.id.toLowerCase().includes(needle) ||
    node.prefix.toLowerCase().includes(needle) ||
    node.artifact.purpose.toLowerCase().includes(needle) ||
    node.artifact.definitionFile.toLowerCase().includes(needle)
  );
}
