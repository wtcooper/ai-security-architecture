"use client";

/**
 * Enable by component, on the three patterns component-model.ts names, in three layouts for the
 * owner to compare (A · Sections, B · Tables, C · Side panel), beside "By control" (EnablePanel,
 * unchanged). All three render the same model: a header that says what it is built with (the
 * platform and its recommended stack, the alternatives one click away; or the product), one line of
 * coverage, then the components in data-flow order and Organisation-wide last, each control one
 * ControlLine.
 *
 * Hovering a component, a chip or a risk lights it on the drawing; in C the component selected
 * stays lit. Pressing a chip keeps the control lit and rides in the address, as an open control
 * does on "By control"; a chip picked on the drawing opens (A) or selects (C) its component.
 */
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { hostingInEffect, NO_STACK, platformWords, productShort, stackChosen, bindingFor, type CloudProduct, type Stack } from "@/components/cloud/model";
import { adoptionFor, type Product } from "@/lib/data";
import type { Archetype } from "@/lib/types";
import { ChooseBuild } from "./ChooseBuild";
import { packShort } from "./ChooseStack";
import { ControlLine, ROW_COLUMNS, type EnableLight, type Lighter } from "./ControlLine";
import {
  boughtBoxes,
  componentModel,
  coverageLine,
  fillFor,
  firstSectionOf,
  LAYOUTS,
  ORG_WIDE,
  orgWideWords,
  recommendedPack,
  recommendedRows,
  type EnableLayout,
  type Fill,
  type Section,
} from "./component-model";
import { ProductPills } from "./ProductSettings";

// --- The selector ----------------------------------------------------------------------------

