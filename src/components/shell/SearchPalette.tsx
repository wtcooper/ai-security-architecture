"use client";

/**
 * ⌘K over everything with a name: patterns (by title, product, cloud and everyday words), tools,
 * clouds, controls, incident patterns, deep dives, the feed's items (by title, each landing on
 * the feed with the item in view), the threats of each pattern's threat model (by title), risks (with
 * their R-codes), CoSAI controls, components and personas. The dataset is
 * already in the bundle, so the index is built once and matched in the browser; the feed is not,
 * so its titles are fetched the first time search opens. A result is
 * a plain link into the page that owns the entity, so navigation works under the GitHub
 * Pages base path exactly as every other link does. Results come in groups (Patterns, Products,
 * Controls, Incidents, …), five to a group until "Show all", and the arrow keys run through them all.
 */
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import { categoryById } from "@/lib/incident-categories";
import {
  activePersonas,
  archetypeById,
  archetypesInOrder,
  clouds,
  controlName,
  mitigationsInOrder,
  componentTitle,
  components,
  controls,
  incidentPatterns,
  incidents,
  riskCode,
  risksInOrder,
  threatModels,
  toolsInOrder,
  vendorById,
} from "@/lib/data";
import { SURFACE_SITUATION } from "@/components/patterns/labels";
import { RATING_STYLE } from "@/components/patterns/threat-style";
import { cloudsFor } from "@/components/patterns/model";
import { formatDay } from "@/components/incidents/model";
import { cloudHref, patternHref, controlHref, cosaiControlHref, feedHref, incidentHref, incidentPatternHref, riskHref, componentHref, personaHref } from "@/lib/routes";
import type { FeedTitle } from "@/lib/types";
import { kindById } from "@/lib/feed-vocabulary";
import { fileHref } from "@/lib/site";

interface Entry {
  kind: string;
  title: string;
  hint?: string;
  href: string;
  /** Everything a query may match, lower-cased. */
  text: string;
}

/** Every entry search can find. `reports` is the feed's titles, as they have been fetched (none before). */
export function buildIndex(reports: FeedTitle[] = []): Entry[] {
  const norm = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(" ").toLowerCase();
  return [
    ...risksInOrder.map((r) => ({
      kind: "Risk",
      title: r.title,
      hint: riskCode(r.id),
      href: riskHref(r.id),
      text: norm(r.title, riskCode(r.id), r.id),
    })),
    ...controls.map((c) => ({
      kind: "CoSAI control",
      title: c.title,
      href: cosaiControlHref(c.id),
      text: norm(c.title, c.id),
    })),
    ...mitigationsInOrder.map((c) => ({
      kind: "Control",
      title: controlName(c.id),
      hint: c.parent ? "specialisation" : c.id,
      href: controlHref(c.id),
      text: norm(controlName(c.id), c.title, c.abbrev, c.id, c.parent),
    })),
    ...components.map((c) => ({
      kind: "Component",
      title: componentTitle(c.id),
      hint: componentTitle(c.id) === c.title ? undefined : c.title,
      href: componentHref(c.id),
      text: norm(componentTitle(c.id), c.title, c.id),
    })),
    ...activePersonas.map((p) => ({
      kind: "Persona",
      title: p.title,
      href: personaHref(p.id),
      text: norm(p.title, p.id),
    })),
    ...archetypesInOrder.map((a) => ({
      kind: "Pattern",
      title: a.title,
      hint: SURFACE_SITUATION[a.surface],
      href: patternHref(a.id),
      text: norm(a.title, a.abbrev, a.id, a.useWhen, ...a.keywords, ...(a.exemplars ?? []).map((e) => e.name), ...cloudsFor(a.id).flatMap((c) => [c.name, c.short])),
    })),
    ...toolsInOrder.map((t) => ({
      kind: "Tool",
      title: t.name,
      hint: `${vendorById.get(t.vendor)?.name ?? t.vendor} · ${archetypeById.get(t.architecture)?.title ?? ""}`,
      href: patternHref(t.architecture, { tool: t.id }),
      text: norm(t.name, t.family, t.vendor, t.id, ...(t.variants ?? []).map((v) => v.name)),
    })),
    ...clouds.map((c) => ({
      kind: "Cloud",
      title: c.name,
      hint: `${c.implementations.length} patterns built on it`,
      href: cloudHref(c.id),
      text: norm(c.name, c.short, c.id),
    })),
    // A threat opens its row on its pattern's Threat model tab.
    ...threatModels.flatMap((m) =>
      m.threats.map((t) => ({
        kind: "Threat",
        title: t.title,
        hint: `${RATING_STYLE[t.rating].label} · ${archetypeById.get(m.pattern)?.abbrev ?? archetypeById.get(m.pattern)?.title ?? ""}`,
        href: patternHref(m.pattern, { threat: t.id }),
        text: norm(t.title),
      })),
    ),
    // How AI systems are being attacked: by name, one-liner and id.
    ...incidentPatterns.map((p) => ({
      kind: "Incident pattern",
      title: p.name,
      hint: p.short,
      href: incidentPatternHref(p.id),
      text: norm(p.name, p.short, p.id, p.slug),
    })),
    ...incidents.map((i) => ({
      kind: "Deep dive",
      title: i.title,
      hint: `${categoryById.get(i.category)?.label ?? ""} · ${i.dateRange}`,
      href: incidentHref(i.id),
      text: norm(i.title, i.id, i.subtitle, categoryById.get(i.category)?.label ?? "", ...(i.patterns ?? [])),
    })),
    // An item opens the feed scrolled to it: an incident hints at its incident pattern, any other at its kind.
    ...reports.map((f) => ({
      kind: "Daily feed",
      title: f.title,
      hint: `${(f.kind === "incident" ? categoryById.get(f.category ?? "")?.label : kindById.get(f.kind)?.label) ?? ""} · ${formatDay(f.date)}`,
      href: feedHref({}, f.id),
      text: norm(f.title),
    })),
  ];
}

