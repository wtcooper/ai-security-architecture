"use client";

/**
 * Enable as a checklist, offered on the patterns checklist-model.ts names, beside the "By control" view
 * (EnablePanel) and behind a toggle at the top of the tab. Rows are what a team stands up: on a
 * pattern it builds, the components of the drawing in request-path order, then the shared services,
 * then what is a process; on one it buys, the ways the product's settings are set. Under each row
 * the controls to switch on (or the settings to set), each a checkbox line that opens to the why,
 * the read-only check, the vendor's page and the organisation's own controls, with the same parts
 * the "By control" view uses.
 *
 * Hovering or opening a row lights its component on the drawing; opening a control lights its chip
 * and rides in the address as the open control does in the table. Ticks are kept in the reader's
 * browser, by pattern and by platform or product, and the list exports as Markdown for tickets.
 */
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

import { OrgControlList, OrgControlNames } from "@/components/OrgControls";
import { hostingInEffect, MIX, NO_STACK, packsFor, productShort, type CloudProduct, type Stack } from "@/components/cloud/model";
import { adoptionFor, controlName, settingLinkFor, type Product } from "@/lib/data";
import { controlHref } from "@/lib/routes";
import type { Archetype, ProductSetting } from "@/lib/types";
import {
  checklistControl,
  componentCoverage,
  componentItems,
  componentMarkdown,
  componentRows,
  controlItem,
  NOT_A_SETTING,
  noSettingLine,
  parseTicks,
  pinnedAt,
  PROCESS_ROW,
  readTicks,
  setViaGroups,
  settingItem,
  settingsFor,
  SET_VIA_TITLE,
  ticksKey,
  TICKS_EVENT,
  viaCoverage,
  viaItems,
  viaMarkdown,
  writeTicks,
  type ChecklistControl,
  type ChecklistKind,
  type EnableView,
  type RowGroup,
} from "./checklist-model";
import { ChooseBuild } from "./ChooseBuild";
import { controlsDelivered } from "./model";
import { ProductPills } from "./ProductSettings";
import { SettingCheck } from "./SettingCheck";
import { productTag, Recommended, recommendedOf, SetVia, SettingLink } from "./SettingParts";

/** What a row lights on the drawing: its box (none for a group that is not one), and the chips of its controls. */
export interface RowLight {
  box: string | null;
  controls: string[];
}

// --- The toggle ------------------------------------------------------------------------------

