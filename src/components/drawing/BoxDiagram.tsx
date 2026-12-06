"use client";

/**
 * The boundary drawing itself: a pattern as plain boxes inside labelled trust boundaries, drawn
 * in SVG from a computed ViewSpec (layout.ts). Every word on it comes from the pattern's data:
 * a box is the block's title and its one-liner, a boundary is the zone's canonical title, an
 * arrow carries the edge's label. Numbered chips are the pattern's controls; in risk mode they
 * give way to the coded risk tags; a walk numbers its steps onto the arrows; an incident step
 * lights the boxes and arrows it touches in its phase colour; an open threat lights the places it
 * happens, outlined, and fades the rest.
 *
 * For the keyboard the drawing is one tab stop: the arrow keys move from chip to chip in number
 * order (then from tag to tag), Home and End go to the first and last, and Enter or Space picks
 * one as a click does. A faded chip or tag is skipped. A screen reader hears the drawing as a
 * group named by the page's heading and a one-sentence summary, with every chip by its number
 * and control name.
 */
import { Fragment, useId, useState, type FocusEvent, type KeyboardEvent, type MouseEvent, type ReactNode } from "react";

import { blockTab, chipColors, OVERLAY_STYLE } from "@/components/reference/flow-style";
import { controlName, riskById, riskCode, statusFor } from "@/lib/data";
import type { Archetype, Scenario } from "@/lib/types";
import { ownedControls, summaryOf, wrap, type BoundaryTone, type ViewBox, type ViewLine, type ViewSpec } from "./layout";
import { isLit, type BlockService, type BoxOption, type Highlight, type StepOverlay } from "./types";

export type DrawingPins = "risks" | "controls" | "all";

/** What the hover card shows, and where the pointer was (client coordinates). */
export interface HoverCard {
  title: string;
  body?: string;
  /** What a box holds: its sub-components, which the box itself sums up in one line. */
  holds?: string[];
  /** Where the organisation chooses the product: the box's role and the products that can play it. */
  role?: string;
  options?: BoxOption[];
  x: number;
  y: number;
}

/** Boundary outlines. No token exists for these, so they are the drawing's own four tones. */
export const BOUNDARY_TONE: Record<BoundaryTone, { stroke: string; fill: string; ink: string; dash?: string }> = {
  ours: { stroke: "#8A94A3", fill: "var(--mist)", ink: "var(--ink-2)", dash: "6 4" },
  vendor: { stroke: "#9B91C7", fill: "#FBFAFE", ink: "#4E427F", dash: "6 4" },
  outside: { stroke: "#C2877F", fill: "#FFFCFB", ink: "#8A3B2E", dash: "3 3" },
  control: { stroke: "#9AA8A0", fill: "#F7FAF8", ink: "#36573F" },
};

const reverse = (k: string) => k.split("->").reverse().join("->");
const STEP = "var(--ink)";

/** A box's small tag line, cut to the box's width: capitals at 8.5px with tracking run about 6.1px each. */
const fitTag = (text: string, width: number) => {
  const max = Math.max(8, Math.floor(width / 6.1));
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
};