const KIND_ORDER = ["Pattern", "Tool", "Cloud", "Control", "Incident pattern", "Deep dive", "Daily feed", "Threat", "Risk", "CoSAI control", "Component", "Persona"];

/** The groups results are shown in. Each kind belongs to one; a kind not listed gets a group of its own. */
const GROUPS: { label: string; noun: string; kinds: string[] }[] = [
  { label: "Patterns", noun: "patterns", kinds: ["Pattern"] },
  { label: "Products", noun: "products", kinds: ["Tool"] },
  { label: "Clouds", noun: "clouds", kinds: ["Cloud"] },
  { label: "Controls", noun: "controls", kinds: ["Control", "CoSAI control"] },
  { label: "Incidents", noun: "incidents", kinds: ["Incident pattern", "Deep dive"] },
  { label: "Daily feed", noun: "feed items", kinds: ["Daily feed"] },
  { label: "Threats", noun: "threats", kinds: ["Threat"] },
  { label: "Risks", noun: "risks", kinds: ["Risk"] },
  { label: "Components", noun: "components", kinds: ["Component"] },
  { label: "Personas", noun: "personas", kinds: ["Persona"] },
];
const GROUP_OF = new Map(GROUPS.flatMap((g) => g.kinds.map((k) => [k, g] as const)));

/** The short tag a result carries before its hint. */
const TAG: Record<string, string> = { Tool: "Product", "CoSAI control": "CoSAI", "Daily feed": "Feed" };
const tagOf = (kind: string) => TAG[kind] ?? kind;

/** How many results a group shows until it is asked to show all. */
export const PER_GROUP = 5;

/** Every entry matching every word of the query, best first: title-prefix matches, then by kind, then alphabetically — stable enough to learn. */
export function search(index: Entry[], query: string): Entry[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const score = (e: Entry) => (e.title.toLowerCase().startsWith(words[0]) ? 0 : 1);
  return index
    .filter((e) => words.every((w) => e.text.includes(w)))
    .sort(
      (a, b) =>
        score(a) - score(b) ||
        KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) ||
        a.title.localeCompare(b.title),
    );
}

/** A row the cursor stops on: a result, or a group's "Show all". `i` is its place in the cursor's order. */
export type Row = { type: "hit"; i: number; entry: Entry } | { type: "more"; i: number; group: string; total: number };

