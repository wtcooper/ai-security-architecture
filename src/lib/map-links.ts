/**
 * Routes for the link sets the map draws on demand (LINK_LAYERS). These edges are hidden by
 * default because they cross the whole map; when a reader asks for them they are drawn as
 * curves from box to box, over the dimmed map, so each one can be followed on its own.
 *
 * Each end leaves from the side of its box that faces the other end. Where several links meet
 * one side of a box they are spread along it in the order of their far ends, so they fan out
 * instead of crossing at a point.
 */
import { boxById, LINK_LAYERS } from "./map-layout";

type Side = "top" | "bottom" | "left" | "right";
type Point = { x: number; y: number };
type Rect = { x: number; y: number; w: number; h: number };

export interface LinkRoute {
  layer: string;
  from: string;
  to: string;
  d: string;
}

const centre = (r: Rect): Point => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

/** The side of `r` that faces `p`. Vertical wins unless the far end is well off to one side. */
function sideFacing(r: Rect, p: Point): Side {
  const c = centre(r);
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  if (Math.abs(dy) > Math.abs(dx) * 0.6) return dy < 0 ? "top" : "bottom";
  return dx < 0 ? "left" : "right";
}

const NORMAL: Record<Side, Point> = {
  top: { x: 0, y: -1 },
  bottom: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

/** The point a fraction `t` (0..1) of the way along a side, kept off the rounded corners. */
function along(r: Rect, side: Side, t: number): Point {
  const u = 0.12 + t * 0.76;
  if (side === "top") return { x: r.x + u * r.w, y: r.y };
  if (side === "bottom") return { x: r.x + u * r.w, y: r.y + r.h };
  if (side === "left") return { x: r.x, y: r.y + u * r.h };
  return { x: r.x + r.w, y: r.y + u * r.h };
}

/**
 * Route every set together, so the ends of links from different sets that meet one side of a
 * box are spread apart too. Each edge is a cubic curve between the facing sides of its boxes.
 */
function routeAll(edges: { layer: string; from: string; to: string }[]): LinkRoute[] {
  type End = { edge: number; id: string; box: Rect; side: Side; far: Point };
  const ends: End[] = [];
  edges.forEach((e, i) => {
    const a = boxById.get(e.from);
    const b = boxById.get(e.to);
    if (!a || !b) return;
    ends.push({ edge: i, id: e.from, box: a, side: sideFacing(a, centre(b)), far: centre(b) });
    ends.push({ edge: i, id: e.to, box: b, side: sideFacing(b, centre(a)), far: centre(a) });
  });

  // Spread the ends that share a side of a box, ordered by where their far ends lie.
  const anchor = new Map<End, Point>();
  const bySide = new Map<string, End[]>();
  for (const end of ends) {
    const key = `${end.id}|${end.side}`;
    bySide.set(key, [...(bySide.get(key) ?? []), end]);
  }
  for (const group of bySide.values()) {
    const horizontal = group[0].side === "top" || group[0].side === "bottom";
    group.sort((p, q) => (horizontal ? p.far.x - q.far.x : p.far.y - q.far.y));
    group.forEach((end, i) => anchor.set(end, along(end.box, end.side, (i + 1) / (group.length + 1))));
  }

  const routes: LinkRoute[] = [];
  edges.forEach((e, i) => {
    const [start, finish] = ends.filter((end) => end.edge === i);
    if (!start || !finish) return;
    const p0 = anchor.get(start)!;
    const p3 = anchor.get(finish)!;
    const reach = Math.min(220, Math.max(30, Math.hypot(p3.x - p0.x, p3.y - p0.y) * 0.4));
    const n0 = NORMAL[start.side];
    const n3 = NORMAL[finish.side];
    const p1 = { x: p0.x + n0.x * reach, y: p0.y + n0.y * reach };
    const p2 = { x: p3.x + n3.x * reach, y: p3.y + n3.y * reach };
    // The last few units run straight in along the side's normal, so the arrowhead meets the
    // box square on.
    const tip = { x: p3.x + n3.x * 2, y: p3.y + n3.y * 2 };
    const r = (n: number) => Math.round(n * 10) / 10;
    routes.push({
      layer: e.layer,
      from: e.from,
      to: e.to,
      d: `M ${r(p0.x)} ${r(p0.y)} C ${r(p1.x)} ${r(p1.y)} ${r(p2.x)} ${r(p2.y)} ${r(tip.x)} ${r(tip.y)}`,
    });
  });
  return routes;
}

/** Every set's routes, computed once. */
export const LINK_ROUTES: LinkRoute[] = routeAll(
  LINK_LAYERS.flatMap((layer) => layer.edges.map((e) => ({ layer: layer.id, from: e.from, to: e.to }))),
);