export function ViewToggle({ view, onView }: { view: EnableView; onView: (view: EnableView) => void }) {
  const options: [EnableView, string][] = [
    ["checklist", "Checklist"],
    ["controls", "By control"],
  ];
  return (
    <div role="group" aria-label="How Enable is laid out" className="inline-flex rounded-lg border border-line bg-paper p-0.5" data-view-toggle>
      {options.map(([id, label]) => (
        <button
          key={id}
          type="button"
          aria-pressed={view === id}
          onClick={() => onView(id)}
          className={`rounded-md px-3 py-1 text-[12.5px] font-semibold transition-colors ${view === id ? "bg-ink text-white" : "text-ink-2 hover:text-ink"}`}
          data-view={id}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

// --- Ticks -----------------------------------------------------------------------------------

const subscribe = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  window.addEventListener(TICKS_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(TICKS_EVENT, onChange);
  };
};

/** One checklist's ticks, read from the browser after the first paint so it matches the server's. */
function useTicks(key: string) {
  const raw = useSyncExternalStore(subscribe, () => readTicks(key), () => null);
  const ticks = useMemo(() => parseTicks(raw), [raw]);
  const toggle = (item: string) => {
    const next = new Set(ticks);
    if (next.has(item)) next.delete(item);
    else next.add(item);
    writeTicks(key, next);
  };
  return { ticks, toggle, reset: () => writeTicks(key, []) };
}

function download(name: string, text: string) {
  try {
    const url = URL.createObjectURL(new Blob([text], { type: "text/markdown;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    // No download in this browser: nothing to do.
  }
}

// --- Rows: which are open, which control is, and what the drawing lights ----------------------

interface RowShape {
  id: string;
  light: RowLight;
  /** Control id -> the first item in this row that carries it, for a chip picked on the drawing. */
  anchors: Map<string, string>;
}

function useRows(rows: RowShape[], open: string | null, onOpen: (id: string | null) => void, onLight: (light: RowLight | null) => void) {
  const [openRows, setOpenRows] = useState<Set<string>>(new Set());
  const [expanded, setExpanded] = useState<{ row: string; item: string } | null>(null);
  // The row last opened: what the drawing lights once the pointer leaves the rows.
  const [active, setActive] = useState<string | null>(null);
  // A control opened elsewhere (a chip picked on the drawing, an address naming one) opens its
  // first line here. Adjusted during render, as the page's other links are.
  const [seen, setSeen] = useState<string | null>(null);
  if (open !== seen) {
    setSeen(open);
    const here = expanded && rows.find((r) => r.id === expanded.row)?.anchors.get(open ?? "") === expanded.item;
    const row = open && !here ? rows.find((r) => r.anchors.has(open)) : undefined;
    if (row && open) {
      setExpanded({ row: row.id, item: row.anchors.get(open)! });
      setOpenRows((prev) => new Set(prev).add(row.id));
    }
  }
  const light = (id: string | null) => onLight(rows.find((r) => r.id === id)?.light ?? null);
  // Leaving the checklist (the other view, another tab) leaves the drawing as it was.
  const lightRef = useRef(onLight);
  useEffect(() => {
    lightRef.current = onLight;
  });
  useEffect(() => () => lightRef.current(null), []);

  const toggleRow = (id: string) => {
    const next = new Set(openRows);
    if (next.has(id)) {
      next.delete(id);
      if (expanded?.row === id) {
        setExpanded(null);
        if (open) {
          setSeen(null);
          onOpen(null);
        }
      }
      if (active === id) {
        setActive(null);
        light(null);
      }
    } else {
      next.add(id);
      setActive(id);
      light(id);
    }
    setOpenRows(next);
  };
  const expand = (row: string, item: string, control: string | null) => {
    if (expanded?.row === row && expanded.item === item) {
      setExpanded(null);
      if (open) {
        setSeen(null);
        onOpen(null);
      }
    } else {
      setExpanded({ row, item });
      setSeen(control);
      onOpen(control);
    }
  };
  return {
    isOpen: (id: string) => openRows.has(id),
    isExpanded: (row: string, item: string) => expanded?.row === row && expanded.item === item,
    toggleRow,
    expand,
    hover: (id: string) => ({ onMouseEnter: () => light(id), onMouseLeave: () => light(active) }),
  };
}

// --- Shared pieces -----------------------------------------------------------------------------

function Chip({ n, lit = false, title }: { n: number; lit?: boolean; title?: string }) {
  return (
    <span
      className={`flex h-[21px] w-[21px] shrink-0 items-center justify-center rounded-full border text-[10.5px] font-bold ${lit ? "border-chip bg-chip text-white" : "border-chip bg-chip-soft text-chip"}`}
      title={title ?? "Its chip on the drawing"}
    >
      {n}
    </span>
  );
}

function Tally({ done, total, covered, controls, bySetting, onExport, onReset }: { done: number; total: number; covered: number; controls: number; bySetting?: number; onExport: () => void; onReset: () => void }) {
  return (
    <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[12.5px] text-ink-2" data-checklist-tally>
      <span data-done={`${done}/${total}`}>
        <span className="font-semibold text-ink">
          {done} / {total}
        </span>{" "}
        done
      </span>
      <span data-coverage={`${covered}/${controls}`}>
        covers {covered} of {controls} controls{bySetting !== undefined && <span className="text-ink-3"> · {bySetting} by a setting</span>}
      </span>
      <button type="button" onClick={onExport} className="font-semibold text-introduced hover:underline" data-export>
        Export Markdown
      </button>
      <button type="button" onClick={onReset} className="font-semibold text-ink-3 hover:text-ink hover:underline" data-reset>
        Reset
      </button>
    </span>
  );
}

function ProgressBar({ done, total }: { done: number; total: number }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-mist" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label="Done">
      <div className="h-1 rounded-full bg-[#10b981] transition-[width]" style={{ width: `${pct}%` }} />
    </div>
  );
}

function Row({
  id,
  title,
  sub,
  done,
  total,
  open,
  onToggle,
  hover,
  group,
  children,
}: {
  id: string;
  title: string;
  sub?: ReactNode;
  done: number;
  total: number;
  open: boolean;
  onToggle: () => void;
  hover: { onMouseEnter: () => void; onMouseLeave: () => void };
  group?: string;
  children: ReactNode;
}) {
  const complete = total > 0 && done === total;
  return (
    <li data-checklist-row={id} data-row-group={group} data-row-open={open || undefined} {...hover}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={`row-${id}-body`}
        className={`flex w-full items-start gap-3 px-4 py-2.5 text-left transition-colors hover:bg-mist/50 ${open ? "bg-mist/40" : ""}`}
      >
        <svg width="12" height="12" viewBox="0 0 12 12" className={`mt-[5px] shrink-0 text-ink-3 transition-transform ${open ? "rotate-90" : ""}`} aria-hidden>
          <path d="M 4 2 L 8 6 L 4 10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <span className="text-[13.5px] font-semibold leading-snug text-ink" data-row-title>
              {title}
            </span>
            {sub && (
              <span className="min-w-0 text-[12px] leading-snug text-ink-3" data-row-service>
                {sub}
              </span>
            )}
          </span>
        </span>
        <span className={`shrink-0 pt-px text-[12px] font-semibold tabular-nums ${complete ? "text-[#06845a]" : "text-ink-3"}`} data-row-tally={`${done}/${total}`}>
          {done} / {total}
        </span>
      </button>
      {open && (
        <div id={`row-${id}-body`} className="border-t border-line bg-paper px-4 pb-1 sm:pl-[44px]">
          {children}
        </div>
      )}
    </li>
  );
}

/** A setting as a checklist line shows it: its name and page, whose it is, how it is set, the value and where. */
function SettingSummary({ setting, owner }: { setting: ProductSetting; owner?: string }) {
  const tag = setting.product ? productTag(setting.product) : undefined;
  return (
    <>
      <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[12.5px] leading-snug">
        <SettingLink setting={setting} />
        {owner && <span className="text-[11px] text-ink-3">{owner}</span>}
        {tag && <span className="rounded border border-line bg-mist px-1.5 py-px text-[10.5px] font-semibold text-ink-2">{tag}</span>}
        <SetVia setting={setting} />
      </p>
      <div className="mt-1">
        <Recommended setting={setting} why={false} how={false} />
      </div>
      <p className="ident mt-0.5 break-words text-[10.5px] leading-snug text-ink-3" data-setting-where>
        {setting.where}
      </p>
    </>
  );
}

/** How to set one setting and why, its check, and the vendor's page: what a setting row opens to in "By control". */
function SettingDetail({ setting, product }: { setting: ProductSetting; product: Product }) {
  const { value, how } = recommendedOf(setting);
  const runbook = settingLinkFor(product.id, setting.id);
  return (
    <div className="space-y-1.5" data-setting-detail={setting.id}>
      <p>
        <span className="font-semibold text-ink">{setting.name}: </span>
        <span className="text-ink" data-how>
          {how ?? `Set it to ${value}.`}
        </span>{" "}
        <span data-why>{setting.why}</span>
      </p>
      {setting.requires && <p className="text-[12px] text-ink-3">Requires {setting.requires}</p>}
      {setting.check && <SettingCheck check={setting.check} />}
      <p className="flex flex-wrap gap-x-4">
        <a href={setting.url} target="_blank" rel="noreferrer" className="text-[12px] font-semibold text-introduced hover:underline" data-setting-link>
          The vendor&apos;s page ↗
        </a>
        {runbook && (
          <a href={runbook} target="_blank" rel="noreferrer" className="text-[12px] font-semibold text-introduced hover:underline">
            Your runbook ↗
          </a>
        )}
      </p>
    </div>
  );
}

function DetailsButton({ expanded, onClick }: { expanded: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-expanded={expanded} className="mt-1.5 inline-flex items-center gap-1 text-[12px] font-semibold text-introduced hover:underline" data-details-toggle>
      {expanded ? "Less" : "Why, check and links"}
      <svg width="10" height="10" viewBox="0 0 12 12" className={`transition-transform ${expanded ? "rotate-180" : ""}`} aria-hidden>
        <path d="M 2 4 L 6 8 L 10 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    </button>
  );
}

/**
 * One control as a checkbox line: its chip, its name, what to do, and under it the settings that
 * deliver it on what was chosen. It opens to the why, each setting's how and check and page, and the
 * organisation's own controls.
 */
function ControlLine({
  c,
  row,
  anchor,
  named,
  where,
  ticked,
  onTick,
  expanded,
  onExpand,
  onShowDrawing,
}: {
  c: ChecklistControl;
  row: string;
  /** The first line of this control on the page: the target of a chip picked on the drawing. */
  anchor: boolean;
  named: { product: Product; options: ProductSetting[] }[];
  /** Where it sits on the drawing, where the row does not say so. */
  where?: string;
  ticked: boolean;
  onTick: () => void;
  expanded: boolean;
  onExpand: () => void;
  onShowDrawing?: () => void;
}) {
  const input = `tick-${row}-${c.id}`;
  const settings = named.flatMap(({ product, options }) => options.map((s) => ({ product, s })));
  const none = named.length > 0 && !settings.length;
  return (
    <li id={anchor ? `control-${c.id}` : undefined} className="scroll-mt-28 py-3" data-checklist-control={c.id} data-also-at={c.alsoAt.join("|") || undefined}>
      <div className="grid grid-cols-[18px_21px_minmax(0,1fr)] items-start gap-x-2.5">
        <input id={input} type="checkbox" checked={ticked} onChange={onTick} className="mt-[3px] h-[15px] w-[15px] cursor-pointer accent-[#10b981]" data-tick={controlItem(c.id)} />
        <Chip n={c.n} lit={expanded} />
        <div className="min-w-0">
          <p className="text-[13px] leading-snug">
            <label htmlFor={input} className={`cursor-pointer font-semibold ${ticked ? "text-ink-3" : "text-ink"}`} data-control-name>
              {controlName(c.id)}
            </label>
            {c.alsoAt.length > 0 && (
              <span className="ml-2 inline-block rounded border border-line bg-mist px-1.5 py-px align-[1px] text-[10.5px] font-semibold text-ink-3" data-also>
                also at {c.alsoAt.join(", ")}
              </span>
            )}
          </p>
          <p className="mt-0.5 text-[12.5px] leading-snug text-ink-2" data-do>
            {c.do}
          </p>
          {where && <p className="mt-0.5 text-[11.5px] leading-snug text-ink-3" data-where>{where}</p>}
          <OrgControlNames controlId={c.id} className="mt-0.5" />
          {settings.length > 0 && (
            <ul className="mt-2 space-y-1.5" data-checklist-settings>
              {settings.map(({ product, s }) => (
                <li key={`${product.id}:${s.id}`} className="rounded-md border border-line bg-mist/40 px-2.5 py-1.5" data-setting={`${product.id}:${s.id}`}>
                  <SettingSummary setting={s} owner={named.length > 1 ? productShort(product) : undefined} />
                </li>
              ))}
            </ul>
          )}
          {none && (
            <p className="mt-1.5 text-[12px] leading-snug text-ink-3" data-no-setting>
              {noSettingLine(named.map((n) => n.product))}.
            </p>
          )}
          <DetailsButton expanded={expanded} onClick={onExpand} />
        </div>
      </div>
      {expanded && (
        <div className="mt-2 space-y-3 rounded-lg border border-line bg-mist/30 p-3 text-[12.5px] leading-relaxed text-ink-2 sm:ml-[49px]" data-checklist-details={c.id}>
          <ul className="space-y-1.5">
            {c.steps.map((step, i) => (
              <li key={i}>
                {c.steps.length > 1 && (
                  <>
                    <span className="mr-1 text-[11px] font-semibold uppercase tracking-[0.04em] text-ink-3">At {step.where}:</span>
                    <span className="font-semibold text-ink">{step.do} </span>
                  </>
                )}
                <span className="font-semibold text-ink">Why: </span>
                <span data-why>{step.why}</span>
              </li>
            ))}
          </ul>
          {settings.map(({ product, s }) => (
            <SettingDetail key={`${product.id}:${s.id}`} setting={s} product={product} />
          ))}
          <OrgControlList controlId={c.id} />
          <span className="flex flex-wrap gap-x-4">
            {onShowDrawing && (
              <button type="button" onClick={onShowDrawing} className="text-[12px] font-semibold text-introduced hover:underline">
                ↑ See it on the drawing
              </button>
            )}
            <Link href={controlHref(c.id)} className="text-[12px] font-semibold text-introduced hover:underline">
              Full definition →
            </Link>
          </span>
        </div>
      )}
    </li>
  );
}

// --- A. By component ------------------------------------------------------------------------------

const SECTIONS: [RowGroup, string | null][] = [
  ["path", "Along the request path"],
  ["shared", "Shared services"],
  ["process", null],
];

interface Common {
  archetype: Archetype;
  products: Product[];
  /** The product open on Enable: a tool, or a cloud. */
  tool: string | null;
  onPickTool: (id: string | null) => void;
  /** The control open, which is also the one lit on the drawing. */
  open: string | null;
  onOpen: (id: string | null) => void;
  onLight: (light: RowLight | null) => void;
  onShowDrawing?: () => void;
}

function ComponentChecklist({
  archetype,
  products,
  tool,
  onPickTool,
  onDropFramework,
  cloud,
  host,
  onHost,
  stack,
  onStack,
  open,
  onOpen,
  onLight,
  onShowDrawing,
}: Common & {
  onDropFramework?: () => void;
  cloud: CloudProduct | null;
  host: string | null;
  onHost?: (id: string | null) => void;
  stack: Stack;
  onStack?: (stack: Stack) => void;
}) {
  // The same two choices as "By control": where it runs, and what its boxes are built with.
  const picked = tool ? products.find((p) => p.id === tool) : undefined;
  const platform = cloud ?? (picked?.kind === "cloud" ? picked : null);
  const framework = picked?.kind === "tool" ? picked : null;
  const chosen = [platform, framework].filter((p): p is Product => Boolean(p));
  const rows = useMemo(() => componentRows(archetype, platform, stack), [archetype, platform, stack]);
  const { ticks, toggle, reset } = useTicks(ticksKey(archetype.id, platform?.id ?? "generic"));
  const items = componentItems(rows);
  const done = items.filter((i) => ticks.has(i)).length;
  const cov = componentCoverage(archetype, rows);
  const shapes = useMemo(
    () =>
      rows.map((r): RowShape => ({
        id: r.id,
        light: { box: r.group === "process" ? null : r.id, controls: r.controls.map((c) => c.id) },
        anchors: new Map(r.controls.map((c) => [c.id, c.id])),
      })),
    [rows],
  );
  const state = useRows(shapes, open, onOpen, onLight);
  const [choosing, setChoosing] = useState(false);

  // The platform, how it is hosted there, the stack and the framework, as Enable's choices set them.
  const inEffect = platform ? hostingInEffect(platform, host) : undefined;
  const packs = platform?.cloud.packs ?? [];
  const stackWords = [stack.pack === MIX ? "Your own mix" : packs.find((p) => p.id === stack.pack)?.name, ...stack.addons.map((id) => packs.find((p) => p.id === id)?.name)].filter(Boolean).join(" + ");
  const offersStack = platform ? packsFor(platform).platform.length > 0 : false;
  const context = platform
    ? [
        platform.cloud.selfManaged ? "On-premises" : platform.cloud.name,
        inEffect?.name,
        stackWords ? `stack: ${stackWords}` : offersStack && platform.cloud.selfManaged ? "no stack chosen" : null,
        framework ? `built with ${framework.name}` : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : "No platform chosen yet";
  // The first line of each control, where a chip picked on the drawing lands.
  const firstRow = new Map<string, string>();
  for (const r of rows) for (const c of r.controls) if (!firstRow.has(c.id)) firstRow.set(c.id, r.id);

  const exportIt = () =>
    download(
      `${archetype.slug}-checklist${platform ? `-${platform.cloud.selfManaged ? "onprem" : platform.cloud.short.toLowerCase().replace(/\W+/g, "-")}` : ""}.md`,
      componentMarkdown(archetype, rows, chosen, ticks, { context, done, total: items.length, covered: cov.covered, controls: cov.total, url: typeof window === "undefined" ? undefined : window.location.href }),
    );

  return (
    <div className="space-y-3" data-checklist="component">
      <div className="rounded-xl border border-line bg-paper px-4 py-3" data-checklist-header>
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1.5">
          <p className="text-[13px] leading-snug text-ink-2" data-build-line>
            <span className={platform ? "font-semibold text-ink" : "text-ink-3"}>{context}</span>{" "}
            <button type="button" onClick={() => setChoosing((v) => !v)} aria-expanded={choosing} className="ml-1 font-semibold text-introduced hover:underline" data-change>
              {choosing ? "done" : platform ? "change" : "choose"}
            </button>
          </p>
          <Tally done={done} total={items.length} covered={cov.covered} controls={cov.total} onExport={exportIt} onReset={reset} />
        </div>
        <ProgressBar done={done} total={items.length} />
        {choosing && (
          <div className="mt-3 border-t border-line pt-3" data-checklist-choose>
            <ChooseBuild
              archetype={archetype}
              products={products}
              platform={platform}
              framework={framework}
              host={host}
              stack={stack}
              onStack={(s) => onStack?.(s)}
              onPickPlatform={(id) => onPickTool(id)}
              onPickHost={(id) => onHost?.(id)}
              onPickFramework={(id) => {
                if (id === null && onDropFramework) onDropFramework();
                else onPickTool(id ?? platform?.id ?? null);
              }}
            />
            <button type="button" onClick={() => setChoosing(false)} className="mt-3 rounded-md border border-line px-3 py-1 text-[12.5px] font-semibold text-ink hover:border-ink-3">
              Done
            </button>
          </div>
        )}
      </div>
      <p className="max-w-3xl text-[12.5px] leading-snug text-ink-3">
        {platform
          ? `Each row is a component to stand up, with what fills it ${platform.cloud.selfManaged ? "on-premises" : `on ${platform.cloud.short}`}. Open it for the controls to switch on there and the settings that deliver them.`
          : "Each row is a component to stand up. Open it for the controls to switch on there; choose where it runs to see the settings that deliver them."}{" "}
        Ticks stay in this browser.
      </p>
      {SECTIONS.map(([group, heading]) => {
        const here = rows.filter((r) => r.group === group);
        if (!here.length) return null;
        return (
          <div key={group} data-row-section={group}>
            {heading && <p className="eyebrow mb-1.5">{heading}</p>}
            <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-paper">
              {here.map((r) => (
                <Row
                  key={r.id}
                  id={r.id}
                  group={r.group}
                  title={r.title}
                  sub={r.id === PROCESS_ROW ? "a review, an assessment or a test gate someone runs, not a setting you switch on" : r.service ? `${r.service}${r.ours ? " (yours)" : ""}` : undefined}
                  done={r.controls.filter((c) => ticks.has(controlItem(c.id))).length}
                  total={r.controls.length}
                  open={state.isOpen(r.id)}
                  onToggle={() => state.toggleRow(r.id)}
                  hover={state.hover(r.id)}
                >
                  <ul className="divide-y divide-line">
                    {r.controls.map((c) => (
                      <ControlLine
                        key={c.id}
                        c={c}
                        row={r.id}
                        anchor={firstRow.get(c.id) === r.id}
                        named={settingsFor(chosen, c.id)}
                        where={r.group === "process" ? `Pinned at ${pinnedAt(archetype, c.pins).join("; ")}` : c.arrows.length ? `On the arrow ${c.arrows.join("; ")}` : undefined}
                        ticked={ticks.has(controlItem(c.id))}
                        onTick={() => toggle(controlItem(c.id))}
                        expanded={state.isExpanded(r.id, c.id)}
                        onExpand={() => state.expand(r.id, c.id, c.id)}
                        onShowDrawing={onShowDrawing}
                      />
                    ))}
                  </ul>
                </Row>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

// --- B. By where you set it ---------------------------------------------------------------------

function ViaChecklist({ archetype, products, tool, onPickTool, open, onOpen, onLight, onShowDrawing }: Common) {
  // The product open, or the first one switched on, else the first: as "By control" picks it.
  const product = products.find((p) => p.id === tool) ?? products.find((p) => adoptionFor(p.id).status === "enabled") ?? products[0];
  const groups = useMemo(() => (product ? setViaGroups(archetype, product) : []), [archetype, product]);
  const { ticks, toggle, reset } = useTicks(ticksKey(archetype.id, product?.id ?? "none"));
  const number = new Map(archetype.mitigations.map((id, i) => [id, i + 1]));
  const firstPin = (id: string) => archetype.pins.mitigations.find((p) => p.mitigation === id)!;
  const items = viaItems(groups);
  const done = items.filter((i) => ticks.has(i)).length;
  const cov = viaCoverage(archetype, groups);
  // A chip picked on the drawing lands on the first line that delivers it.
  const shapes = useMemo(() => {
    const seen = new Set<string>();
    return groups.map((g): RowShape => {
      const anchors = new Map<string, string>();
      for (const s of g.settings)
        for (const id of controlsDelivered(archetype, s)) {
          if (seen.has(id)) continue;
          seen.add(id);
          anchors.set(id, settingItem(s.id));
        }
      for (const id of g.controls) {
        if (seen.has(id)) continue;
        seen.add(id);
        anchors.set(id, controlItem(id));
      }
      return { id: g.id, light: { box: null, controls: [...new Set([...g.settings.flatMap((s) => controlsDelivered(archetype, s)), ...g.controls])] }, anchors };
    });
  }, [groups, archetype]);
  const state = useRows(shapes, open, onOpen, onLight);
  if (!product) return <p className="text-[13px] text-ink-2">No product of this kind is catalogued yet.</p>;
  const isAnchor = (row: string, item: string, id: string) => shapes.find((r) => r.id === row)?.anchors.get(id) === item;

  const exportIt = () =>
    download(
      `${archetype.slug}-checklist-${product.id}.md`,
      viaMarkdown(archetype, groups, ticks, { context: `Product: ${product.name}`, done, total: items.length, covered: cov.covered, controls: cov.total, url: typeof window === "undefined" ? undefined : window.location.href }),
    );

  return (
    <div className="space-y-3" data-checklist="setVia">
      <div className="rounded-xl border border-line bg-paper px-4 py-3" data-checklist-header>
        <ProductPills products={products} selected={product.id} onPick={(id) => onPickTool(id)} />
        <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1.5">
          <p className="text-[13px] leading-snug text-ink-2" data-build-line>
            <span className="font-semibold text-ink">{product.name}</span> · {product.settings.length} recommended {product.settings.length === 1 ? "setting" : "settings"}
          </p>
          <Tally done={done} total={items.length} covered={cov.covered} controls={cov.total} bySetting={cov.bySetting} onExport={exportIt} onReset={reset} />
        </div>
        <ProgressBar done={done} total={items.length} />
      </div>
      <p className="max-w-3xl text-[12.5px] leading-snug text-ink-3">
        Each row is one way of setting {product.name}, a setting set several ways under the first. Open a row for its settings, the value to set and the controls each delivers. Ticks stay in this browser.
      </p>
      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-paper">
        {groups.map((g) => {
          const own = [...g.settings.map((s) => settingItem(s.id)), ...g.controls.map(controlItem)];
          return (
            <Row
              key={g.id}
              id={g.id}
              group={g.id === NOT_A_SETTING ? "none" : "via"}
              title={g.title}
              sub={g.blurb}
              done={own.filter((i) => ticks.has(i)).length}
              total={own.length}
              open={state.isOpen(g.id)}
              onToggle={() => state.toggleRow(g.id)}
              hover={state.hover(g.id)}
            >
              <ul className="divide-y divide-line">
                {g.settings.map((s) => {
                  const item = settingItem(s.id);
                  const delivers = controlsDelivered(archetype, s);
                  const anchors = delivers.filter((id) => isAnchor(g.id, item, id));
                  const expanded = state.isExpanded(g.id, item);
                  const input = `tick-${g.id}-${s.id}`;
                  const ticked = ticks.has(item);
                  const others = s.setVia.slice(1);
                  return (
                    <li key={s.id} id={anchors[0] ? `control-${anchors[0]}` : undefined} className="scroll-mt-28 py-3" data-checklist-setting={s.id} data-set-via={s.setVia.join(" ")}>
                      {/* Further controls this line is the first to deliver: a chip picked on the drawing lands on them too. */}
                      {anchors.slice(1).map((id) => (
                        <span key={id} id={`control-${id}`} className="block scroll-mt-28" aria-hidden />
                      ))}
                      <div className="grid grid-cols-[18px_minmax(0,1fr)] items-start gap-x-2.5">
                        <input id={input} type="checkbox" checked={ticked} onChange={() => toggle(item)} className="mt-[3px] h-[15px] w-[15px] cursor-pointer accent-[#10b981]" data-tick={item} />
                        <div className="min-w-0">
                          <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[13px] leading-snug">
                            <label htmlFor={input} className={`cursor-pointer font-semibold ${ticked ? "text-ink-3" : "text-ink"}`} data-checklist-setting-name>
                              {s.name}
                            </label>
                            {others.length > 0 && (
                              <span className="rounded border border-line bg-mist px-1.5 py-px text-[10.5px] font-semibold text-ink-3" data-also-via={others.join(" ")}>
                                also via {others.map((v) => SET_VIA_TITLE[v]).join(", ")}
                              </span>
                            )}
                          </p>
                          <div className="mt-1">
                            <Recommended setting={s} why={false} how={false} />
                          </div>
                          <p className="ident mt-0.5 break-words text-[10.5px] leading-snug text-ink-3" data-setting-where>
                            {s.where}
                          </p>
                          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] leading-snug text-ink-2" data-delivers-all>
                            {delivers.length ? (
                              delivers.map((id) => (
                                <span key={id} className="inline-flex items-center gap-1.5" data-delivers={id}>
                                  <Chip n={number.get(id)!} lit={expanded && open === id} />
                                  {controlName(id)}
                                </span>
                              ))
                            ) : (
                              <span className="text-ink-3">Hardening the product recommends, not one of the numbered controls</span>
                            )}
                          </p>
                          <DetailsButton expanded={expanded} onClick={() => state.expand(g.id, item, delivers[0] ?? null)} />
                        </div>
                      </div>
                      {expanded && (
                        <div className="mt-2 space-y-3 rounded-lg border border-line bg-mist/30 p-3 text-[12.5px] leading-relaxed text-ink-2 sm:ml-[28px]" data-checklist-details={s.id}>
                          <SettingDetail setting={s} product={product} />
                          {delivers.length > 0 && (
                            <ul className="space-y-1.5">
                              {delivers.map((id) => (
                                <li key={id}>
                                  <span className="mr-1 font-bold text-chip">{number.get(id)}</span>
                                  <span className="font-semibold text-ink">{controlName(id)}: </span>
                                  {firstPin(id).do}
                                </li>
                              ))}
                            </ul>
                          )}
                          {delivers.map((id) => (
                            <OrgControlList key={id} controlId={id} heading={`Your organisation's controls for ${controlName(id)}`} />
                          ))}
                          {onShowDrawing && delivers.length > 0 && (
                            <button type="button" onClick={onShowDrawing} className="text-[12px] font-semibold text-introduced hover:underline">
                              ↑ See it on the drawing
                            </button>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
                {g.controls.map((id) => {
                  const pins = archetype.pins.mitigations.filter((p) => p.mitigation === id);
                  const c: ChecklistControl = { ...checklistControl(archetype, id, pins), alsoAt: [] };
                  return (
                    <ControlLine
                      key={id}
                      c={c}
                      row={g.id}
                      anchor={isAnchor(g.id, controlItem(id), id)}
                      named={[]}
                      where={`On the drawing at ${pinnedAt(archetype, pins).join("; ")}`}
                      ticked={ticks.has(controlItem(id))}
                      onTick={() => toggle(controlItem(id))}
                      expanded={state.isExpanded(g.id, controlItem(id))}
                      onExpand={() => state.expand(g.id, controlItem(id), id)}
                      onShowDrawing={onShowDrawing}
                    />
                  );
                })}
              </ul>
            </Row>
          );
        })}
      </ul>
    </div>
  );
}

// --- The checklist ---------------------------------------------------------------------------------

export function EnableChecklist({
  kind,
  stack = NO_STACK,
  cloud = null,
  host = null,
  ...rest
}: Common & {
  kind: ChecklistKind;
  onDropFramework?: () => void;
  cloud?: CloudProduct | null;
  host?: string | null;
  onHost?: (id: string | null) => void;
  stack?: Stack;
  onStack?: (stack: Stack) => void;
}) {
  return (
    <div id="enable-checklist" className="scroll-mt-28">
      {kind === "component" ? <ComponentChecklist {...rest} cloud={cloud} host={host} stack={stack} /> : <ViaChecklist {...rest} />}
    </div>
  );
}