/**
 * Ranked hits in groups. A group comes where its best hit ranks and keeps the ranking within it;
 * it shows PER_GROUP hits and then a "Show all" row, unless it is one of `showAll`.
 */
export function groupHits(hits: Entry[], showAll: readonly string[] = []) {
  const byGroup = new Map<string, { label: string; noun: string; hits: Entry[] }>();
  for (const hit of hits) {
    const g = GROUP_OF.get(hit.kind) ?? { label: hit.kind, noun: hit.kind.toLowerCase() };
    const group = byGroup.get(g.label) ?? { label: g.label, noun: g.noun, hits: [] };
    byGroup.set(g.label, group);
    group.hits.push(hit);
  }
  const rows: Row[] = [];
  const groups = [...byGroup.values()].map((g) => {
    const shown = showAll.includes(g.label) ? g.hits : g.hits.slice(0, PER_GROUP);
    const own: Row[] = shown.map((entry, n) => ({ type: "hit", i: rows.length + n, entry }));
    if (shown.length < g.hits.length) own.push({ type: "more", i: rows.length + own.length, group: g.label, total: g.hits.length });
    rows.push(...own);
    return { label: g.label, noun: g.noun, total: g.hits.length, rows: own };
  });
  return { groups, rows };
}

/**
 * The feed's titles, fetched the first time search opens (public/data/feed/titles.json): the feed
 * grows every day, so it is not in the bundle every page loads. Until they arrive, or if they
 * cannot be fetched, search finds everything else.
 */
let titles: Promise<FeedTitle[]> | undefined;
const loadTitles = () =>
  (titles ??= fetch(fileHref("/data/feed/titles.json"))
    .then((r) => (r.ok ? (r.json() as Promise<FeedTitle[]>) : []))
    .catch(() => {
      titles = undefined;
      return [];
    }));