export function BoxDiagram({
  archetype,
  spec,
  walk = null,
  highlight = null,
  overlay = null,
  places = null,
  pins = "controls",
  services = null,
  ownBoundary = null,
  builtWith = null,
  onPickMitigation,
  onPickRisk,
  onHover,
  transform,
  svgRef,
  labelledBy,
  className,
  style,
}: {
  archetype: Archetype;
  spec: ViewSpec;
  walk?: Scenario | null;
  highlight?: Highlight | null;
  /** An incident step replayed on the drawing; hides pins and walks while it is set. */
  overlay?: StepOverlay | null;
  /** Where an open threat happens: block ids and arrows ("from->to", either way round), lit and outlined while the rest fades. */
  places?: string[] | null;
  /** Which pins show: the numbered controls, the coded risk tags, or both. */
  pins?: DrawingPins;
  /** Block id -> the cloud service that plays it; null draws the generic components. */
  services?: Map<string, BlockService> | null;
  /** The title of the organisation's own boundary when the pattern is shown somewhere other than a cloud ("Enterprise data centre"). */
  ownBoundary?: string | null;
  /** Block id -> the framework or server the reader chose to build that box with. */
  builtWith?: Map<string, string> | null;
  onPickMitigation?: (id: string) => void;
  onPickRisk?: (id: string) => void;
  onHover?: (card: HoverCard | null) => void;
  /** Pan and zoom, applied to everything drawn. */
  transform?: string;
  svgRef?: React.Ref<SVGSVGElement>;
  /** The id of the heading that names the drawing (the page's h1); without one the drawing names itself after the pattern. */
  labelledBy?: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const summaryId = useId();
  const hintId = useId();
  /** The chip or tag that holds the drawing's one tab stop, once the reader has moved it. */
  const [current, setCurrent] = useState<string | null>(null);
  const number = new Map(archetype.mitigations.map((id, i) => [id, i + 1]));
  const blocks = new Map(archetype.blocks.map((b) => [b.id, b]));
  const edges = new Map(archetype.edges.map((e) => [`${e.from}->${e.to}`, e]));
  const showControls = pins !== "risks" && !walk && !overlay;
  const showRisks = pins !== "controls" && !overlay;

  // Controls and risks per place: a block id or an edge key.
  const controlsAt = new Map<string, string[]>();
  for (const p of archetype.pins.mitigations) {
    const key = edges.has(p.at) || blocks.has(p.at) ? p.at : reverse(p.at);
    if (!controlsAt.get(key)?.includes(p.mitigation)) controlsAt.set(key, [...(controlsAt.get(key) ?? []), p.mitigation]);
  }
  for (const b of archetype.blocks) {
    const owned = ownedControls(archetype, b);
    if (owned.length) controlsAt.set(b.id, owned);
  }
  for (const list of controlsAt.values()) list.sort((x, y) => (number.get(x) ?? 0) - (number.get(y) ?? 0));
  const risksAt = new Map<string, string[]>();
  for (const p of archetype.pins.risks) {
    const key = edges.has(p.at) || blocks.has(p.at) ? p.at : reverse(p.at);
    if (!risksAt.get(key)?.includes(p.risk)) risksAt.set(key, [...(risksAt.get(key) ?? []), p.risk]);
  }
  /** What to do at this chip, in plain words: the same sentence that leads its row on Enable. */
  const doOf = (id: string, at: string) =>
    (archetype.pins.mitigations.find((p) => (p.at === at || p.at === reverse(at)) && p.mitigation === id) ??
      // A chip on a control-plane box stands for a control pinned elsewhere: say what to do there.
      archetype.pins.mitigations.find((p) => p.mitigation === id))?.do;
  const noteOf = (kind: "mitigations" | "risks", id: string, at: string) =>
    (archetype.pins[kind] as { at: string; note?: string; mitigation?: string; risk?: string }[]).find(
      (p) => (p.at === at || p.at === reverse(at)) && (p.mitigation ?? p.risk) === id,
    )?.note;

  // A walk: step numbers per drawn arrow, and the boxes it touches. On a platform's own drawing
  // (lib/shape.ts) a step keeps the pattern's number: the later legs of a step split by an
  // inserted box are lit with it but unnumbered, and a step whose arrow is not drawn there is not.
  const lineKeys = new Set(spec.lines.map((l) => l.key));
  const steps = new Map<string, number[]>();
  const touched = new Set<string>();
  walk?.steps.forEach((s, i) => {
    if (s.skipped) return;
    const k = lineKeys.has(s.follow) ? s.follow : reverse(s.follow);
    steps.set(k, [...(steps.get(k) ?? []), ...(s.continues ? [] : [s.n ?? i + 1])]);
    for (const id of s.follow.split("->")) touched.add(id);
  });
  for (const id of [...touched]) for (let p = blocks.get(id)?.parent; p; p = blocks.get(p)?.parent) touched.add(p);
  // What this platform draws differently, and why: said in the hover help of the box or arrow.
  const shaped = archetype.drawn;
  const because = (why: string | undefined, note: string | undefined) => [why, note?.trim()].filter((t, n, all): t is string => Boolean(t) && all.indexOf(t) === n).join(" ") || undefined;
  // An incident step: the boxes it marks (and what holds them) and the arrows it rides.
  const marked = new Set<string>(Object.keys(overlay?.marks ?? {}));
  for (const id of [...marked]) for (let p = blocks.get(id)?.parent; p; p = blocks.get(p)?.parent) marked.add(p);
  const ridden = new Set<string>((overlay?.edges ?? []).flatMap((k) => [k, reverse(k)]));
  const phase = overlay ? OVERLAY_STYLE[overlay.phase] : null;
  // An open threat: the boxes and arrows it names, outlined; the ends of those arrows and what
  // holds any of them stay lit, so an arrow never floats between faded boxes.
  const placeBoxes = new Set((overlay ? null : places)?.filter((p) => !p.includes("->") && blocks.has(p)) ?? []);
  const placeLines = new Set((overlay ? null : places)?.filter((p) => p.includes("->")).flatMap((k) => [k, reverse(k)]) ?? []);
  const nearPlace = new Set<string>([...placeBoxes, ...[...placeLines].flatMap((k) => k.split("->"))]);
  for (const id of [...nearPlace]) for (let p = blocks.get(id)?.parent; p; p = blocks.get(p)?.parent) nearPlace.add(p);
  const placing = Boolean(!overlay && places?.length);
  const boxLit = (id: string) => (overlay ? marked.has(id) : placing ? nearPlace.has(id) : !walk || touched.has(id));
  const lineLit = (k: string) => (overlay ? ridden.has(k) : placing ? placeLines.has(k) : !walk || steps.has(k));
  const dim = (lit: boolean) => (lit ? 1 : 0.22);
  const chipOff = (id: string, faded = false) => (highlight?.kind === "mitigation" && !isLit(highlight, "mitigation", id)) || faded;
  const tagOff = (id: string, faded = false) => (highlight?.kind === "risk" && !isLit(highlight, "risk", id)) || faded;

  // The keyboard's way round: every chip and tag drawn, chips in number order and then tags in
  // code order (a control pinned in two places is visited twice). Faded ones are skipped.
  const stops: { key: string; chip: boolean; rank: number | string; off: boolean }[] = [];
  const chipIds = new Set<string>();
  const tagIds = new Set<string>();
  for (const { at, lit } of [...spec.boxes.map((bx) => ({ at: bx.id, lit: boxLit(bx.id) })), ...spec.lines.map((l) => ({ at: l.key, lit: lineLit(l.key) }))]) {
    if (showControls)
      for (const id of controlsAt.get(at) ?? []) {
        const n = number.get(id);
        if (!n) continue;
        chipIds.add(id);
        stops.push({ key: `c-${id}-${at}`, chip: true, rank: n, off: chipOff(id) });
      }
    if (showRisks)
      for (const id of risksAt.get(at) ?? []) {
        tagIds.add(id);
        stops.push({ key: `r-${id}-${at}`, chip: false, rank: riskCode(id), off: tagOff(id, !lit) });
      }
  }
  stops.sort((p, q) => Number(q.chip) - Number(p.chip) || (p.chip ? Number(p.rank) - Number(q.rank) : String(p.rank).localeCompare(String(q.rank))));
  const reachable = stops.filter((s) => !s.off);
  const tabStop = reachable.some((s) => s.key === current) ? current : (reachable[0]?.key ?? null);
  const onArrowKey = (e: KeyboardEvent<SVGSVGElement>) => {
    const from = (e.target as Element).closest("[data-stop]")?.getAttribute("data-stop");
    const i = stops.findIndex((s) => s.key === from);
    if (i < 0) return;
    let to: (typeof stops)[number] | undefined;
    if (e.key === "Home") to = reachable[0];
    else if (e.key === "End") to = reachable[reachable.length - 1];
    else if (e.key === "ArrowRight" || e.key === "ArrowDown") to = stops.slice(i + 1).find((s) => !s.off);
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") to = stops.slice(0, i).reverse().find((s) => !s.off);
    else return;
    e.preventDefault();
    if (!to) return;
    setCurrent(to.key);
    for (const el of e.currentTarget.querySelectorAll<SVGElement>("[data-stop]")) if (el.getAttribute("data-stop") === to.key) el.focus();
  };

  // What the drawing shows, in a sentence, for a reader who cannot see it: with a heading to name
  // the drawing it follows the heading in the name; without one it describes the drawing.
  const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  const stepCount = new Set([...steps.values()].flat()).size;
  const summary = [
    `${labelledBy ? "Trust-boundary drawing of " : ""}${count(spec.boxes.length, "component")} in ${count(spec.boundaries.length, "boundary", "boundaries")}`,
    chipIds.size ? `with ${count(chipIds.size, "numbered control")}` : "",
    tagIds.size ? `with ${count(tagIds.size, "risk tag")}` : "",
    walk && stepCount ? `with the ${count(stepCount, "step")} of “${walk.title}” numbered on its arrows` : "",
    overlay ? "with one step of an incident lit on it" : "",
  ]
    .filter(Boolean)
    .join(", ")
    .concat(".");
  const kinds = chipIds.size && tagIds.size ? "controls and risk tags" : chipIds.size ? "controls" : "risk tags";
  const picks = (chipIds.size > 0 && Boolean(onPickMitigation)) || (tagIds.size > 0 && Boolean(onPickRisk));
  const keysHint = reachable.length ? `Arrow keys move between the ${kinds} in order; Home and End go to the first and last${picks ? "; Enter selects one" : ""}.` : undefined;

  const hover = (title: string, body?: string, holds?: string[], choice?: { role?: string; options?: BoxOption[] }) => ({
    onMouseEnter: (e: MouseEvent) => onHover?.({ title, body, holds, ...choice, x: e.clientX, y: e.clientY }),
    onMouseMove: (e: MouseEvent) => onHover?.({ title, body, holds, ...choice, x: e.clientX, y: e.clientY }),
    onMouseLeave: () => onHover?.(null),
    onFocus: (e: FocusEvent) => {
      const r = (e.target as Element).getBoundingClientRect();
      onHover?.({ title, body, holds, ...choice, x: r.left + r.width / 2, y: r.bottom });
    },
    onBlur: () => onHover?.(null),
  });

  const chipHelp = (id: string, at: string, n: number) => hover(`${n} · ${controlName(id)}`, doOf(id, at) ?? "Select to open this control on Enable.");
  const chip = (id: string, at: string, cx: number, cy: number, faded = false) => {
    const n = number.get(id);
    if (!n) return null;
    const lit = highlight ? isLit(highlight, "mitigation", id) : false;
    const off = chipOff(id, faded);
    const tint = chipColors(statusFor(id));
    const name = controlName(id);
    const key = `c-${id}-${at}`;
    const help = chipHelp(id, at, n);
    return (
      <g
        key={key}
        role="button"
        tabIndex={key === tabStop ? 0 : -1}
        aria-label={`Control ${n}: ${name}`}
        data-control={id}
        data-lit={lit || undefined}
        data-stop={key}
        onClick={() => onPickMitigation?.(id)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onPickMitigation?.(id);
          }
        }}
        style={{ cursor: "pointer", opacity: off ? 0.28 : 1, outlineOffset: 2 }}
        {...help}
        onFocus={(e) => {
          setCurrent(key);
          help.onFocus(e);
        }}
      >
        <circle cx={cx} cy={cy} r={8.5} fill={lit ? "var(--chip)" : tint.background} stroke={lit ? "var(--chip)" : tint.borderColor} strokeWidth={1.2} />
        <text x={cx} y={cy + 3.4} textAnchor="middle" fontSize={9.5} fontWeight={700} fill={lit ? "#fff" : tint.color}>
          {n}
        </text>
      </g>
    );
  };

  /**
   * A chip's target: a 24px circle that draws nothing, behind the 17px chip. All of them sit under
   * every chip, so where two targets meet a chip's own circle is still its own.
   */
  const chipHit = (id: string, at: string, cx: number, cy: number) => {
    const n = number.get(id);
    if (!n) return null;
    const help = chipHelp(id, at, n);
    return (
      <circle
        key={`h-${id}-${at}`}
        cx={cx}
        cy={cy}
        r={12}
        fill="transparent"
        aria-hidden
        data-hit={`c-${id}-${at}`}
        onClick={() => onPickMitigation?.(id)}
        onMouseEnter={help.onMouseEnter}
        onMouseMove={help.onMouseMove}
        onMouseLeave={help.onMouseLeave}
        style={{ cursor: "pointer" }}
      />
    );
  };

  const TAG_W = 28;
  const tag = (id: string, at: string, cx: number, cy: number, faded = false) => {
    const risk = riskById.get(id);
    const code = riskCode(id);
    const lit = highlight ? isLit(highlight, "risk", id) : false;
    const off = tagOff(id, faded);
    const key = `r-${id}-${at}`;
    const help = hover(`${code} · ${risk?.title ?? id}`, noteOf("risks", id, at));
    return (
      <g
        key={key}
        role="button"
        tabIndex={key === tabStop ? 0 : -1}
        aria-label={`Risk ${code}: ${risk?.title ?? id}`}
        data-risk={id}
        data-lit={lit || undefined}
        data-stop={key}
        onClick={() => onPickRisk?.(id)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onPickRisk?.(id);
          }
        }}
        style={{ cursor: "pointer", opacity: off ? 0.28 : 1 }}
        {...help}
        onFocus={(e) => {
          setCurrent(key);
          help.onFocus(e);
        }}
      >
        {/* The darker red keeps the code at AA contrast on the soft fill, and white at AA on the lit one. */}
        <rect x={cx - TAG_W / 2 + 1} y={cy - 7.5} width={TAG_W - 2} height={15} rx={3} fill={lit ? "var(--exposed-ink)" : "var(--exposed-soft)"} stroke="var(--exposed-ink)" strokeWidth={1} />
        <text x={cx} y={cy + 3.3} textAnchor="middle" fontSize={9} fontWeight={700} fill={lit ? "#fff" : "var(--exposed-ink)"} style={{ fontFamily: "var(--font-mono-id), ui-monospace, monospace" }}>
          {code}
        </text>
      </g>
    );
  };

  // The organisation's own boundary is named for where the pattern runs: a pattern shown in its
  // own data centre is not in "our cloud", so the title changes and the gloss drops those words.
  const named = (b: { owner: string; title: string; gloss?: string }) =>
    ownBoundary && b.owner === "cloud" ? { title: ownBoundary, gloss: b.gloss?.replace(/^our cloud[:,]?\s*/i, "") || undefined } : { title: b.title, gloss: b.gloss };

  const stepDisc = (n: number, key: string, cx: number, cy: number, fill: string = STEP) => (
    <g key={`s-${key}-${n}`} aria-label={`Step ${n}`} data-step={n}>
      <rect x={cx - 8.5} y={cy - 8.5} width={17} height={17} rx={4} fill={fill} />
      <text x={cx} y={cy + 3.4} textAnchor="middle" fontSize={9.5} fontWeight={700} fill="#fff">
        {n}
      </text>
    </g>
  );

  /** A run of markers centred on a point, along the way the arrow runs there; more than the run holds wrap into rows. */
  const run = (items: { w: number; draw: (cx: number, cy: number) => ReactNode }[], pin: ViewLine["pin"]) => {
    if (pin.horizontal) {
      const rows: (typeof items)[] = [[]];
      let used = 0;
      for (const it of items) {
        if (used + it.w > Math.max(60, pin.room - 14) && used) {
          rows.push([]);
          used = 0;
        }
        rows[rows.length - 1].push(it);
        used += it.w;
      }
      return rows.flatMap((row, r) => {
        let x = pin.x - row.reduce((s, it) => s + it.w, 0) / 2;
        return row.map((it) => {
          const node = it.draw(x + it.w / 2, pin.y + r * 19);
          x += it.w;
          return node;
        });
      });
    }
    const perColumn = Math.max(2, Math.floor((pin.room - 14) / 19));
    const columns = Math.ceil(items.length / perColumn);
    return items.map((it, n) => {
      const col = Math.floor(n / perColumn);
      const inCol = Math.min(perColumn, items.length - col * perColumn);
      return it.draw(pin.x + (col - (columns - 1) / 2) * 30, pin.y - ((inCol - 1) * 19) / 2 + (n % perColumn) * 19);
    });
  };

  /** Markers along a box's top edge, right-aligned; or in rows inside a control-plane box. */
  const onBox = (bx: ViewBox, items: { w: number; draw: (cx: number, cy: number) => ReactNode }[]) => {
    if (bx.tone === "governance") {
      const perRow = Math.max(1, Math.floor((bx.w - 22) / 19));
      let x = bx.x + 12;
      let row = 0;
      let used = 0;
      return items.map((it) => {
        if (used + it.w > perRow * 19 && used) {
          row += 1;
          x = bx.x + 12;
          used = 0;
        }
        const node = it.draw(x + it.w / 2, bx.y + (bx.chipTop ?? 65) + row * 21);
        x += it.w;
        used += it.w;
        return node;
      });
    }
    const total = items.reduce((s, it) => s + it.w, 0);
    let x = bx.x + bx.w - 8 - total;
    return items.map((it) => {
      const node = it.draw(x + it.w / 2, bx.y);
      x += it.w;
      return node;
    });
  };

  // Pins on boxes, then pins and step numbers on arrows. Laid out twice in the same places: once
  // for the chips' hit areas alone, once for the pins themselves.
  const pinLayer = (hits: boolean) => [
    ...spec.boxes.map((bx) => {
      const mark = overlay?.marks[bx.id];
      const items = [
        ...(mark !== undefined && phase ? [{ w: 19, draw: (cx: number, cy: number) => !hits && stepDisc(mark, bx.id, cx, cy, phase.stroke) }] : []),
        ...(showControls ? (controlsAt.get(bx.id) ?? []).map((id) => ({ w: 19, draw: (cx: number, cy: number) => (hits ? chipHit : chip)(id, bx.id, cx, cy) })) : []),
        ...(showRisks ? (risksAt.get(bx.id) ?? []).map((id) => ({ w: TAG_W, draw: (cx: number, cy: number) => !hits && tag(id, bx.id, cx, cy, !boxLit(bx.id)) })) : []),
      ];
      return items.length ? <Fragment key={bx.id}>{onBox(bx, items)}</Fragment> : null;
    }),
    ...spec.lines.map((l) => {
      const items = [
        ...(overlay || placing ? [] : steps.get(l.key) ?? []).map((n) => ({ w: 19, draw: (cx: number, cy: number) => !hits && stepDisc(n, l.key, cx, cy) })),
        ...(showControls ? (controlsAt.get(l.key) ?? []).map((id) => ({ w: 19, draw: (cx: number, cy: number) => (hits ? chipHit : chip)(id, l.key, cx, cy) })) : []),
        ...(showRisks ? (risksAt.get(l.key) ?? []).map((id) => ({ w: TAG_W, draw: (cx: number, cy: number) => !hits && tag(id, l.key, cx, cy, !lineLit(l.key)) })) : []),
      ];
      return items.length ? <Fragment key={l.key}>{run(items, l.pin)}</Fragment> : null;
    }),
  ];

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${spec.width} ${spec.height}`}
      className={className}
      // A group, not an image: an image's children are hidden from assistive technology, chips included.
      role="group"
      aria-labelledby={labelledBy ? `${labelledBy} ${summaryId}` : undefined}
      aria-label={labelledBy ? undefined : `${archetype.title}: trust-boundary drawing`}
      aria-describedby={[labelledBy ? "" : summaryId, keysHint ? hintId : ""].filter(Boolean).join(" ") || undefined}
      onKeyDown={onArrowKey}
      style={{ fontFamily: "var(--font-body), ui-sans-serif, system-ui, sans-serif", display: "block", ...style }}
    >
      <defs>
        {/* Read only through the name and description above, so a desc here is not also the drawing's own description. */}
        <desc id={summaryId}>{summary}</desc>
        {keysHint && <desc id={hintId}>{keysHint}</desc>}
        <marker id="pd-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 1 L 9 5 L 0 9 z" fill="var(--ink-2)" />
        </marker>
        <marker id="pd-arrow-walk" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 1 L 9 5 L 0 9 z" fill="var(--ink)" />
        </marker>
        {placing && (
          <marker id="pd-arrow-place" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 1 L 9 5 L 0 9 z" fill="var(--exposed-ink)" />
          </marker>
        )}
        {phase && (
          <marker id="pd-arrow-step" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 1 L 9 5 L 0 9 z" fill={phase.stroke} />
          </marker>
        )}
      </defs>
      <g transform={transform}>
        {/* Boundaries */}
        {spec.boundaries.map((b) => {
          const t = BOUNDARY_TONE[b.tone];
          const zone = archetype.zones?.find((z) => z.id === b.zone);
          return (
            <rect
              key={b.zone}
              data-zone={b.zone}
              x={b.x}
              y={b.y}
              width={b.w}
              height={b.h}
              rx={10}
              fill={t.fill}
              stroke={t.stroke}
              strokeWidth={b.primary ? 1.8 : 1.3}
              strokeDasharray={t.dash}
              {...hover(`${named(b).title}${named(b).gloss ? ` · ${named(b).gloss}` : ""}`, zone?.note?.trim())}
            />
          );
        })}

        {/* Boxes: containers first, outermost first, so what they hold draws over them. */}
        {[...spec.boxes]
          .sort((p, q) => Number(q.tone === "container") - Number(p.tone === "container") || q.w * q.h - p.w * p.h)
          .map((bx) => {
            const block = blocks.get(bx.id);
            if (!block) return null;
            const bound = services?.get(bx.id);
            // A control-plane box is a function several products play: it keeps its one-liner, and its options are in the hover help.
            const service = bound && bx.tone !== "governance" ? bound : undefined;
            const sub = service ? service.service : summaryOf(block);
            // A long title takes a second line and the one-liner gives one up.
            const titleLines = wrap(block.title, bx.w - 22, 13.2, 2);
            // One small line under the words: whose choice the box is, or what it is built with.
            const chosenWith = builtWith?.get(bx.id);
            const tag = service?.ours
              ? "YOUR ORGANISATION'S CHOICE"
              : chosenWith && !(service?.service ?? "").includes(chosenWith)
                ? fitTag(`BUILT WITH ${chosenWith.toUpperCase()}`, bx.w - 24)
                : service?.build
                  ? "YOU BUILD THIS"
                  : null;
            const room = Math.max(1, bx.lines - (titleLines.length - 1) - (tag ? 1 : 0));
            const subLines = sub ? wrap(sub, bx.w - 24, 10.5, bx.tone === "container" ? bx.lines : bx.tone === "governance" ? 3 : room) : [];
            const subY = bx.y + 35 + (titleLines.length - 1) * 14;
            const accent = bx.tone === "actor" || bx.tone === "governance" ? null : blockTab(block);
            const hit = Boolean(phase && overlay && bx.id in overlay.marks);
            const placed0 = placing && placeBoxes.has(bx.id);
            const fill = hit ? phase!.fill : bx.tone === "actor" ? "var(--mist)" : "var(--paper)";
            const stroke = hit ? phase!.stroke : placed0 ? "var(--exposed-ink)" : bx.tone === "container" ? "var(--ink-3)" : bx.tone === "governance" ? "#B9C7BE" : "var(--line-strong)";
            // A box this platform adds, or draws in another zone: a dashed outline, and the reason in its hover help.
            const placed = shaped?.boxes[bx.id];
            return (
              <g
                key={bx.id}
                data-block={bx.id}
                data-shaped={placed ? "box" : undefined}
                data-place={placed0 || undefined}
                style={{ opacity: dim(boxLit(bx.id)), transition: "opacity 150ms" }}
                {...hover(block.title, because(placed, bound?.note ?? block.note), (block.items ?? []).map((i) => i.label), bound?.options?.length ? { role: bound.role, options: bound.options } : undefined)}
                data-box-options={bound?.options?.length || undefined}
                // What the hover card says, for a reader who cannot hover: the box's options, then what it holds.
                aria-description={
                  [
                    bound?.options?.length ? `Options: ${bound.options.map((o) => `${o.name} (${o.kind === "open" ? "open source" : "commercial"}${o.on ? ", in effect" : ""})`).join(" · ")}` : "",
                    block.items?.length ? `Holds: ${block.items.map((i) => i.label).join(" · ")}` : "",
                  ]
                    .filter(Boolean)
                    .join(". ") || undefined
                }
              >
                <rect x={bx.x} y={bx.y} width={bx.w} height={bx.h} rx={6} fill={fill} stroke={placed && !hit && !placed0 ? "var(--ink-3)" : stroke} strokeWidth={hit || placed0 ? 2 : bx.tone === "container" ? 1.3 : 1} strokeDasharray={placed && !hit && !placed0 ? "4 3" : undefined} />
                {accent && <rect x={bx.x + 1} y={bx.y + 7} width={3} height={Math.min(bx.h - 14, 54)} rx={1.5} fill={accent} />}
                {titleLines.map((t, i) => (
                  <text key={i} x={bx.x + 12} y={bx.y + 20 + i * 14} fontSize={12.5} fontWeight={650} fill="var(--ink)">
                    {t}
                  </text>
                ))}
                {subLines.map((s, i) => (
                  <text key={i} x={bx.x + 12} y={subY + i * 12.5} fontSize={10.5} fill={service ? "var(--ink)" : "var(--ink-2)"} fontWeight={service ? 600 : 400}>
                    {s}
                  </text>
                ))}
                {tag && (
                  <text
                    x={bx.x + 12}
                    y={subY + subLines.length * 12.5}
                    fontSize={8.5}
                    fontWeight={700}
                    letterSpacing="0.06em"
                    fill={tag.startsWith("BUILT WITH") ? "var(--ink-2)" : "var(--ink-3)"}
                    data-box-tag={service?.ours ? "ours" : tag.startsWith("BUILT WITH") ? "built-with" : "build"}
                  >
                    {tag}
                  </text>
                )}
              </g>
            );
          })}

        {/* Arrows */}
        {spec.lines.map((l) => {
          const e = edges.get(l.key);
          if (!e) return null;
          const onStep = Boolean(phase && ridden.has(l.key));
          const onPlace = placing && placeLines.has(l.key);
          const inWalk = Boolean(!overlay && !placing && walk && steps.has(l.key));
          const head = onStep ? "url(#pd-arrow-step)" : onPlace ? "url(#pd-arrow-place)" : inWalk ? "url(#pd-arrow-walk)" : "url(#pd-arrow)";
          const d = l.pts.map((p, i) => `${i ? "L" : "M"} ${p[0]} ${p[1]}`).join(" ");
          return (
            <g
              key={l.key}
              data-edge={l.key}
              data-shaped={shaped?.arrows[l.key] ? "arrow" : undefined}
              data-place={onPlace || undefined}
              style={{ opacity: dim(lineLit(l.key)), transition: "opacity 150ms" }}
              {...hover(e.label ?? `${blocks.get(e.from)?.title ?? e.from} → ${blocks.get(e.to)?.title ?? e.to}`, because(shaped?.arrows[l.key], e.note))}
            >
              {/* A wide invisible stroke so the arrow is easy to hover. */}
              <path d={d} fill="none" stroke="transparent" strokeWidth={10} />
              <path
                d={d}
                fill="none"
                stroke={onStep ? phase!.stroke : onPlace ? "var(--exposed-ink)" : inWalk ? "var(--ink)" : "var(--ink-2)"}
                strokeWidth={onStep || onPlace || inWalk ? 2 : 1.25}
                strokeDasharray={e.path === "external" ? "5 4" : undefined}
                strokeLinejoin="round"
                markerEnd={head}
                markerStart={e.bidir ? head : undefined}
              />
              {l.label?.lines.map((t, i) => (
                <text
                  key={i}
                  x={l.label!.x}
                  y={l.label!.y + i * 12}
                  textAnchor={l.label!.anchor}
                  fontSize={10}
                  fill="var(--ink-2)"
                  stroke="var(--paper)"
                  strokeWidth={3}
                  paintOrder="stroke"
                  strokeLinejoin="round"
                >
                  {t}
                </text>
              ))}
            </g>
          );
        })}

        {/* Boundary labels over the arrows, haloed in the boundary's fill. */}
        {spec.boundaries.map((b) => {
          const t = BOUNDARY_TONE[b.tone];
          return (
            <text key={b.zone} x={b.x + 12} y={b.y + 18} fontSize={10.5} fill={t.ink} stroke={t.fill} strokeWidth={4} paintOrder="stroke" strokeLinejoin="round" pointerEvents="none">
              <tspan fontWeight={700} letterSpacing="0.08em" data-boundary-title={b.zone}>{named(b).title.toUpperCase()}</tspan>
              {named(b).gloss && <tspan fill="var(--ink-3)">{`  ${named(b).gloss}`}</tspan>}
            </text>
          );
        })}

        {/* The chips' hit areas, under every pin */}
        {pinLayer(true)}
        {pinLayer(false)}
      </g>
    </svg>
  );
}
