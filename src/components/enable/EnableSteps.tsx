"use client";

/**
 * Enable by component, on every pattern, beside "By control" (EnablePanel): three numbered steps,
 * every one folded at first so the reader sees the steps they will follow, and every component
 * and control in them folded too.
 *
 * 1. Choose what you are enabling: on a pattern the organisation hosts, one line per choice (where
 *    it runs, how it is hosted there, the stack, what it is built with), the recommended in bold,
 *    with "Compare options" folded under them; on one it buys, the product.
 * 2. Add and configure the components: one expander per component, in data-flow order.
 * 3. Set the enterprise controls: one expander per shared service that carries a control, then
 *    Processes.
 *
 * Every expander is the same, and every control in it the same ControlLine, in steps 2 and 3:
 * folded to what to set or do, opened to how to put it in place. The steps are the numbered folds
 * of "By control" (Step.tsx). Every choice sets the state the address carries.
 *
 * Hovering a component, a chip or a risk lights it on the drawing. Pressing a chip keeps the
 * control lit and rides in the address; a chip picked on the drawing opens its step, the component
 * it is first listed in, and the control.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { hostingInEffect, NO_STACK, productShort, stackChosen, type CloudProduct, type Stack } from "@/components/cloud/model";
import { adoptionFor, fillsOn, type Product } from "@/lib/data";
import type { Archetype } from "@/lib/types";
import { ChoiceLines, CompareOptions, stackWords, type ChooseProps } from "./ChooseLines";
import { ControlLine, type EnableLight, type Lighter } from "./ControlLine";
import {
  boughtBoxes,
  componentModel,
  componentSections,
  coverageLine,
  enterpriseSections,
  fillFor,
  firstSectionOf,
  LAYOUTS,
  recommendedRows,
  type EnableLayout,
  type Fill,
  type Section,
} from "./component-model";
import { ProductPills } from "./ProductSettings";
import { placementsFor } from "./model";
import { Step, StepCount } from "./Step";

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
            title={l.hint}
            className={`rounded-md px-2 py-1 text-[12px] font-semibold transition-colors sm:px-2.5 sm:text-[12.5px] ${layout === l.id ? "bg-ink text-white" : "text-ink-2 hover:text-ink"}`}
            data-layout={l.id}
          >
            {l.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// --- Lighting the drawing ----------------------------------------------------------------------

/** What a section lights: its boxes, and the chips of its controls. */
const sectionLight = (s: Section): EnableLight => ({ boxes: s.boxes, controls: s.controls.map((c) => c.id), hover: true });

/** Hover and focus light something on the drawing; letting go of it lights nothing. Leaving Enable leaves the drawing as it was. */
function useLighter(onLight: (light: EnableLight | null) => void): Lighter {
  const ref = useRef(onLight);
  useEffect(() => {
    ref.current = onLight;
  });
  useEffect(() => () => ref.current(null), []);
  return (light) => ({
    onMouseEnter: () => onLight(light),
    onMouseLeave: () => onLight(null),
    onFocus: () => onLight(light),
    onBlur: () => onLight(null),
  });
}

// --- The expanders of steps 2 and 3 --------------------------------------------------------------

const count = (n: number) => `${n} ${n === 1 ? "control" : "controls"}`;

/** Control id -> the section it is first listed in. */
const anchorsBySection = (sections: Section[]) => {
  const first = new Map<string, string>();
  for (const s of sections) for (const c of s.controls) if (!first.has(c.id)) first.set(c.id, s.id);
  return (sectionId: string) => new Set([...first].filter(([, s]) => s === sectionId).map(([c]) => c));
};

/** What fills a component, in a few words beside its title. */
function FillText({ fill }: { fill: Fill }) {
  return (
    <span className="min-w-0 text-[12px] leading-snug text-ink-3" data-section-fill>
      <span aria-hidden className="hidden sm:inline">
        ·{" "}
      </span>
      {fill.text}
      {fill.ours ? " (yours)" : ""}
    </span>
  );
}

/**
 * One component, shared service or Processes: a header that folds it (chevron, title, what fills
 * it, how many controls), then its control lines. The title's button covers the header, so the
 * whole of it folds; a menu in it sits above that.
 */