export function SearchPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [reports, setReports] = useState<FeedTitle[]>([]);
  useEffect(() => {
    if (!open) return;
    let live = true;
    loadTitles().then((t) => {
      if (live) setReports(t);
    });
    return () => {
      live = false;
    };
  }, [open]);
  const index = useMemo(() => buildIndex(reports), [reports]);
  const [query, setQuery] = useState("");
  // The cursor remembers which query it belongs to, so a new query starts at the top without
  // an effect having to reset it.
  const [cursorAt, setCursorAt] = useState({ q: "", i: 0 });
  // The groups opened with "Show all", for the query they were opened on: a new query closes them.
  const [shownAllAt, setShownAllAt] = useState<{ q: string; groups: string[] }>({ q: "", groups: [] });
  const [prevOpen, setPrevOpen] = useState(open);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Opening starts clean — adjusted during render, the idiom the header uses for navigation.
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setQuery("");
      setCursorAt({ q: "", i: 0 });
      setShownAllAt({ q: "", groups: [] });
    }
  }

  const q = query.trim().toLowerCase();
  const hits = useMemo(() => search(index, q), [index, q]);
  const shownAll = shownAllAt.q === q ? shownAllAt.groups : [];
  const { groups, rows } = groupHits(hits, shownAll);
  const cursor = Math.min(cursorAt.q === q ? cursorAt.i : 0, Math.max(0, rows.length - 1));
  const setCursor = (next: number | ((c: number) => number)) =>
    setCursorAt({ q, i: typeof next === "function" ? next(cursor) : next });
  // The cursor stays where it is, on what was the "Show all" row and is now the group's next result.
  const showAll = (group: string) => setShownAllAt({ q, groups: [...shownAll, group] });

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => inputRef.current?.focus(), 0);
    return () => clearTimeout(t);
  }, [open]);

  // Keep the cursor's row in view; the first row of a group brings the group's heading with it.
  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>(`[data-row="${cursor}"]`);
    const heading = el?.previousElementSibling;
    if (heading instanceof HTMLElement && heading.dataset.heading !== undefined) heading.scrollIntoView({ block: "nearest" });
    el?.scrollIntoView({ block: "nearest" });
  }, [cursor, q]);

  if (!open) return null;

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setCursor((c) => Math.min(rows.length - 1, c + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCursor((c) => Math.max(0, c - 1));
    } else if (e.key === "Enter") {
      const row = rows[cursor];
      if (row?.type === "more") {
        e.preventDefault();
        showAll(row.group);
      } else if (row) {
        listRef.current?.querySelector<HTMLAnchorElement>(`[data-row="${cursor}"] a`)?.click();
      }
    } else if (e.key === "Escape") {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Search">
      <button aria-label="Close search" tabIndex={-1} onClick={onClose} className="absolute inset-0 bg-ink/30" />
      <div className="absolute left-1/2 top-[12vh] w-[min(640px,92vw)] -translate-x-1/2 overflow-hidden rounded-xl border border-line bg-paper shadow-2xl">
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKey}
          placeholder="Search patterns, tools, controls, risks, incidents…"
          aria-label="Search the site"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={rows.length > 0}
          aria-controls={rows.length ? "site-search-results" : undefined}
          aria-activedescendant={rows.length ? `site-search-row-${cursor}` : undefined}
          className="w-full border-b border-line bg-paper px-4 py-3.5 text-[15px] text-ink placeholder:text-ink-3 focus:outline-none"
        />
        {q && rows.length > 0 && (
          <div ref={listRef} id="site-search-results" role="listbox" aria-label="Results" className="max-h-[60vh] overflow-y-auto px-1.5 pb-1.5">
            {groups.map((g, gi) => (
              <div key={g.label} role="group" aria-labelledby={`site-search-group-${gi}`}>
                <div
                  id={`site-search-group-${gi}`}
                  data-heading
                  className="flex items-baseline gap-1.5 px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-3"
                >
                  {g.label}
                  <span className="font-normal">{g.total}</span>
                </div>
                {g.rows.map((row) => {
                  const active = row.i === cursor;
                  if (row.type === "more")
                    return (
                      <div key="more" id={`site-search-row-${row.i}`} data-row={row.i} role="option" aria-selected={active}>
                        <button
                          type="button"
                          tabIndex={-1}
                          // Keep focus in the input, so the arrow keys carry on from here.
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => showAll(row.group)}
                          onMouseEnter={() => setCursor(row.i)}
                          className={`w-full rounded-md px-3 py-1.5 text-left text-[12.5px] font-semibold ${
                            active ? "bg-ink text-white" : "text-introduced hover:bg-mist"
                          }`}
                        >
                          Show all {row.total} {g.noun}
                        </button>
                      </div>
                    );
                  const r = row.entry;
                  return (
                    <div key={`${r.kind}:${r.href}`} id={`site-search-row-${row.i}`} data-row={row.i} role="option" aria-selected={active}>
                      {/* Below sm the title takes the full width and wraps; "kind · hint" sits under it. */}
                      <Link
                        href={r.href}
                        tabIndex={-1}
                        onClick={onClose}
                        onMouseEnter={() => setCursor(row.i)}
                        className={`flex flex-col gap-0.5 rounded-md px-3 py-2 sm:flex-row sm:items-baseline sm:gap-3 ${
                          active ? "bg-ink text-white" : "text-ink hover:bg-mist"
                        }`}
                      >
                        <span className="min-w-0 text-[13.5px] font-medium leading-snug sm:flex-1 sm:truncate">{r.title}</span>
                        <span
                          className={`flex min-w-0 items-baseline gap-1 text-[11.5px] leading-snug sm:max-w-[45%] ${
                            active ? "text-white/75" : "text-ink-3"
                          }`}
                        >
                          <span className={`shrink-0 font-medium ${active ? "text-white" : "text-ink-2"}`}>{tagOf(r.kind)}</span>
                          {r.hint && <span className="min-w-0 truncate">· {r.hint}</span>}
                        </span>
                      </Link>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        )}
        {q && !rows.length && <p className="px-4 py-3 text-[13px] text-ink-3">Nothing matches “{query}”.</p>}
        <div className="flex gap-4 border-t border-line px-4 py-2 text-[10.5px] text-ink-3">
          <span>↑↓ move</span>
          <span>↵ open</span>
          <span>esc close</span>
        </div>
      </div>
    </div>
  );
}