export function LayoutSelector({ layout, onLayout }: { layout: EnableLayout; onLayout: (layout: EnableLayout) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5" data-layout-selector>
      <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-3">Layout</span>
      <div role="group" aria-label="How Enable is laid out" className="inline-flex flex-wrap rounded-lg border border-line bg-paper p-0.5">
        {LAYOUTS.map((l) => (
          <button
            key={l.id}
            type="button"
            aria-pressed={layout === l.id}
            onClick={() => onLayout(l.id)}
            className={`rounded-md px-2 py-1 text-[12px] font-semibold transition-colors sm:px-2.5 sm:text-[12.5px] ${layout === l.id ? "bg-ink text-white" : "text-ink-2 hover:text-ink"}`}
            data-layout={l.id}
          >
            {l.letter && (
              <span className={`mr-1 ${layout === l.id ? "text-white/70" : "text-ink-3"}`}>
                {l.letter}
                <span className="hidden sm:inline"> ·</span>
              </span>
            )}
            {l.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// --- Lighting the drawing ----------------------------------------------------------------------

/** What a section lights: its boxes, and the chips of its controls. */
const sectionLight = (s: Section, hover = true): EnableLight => ({ boxes: s.boxes, controls: s.controls.map((c) => c.id), hover });

/**
 * Hover and focus light something on the drawing; letting go of it goes back to what is selected
 * (in C, the component), else to nothing. Leaving the layout leaves the drawing as it was.
 */
function useLighting(onLight: (light: EnableLight | null) => void) {
  const [rest, setRest] = useState<EnableLight | null>(null);
  const lighter: Lighter = (light) => ({
    onMouseEnter: () => onLight(light),
    onMouseLeave: () => onLight(rest),
    onFocus: () => onLight(light),
    onBlur: () => onLight(rest),
  });
  const select = (light: EnableLight | null) => {
    setRest(light);
    onLight(light);
  };
  const ref = useRef(onLight);
  useEffect(() => {
    ref.current = onLight;
  });
  useEffect(() => () => ref.current(null), []);
  return { lighter, select };
}

// --- Shared pieces -------------------------------------------------------------------------------

/** A section's few words beside its title: what fills it, or what Organisation-wide gathers. */
function sectionSub(archetype: Archetype, s: Section): { text: string; why?: string } | null {
  if (s.id === ORG_WIDE) return { text: orgWideWords(archetype, s) };
  if (!s.fill) return null;
  return { text: `${s.fill.text}${s.fill.ours ? " (yours)" : ""}`, why: s.fill.why };
}

const count = (n: number) => `${n} ${n === 1 ? "control" : "controls"}`;

function SectionHeading({ archetype, section: s, as = "span" }: { archetype: Archetype; section: Section; as?: "span" | "p" }) {
  const sub = sectionSub(archetype, s);
  const Tag = as;
  return (
    <Tag className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span className="text-[13.5px] font-semibold leading-snug text-ink" data-section-title>
        {s.title}
      </span>
      {sub && (
        <span className="min-w-0 text-[12px] leading-snug text-ink-3" title={sub.why} data-section-fill>
          <span aria-hidden className="hidden sm:inline">
            ·{" "}
          </span>
          {sub.text}
        </span>
      )}
    </Tag>
  );
}

interface LayoutProps {
  archetype: Archetype;
  sections: Section[];
  open: string | null;
  onPick: (id: string) => void;
  lighter: Lighter;
  select: (light: EnableLight | null) => void;
  /** The component open (A) or selected (C) at first, where it is not the first one. */
  section?: string | null;
}

/** The control lines of one section; `anchors` holds the controls whose first line on the page this is. */
function Lines({ section, anchors, variant = "line", open, onPick, lighter, className = "" }: { section: Section; anchors: Set<string>; variant?: "line" | "row"; open: string | null; onPick: (id: string) => void; lighter: Lighter; className?: string }) {
  return (
    <ul className={`divide-y divide-line ${className}`} data-section-lines={section.id}>
      {section.controls.map((c) => (
        <ControlLine key={c.id} control={c} variant={variant} anchor={anchors.has(c.id)} lit={open === c.id} onPick={onPick} light={lighter} />
      ))}
    </ul>
  );
}

/** Control id -> the section it is first listed in. */
const anchorsBySection = (sections: Section[]) => {
  const first = new Map<string, string>();
  for (const s of sections) for (const c of s.controls) if (!first.has(c.id)) first.set(c.id, s.id);
  return (sectionId: string) => new Set([...first].filter(([, s]) => s === sectionId).map(([c]) => c));
};

// --- A · Sections ----------------------------------------------------------------------------------

function SectionsLayout({ archetype, sections, open, onPick, lighter, section }: LayoutProps) {
  // The first section open, and the one asked for or holding the open control.
  const [unfolded, setUnfolded] = useState<Set<string>>(() => new Set([sections[0]?.id, section, firstSectionOf(sections, open)].filter((x): x is string => Boolean(x))));
  // A control opened elsewhere (a chip picked on the drawing) opens the section it is first listed in.
  const [seen, setSeen] = useState(open);
  if (open !== seen) {
    setSeen(open);
    const at = firstSectionOf(sections, open);
    if (at && !unfolded.has(at)) setUnfolded(new Set(unfolded).add(at));
  }
  const anchors = anchorsBySection(sections);
  const toggle = (id: string) => {
    const next = new Set(unfolded);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setUnfolded(next);
  };
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-paper" data-layout-body="a">
      {sections.map((s) => {
        const isOpen = unfolded.has(s.id);
        return (
          <li key={s.id} data-enable-section={s.id} data-open={isOpen || undefined} className={s.id === ORG_WIDE ? "border-t-2 border-line-strong" : ""}>
            <button
              type="button"
              onClick={() => toggle(s.id)}
              aria-expanded={isOpen}
              className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-mist/50 ${isOpen ? "bg-mist/40" : ""}`}
              {...lighter(sectionLight(s))}
            >
              <svg width="12" height="12" viewBox="0 0 12 12" className={`shrink-0 text-ink-3 transition-transform ${isOpen ? "rotate-90" : ""}`} aria-hidden>
                <path d="M 4 2 L 8 6 L 4 10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
              <SectionHeading archetype={archetype} section={s} />
              <span className="shrink-0 text-[12px] tabular-nums text-ink-3" data-section-count>
                {count(s.controls.length)}
              </span>
            </button>
            {isOpen && <Lines section={s} anchors={anchors(s.id)} open={open} onPick={onPick} lighter={lighter} className="border-t border-line px-4 sm:pl-[44px]" />}
          </li>
        );
      })}
    </ul>
  );
}

// --- B · Tables ------------------------------------------------------------------------------------

function TablesLayout({ archetype, sections, open, onPick, lighter }: LayoutProps) {
  const anchors = anchorsBySection(sections);
  return (
    <div className="space-y-3" data-layout-body="b">
      {sections.map((s) => (
        <section key={s.id} className="overflow-hidden rounded-xl border border-line bg-paper" data-enable-section={s.id}>
          <header className="flex items-baseline gap-3 border-b border-line bg-mist/50 px-4 py-2" {...lighter(sectionLight(s))}>
            <SectionHeading archetype={archetype} section={s} as="p" />
            <span className="shrink-0 text-[12px] tabular-nums text-ink-3" data-section-count>
              {count(s.controls.length)}
            </span>
          </header>
          <div className={`hidden gap-x-5 border-b border-line px-4 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ink-3 md:grid ${ROW_COLUMNS}`} aria-hidden>
            <span className="pl-[31px]">Control</span>
            <span>Risks addressed</span>
            <span>Configure</span>
          </div>
          <Lines section={s} anchors={anchors(s.id)} variant="row" open={open} onPick={onPick} lighter={lighter} />
        </section>
      ))}
    </div>
  );
}

// --- C · Side panel ---------------------------------------------------------------------------------

function SidePanelLayout({ archetype, sections, open, onPick, lighter, select, section }: LayoutProps) {
  const [selected, setSelected] = useState<string | undefined>(() => section ?? firstSectionOf(sections, open) ?? sections[0]?.id);
  // A control opened elsewhere selects the component it is first listed in.
  const [seen, setSeen] = useState(open);
  if (open !== seen) {
    setSeen(open);
    const at = firstSectionOf(sections, open);
    if (at && !sections.find((s) => s.id === selected)?.controls.some((c) => c.id === open)) setSelected(at);
  }
  const current = sections.find((s) => s.id === selected) ?? sections[0];
  if (!current) return null;
  const pick = (id: string) => {
    const s = sections.find((x) => x.id === id);
    if (!s) return;
    setSelected(id);
    // Selecting lights the component on the drawing until another is selected.
    select(sectionLight(s, false));
  };
  return (
    <div className="grid gap-3 md:grid-cols-[230px_minmax(0,1fr)] md:gap-4" data-layout-body="c">
      <nav aria-label="Components" className="hidden md:block" data-rail>
        <ul className="space-y-0.5 rounded-xl border border-line bg-paper p-1.5">
          {sections.map((s) => {
            const on = s.id === current.id;
            const sub = sectionSub(archetype, s);
            return (
              <li key={s.id} className={s.id === ORG_WIDE ? "mt-1.5 border-t border-line pt-1.5" : ""}>
                <button
                  type="button"
                  onClick={() => pick(s.id)}
                  aria-current={on || undefined}
                  className={`flex w-full items-start gap-2 rounded-lg px-2.5 py-1.5 text-left transition-colors ${on ? "bg-ink text-white" : "hover:bg-mist"}`}
                  data-rail-item={s.id}
                  {...lighter(sectionLight(s))}
                >
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[13px] font-semibold leading-snug ${on ? "text-white" : "text-ink"}`}>{s.title}</span>
                    {sub && <span className={`block truncate text-[11.5px] leading-snug ${on ? "text-white/70" : "text-ink-3"}`} title={sub.text}>{sub.text}</span>}
                  </span>
                  <span className={`shrink-0 pt-px text-[11.5px] tabular-nums ${on ? "text-white/70" : "text-ink-3"}`}>{s.controls.length}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
      <label className="block md:hidden">
        <span className="sr-only">Component</span>
        <select
          value={current.id}
          onChange={(e) => pick(e.target.value)}
          className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-[13.5px] font-semibold text-ink"
          data-rail-select
        >
          {sections.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title} ({s.controls.length})
            </option>
          ))}
        </select>
      </label>
      <div className="min-w-0 self-start overflow-hidden rounded-xl border border-line bg-paper" data-enable-section={current.id}>
        <header className="flex items-baseline gap-3 border-b border-line bg-mist/50 px-4 py-2.5">
          <SectionHeading archetype={archetype} section={current} as="p" />
          <span className="shrink-0 text-[12px] tabular-nums text-ink-3" data-section-count>
            {count(current.controls.length)}
          </span>
        </header>
        <Lines section={current} anchors={new Set(current.controls.map((c) => c.id))} open={open} onPick={onPick} lighter={lighter} className="px-4" />
      </div>
    </div>
  );
}

// --- The header ----------------------------------------------------------------------------------------

/** The recommended stack in one line: what fills each component that carries a control, as the section headings name it. */
function StackLine({
  platform,
  framework,
  host,
  stack,
  sections,
  onReset,
  other,
  onOther,
}: {
  platform: CloudProduct;
  framework: Product | null;
  host: string | null;
  stack: Stack;
  sections: Section[];
  onReset: () => void;
  other: boolean;
  onOther: () => void;
}) {
  const hosting = hostingInEffect(platform, host);
  const own = stackChosen(stack) || Boolean(hosting && !hosting.mapped && host) || Boolean(framework);
  const pack = own ? undefined : recommendedPack(platform);
  const seen = new Set<string>();
  const items: Fill[] = [];
  for (const s of sections) {
    if (!s.fill || bindingFor(platform, s.id)?.build || seen.has(s.fill.text)) continue;
    seen.add(s.fill.text);
    items.push(s.fill);
  }
  const on = platformWords(platform.cloud).on;
  const more = [hosting && !hosting.mapped ? `hosted on ${hosting.name}` : null, framework ? `built with ${framework.name}` : null].filter((x): x is string => Boolean(x));
  return (
    <div className="mt-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-[12.5px] leading-relaxed text-ink-2" data-stack-line={own ? "yours" : "recommended"}>
      {/* One line, cut short where it runs out: the whole list is its tooltip, and each component names its own below. */}
      <p className="min-w-0 flex-1 basis-full truncate sm:basis-0" title={[...items.map((f) => f.text), ...more].join(" · ")}>
        <span className="font-semibold text-ink" title={pack?.why}>
          {own ? `Your choice ${on}` : `Recommended ${on}`}
          {pack ? ` (${packShort(pack)})` : ""}:
        </span>{" "}
        {items.map((f, i) => (
          <Fragment key={f.text}>
            {i > 0 && <span className="text-ink-3"> · </span>}
            <span title={f.why} data-stack-item>
              {f.text}
            </span>
          </Fragment>
        ))}
        {more.map((m) => (
          <span key={m} className="text-ink-3">
            {" "}
            · {m}
          </span>
        ))}
      </p>
      <span className="flex shrink-0 gap-x-3">
        <button type="button" onClick={onOther} aria-expanded={other} className="font-semibold text-introduced hover:underline" data-other-options>
          {other ? "Hide other options" : "Other options"}
        </button>
        {own && (
          <button type="button" onClick={onReset} className="font-semibold text-ink-3 hover:text-ink hover:underline" data-use-recommended>
            Use the recommended
          </button>
        )}
      </span>
    </div>
  );
}

function Header({ children, sections }: { children: ReactNode; sections: Section[] }) {
  return (
    <div className="rounded-xl border border-line bg-paper px-4 py-3" data-enable-header>
      {children}
      <p className="mt-2 text-[12px] leading-snug text-ink-3" data-coverage>
        {coverageLine(sections)}
      </p>
    </div>
  );
}

// --- Enable by component -----------------------------------------------------------------------------

export function EnableLayouts({
  layout,
  archetype,
  products,
  tool,
  onPickTool,
  onDropFramework,
  cloud = null,
  host = null,
  onHost,
  stack = NO_STACK,
  onStack,
  open,
  onOpen,
  onLight,
  section = null,
}: {
  layout: Exclude<EnableLayout, "controls">;
  archetype: Archetype;
  products: Product[];
  /** The product open on Enable: a tool, or a cloud. */
  tool: string | null;
  onPickTool: (id: string | null) => void;
  onDropFramework?: () => void;
  /** The platform the pattern is shown on, as hosted and stacked. */
  cloud?: CloudProduct | null;
  host?: string | null;
  onHost?: (id: string | null) => void;
  stack?: Stack;
  onStack?: (stack: Stack) => void;
  /** The control open, which is also the one lit on the drawing. */
  open: string | null;
  onOpen: (id: string | null) => void;
  onLight: (light: EnableLight | null) => void;
  /** The component open (A) or selected (C) at first, where it is not the first one. */
  section?: string | null;
}) {
  // A pattern the organisation builds has two choices: where it runs, and what its boxes are built with.
  const built = products.some((p) => p.kind === "cloud");
  const picked = tool ? products.find((p) => p.id === tool) : undefined;
  const platform = built ? (cloud ?? (picked?.kind === "cloud" ? picked : null)) : null;
  const framework = built && picked?.kind === "tool" ? picked : null;
  // One it buys: the product open, or the first one switched on, else the first, as "By control" picks it.
  const product = built ? undefined : (picked ?? products.find((p) => adoptionFor(p.id).status === "enabled") ?? products[0]);

  const sections = useMemo(() => {
    if (built) {
      const sources = [platform ? { ...platform, settings: recommendedRows(archetype, platform, stack) } : null, framework].filter((p): p is Product => Boolean(p));
      return componentModel(archetype, sources, (id) => (platform ? fillFor(archetype, platform, id, stack) : undefined));
    }
    const boxes = new Set(product ? boughtBoxes(archetype, product) : []);
    return componentModel(
      archetype,
      product ? [product] : [],
      (id) => (product && boxes.has(id) ? { text: productShort(product), names: [product.name] } : undefined),
      (id) => boxes.has(id),
    );
  }, [archetype, built, platform, framework, product, stack]);

  const { lighter, select } = useLighting(onLight);
  const [other, setOther] = useState(false);
  const onPick = (id: string) => onOpen(open === id ? null : id);
  const props: LayoutProps = { archetype, sections, open, onPick, lighter, select, section };

  return (
    <div id="enable-layouts" className="scroll-mt-28 space-y-3" data-enable-layouts={layout}>
      <Header sections={sections}>
        {built ? (
          <>
            <ProductPills products={products.filter((p) => p.kind === "cloud")} selected={platform?.id ?? ""} onPick={(id) => onPickTool(id)} label="Where it runs" />
            {platform ? (
              <StackLine
                platform={platform}
                framework={framework}
                host={host}
                stack={stack}
                sections={sections}
                other={other}
                onOther={() => setOther((v) => !v)}
                onReset={() => {
                  onStack?.(NO_STACK);
                  onHost?.(null);
                  if (framework) onDropFramework?.();
                }}
              />
            ) : (
              <p className="mt-2.5 text-[12.5px] leading-snug text-ink-3" data-stack-line="none">
                Pick where it runs for its recommended stack, and the settings that deliver each control there.
              </p>
            )}
            {other && platform && (
              <div className="mt-3 border-t border-line pt-3" data-other-options-panel>
                <ChooseBuild
                  withPlatform={false}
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
                    else onPickTool(id ?? platform.id);
                  }}
                />
              </div>
            )}
          </>
        ) : product ? (
          <ProductPills products={products} selected={product.id} onPick={(id) => onPickTool(id)} />
        ) : (
          <p className="text-[12.5px] text-ink-3">No product of this kind is catalogued yet.</p>
        )}
      </Header>
      {layout === "a" && <SectionsLayout {...props} />}
      {layout === "b" && <TablesLayout {...props} />}
      {layout === "c" && <SidePanelLayout {...props} />}
    </div>
  );
}
