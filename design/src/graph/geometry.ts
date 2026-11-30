/**
 * The shape of an edge.
 *
 * Both graphs in this app — the artifact graph and the domain graph —
 * draw their edges the same way: a quadratic curve between two round
 * ends, spread apart when several edges share the same pair of nodes.
 */

/** One end of an edge. */
export interface EdgeEnd {
  x: number;
  y: number;
  radius: number;
}

/**
 * The path of an edge, plus the point where its label goes.
 *
 * @param source   The start of the edge.
 * @param target   The end of the edge.
 * @param slot     Which of the parallel edges this is.
 * @param siblings How many edges share the same pair of nodes.
 */
export function edgePath(
  source: EdgeEnd,
  target: EdgeEnd,
  slot = 0,
  siblings = 1,
): { d: string; mx: number; my: number } {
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
  const spread = siblings > 1 ? slot - (siblings - 1) / 2 : 0;
  const curve = Math.min(52, distance * 0.11) * (1 + spread * 0.55);
  const cx = (sx + tx) / 2 - uy * curve;
  const cy = (sy + ty) / 2 + ux * curve;
  return { d: `M ${sx} ${sy} Q ${cx} ${cy} ${tx} ${ty}`, mx: cx, my: cy };
}
