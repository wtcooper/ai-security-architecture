"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";

import {
  ACTORS,
  BAND_TOKENS,
  BAND_LEFT,
  BAND_RIGHT,
  BANDS,
  BOXES,
  CHANNEL_EDGES,
  CHANNELS,
  EDGES,
  FOLDS,
  FRAMES,
  GROUPS,
  HEIGHT,
  LINK_LAYERS,
  RAILS,
  TAG_H,
  TOP_MARGIN,
  WIDTH,
  actorById,
  bandAt,
  boxById,
  type Actor,
  type Box,
  type Channel,
  type Fold,
  type LinkLayer,
  type Tag,
} from "@/lib/map-layout";
import { LINK_ROUTES } from "@/lib/map-links";
import { componentById, componentTitle, components } from "@/lib/data";
import { MAP_ABBREVIATION } from "@/lib/naming";
import type { Phase } from "@/lib/types";

type Style = { stroke: string; fill: string; badge: string };

/** A highlighted box takes a clear tint of the phase colour, so it reads at a glance. */
const tint = (color: string, pct = 20) => `color-mix(in srgb, ${color} ${pct}%, var(--paper))`;

const PHASE_STYLE: Record<Phase, Style> = {
  introduced: { stroke: "var(--introduced)", fill: tint("var(--introduced)"), badge: "var(--introduced)" },
  exposed: { stroke: "var(--exposed)", fill: tint("var(--exposed)"), badge: "var(--exposed)" },
  mitigated: { stroke: "var(--mitigated)", fill: tint("var(--mitigated)"), badge: "var(--mitigated)" },
};

/** Browsing the map, not touring a risk: highlight without claiming a phase. */
const SELECTION_STYLE: Style = { stroke: "var(--ink)", fill: tint("var(--ink)", 9), badge: "var(--ink)" };

/** Unhighlighted parts recede while a risk is lit, so the lit path stands out. */
const DIM = 0.42;

/** Which band a point falls in, for tinting boxes and group outlines. */
const bandOf = (x: number, y: number) => bandAt(x, y) ?? "application";

/** What the map writes on a box: CoSAI's title, or its PEP abbreviation on the drawing. */
const mapLabel = (id: string) => MAP_ABBREVIATION[id] ?? componentTitle(id);

/** How many components write to a lifted sink: its in-degree in CoSAI's edge list. */
const writersOf = (id: string) =>
  new Set([
    ...(componentById.get(id)?.edges?.from ?? []),
    ...components.filter((c) => c.edges?.to?.includes(id)).map((c) => c.id),
  ]).size;

/** Every component CoSAI connects to each component, either way: the selection's neighbours. */
const NEIGHBOURS = new Map<string, Set<string>>();
for (const c of components) {
  for (const to of c.edges?.to ?? []) {
    if (!NEIGHBOURS.has(c.id)) NEIGHBOURS.set(c.id, new Set());
    if (!NEIGHBOURS.has(to)) NEIGHBOURS.set(to, new Set());
    NEIGHBOURS.get(c.id)!.add(to);
    NEIGHBOURS.get(to)!.add(c.id);
  }
}

/** Every port tag, with the channel it belongs to and, for an arm, where it lands. */
const ALL_TAGS: { tag: Tag; channel: Channel; to?: string }[] = CHANNELS.flatMap((channel) => [
  { tag: channel.egress, channel },
  ...channel.arms.map((arm) => ({ tag: arm, channel, to: arm.to })),
]);

const tagInside = (t: Tag, b: Box) =>
  t.x >= b.x && t.x + t.w <= b.x + b.w && t.y >= b.y && t.y + TAG_H <= b.y + b.h;

/** Rows of tags sitting inside each box: its title moves up to leave them room. */
const TAG_ROWS = new Map(
  BOXES.map((b) => [b.id, new Set(ALL_TAGS.filter((t) => tagInside(t.tag, b)).map((t) => t.tag.y)).size]),
);

const LAYER_BY_ID = new Map(LINK_LAYERS.map((l) => [l.id, l]));

/** How a drawn-on-demand link reads: a consult dashed, a hosting relation dotted, a write solid. */
const LAYER_DASH: Record<LinkLayer["style"], string | undefined> = {
  consult: "6 4",
  hosts: "0.5 5",
  flow: undefined,
};

const insideRect = (t: Tag, r: { x: number; y: number; w: number; h: number }) =>
  t.x >= r.x && t.x + t.w <= r.x + r.w && t.y >= r.y && t.y + TAG_H <= r.y + r.h;

const listOf = (ids: string[]) => {
  const names = [...new Set(ids)].map(componentTitle);
  return names.length < 3 ? names.join(" and ") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
};

/**
 * Wrap a label into the fewest lines that fit the box, splitting where the longest line is
 * shortest. Widths are estimated from the font size; the display face averages ~0.55em.
 */
function wrapLabel(label: string, width: number, size: number): string[] {
  const perLine = Math.max(6, Math.floor((width - 14) / (size * 0.55)));
  const words = label.split(" ");
  if (label.length <= perLine || words.length === 1) return [label];
  let best: string[] = [label];
  let bestMax = Infinity;
  // Two or three lines: try every split and keep the most balanced one that fits.
  for (let i = 1; i < words.length; i++) {
    const two = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    const max = Math.max(...two.map((l) => l.length));
    if (max <= perLine && max < bestMax) [best, bestMax] = [two, max];
  }
  if (bestMax !== Infinity) return best;
  for (let i = 1; i < words.length - 1; i++) {
    for (let j = i + 1; j < words.length; j++) {
      const three = [words.slice(0, i), words.slice(i, j), words.slice(j)].map((w) => w.join(" "));
      const max = Math.max(...three.map((l) => l.length));
      if (max < bestMax) [best, bestMax] = [three, max];
    }
  }
  if (bestMax <= perLine || words.length < 4) return best;
  // A long title in a narrow, tall box: four lines.
  for (let i = 1; i < words.length - 2; i++) {
    for (let j = i + 1; j < words.length - 1; j++) {
      for (let k = j + 1; k < words.length; k++) {
        const four = [words.slice(0, i), words.slice(i, j), words.slice(j, k), words.slice(k)].map((w) => w.join(" "));
        const max = Math.max(...four.map((l) => l.length));
        if (max < bestMax) [best, bestMax] = [four, max];
      }
    }
  }
  return best;
}

/**
 * A label set slightly smaller reads better than one broken onto another line, so the font
 * gives up to 14% before a line is added, and never more than three lines are used.
 */
function fitLabel(label: string, width: number, size: number): { lines: string[]; size: number } {
  const lines = wrapLabel(label, width, size);
  for (const scale of [0.93, 0.86, 0.8]) {
    if (lines.length === 1) break;
    const smaller = wrapLabel(label, width, size * scale);
    if (smaller.length < lines.length && (scale < 0.8 || smaller.length <= 3)) {
      return { lines: smaller, size: size * scale };
    }
  }
  if (lines.length > 3) return { lines: wrapLabel(label, width, size * 0.8), size: size * 0.8 };
  return { lines, size };
}