function Expander({
  section: s,
  isOpen,
  onToggle,
  fill,
  anchors,
  open,
  onPick,
  lighter,
  expanded,
  onExpand,
  archetype,
}: {
  section: Section;
  isOpen: boolean;
  onToggle: () => void;
  fill: ReactNode;
  anchors: Set<string>;
  open: string | null;
  onPick: (id: string) => void;
  lighter: Lighter;
  /** The controls open to their detail, as `<section>:<control>`. */
  expanded: Set<string>;
  onExpand: (key: string) => void;
  archetype: Archetype;
}) {
  return (
    <li className="group" data-enable-section={s.id} data-section-kind={s.kind} data-open={isOpen || undefined}>
      <div className={`relative flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-mist/50 group-first:rounded-t-xl ${isOpen ? "bg-mist/40" : "group-last:rounded-b-xl"}`} {...lighter(sectionLight(s))} data-section-head>
        <svg width="12" height="12" viewBox="0 0 12 12" className={`shrink-0 text-ink-3 transition-transform ${isOpen ? "rotate-90" : ""}`} aria-hidden>
          <path d="M 4 2 L 8 6 L 4 10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
        <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={isOpen}
            title={s.fill?.why ? `${s.fill.text}: ${s.fill.why}` : undefined}
            className="text-left text-[13.5px] font-semibold leading-snug text-ink after:absolute after:inset-0 after:rounded-[inherit]"
            data-section-title
          >
            {s.title}
          </button>
          {fill}
        </span>
        <span className="shrink-0 text-[12px] tabular-nums text-ink-3" data-section-count>
          {count(s.controls.length)}
        </span>
      </div>
      {isOpen && (
        <ul className="divide-y divide-line border-t border-line px-4 sm:pl-[44px]" data-section-lines={s.id}>
          {s.controls.map((c) => (
            <ControlLine
              key={c.id}
              control={c}
              anchor={anchors.has(c.id)}
              lit={open === c.id}
              expanded={expanded.has(`${s.id}:${c.id}`)}
              onToggle={() => onExpand(`${s.id}:${c.id}`)}
              onPick={onPick}
              light={lighter}
              section={s.title}
              pattern={archetype.title}
              places={placementsFor(archetype.id, c.id).steps}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

// --- Enable in three steps --------------------------------------------------------------------------

type StepKey = "choose" | "components" | "enterprise";

export function EnableSteps({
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
  /** A component or service open at first, beside the first component. */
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
      // The boxes the framework chosen fills say so beside what plays them.
      const builds = new Set(framework?.kind === "tool" ? fillsOn(framework.tool, archetype.id) : []);
      return componentModel(archetype, sources, (id) => {
        const f = platform ? fillFor(archetype, platform, id, stack) : undefined;
        return f && framework && builds.has(id) ? { ...f, text: `${f.text}, built with ${framework.name}` } : f;
      });
    }
    const boxes = new Set(product ? boughtBoxes(archetype, product) : []);
    return componentModel(
      archetype,
      product ? [product] : [],
      (id) => (product && boxes.has(id) ? { text: productShort(product), names: [product.name] } : undefined),
      (id) => boxes.has(id),
    );
  }, [archetype, built, platform, framework, product, stack]);
  const components = componentSections(sections);
  const enterprise = enterpriseSections(sections);

  const lighter = useLighter(onLight);
  const onPick = (id: string) => onOpen(open === id ? null : id);

  // Every step, component and control starts folded, so the reader sees the steps first. A step,
  // the component or service a control is first listed in, and the control itself also open while
  // that control is lit from the drawing (a chip picked there), so it lands on a visible line.
  const [unfoldedSteps, setUnfoldedSteps] = useState<Set<StepKey>>(new Set());
  const inComponents = Boolean(open && components.some((s) => s.controls.some((c) => c.id === open)));
  const holds: Record<StepKey, boolean> = {
    choose: false,
    components: inComponents,
    enterprise: Boolean(open && !inComponents && enterprise.some((s) => s.controls.some((c) => c.id === open))),
  };
  const isOpen = (k: StepKey) => unfoldedSteps.has(k) || holds[k];
  const toggleStep = (k: StepKey) => {
    const next = new Set(unfoldedSteps);
    if (isOpen(k)) {
      next.delete(k);
      // Folding a step lets go of the control that held it open.
      if (holds[k]) onOpen(null);
    } else next.add(k);
    setUnfoldedSteps(next);
  };
  const at = (id: string | null) => {
    const s = firstSectionOf(sections, id);
    return s && id ? { section: s, control: `${s}:${id}` } : undefined;
  };
  const [unfolded, setUnfolded] = useState<Set<string>>(() => new Set([section, at(open)?.section].filter((x): x is string => Boolean(x))));
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set([at(open)?.control].filter((x): x is string => Boolean(x))));
  const [seen, setSeen] = useState(open);
  if (open !== seen) {
    setSeen(open);
    const where = at(open);
    if (where && !unfolded.has(where.section)) setUnfolded(new Set(unfolded).add(where.section));
    if (where && !expanded.has(where.control)) setExpanded(new Set(expanded).add(where.control));
  }
  const toggleSection = (id: string) => {
    const next = new Set(unfolded);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setUnfolded(next);
  };
  // Opening a control lights it on the drawing; folding the lit one lets go of it.
  const toggleControl = (key: string) => {
    const next = new Set(expanded);
    const id = key.slice(key.indexOf(":") + 1);
    if (next.has(key)) {
      next.delete(key);
      if (open === id) onOpen(null);
    } else {
      next.add(key);
      if (open !== id) {
        setSeen(id);
        onOpen(id);
      }
    }
    setExpanded(next);
  };
  const anchors = anchorsBySection(sections);

  const choose: ChooseProps = {
    archetype,
    products,
    platform,
    framework,
    host,
    stack,
    onStack: (s) => onStack?.(s),
    onPlatform: (id) => onPickTool(id),
    onHost: (id) => onHost?.(id),
    onFramework: (id) => {
      if (id === null && onDropFramework) onDropFramework();
      else onPickTool(id ?? platform?.id ?? null);
    },
  };

  const fillOf = (s: Section): ReactNode => (s.fill ? <FillText fill={s.fill} /> : null);
  const list = (step: StepKey, items: Section[]) => (
    <ul className="divide-y divide-line rounded-xl border border-line bg-paper" data-section-list={step}>
      {items.map((s) => (
        <Expander
          key={s.id}
          section={s}
          isOpen={unfolded.has(s.id)}
          onToggle={() => toggleSection(s.id)}
          fill={fillOf(s)}
          anchors={anchors(s.id)}
          open={open}
          onPick={onPick}
          lighter={lighter}
          expanded={expanded}
          onExpand={toggleControl}
          archetype={archetype}
        />
      ))}
    </ul>
  );

  const hosting = platform ? hostingInEffect(platform, host) : undefined;
  const chosenWords = built
    ? platform
      ? [platform.cloud.short, hosting && !hosting.mapped ? hosting.name : null, stackWords(platform, stack), framework?.name].filter(Boolean).join(" · ")
      : framework
        ? `built with ${framework.name}`
        : "nothing chosen yet"
    : product
      ? product.name
      : "";
  const lead = built ? "Where it runs and what fills it. The recommended choice is in bold; hover any choice for why." : "The product your organisation uses; its settings fill the steps below.";

  return (
    <div id="enable-steps" className="scroll-mt-28 space-y-2.5" data-enable-steps data-stack-chosen={stackChosen(stack) || undefined}>
      <Step n={1} id="enable-choose" title="Choose what you’re enabling" aside={<StepCount>{chosenWords}</StepCount>} lead={lead} expanded={isOpen("choose")} onToggle={() => toggleStep("choose")}>
        <div data-step-body="choose">
          {built ? (
            <>
              <ChoiceLines {...choose} />
              <CompareOptions {...choose} />
            </>
          ) : product ? (
            <>
              <ProductPills products={products} selected={product.id} onPick={(id) => onPickTool(id)} />
              <CompareOptions products={products} selected={product.id} />
            </>
          ) : (
            <p className="text-[12.5px] text-ink-3">No product of this kind is catalogued yet.</p>
          )}
        </div>
      </Step>
      <Step
        n={2}
        id="enable-components"
        title="Add and configure the components"
        aside={<StepCount>{coverageLine(components)}</StepCount>}
        lead="In the order data flows through them. Open a component for its controls, and a control for how to put it in place."
        expanded={isOpen("components")}
        onToggle={() => toggleStep("components")}
      >
        <div data-step-body="components">
          {list("components", components)}
        </div>
      </Step>
      {enterprise.length > 0 && (
        <Step
          n={3}
          id="enable-enterprise"
          title="Set the enterprise controls"
          aside={<StepCount>{coverageLine(enterprise)}</StepCount>}
          lead="The shared services and processes the organisation runs once, for every deployment: identity, secrets, observability, supply chain."
          expanded={isOpen("enterprise")}
          onToggle={() => toggleStep("enterprise")}
        >
          <div data-step-body="enterprise">{list("enterprise", enterprise)}</div>
        </Step>
      )}
    </div>
  );
}
