import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import { drag } from 'd3-drag';
import { select } from 'd3-selection';
import { zoom, zoomIdentity, zoomTransform, type D3ZoomEvent, type ZoomBehavior } from 'd3-zoom';
import type { Simulation } from 'd3-force';

import {
  type DomainGraphModel,
  type DomainSimEdge,
  type DomainSimNode,
  createDomainSimulation,
  domainEdgeGeometry,
  resizeDomainSimulation,
  seedDomainPositions,
} from '../graph/domain-layout';

export interface DomainCanvasProps {
  model: DomainGraphModel;
  query: string;
  selectedKey: string | null;
  onSelect: (key: string | null) => void;
}

/** 取景时四周留出的空白。 */
const PADDING = 80;

/** The interactive canvas of the domain graph. */
export function DomainCanvas({
  model,
  query,
  selectedKey,
  onSelect,
}: DomainCanvasProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const viewportRef = useRef<SVGGElement | null>(null);
  const nodeLayerRef = useRef<SVGGElement | null>(null);
  const nodeRefs = useRef(new Map<string, SVGGElement>());
  const edgeRefs = useRef(new Map<string, SVGPathElement>());
  const labelRefs = useRef(new Map<string, SVGTextElement>());
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const simulationRef = useRef<Simulation<DomainSimNode, DomainSimEdge> | null>(null);
  const autoFitRef = useRef(true);
  const sizeRef = useRef({ width: 1200, height: 800 });

  const [size, setSize] = useState({ width: 1200, height: 800 });

  // ── Painting ────────────────────────────────────────────────────────
  const paint = useCallback(() => {
    const neighbors = new Set<string>();
    if (selectedKey) {
      neighbors.add(selectedKey);
      for (const edge of model.edges) {
        if (edge.source.id === selectedKey) neighbors.add(edge.target.id);
        if (edge.target.id === selectedKey) neighbors.add(edge.source.id);
      }
    }
    const needle = query.trim().toLowerCase();
    const hasQuery = needle.length > 0;

    for (const node of model.nodes) {
      const element = nodeRefs.current.get(node.id);
      if (!element) continue;
      element.setAttribute('transform', `translate(${node.x},${node.y})`);
      const classes = clsx(
        'node',
        selectedKey === node.id && 'selected',
        selectedKey && selectedKey !== node.id && neighbors.has(node.id) && 'neighbor',
        selectedKey && selectedKey !== node.id && !neighbors.has(node.id) && 'dim',
        hasQuery && !matches(node, needle) && 'dim',
      );
      element.setAttribute('class', classes);
    }

    for (const edge of model.edges) {
      const path = edgeRefs.current.get(edgeKey(edge));
      const label = labelRefs.current.get(edgeKey(edge));
      if (!path) continue;

      const touches = selectedKey !== null && (edge.source.id === selectedKey || edge.target.id === selectedKey);
      path.setAttribute(
        'class',
        clsx('edge', 'domain-edge', touches && 'hot', selectedKey && !touches && 'dim'),
      );
      path.setAttribute('marker-end', touches ? 'url(#domain-arrow-hot)' : 'url(#domain-arrow)');
      if (label) {
        label.setAttribute(
          'class',
          clsx(
            'edge-label',
            'domain-edge-label',
            touches && 'hot',
            selectedKey && !touches && 'dim',
          ),
        );
      }
    }
  }, [model, query, selectedKey]);

  const paintGeometry = useCallback(() => {
    for (const node of model.nodes) {
      const element = nodeRefs.current.get(node.id);
      if (!element) continue;
      element.setAttribute('transform', `translate(${node.x},${node.y})`);
    }
    for (const edge of model.edges) {
      const path = edgeRefs.current.get(edgeKey(edge));
      const label = labelRefs.current.get(edgeKey(edge));
      if (!path) continue;
      const geometry = domainEdgeGeometry(edge);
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
    if (model.nodes.length === 0) return;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const node of model.nodes) {
      minX = Math.min(minX, node.x - node.radius);
      minY = Math.min(minY, node.y - node.radius);
      maxX = Math.max(maxX, node.x + node.radius);
      maxY = Math.max(maxY, node.y + node.radius);
    }
    const { width, height } = sizeRef.current;
    const k = Math.max(
      0.15,
      Math.min(
        2.2,
        Math.min(
          (width - PADDING * 2) / Math.max(1, maxX - minX),
          (height - PADDING * 2) / Math.max(1, maxY - minY),
        ),
      ),
    );
    const tx = width / 2 - ((minX + maxX) / 2) * k;
    const ty = height / 2 - ((minY + maxY) / 2) * k;
    select(svg).call(behavior.transform, zoomIdentity.translate(tx, ty).scale(k));
  }, [model.nodes]);

  const frame = useCallback(() => {
    paintGeometry();
    paint();
    if (autoFitRef.current) fitToView();
  }, [fitToView, paint, paintGeometry]);
  const frameRef = useRef(frame);
  useEffect(() => {
    frameRef.current = frame;
  }, [frame]);

  // ── Layout ──────────────────────────────────────────────────────────
  useLayoutEffect(() => {
    const { width, height } = sizeRef.current;
    seedDomainPositions(model, width, height);

    const simulation = createDomainSimulation(model, width, height);
    simulationRef.current = simulation;
    autoFitRef.current = true;
    simulation.on('tick', () => frameRef.current());
    simulation.alpha(1).restart();

    return () => {
      simulation.on('tick', null);
      simulation.stop();
      simulationRef.current = null;
    };
  }, [model]);

  useEffect(() => {
    const simulation = simulationRef.current;
    if (!simulation) return;
    resizeDomainSimulation(simulation, size.width, size.height);
  }, [size]);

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
        const node = event.subject as DomainSimNode | null;
        if (!node) return;
        node.fx = node.x;
        node.fy = node.y;
        simulationRef.current?.alphaTarget(0.3).restart();
      })
      .on('drag', (event) => {
        const node = event.subject as DomainSimNode | null;
        if (!node) return;
        node.fx = event.x;
        node.fy = event.y;
      })
      .on('end', (event) => {
        const node = event.subject as DomainSimNode | null;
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

  useEffect(() => {
    paint();
  }, [paint]);

  // ── Interaction ─────────────────────────────────────────────────────
  const onClick = useCallback(
    (event: React.MouseEvent<SVGSVGElement>) => {
      const target = event.target as Element;
      if (!target.closest?.('.node')) onSelect(null);
    },
    [onSelect],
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
      onSelect(node.id);
    },
    [model.byKey, onSelect],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'f' || event.key === 'F') {
        const active = document.activeElement;
        if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) return;
        fitToView();
      }
      if (event.key === 'Escape') onSelect(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fitToView, onSelect]);

  const markers = useMemo(
    () => (
      <defs>
        <marker id="domain-arrow" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#6b7fa8" />
        </marker>
        <marker id="domain-arrow-hot" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#4f9dff" />
        </marker>
      </defs>
    ),
    [],
  );

  return (
    <svg
      id="domain-graph"
      ref={svgRef}
      xmlns="http://www.w3.org/2000/svg"
      onClick={onClick}
      onDoubleClick={onDoubleClick}
    >
      {markers}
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
            >
              <title>{edge.desc}</title>
            </path>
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
              className="edge-label domain-edge-label"
            >
              {shortLabel(edge.desc)}
            </text>
          ))}
        </g>
        <g className="node-layer" ref={nodeLayerRef}>
          {model.nodes.map((node) => (
            <g
              key={node.id}
              data-key={node.id}
              ref={(element) => {
                if (element) nodeRefs.current.set(node.id, element);
                else nodeRefs.current.delete(node.id);
              }}
              className="node domain-node"
              onClick={(event) => {
                event.stopPropagation();
                onSelect(node.id);
              }}
            >
              <circle className="halo" r={node.radius + 5} />
              <circle className="body" r={node.radius} fill={node.color} />
              <text className="prefix" y={4}>
                {node.count}
              </text>
              <text className="title" y={node.radius + 17}>
                {node.label}
              </text>
            </g>
          ))}
        </g>
      </g>
    </svg>
  );
}

/** A stable key for an edge. */
function edgeKey(edge: DomainSimEdge): string {
  return `${edge.source.id}->${edge.target.id}`;
}

/**
 * The short form of a description — what fits on an edge.
 *
 * The full sentence lives in the tooltip and in the detail panel;
 * on the canvas only its first clause is shown.
 */
function shortLabel(desc: string): string {
  const clause = desc.split(/[，,——]/)[0].trim();
  if (clause.length <= 10) return clause;
  return `${clause.slice(0, 10)}…`;
}

/** Does the node match the search query? */
function matches(node: DomainSimNode, needle: string): boolean {
  return (
    node.label.toLowerCase().includes(needle) ||
    node.id.toLowerCase().includes(needle) ||
    node.domain.question.toLowerCase().includes(needle)
  );
}