interface RiskMapProps {
  phase: Phase;
  /** CoSAI component ids highlighted at this step. */
  active: string[];
  /** Optional step numbers to pin on boxes, used by the incident flows. */
  stepMarks?: Record<string, number>;
  /** Highlight as a plain selection — no phase colour, no phase badge. */
  selectionOnly?: boolean;
  onSelect?: (componentId: string) => void;
  /** On a phone, zoom to this component (a chip tapped beside the map) instead of the whole lit set. */
  focus?: string;
  className?: string;
}

const MIN_ZOOM = 0.6;
const MAX_ZOOM = 6;
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** The rectangle a component, group or actor occupies, for framing it on a phone. */
function rectOf(id: string) {
  const r = boxById.get(id) ?? GROUPS.find((g) => g.id === id) ?? actorById.get(id);
  return r ? { x: r.x, y: r.y, w: r.w, h: r.h } : undefined;
}

type View = { k: number; x: number; y: number };
const HOME: View = { k: 1, x: 0, y: 0 };

/** The view that frames what a step lights (on a phone) or a focused chip (anywhere). */
function frameFor(
  mobile: boolean,
  focus: string | undefined,
  active: string[],
  framed: boolean,
): { view?: View; framed: boolean } {
  if (!mobile && !focus) return { view: framed ? HOME : undefined, framed: false };
  const rects = (focus ? [focus] : active).map(rectOf).filter((r) => r !== undefined);
  if (!rects.length) return { view: HOME, framed: true };
  const pad = 24;
  const x0 = Math.min(...rects.map((r) => r.x)) - pad;
  const y0 = Math.min(...rects.map((r) => r.y)) - pad;
  const x1 = Math.max(...rects.map((r) => r.x + r.w)) + pad;
  const y1 = Math.max(...rects.map((r) => r.y + r.h)) + pad;
  const k = clamp(Math.min(WIDTH / (x1 - x0), (HEIGHT + TOP_MARGIN) / (y1 - y0)), 1, 2.5);
  const centre = { x: WIDTH / 2, y: (HEIGHT - TOP_MARGIN) / 2 };
  return { view: { k, x: centre.x - k * ((x0 + x1) / 2), y: centre.y - k * ((y0 + y1) / 2) }, framed: true };
}

export function RiskMap({
  phase,
  active,
  stepMarks,
  selectionOnly,
  onSelect,
  focus,
  className,
}: RiskMapProps) {
  const activeSet = new Set(active);
  const style = selectionOnly ? SELECTION_STYLE : PHASE_STYLE[phase];
  // While a risk is lit, everything else steps back. A plain selection keeps the map whole and
  // outlines what the selected component connects to instead.
  const dim = !selectionOnly && activeSet.size > 0;
  const selected = selectionOnly && active.length === 1 ? active[0] : undefined;
  const neighbours = selected ? (NEIGHBOURS.get(selected) ?? new Set<string>()) : new Set<string>();
  const markerId = `arrow-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const svgRef = useRef<SVGSVGElement>(null);
  const [view, setView] = useState<View>(HOME);
  const [panning, setPanning] = useState(false);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const moved = useRef(false);
  const captured = useRef(false);
  // Live pointers, for two-finger pinch on touch screens. touch-action: none suppresses the
  // browser's own gesture, so the zoom has to be implemented here or a phone gets no zoom at all.
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; mid: { x: number; y: number } } | null>(null);
  // The page scrolls past the map: the wheel zooms only after a click into it (until the pointer
  // leaves), with ⌘/Ctrl held, or as a trackpad pinch, which arrives as Ctrl + wheel. On a touch
  // screen one finger scrolls the page and two pinch and pan.
  const engaged = useRef(false);
  // The hint is drawn in map units, so it keeps the map's on-screen scale to stay at a fixed size.
  const [hintScale, setHintScale] = useState<number | null>(null);
  const hintTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(hintTimer.current), []);

  // On a phone the whole drawing is shown at its own proportions, and each step zooms to what
  // it lights, so the lit boxes are legible without the visitor having to find them.
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const update = () => setMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // A focused chip zooms the map on any screen; on a phone each step also zooms to what it
  // lights. On a desktop the view is otherwise left as the visitor set it, and only a zoom made
  // for a chip is undone when the step moves on. Adjusted while rendering, when the step changes.
  const frameSig = `${mobile ? "phone" : "desk"}|${focus ?? ""}|${active.join(",")}`;
  const [frame, setFrame] = useState({ sig: "", framed: false });
  if (frame.sig !== frameSig) {
    const next = frameFor(mobile, focus, active, frame.framed);
    setFrame({ sig: frameSig, framed: next.framed });
    if (next.view) setView(next.view);
  }

  // Link sets drawn on demand, on a laptop or desktop: the edges the map otherwise shows as
  // port tags or as a sink, drawn as curves over the dimmed map.
  const [layers, setLayers] = useState<Set<string>>(() => new Set());
  const shownLayers = mobile ? new Set<string>() : layers;
  const routes = LINK_ROUTES.filter((r) => shownLayers.has(r.layer));
  const linking = routes.length > 0;
  const linkEnds = new Set(routes.flatMap((r) => [r.from, r.to]));
  const drawnConcerns = new Set(
    CHANNEL_EDGES.filter((e) => routes.some((r) => r.from === e.from && r.to === e.to)).map((e) => e.concern),
  );
  const toggleLayer = (id: string) =>
    setLayers((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  // On a phone, CoSAI's subcategories fold into one tile each until something inside is lit
  // or the visitor opens one. What the visitor opened or folded holds until the step changes.
  const lit = new Set([...active, ...(focus ? [focus] : []), ...Object.keys(stepMarks ?? {})]);
  const [foldState, setFoldState] = useState<{ sig: string; open: Record<string, boolean> }>({
    sig: "",
    open: {},
  });
  const foldOverrides = foldState.sig === frameSig ? foldState.open : {};
  const foldOpen = (f: Fold) =>
    !mobile || (foldOverrides[f.id] ?? (lit.has(f.id) || f.members.some((m) => lit.has(m))));
  const folded = FOLDS.filter((f) => !foldOpen(f));
  const foldedIds = new Set(folded.map((f) => f.id));
  const foldOf = new Map(folded.flatMap((f) => f.members.map((m) => [m, f.id] as const)));
  const setAllFolds = (open: boolean) =>
    setFoldState({ sig: frameSig, open: Object.fromEntries(FOLDS.map((f) => [f.id, open])) });

  /** Client coordinates -> the map's own coordinate space. */
  const toMap = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    const ctm = svg?.getScreenCTM();
    if (!svg || !ctm) return { x: 0, y: 0 };
    const point = svg.createSVGPoint();
    point.x = clientX;
    point.y = clientY;
    const { x, y } = point.matrixTransform(ctm.inverse());
    return { x, y };
  }, []);

  /** Zoom about a fixed point, so the thing under the cursor stays under the cursor. */
  const zoomAbout = useCallback((factor: number, at: { x: number; y: number }) => {
    setView((v) => {
      const k = clamp(v.k * factor, MIN_ZOOM, MAX_ZOOM);
      const ratio = k / v.k;
      return { k, x: at.x - (at.x - v.x) * ratio, y: at.y - (at.y - v.y) * ratio };
    });
  }, [setView]);

  // Wheel needs a non-passive listener to stop the page scrolling underneath. A two-finger
  // touch gesture likewise cancels its touchmove, or the browser would scroll the page too.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      if (!engaged.current && !e.ctrlKey && !e.metaKey) {
        setHintScale(svg.getScreenCTM()?.a ?? 1);
        clearTimeout(hintTimer.current);
        hintTimer.current = setTimeout(() => setHintScale(null), 1500);
        return;
      }
      e.preventDefault();
      zoomAbout(e.deltaY < 0 ? 1.12 : 1 / 1.12, toMap(e.clientX, e.clientY));
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 1) e.preventDefault();
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    svg.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => {
      svg.removeEventListener("wheel", onWheel);
      svg.removeEventListener("touchmove", onTouchMove);
    };
  }, [toMap, zoomAbout]);

  // Pointer capture is deliberately not taken until the pointer has actually moved: capturing
  // on pointerdown redirects the following click to the <svg>, so it never reaches the box the
  // visitor was aiming at.
  const startPan = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (e.pointerType === "mouse") {
      engaged.current = true;
      setHintScale(null);
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      // Second finger down: stop panning, start pinching.
      const [a, b] = [...pointers.current.values()];
      pinch.current = {
        dist: Math.hypot(a.x - b.x, a.y - b.y),
        mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      };
      drag.current = null;
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }
    moved.current = false;
    captured.current = false;
    // One finger on a touch screen scrolls the page; moving the map takes two.
    if (e.pointerType === "touch") return;
    drag.current = { x: e.clientX, y: e.clientY };
  };

  const doPan = (e: React.PointerEvent<SVGSVGElement>) => {
    if (pointers.current.has(e.pointerId)) {
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (pinch.current && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      if (dist > 0 && pinch.current.dist > 0) {
        zoomAbout(dist / pinch.current.dist, toMap(mid.x, mid.y));
      }
      // Two-finger drag pans as well, which is what fingers expect mid-pinch.
      const before = toMap(pinch.current.mid.x, pinch.current.mid.y);
      const after = toMap(mid.x, mid.y);
      setView((v) => ({ ...v, x: v.x + (after.x - before.x), y: v.y + (after.y - before.y) }));
      pinch.current = { dist, mid };
      return;
    }
    const from = drag.current;
    if (!from) return;
    if (!moved.current) {
      if (Math.abs(e.clientX - from.x) + Math.abs(e.clientY - from.y) <= 3) return;
      moved.current = true;
      captured.current = true;
      setPanning(true);
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const a = toMap(from.x, from.y);
    const b = toMap(e.clientX, e.clientY);
    drag.current = { x: e.clientX, y: e.clientY };
    setView((v) => ({ ...v, x: v.x + (b.x - a.x), y: v.y + (b.y - a.y) }));
  };

  const endPan = (e: React.PointerEvent<SVGSVGElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    drag.current = null;
    if (captured.current) {
      captured.current = false;
      setPanning(false);
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    }
  };

  // A drag that ends over a box should not also select it.
  const select = onSelect
    ? (id: string) => {
        if (!moved.current) onSelect(id);
      }
    : undefined;

  const openFold = (id: string) => {
    if (!moved.current) setFoldState({ sig: frameSig, open: { ...foldOverrides, [id]: true } });
  };

  const centre = { x: WIDTH / 2, y: HEIGHT / 2 };

  /** A drawn edge is lit when both its ends are lit, or it touches the selected component. */
  const edgeLit = (from: string, to: string) =>
    selected ? from === selected || to === selected : activeSet.has(from) && activeSet.has(to);

  /** A port tag is lit when an edge it carries is. */
  const tagLit = (channel: Channel, to?: string) =>
    CHANNEL_EDGES.some(
      (e) => e.concern === channel.concern && (to === undefined || e.to === to) && edgeLit(e.from, e.to),
    );

  return (
    <div className={`relative ${className ?? ""}`}>
      <svg
        ref={svgRef}
        viewBox={`0 ${-TOP_MARGIN} ${WIDTH} ${HEIGHT + TOP_MARGIN}`}
        className="block h-full w-full"
        // A group, not an image: the boxes and folded groups inside are buttons, and children of
        // an image are hidden from screen readers.
        role="group"
        aria-roledescription="map"
        aria-label={
          selectionOnly
            ? "AI system component map. Select a component to read about it."
            : `AI system component map, highlighting where the risk is ${phase}`
        }
        onPointerDown={startPan}
        onPointerMove={doPan}
        onPointerUp={endPan}
        onPointerCancel={endPan}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") engaged.current = false;
        }}
        style={{
          touchAction: "pan-x pan-y",
          cursor: panning ? "grabbing" : "grab",
          maxHeight: "inherit",
          aspectRatio: mobile ? `${WIDTH} / ${HEIGHT + TOP_MARGIN}` : undefined,
        }}
      >
        <defs>
          {[
            { id: markerId, fill: "var(--ink-3)" },
            { id: `${markerId}-lit`, fill: style.stroke },
            { id: `${markerId}-ink`, fill: "var(--ink)" },
          ].map((m) => (
            <marker
              key={m.id}
              id={m.id}
              viewBox="0 0 8 8"
              refX="6.5"
              refY="4"
              markerUnits="userSpaceOnUse"
              markerWidth="9"
              markerHeight="9"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 7 4 L 0 7 z" fill={m.fill} />
            </marker>
          ))}
        </defs>

        <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
          <Bands />
          <Rails />
          <Frames hidden={foldedIds} />
          <Groups onSelect={select} selected={active} hidden={foldedIds} />

          <g>
            {EDGES.filter(
              // A pair CoSAI declares both ways is listed twice on one path; draw it once.
              (edge, i) =>
                (!edge.both || EDGES.findIndex((e) => e.both && e.d === edge.d) === i) &&
                // An edge inside a folded group is part of what the tile stands for.
                !(foldOf.has(edge.from) && foldOf.get(edge.from) === foldOf.get(edge.to)),
            ).map((edge) => {
              const lit = edgeLit(edge.from, edge.to) || (edge.both && edgeLit(edge.to, edge.from));
              return (
                <path
                  key={`${edge.from}->${edge.to}`}
                  d={edge.d}
                  fill="none"
                  stroke={lit ? style.stroke : "var(--ink-3)"}
                  strokeWidth={lit ? 2.25 : edge.soft ? 1.25 : 1.5}
                  strokeDasharray={edge.soft ? "4 4" : undefined}
                  markerEnd={`url(#${lit ? `${markerId}-lit` : markerId})`}
                  markerStart={edge.both ? `url(#${lit ? `${markerId}-lit` : markerId})` : undefined}
                  opacity={lit ? 1 : dim || linking ? 0.3 : edge.soft ? 0.6 : 0.8}
                  style={{ transition: "stroke 200ms, opacity 200ms" }}
                />
              );
            })}
          </g>

          {folded.map((fold) => (
            <FoldTile
              key={fold.id}
              fold={fold}
              lit={fold.members.some((m) => activeSet.has(m))}
              dimmed={(dim && !fold.members.some((m) => activeSet.has(m))) || linking}
              style={style}
              onOpen={() => openFold(fold.id)}
            />
          ))}

          {ACTORS.map((actor) => (
            <MapActor
              key={actor.id}
              actor={actor}
              active={activeSet.has(actor.id)}
              dimmed={(dim && !activeSet.has(actor.id)) || linking}
              style={style}
              arrow={`url(#${markerId})`}
              stepMark={stepMarks?.[actor.id]}
              onSelect={select}
            />
          ))}

          {BOXES.filter((box) => !foldOf.has(box.id)).map((box) => (
            <MapBox
              key={box.id}
              box={box}
              active={activeSet.has(box.id)}
              neighbour={neighbours.has(box.id) || linkEnds.has(box.id)}
              dimmed={(dim || linking) && !activeSet.has(box.id) && !linkEnds.has(box.id)}
              phase={phase}
              style={style}
              showBadge={!selectionOnly}
              stepMark={stepMarks?.[box.id]}
              onSelect={select}
            />
          ))}

          {routes.map((r) => {
            const layer = LAYER_BY_ID.get(r.layer)!;
            const on = edgeLit(r.from, r.to);
            return (
              <g key={`${r.layer}:${r.from}->${r.to}`}>
                <title>{`${layer.label}: ${componentTitle(r.from)} → ${componentTitle(r.to)}`}</title>
                {/* A paper casing keeps each line legible where it crosses a box. */}
                <path d={r.d} fill="none" stroke="var(--paper)" strokeWidth={5} opacity={0.8} />
                <path
                  d={r.d}
                  fill="none"
                  stroke={on ? style.stroke : "var(--ink)"}
                  strokeWidth={on ? 2.25 : layer.style === "hosts" ? 2.4 : 1.6}
                  strokeDasharray={LAYER_DASH[layer.style]}
                  strokeLinecap={layer.style === "hosts" ? "round" : "butt"}
                  markerEnd={`url(#${on ? `${markerId}-lit` : `${markerId}-ink`})`}
                />
              </g>
            );
          })}

          {ALL_TAGS.filter(
            ({ tag, channel }) =>
              !drawnConcerns.has(channel.concern) && !folded.some((f) => insideRect(tag, f)),
          ).map(({ tag, channel, to }) => (
            <PortTag
              key={`${channel.concern}-${to ?? "out"}`}
              tag={tag}
              channel={channel}
              to={to}
              lit={tagLit(channel, to)}
              dimmed={(dim && !tagLit(channel, to)) || linking}
              style={style}
            />
          ))}

          <Legend dimmed={dim || linking} arrow={`url(#${markerId})`} />
        </g>

        {/* Rendered only once a wheel has asked for it: the map is server-rendered, and the
            key name comes from the browser. */}
        {hintScale !== null && (
          <foreignObject
            x={0}
            y={-TOP_MARGIN}
            width={WIDTH}
            height={HEIGHT + TOP_MARGIN}
            aria-hidden
            style={{ pointerEvents: "none" }}
          >
            <div style={{ display: "flex", height: "100%", alignItems: "center", justifyContent: "center" }}>
              <span
                style={{
                  background: "var(--ink)",
                  color: "var(--paper)",
                  borderRadius: 6 / hintScale,
                  padding: `${8 / hintScale}px ${12 / hintScale}px`,
                  font: `500 ${12 / hintScale}px/1.3 var(--font-body, sans-serif)`,
                }}
              >
                {/Mac|iPhone|iPad/.test(navigator.userAgent) ? "⌘" : "Ctrl"} + scroll to zoom, or click into the map
              </span>
            </div>
          </foreignObject>
        )}
      </svg>

      <ZoomControls
        zoom={view.k}
        onIn={() => zoomAbout(1.3, centre)}
        onOut={() => zoomAbout(1 / 1.3, centre)}
        onReset={() => setView(HOME)}
      >
        {!mobile && (
          <LinkLayersMenu
            on={layers}
            onToggle={toggleLayer}
            onAll={(all) => setLayers(new Set(all ? LINK_LAYERS.map((l) => l.id) : []))}
          />
        )}
      </ZoomControls>
      {mobile && (
        <div className="mt-1.5 flex items-start justify-between gap-3">
          <p className="text-[12px] leading-snug text-ink-3">
            Groups stay folded until something in them is lit; tap one to open it. Pinch to zoom;
            drag with two fingers to move.
          </p>
          <button
            type="button"
            onClick={() => setAllFolds(folded.length > 0)}
            className="shrink-0 rounded-lg border border-line-strong bg-paper px-3 py-2 text-[12.5px] font-medium text-ink-2"
          >
            {folded.length > 0 ? "Open all" : "Fold all"}
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Zoom controls as real buttons over the drawing's corner, so they keep a finger-sized target
 * on a phone, where the drawing itself is shown at a third of its size.
 */
function ZoomControls({
  zoom,
  onIn,
  onOut,
  onReset,
  children,
}: {
  zoom: number;
  onIn: () => void;
  onOut: () => void;
  onReset: () => void;
  children?: React.ReactNode;
}) {
  const buttons = [
    { label: "Zoom in", onClick: onIn, glyph: <><path d="M -6 0 H 6" /><path d="M 0 -6 V 6" /></> },
    { label: "Zoom out", onClick: onOut, glyph: <path d="M -6 0 H 6" /> },
    {
      label: "Reset view",
      onClick: onReset,
      glyph: (
        <>
          <path d="M -5.5 -5.5 H 5.5 V 5.5 H -5.5 Z" />
          <path d="M -2 -2 H 2 V 2 H -2 Z" />
        </>
      ),
    },
  ];
  return (
    <div className="pointer-events-none absolute right-1.5 top-1.5 flex items-center gap-1.5">
      {children}
      {zoom !== 1 && (
        <span className="mr-1 font-mono text-[11px] text-ink-3">{Math.round(zoom * 100)}%</span>
      )}
      {buttons.map((b) => (
        <button
          key={b.label}
          type="button"
          aria-label={b.label}
          title={b.label}
          onClick={b.onClick}
          className="pointer-events-auto grid h-11 w-11 place-items-center rounded-lg border border-line-strong bg-paper/90 text-ink-2 shadow-sm transition-colors hover:border-ink-3 hover:text-ink lg:h-8 lg:w-8"
        >
          <svg viewBox="-9 -9 18 18" className="h-4 w-4" aria-hidden>
            <g fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
              {b.glyph}
            </g>
          </svg>
        </button>
      ))}
    </div>
  );
}

/**
 * The link sets the map hides by default, drawn on request. A menu beside the zoom buttons, so
 * it costs the drawing no room; each row shows the line style that set is drawn in.
 */
function LinkLayersMenu({
  on,
  onToggle,
  onAll,
}: {
  on: Set<string>;
  onToggle: (id: string) => void;
  onAll: (all: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  // Close on a press outside the menu, or on Escape (which returns focus to the button).
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const all = on.size === LINK_LAYERS.length;
  return (
    <div ref={root} className="pointer-events-auto relative">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
        className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[12.5px] font-medium shadow-sm transition-colors ${
          on.size
            ? "border-ink bg-ink text-paper"
            : "border-line-strong bg-paper/90 text-ink-2 hover:border-ink-3 hover:text-ink"
        }`}
      >
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden>
          <g fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round">
            <circle cx="3.5" cy="12.5" r="2" />
            <circle cx="12.5" cy="3.5" r="2" />
            <path d="M 5 11 C 8 11 8 5 11 5" strokeDasharray="2 2" />
          </g>
        </svg>
        Hidden links
        {on.size > 0 && <span className="font-mono text-[11px] opacity-80">{on.size}</span>}
      </button>
      {open && (
        <div
          id={panelId}
          role="group"
          aria-label="Draw the links the map hides"
          className="absolute right-0 top-full z-20 mt-1.5 w-[340px] rounded-xl border border-line bg-paper p-3 text-left shadow-lg"
        >
          <p className="px-1 text-[12.5px] leading-snug text-ink-2">
            CoSAI links the map shows as matching tags or as a sink. Draw a set to follow each one.
          </p>
          <ul className="mt-2 space-y-0.5">
            {LINK_LAYERS.map((layer) => (
              <li key={layer.id}>
                <label className="flex cursor-pointer items-start gap-2.5 rounded-lg px-1.5 py-1.5 hover:bg-mist">
                  <input
                    type="checkbox"
                    checked={on.has(layer.id)}
                    onChange={() => onToggle(layer.id)}
                    className="mt-[3px] h-4 w-4 shrink-0 accent-[var(--ink)]"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-[13px] font-medium text-ink">
                      {layer.label}
                      <span className="font-mono text-[11px] font-normal text-ink-3">{layer.edges.length}</span>
                      <svg viewBox="0 0 36 8" className="ml-auto h-2 w-9 shrink-0" aria-hidden>
                        <path
                          d="M 1 4 H 35"
                          stroke="var(--ink)"
                          strokeWidth={layer.style === "hosts" ? 2.4 : 1.6}
                          strokeDasharray={LAYER_DASH[layer.style]}
                          strokeLinecap={layer.style === "hosts" ? "round" : "butt"}
                        />
                      </svg>
                    </span>
                    <span className="mt-0.5 block text-[12px] leading-snug text-ink-3">{layer.note}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex justify-end border-t border-line pt-2">
            <button
              type="button"
              onClick={() => onAll(!all)}
              className="rounded-md px-2 py-1 text-[12.5px] font-medium text-ink-2 hover:bg-mist hover:text-ink"
            >
              {all ? "Hide all" : "Draw all"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * A CoSAI subcategory folded into one tile on a phone: its name, large enough to read with the
 * whole map on screen, and how many components it holds. Tapping it opens it.
 */
function FoldTile({
  fold,
  lit,
  dimmed,
  style,
  onOpen,
}: {
  fold: Fold;
  lit: boolean;
  dimmed: boolean;
  style: Style;
  onOpen: () => void;
}) {
  const t = BAND_TOKENS[bandOf(fold.x + 8, fold.y + 8)];
  const label = componentById.has(fold.id) ? componentTitle(fold.id) : fold.label;
  const count = `${fold.members.length} components`;
  // The largest type that fits: the label wrapped into as few lines as the tile allows.
  let size = Math.min(46, fold.h * 0.34);
  let lines = wrapLabel(label, fold.w - 12, size);
  const fits = () =>
    lines.every((l) => l.length * size * 0.56 <= fold.w - 28) &&
    lines.length * size * 1.12 + size * 0.95 <= fold.h - 24;
  while (!fits() && size > 16) {
    size -= 2;
    lines = wrapLabel(label, fold.w - 12, size);
  }
  const lineHeight = size * 1.12;
  const sub = Math.round(size * 0.6);
  const block = lines.length * lineHeight + sub * 1.4;
  const firstY = fold.y + fold.h / 2 - block / 2 + lineHeight / 2;
  const open = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onOpen();
    }
  };
  return (
    <g
      role="button"
      tabIndex={0}
      aria-expanded={false}
      aria-label={`${label}: ${count}, folded. Open it.`}
      onClick={onOpen}
      onKeyDown={open}
      style={{ cursor: "pointer", opacity: dimmed ? DIM : 1, transition: "opacity 200ms" }}
    >
      <rect
        x={fold.x}
        y={fold.y}
        width={fold.w}
        height={fold.h}
        rx={12}
        fill={lit ? style.fill : `color-mix(in srgb, ${t.rail} 9%, var(--paper))`}
        stroke={lit ? style.stroke : t.rail}
        strokeWidth={2.5}
      />
      <text
        textAnchor="middle"
        dominantBaseline="central"
        fill={lit ? "var(--ink)" : t.rail}
        style={{ font: `700 ${size}px var(--font-display), sans-serif`, pointerEvents: "none" }}
      >
        {lines.map((line, i) => (
          <tspan key={i} x={fold.x + fold.w / 2} y={firstY + i * lineHeight}>
            {line}
          </tspan>
        ))}
      </text>
      <text
        x={fold.x + fold.w / 2}
        y={firstY + (lines.length - 1) * lineHeight + lineHeight / 2 + sub * 0.9}
        textAnchor="middle"
        dominantBaseline="central"
        fill="var(--ink-2)"
        style={{ font: `500 ${sub}px var(--font-mono-id), monospace`, pointerEvents: "none" }}
      >
        {count}
      </text>
      {/* A plus in the corner says the tile opens. */}
      <g transform={`translate(${fold.x + fold.w - 20} ${fold.y + 20})`} style={{ pointerEvents: "none" }}>
        <circle r={12} fill="var(--paper)" stroke={t.rail} strokeWidth={2} />
        <path d="M -5.5 0 H 5.5 M 0 -5.5 V 5.5" stroke={t.rail} strokeWidth={2.4} strokeLinecap="round" />
      </g>
    </g>
  );
}

function Bands() {
  return (
    <g>
      {BANDS.map((band) => {
        const t = BAND_TOKENS[band.id];
        const midY = band.y + band.height / 2;
        // A rotated label longer than its band splits at the space onto two stacked lines,
        // so the compressed bands keep the full wording at full size.
        const label = band.label.toUpperCase();
        const fits = label.length * 9.8 < band.height - 8;
        const lines = fits ? [label] : label.split(" ");
        const x0 = band.x ?? BAND_LEFT;
        const w = band.width ?? BAND_RIGHT - BAND_LEFT;
        if (band.x !== undefined) {
          // A column band: the rail runs across its top and the label reads across it.
          return (
            <g key={band.id}>
              <rect x={x0} y={band.y} width={w} height={band.height} rx={10} fill={t.fill} />
              <rect x={x0} y={band.y} width={w} height={4} rx={2} fill={t.rail} />
              <text
                x={x0 + w / 2}
                y={band.y + 28}
                textAnchor="middle"
                fill={t.rail}
                style={{ font: "700 13.5px var(--font-mono-id), monospace", letterSpacing: "0.11em" }}
              >
                {band.hint && <title>{band.hint}</title>}
                {label}
              </text>
            </g>
          );
        }
        return (
          <g key={band.id}>
            <rect x={x0} y={band.y} width={w} height={band.height} rx={10} fill={t.fill} />
            <rect x={x0} y={band.y} width={4} height={band.height} rx={2} fill={t.rail} />
            {lines.map((line, i) => {
              const x = lines.length > 1 ? (i === 0 ? 60 : 76) : 74;
              return (
                <text
                  key={line}
                  x={x}
                  y={midY}
                  textAnchor="middle"
                  transform={`rotate(-90 ${x} ${midY})`}
                  fill={t.rail}
                  style={{
                    font: "700 13.5px var(--font-mono-id), monospace",
                    letterSpacing: "0.11em",
                  }}
                >
                  {line}
                </text>
              );
            })}
          </g>
        );
      })}
    </g>
  );
}

function Rails() {
  return (
    <g>
      {RAILS.map((rail) => {
        const midY = rail.y + rail.height / 2;
        return (
          <g key={rail.label}>
            <path
              d={`M 42 ${rail.y + 6} L 34 ${rail.y + 14} L 34 ${rail.y + rail.height - 14} L 42 ${
                rail.y + rail.height - 6
              }`}
              fill="none"
              stroke="var(--line-strong)"
              strokeWidth={1.25}
            />
            <text
              x={20}
              y={midY}
              textAnchor="middle"
              transform={`rotate(-90 20 ${midY})`}
              fill="var(--ink-2)"
              style={{ font: "700 17px var(--font-display), sans-serif" }}
            >
              {rail.label}
            </text>
          </g>
        );
      })}
    </g>
  );
}

/** CoSAI subcategories named by a light frame, as CoSAI's own diagram nests them. */
function Frames({ hidden }: { hidden: Set<string> }) {
  return (
    <g style={{ pointerEvents: "none" }}>
      {FRAMES.filter((f) => !hidden.has(f.id)).map((f) => {
        const t = BAND_TOKENS[bandOf(f.x + 8, f.y + 8)];
        return (
          <g key={f.id}>
            <rect
              x={f.x}
              y={f.y}
              width={f.w}
              height={f.h}
              rx={10}
              fill="none"
              stroke={t.rail}
              strokeWidth={1}
              strokeDasharray="3 4"
              opacity={0.55}
            />
            <text
              x={f.x + 10}
              y={f.y + 15}
              fill={t.rail}
              style={{ font: "600 11.5px var(--font-mono-id), monospace", letterSpacing: "0.1em" }}
            >
              <title>{f.hint}</title>
              {f.label.toUpperCase()}
              {f.note && (
                <tspan fill="var(--ink-3)" style={{ fontWeight: 500, letterSpacing: "0.02em" }}>
                  {`  ${f.note}`}
                </tspan>
              )}
            </text>
          </g>
        );
      })}
    </g>
  );
}

/** The Agent, drawn as a parent box: a soft panel lighter than the band it sits in. */
function Groups({
  onSelect,
  selected,
  hidden,
}: {
  onSelect?: (id: string) => void;
  selected: string[];
  hidden: Set<string>;
}) {
  const selectedSet = new Set(selected);
  return (
    <g>
      {GROUPS.filter((g) => !hidden.has(g.id)).map((group) => {
        const t = BAND_TOKENS[bandOf(group.x, group.y)];
        const interactive = Boolean(onSelect);
        const active = selectedSet.has(group.id);
        return (
          <g
            key={group.id}
            onClick={interactive ? () => onSelect?.(group.id) : undefined}
            style={{ cursor: interactive ? "pointer" : "default" }}
            tabIndex={interactive ? 0 : undefined}
            role={interactive ? "button" : undefined}
            aria-label={interactive ? group.label : undefined}
            onKeyDown={
              interactive
                ? (e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelect?.(group.id);
                    }
                  }
                : undefined
            }
          >
            <rect
              x={group.x}
              y={group.y}
              width={group.w}
              height={group.h}
              rx={14}
              fill="color-mix(in srgb, var(--paper) 45%, transparent)"
              stroke={active ? "var(--ink)" : t.rail}
              strokeWidth={active ? 1.75 : 1.25}
              strokeDasharray={active ? undefined : "6 5"}
              opacity={active ? 1 : 0.5}
              style={{ transition: "stroke 200ms, opacity 200ms" }}
            >
              <title>{group.hint}</title>
            </rect>
            <text
              x={group.x + 18}
              y={group.y + 20}
              fill={t.rail}
              style={{
                font: "700 12px var(--font-mono-id), monospace",
                letterSpacing: "0.12em",
                pointerEvents: "none",
              }}
            >
              {group.label.toUpperCase()}
            </text>
          </g>
        );
      })}
    </g>
  );
}

interface MapBoxProps {
  box: Box;
  active: boolean;
  /** Connected by a CoSAI edge to the selected component. */
  neighbour: boolean;
  dimmed: boolean;
  phase: Phase;
  style: Style;
  showBadge: boolean;
  stepMark?: number;
  onSelect?: (id: string) => void;
}

function MapBox({ box, active, neighbour, dimmed, phase, style, showBadge, stepMark, onSelect }: MapBoxProps) {
  const t = BAND_TOKENS[bandOf(box.x, box.y)];
  const interactive = Boolean(onSelect);
  const label = mapLabel(box.id);
  const fullTitle = componentTitle(box.id);
  const baseSize = box.emphasis ? 18 : box.compact ? 13 : box.group ? 15.5 : 14;
  // A lifted sink states, under its title, how many components write to it.
  const sublabel = box.liftedSink ? `${writersOf(box.id)} components write here` : box.sublabel;

  // Long labels shrink a little, then wrap onto as few lines as fit the box.
  const { lines, size: labelSize } = fitLabel(label, box.w, baseSize);
  const lineHeight = Math.round(labelSize * 1.15);
  // Port tags inside the box sit along its bottom; the title moves up to leave them room.
  const tagShift = box.group ? 0 : ((TAG_ROWS.get(box.id) ?? 0) * (TAG_H + 4)) / 2;

  // Group boxes carry their title at the top, leaving room for the children inside; a box
  // with a note under its title shifts the title up to make room.
  const titleY = box.group
    ? box.y + 22
    : box.y + box.h / 2 - tagShift - (sublabel ? 8 : 0) - ((lines.length - 1) * lineHeight) / 2;

  return (
    <g
      className={interactive && !active ? "map-box" : undefined}
      onClick={interactive ? () => onSelect?.(box.id) : undefined}
      style={{
        cursor: interactive ? "pointer" : "default",
        opacity: dimmed ? DIM : 1,
        transition: "opacity 200ms",
      }}
      tabIndex={interactive ? 0 : undefined}
      role={interactive ? "button" : undefined}
      aria-label={interactive ? `${fullTitle}${active ? `, ${phase}` : ""}` : undefined}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect?.(box.id);
              }
            }
          : undefined
      }
    >
      <title>{fullTitle}</title>
      {/* A selected component gets a soft halo, so it is found at a glance on a busy map. */}
      {active && !showBadge && (
        <rect
          x={box.x - 5}
          y={box.y - 5}
          width={box.w + 10}
          height={box.h + 10}
          rx={11}
          fill="none"
          stroke={style.stroke}
          strokeWidth={5}
          opacity={0.14}
        />
      )}
      <rect
        x={box.x}
        y={box.y}
        width={box.w}
        height={box.h}
        rx={box.group ? 10 : 7}
        fill={
          active
            ? style.fill
            : box.group
              ? "color-mix(in srgb, var(--paper) 70%, transparent)"
              : "var(--paper)"
        }
        stroke={active ? style.stroke : neighbour ? "var(--ink-2)" : t.edge}
        strokeWidth={active ? 2.25 : neighbour ? 1.75 : 1.5}
        strokeDasharray={box.liftedSink && !active ? "5 4" : undefined}
        style={{ transition: "fill 200ms, stroke 200ms" }}
      />
      <text
        x={box.x + box.w / 2}
        y={titleY}
        textAnchor="middle"
        dominantBaseline="central"
        fill={active ? "var(--ink)" : box.group ? "var(--ink-2)" : "var(--ink)"}
        style={{
          font: `${box.emphasis || box.group ? 700 : 600} ${labelSize}px var(--font-display), sans-serif`,
          letterSpacing: box.emphasis ? "-0.01em" : "0",
          pointerEvents: "none",
          transition: "fill 200ms",
        }}
      >
        {lines.map((line, i) => (
          <tspan key={i} x={box.x + box.w / 2} dy={i === 0 ? 0 : lineHeight}>
            {line}
          </tspan>
        ))}
      </text>

      {sublabel && (
        <text
          x={box.x + box.w / 2}
          y={box.group ? box.y + 39 : titleY + (lines.length - 1) * lineHeight + 18}
          textAnchor="middle"
          dominantBaseline="central"
          fill="var(--ink-2)"
          style={{
            font: "500 11.5px var(--font-mono-id), monospace",
            letterSpacing: "0.01em",
            pointerEvents: "none",
          }}
        >
          {sublabel}
        </text>
      )}

      {active && showBadge && (
        <PhaseBadge phase={phase} x={box.x + 2} y={box.y + 2} color={style.badge} />
      )}

      {stepMark !== undefined && (
        <g className="badge-in">
          <circle
            cx={box.x + box.w}
            cy={box.y}
            r={13}
            fill="var(--ink)"
            stroke="var(--paper)"
            strokeWidth={2}
          />
          <text
            x={box.x + box.w}
            y={box.y}
            textAnchor="middle"
            dominantBaseline="central"
            fill="#fff"
            style={{ font: "600 12px var(--font-mono-id), monospace", pointerEvents: "none" }}
          >
            {stepMark}
          </text>
        </g>
      )}
    </g>
  );
}

/**
 * One end of a channel: CoSAI's port idiom (its ADR-036). The egress tag, where the flows
 * leave, reads "▸ concern ⇢ n"; each landing reads "concern ▸". Matching labels stand for the
 * line that is not drawn.
 */
function PortTag({
  tag,
  channel,
  to,
  lit,
  dimmed,
  style,
}: {
  tag: Tag;
  channel: Channel;
  to?: string;
  lit: boolean;
  dimmed: boolean;
  style: Style;
}) {
  const edges = CHANNEL_EDGES.filter((e) => e.concern === channel.concern && (!to || e.to === to));
  const text = to ? `${channel.concern} ▸` : `▸ ${channel.concern} ⇢ ${channel.arms.length}`;
  const hint = to
    ? `“${channel.concern}” from ${listOf(edges.map((e) => e.from))}. CoSAI's diagram shows this as a port rather than a line; the matching tag is where it leaves.`
    : `“${channel.concern}” to ${listOf(edges.map((e) => e.to))}, each marked with a matching tag. CoSAI's diagram shows this as a port rather than lines.`;
  return (
    <g style={{ opacity: dimmed ? DIM : 1, transition: "opacity 200ms" }}>
      <title>{hint}</title>
      <rect
        x={tag.x}
        y={tag.y}
        width={tag.w}
        height={TAG_H}
        rx={TAG_H / 2}
        fill={lit ? tint(style.stroke, 14) : "var(--paper)"}
        stroke={lit ? style.stroke : "var(--ink-3)"}
        strokeWidth={lit ? 1.5 : 1}
        strokeDasharray={lit ? undefined : "3 2"}
      />
      <text
        x={tag.x + tag.w / 2}
        y={tag.y + TAG_H / 2 + 0.5}
        textAnchor="middle"
        dominantBaseline="central"
        fill={lit ? "var(--ink)" : "var(--ink-2)"}
        style={{ font: "500 10px var(--font-mono-id), monospace", pointerEvents: "none" }}
      >
        {text}
      </text>
    </g>
  );
}

/** The key, in the empty corner beside the data pipeline. */
const LEGEND = { x: 944, y: 828, w: 214, h: 190 };

function Legend({ dimmed, arrow }: { dimmed: boolean; arrow: string }) {
  const { x, y, w, h } = LEGEND;
  const row = (i: number) => y + 40 + i * 21;
  const gx = x + 14;
  const tx = x + 62;
  const rows: { key: string; label: string; glyph: (cy: number) => React.ReactNode }[] = [
    {
      key: "flow",
      label: "Data flow",
      glyph: (cy) => <path d={`M ${gx} ${cy} H ${gx + 36}`} stroke="var(--ink-3)" strokeWidth={1.5} markerEnd={arrow} />,
    },
    {
      key: "both",
      label: "Flows both ways",
      glyph: (cy) => (
        <path d={`M ${gx + 2} ${cy} H ${gx + 36}`} stroke="var(--ink-3)" strokeWidth={1.5} markerStart={arrow} markerEnd={arrow} />
      ),
    },
    {
      key: "consult",
      label: "Consulted for a verdict",
      glyph: (cy) => <path d={`M ${gx} ${cy} H ${gx + 36}`} stroke="var(--ink-3)" strokeWidth={1.25} strokeDasharray="4 4" markerEnd={arrow} />,
    },
    {
      key: "port",
      label: "Port: find the same tag",
      glyph: (cy) => <rect x={gx} y={cy - 7} width={38} height={14} rx={7} fill="var(--paper)" stroke="var(--ink-3)" strokeDasharray="3 2" />,
    },
    {
      key: "nest",
      label: "Runs inside",
      glyph: (cy) => (
        <>
          <rect x={gx} y={cy - 9} width={38} height={18} rx={4} fill="var(--paper)" stroke="var(--ink-3)" />
          <rect x={gx + 8} y={cy - 3} width={22} height={9} rx={2} fill="var(--paper)" stroke="var(--ink-3)" />
        </>
      ),
    },
    {
      key: "sink",
      label: "Sink: writes not drawn",
      glyph: (cy) => <rect x={gx} y={cy - 8} width={38} height={16} rx={4} fill="var(--paper)" stroke="var(--ink-3)" strokeDasharray="5 4" />,
    },
    {
      key: "frame",
      label: "CoSAI subcategory",
      glyph: (cy) => <rect x={gx} y={cy - 8} width={38} height={16} rx={5} fill="none" stroke="var(--ink-3)" strokeDasharray="3 4" />,
    },
  ];
  return (
    <g style={{ pointerEvents: "none", opacity: dimmed ? 0.6 : 1 }} aria-hidden>
      <rect x={x} y={y} width={w} height={h} rx={10} fill="var(--paper)" stroke="var(--line-strong)" />
      <text x={x + 14} y={y + 21} fill="var(--ink-2)" style={{ font: "700 11.5px var(--font-mono-id), monospace", letterSpacing: "0.12em" }}>
        KEY
      </text>
      {rows.map((r, i) => (
        <g key={r.key}>
          <g fill="none">{r.glyph(row(i))}</g>
          <text
            x={tx}
            y={row(i)}
            dominantBaseline="central"
            fill="var(--ink-2)"
            style={{ font: "500 12.5px var(--font-body), sans-serif" }}
          >
            {r.label}
          </text>
        </g>
      ))}
    </g>
  );
}

/**
 * The User and the external world, drawn on the boundary they cross. Dashed and unfilled so
 * they read as outside the system rather than as another component.
 */
function MapActor({
  actor,
  active,
  dimmed,
  style,
  arrow,
  stepMark,
  onSelect,
}: {
  actor: Actor;
  active: boolean;
  dimmed: boolean;
  style: Style;
  arrow: string;
  stepMark?: number;
  onSelect?: (id: string) => void;
}) {
  const cx = actor.x + actor.w / 2;
  const cy = actor.y + actor.h / 2;
  const interactive = Boolean(onSelect);
  return (
    <g
      onClick={interactive ? () => onSelect?.(actor.id) : undefined}
      style={{ cursor: interactive ? "pointer" : "default", opacity: dimmed ? DIM : 1, transition: "opacity 200ms" }}
      tabIndex={interactive ? 0 : undefined}
      role={interactive ? "button" : undefined}
      aria-label={interactive ? actor.label : undefined}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect?.(actor.id);
              }
            }
          : undefined
      }
    >
      <path
        d={actor.d}
        fill="none"
        stroke={active ? style.stroke : "var(--ink-3)"}
        strokeWidth={active ? 1.75 : 1.25}
        strokeDasharray="4 4"
        markerEnd={actor.directed ? arrow : undefined}
        opacity={active ? 1 : 0.7}
        style={{ transition: "stroke 200ms" }}
      />
      <rect
        x={actor.x}
        y={actor.y}
        width={actor.w}
        height={actor.h}
        rx={11}
        fill={active ? style.fill : "var(--paper)"}
        stroke={active ? style.stroke : "var(--ink-3)"}
        strokeWidth={active ? 1.75 : 1.25}
        strokeDasharray={active ? undefined : "4 3"}
        style={{ transition: "fill 200ms, stroke 200ms" }}
      >
        <title>{actor.hint}</title>
      </rect>
      <text
        x={cx}
        y={cy}
        textAnchor="middle"
        dominantBaseline="central"
        transform={actor.rotated ? `rotate(-90 ${cx} ${cy})` : undefined}
        fill={active ? "var(--ink)" : "var(--ink-2)"}
        style={{
          font: "600 12px var(--font-mono-id), monospace",
          letterSpacing: "0.06em",
          pointerEvents: "none",
          transition: "fill 200ms",
        }}
      >
        {actor.label.toUpperCase()}
      </text>
      {stepMark !== undefined && (
        <g className="badge-in">
          <circle
            cx={actor.x + actor.w}
            cy={actor.y}
            r={12}
            fill="var(--ink)"
            stroke="var(--paper)"
            strokeWidth={2}
          />
          <text
            x={actor.x + actor.w}
            y={actor.y}
            textAnchor="middle"
            dominantBaseline="central"
            fill="#fff"
            style={{ font: "600 12px var(--font-mono-id), monospace", pointerEvents: "none" }}
          >
            {stepMark}
          </text>
        </g>
      )}
    </g>
  );
}

/** The three phase glyphs: arrow in, warning, shield. */
function PhaseBadge({
  phase,
  x,
  y,
  color,
}: {
  phase: Phase;
  x: number;
  y: number;
  color: string;
}) {
  return (
    <g className="badge-in" style={{ pointerEvents: "none" }}>
      <circle cx={x} cy={y} r={12} fill={color} stroke="var(--paper)" strokeWidth={2} />
      <g transform={`translate(${x - 7} ${y - 7})`} fill="none" stroke="#fff" strokeWidth={1.7}>
        {phase === "introduced" && (
          <>
            <path d="M 2 7 L 12 7" strokeLinecap="round" />
            <path d="M 8 3 L 12 7 L 8 11" strokeLinecap="round" strokeLinejoin="round" />
          </>
        )}
        {phase === "exposed" && (
          <>
            <path d="M 7 2.4 L 12.6 11.6 L 1.4 11.6 Z" strokeLinejoin="round" />
            <path d="M 7 5.8 L 7 8.4" strokeLinecap="round" />
            <circle cx="7" cy="10" r="0.5" fill="#fff" stroke="none" />
          </>
        )}
        {phase === "mitigated" && (
          <path
            d="M 7 1.8 L 12.2 4 V 7.6 C 12.2 10.2 9.9 12 7 12.8 C 4.1 12 1.8 10.2 1.8 7.6 V 4 Z"
            strokeLinejoin="round"
          />
        )}
      </g>
    </g>
  );
}
