/**
 * Enable in three steps, by component: the one model the three variants on the review patterns
 * render. Step 2 lists the components of the drawing in data-flow order, each with the controls
 * put in place there; step 3 the shared services (the governance boxes that carry a control:
 * identity, secrets, policy, supply chain, observability), each with the controls put in place
 * there, then Processes. Under each control, the risks it addresses on this pattern and the
 * settings that deliver it on what was chosen.
 *
 * Step 1's choices are read here too, so every variant offers the same ones and each sets the
 * state the address carries (`cloud`, `host`, `stack`, `addons`, `tool`): the recommended stack and
 * its alternatives (stackChoices), the ways of hosting (hostingChoices), the frameworks
 * (frameworkChoices) and what can fill one component (componentChoices).
 *
 * Nothing here is new data: the components and controls are the pattern's own pins, the risks are
 * the control's risks this pattern pins, the settings are the product's own rows (optionsFor), and
 * what fills a component is what the platform's mapping, its recommendation or the stack chosen
 * puts there.
 */
import {
  bindingFor,
  boxesFilledBy,
  boxProduct,
  defaultBuilders,
  hostingInEffect,
  hostingOptionsFor,
  isControlBox,
  isDefaultBuilder,
  MIX,
  NO_STACK,
  optionsFor,
  packShort,
  packsFor,
  platformWords,
  productsInEffect,
  stackChosen,
  toggleAddon,
  type CloudProduct,
  type Stack,
} from "@/components/cloud/model";
import { componentChoiceFor, fillsOn, risksForMitigation, type Product } from "@/lib/data";
import { namesProduct, type Archetype, type HostingKind, type MitigationPin, type ProductSetting, type TechPack } from "@/lib/types";

// --- The gate ------------------------------------------------------------------------------

/** How Enable is laid out: three variants of the steps for the owner to compare, or "By control" (the tab every pattern has). */
export type EnableLayout = "1" | "2" | "3" | "controls";

export const LAYOUTS: { id: EnableLayout; label: string; hint: string }[] = [
  { id: "1", label: "Variant 1", hint: "Choice lines: one line per choice, the recommended in bold, the alternatives as chips" },
  { id: "2", label: "Variant 2", hint: "Stack cards: at most three stacks, every option behind one link" },
  { id: "3", label: "Variant 3", hint: "Choose in place: each component's product is changed where it is configured" },
  { id: "controls", label: "By control", hint: "The Enable tab every other pattern has" },
];

/** The layouts the owner compared before (A · Sections, B · Tables, C · Side panel): an old link to one lands on Variant 1. */
const RETIRED = ["a", "b", "c"];

/**
 * The patterns the variants are offered on, one per surface, for the owner's review: the hosted
 * chat agent, the third-party coding agents and the enterprise AI chat bought as a service. Gated
 * here in code, not by a field on the pattern; every other pattern's Enable tab is "By control"
 * alone, with no selector.
 */
export const LAYOUT_PATTERNS: readonly string[] = ["archChatAgent", "archCodingAgentThirdParty", "archEnterpriseAiChat"];

export const offersLayouts = (archetypeId: string) => LAYOUT_PATTERNS.includes(archetypeId);

/**
 * The layout an address names: `?layout=1|2|3|controls`, an older `?layout=a|b|c` (Variant 1), or
 * an older link's `?view=controls` (the checklist's toggle), so it still lands on "By control".
 * Variant 1 by default where the variants are offered; "By control" everywhere else.
 */
export function layoutFrom(archetypeId: string, layout: string | null | undefined, view?: string | null): EnableLayout {
  if (!offersLayouts(archetypeId)) return "controls";
  const asked = layout?.trim().toLowerCase();
  const named = LAYOUTS.find((l) => l.id === asked);
  if (named) return named.id;
  if (asked && RETIRED.includes(asked)) return "1";
  return view === "controls" ? "controls" : "1";
}

// --- Where a control is put in place --------------------------------------------------------

/**
 * Controls delivered by a process rather than by a component: a test gate in the release
 * pipeline, a review of a supplier, a threat model, a red-team exercise, a risk assessment. They
 * go under Processes wherever they are pinned. A small explicit list rather than a field on the
 * control, because it is how this view reads the catalogue, not a fact about the control.
 */
export const PROCESS_CONTROLS: ReadonlySet<string> = new Set([
  "cap-staged-rollout-gate",
  "cap-ai-vendor-assessment",
  "cap-ai-threat-modeling",
  "AML.M0035",
  "D3-ORA",
]);

/**
 * Boxes that are control points: what passes through them is checked there. A control pinned on an
 * arrow into one of these is put in place by it (the front end, the AI gateway, the package
 * registry); on any other arrow, by the box the call leaves.
 */
export const CONTROL_POINTS: ReadonlySet<string> = new Set(["entry", "gateway", "aiGateway", "registry"]);

/**
 * The box that puts a pinned control in place. A pin on a box: that box. A pin on an arrow: its
 * authored `enforcedAt` where the pattern names one, else the arrow's destination when that is a
 * control point, else its source.
 */
export function enforcedAt(pin: Pick<MitigationPin, "at" | "enforcedAt">): string {
  if (!pin.at.includes("->")) return pin.at;
  if (pin.enforcedAt) return pin.enforcedAt;
  const [from, to] = pin.at.split("->");
  return CONTROL_POINTS.has(to) ? to : from;
}

/**
 * The pattern's boxes in the order data flows through them: the order its walkthrough first
 * reaches each; a box the walk does not reach that feeds one it does (a scheduler into the agent)
 * just before that one; every other box after, in the order the pattern lists them.
 */
export function flowOrder(archetype: Archetype): string[] {
  const ids = archetype.blocks.map((b) => b.id);
  const walk: string[] = [];
  for (const step of archetype.walkthrough?.steps ?? []) for (const id of step.follow.split("->")) if (ids.includes(id) && !walk.includes(id)) walk.push(id);
  const order = [...walk];
  for (const id of ids) {
    if (order.includes(id)) continue;
    const into = archetype.edges.find((e) => e.from === id && walk.includes(e.to));
    if (into) order.splice(order.indexOf(into.to), 0, id);
  }
  for (const id of ids) if (!order.includes(id)) order.push(id);
  return order;
}

// --- What fills a component ------------------------------------------------------------------

/** What fills a component: a service or product, why it is recommended, and whether it is the organisation's own choice. */
export interface Fill {
  text: string;
  /** The products it names, one for a component, several for a control-plane box. */
  names: string[];
  why?: string;
  /** The organisation's own recorded choice (data/org/products.yaml). */
  ours?: boolean;
  recommended?: boolean;
}

/** The platform pack this catalogue recommends, if it names one. */
export const recommendedPack = (platform: CloudProduct): TechPack | undefined => packsFor(platform).platform.find((p) => p.recommended);

/** True when the catalogue recommends anything for this pattern on the platform: a pack, or a product for some box. */
export const hasRecommendation = (platform: CloudProduct): boolean => Boolean(recommendedPack(platform) || platform.implementation.bindings.some((b) => b.recommended));

/**
 * What fills a box on a platform: the organisation's own recorded choice; else, with a stack
 * chosen, what the stack puts there; else the product recommended for the box, or the recommended
 * pack's; else the service the mapping binds.
 */
export function fillFor(archetype: Archetype, platform: CloudProduct, blockId: string, stack: Stack): Fill | undefined {
  const ours = componentChoiceFor(platform.id, archetype.id, blockId);
  if (ours) return { text: ours.uses, names: [ours.uses], ours: true };
  const binding = bindingFor(platform, blockId);
  if (!binding) return undefined;
  const control = isControlBox(archetype, blockId);
  const of = (names: string[], extra: Partial<Fill> = {}): Fill => ({ text: names.join(" + "), names, ...extra });
  if (stackChosen(stack)) {
    const { text, inEffect } = boxProduct(archetype, binding, stack);
    return control && inEffect.length ? of(inEffect.map((o) => o.name)) : of([text]);
  }
  if (binding.recommended) return of([binding.recommended], { why: binding.recommendedWhy, recommended: true });
  const pack = recommendedPack(platform);
  const inPack = pack ? (binding.options ?? []).filter((o) => o.packs?.includes(pack.id)) : [];
  if (pack && inPack.length) return of((control ? inPack : inPack.slice(0, 1)).map((o) => o.name), { why: pack.why, recommended: true });
  return of([binding.service]);
}

/**
 * The platform's settings rows for the stack in effect. A stack chosen has narrowed them already
 * (stackedAs); with none chosen, where the catalogue recommends a stack, they are narrowed the same
 * way: a row that belongs to a product is kept when that product is recommended for some box, or
 * when no component box the recommendation fills offers something else in its place (it may be the
 * one you run). With no recommendation, every row.
 */
export function recommendedRows(archetype: Archetype, platform: CloudProduct, stack: Stack): ProductSetting[] {
  if (stackChosen(stack) || !hasRecommendation(platform)) return platform.settings;
  const bound = platform.implementation.bindings.filter((b) => b.options?.length);
  const fills = new Map(bound.map((b) => [b.block, fillFor(archetype, platform, b.block, stack)]));
  const chosen = (block: string) => Boolean(fills.get(block)?.recommended || fills.get(block)?.ours);
  const named = [...fills].flatMap(([block, f]) => (chosen(block) ? f!.names : []));
  return platform.settings.filter((s) => {
    if (!s.product || named.some((n) => namesProduct(n, s.product!))) return true;
    const offering = bound.filter((b) => !isControlBox(archetype, b.block) && b.options!.some((o) => namesProduct(o.name, s.product!)));
    return !offering.length || offering.some((b) => !chosen(b.block));
  });
}

/**
 * The boxes a bought product plays: those its registry entry says it fills, else the boxes on the
 * managed endpoint and the vendor's platform (its client, and the vendor's service behind it).
 */
export function boughtBoxes(archetype: Archetype, product: Product): string[] {
  const fills = product.kind === "tool" ? fillsOn(product.tool, archetype.id) : [];
  if (fills.length) return fills;
  const owner = new Map((archetype.zones ?? []).map((z) => [z.id, z.owner]));
  return archetype.blocks.filter((b) => b.kind !== "actor" && b.kind !== "governance" && ["endpoint", "vendor"].includes(owner.get(b.zone ?? "") ?? "")).map((b) => b.id);
}

// --- The model -----------------------------------------------------------------------------------

/** One setting under a control, with the product it is a row of. */
export interface ShownSetting {
  product: Product;
  setting: ProductSetting;
}

/** One control as a line shows it. */
export interface LineControl {
  id: string;
  /** Its chip number on the drawing. */
  n: number;
  /** What to do and why, at the pin put in place here (the control's first pin where none is). */
  do: string;
  why: string;
  /** The control's risks this pattern pins, by id, in the pattern's order. */
  risks: string[];
  /** The rows that deliver it on what was chosen: settings, and practices (`practice: true`). */
  settings: ShownSetting[];
}

/** Where a section sits: a component (step 2), a shared service or Processes (step 3). */
export type SectionKind = "component" | "service" | "processes";

export const PROCESSES = "processes";
export const PROCESSES_TITLE = "Processes";

/** A component of the drawing or a shared service, with the controls put in place there; or Processes. */
export interface Section {
  /** The block id, or PROCESSES. */
  id: string;
  kind: SectionKind;
  title: string;
  /** What fills it on what was chosen. */
  fill?: Fill;
  /** The boxes it lights on the drawing. */
  boxes: string[];
  controls: LineControl[];
}

/** The control's risks this pattern pins, in the pattern's order. */
export const risksHere = (archetype: Archetype, controlId: string): string[] => {
  const own = new Set(risksForMitigation(controlId).map((r) => r.id));
  return archetype.risks.filter((id) => own.has(id));
};

/** The settings that deliver one control on the products chosen, in each product's own order. */
export const settingsHere = (sources: Product[], controlId: string): ShownSetting[] =>
  sources.flatMap((product) => optionsFor(product, controlId).map((setting) => ({ product, setting })));

/**
 * Every component that carries a control, in data-flow order; then every shared service (a
 * governance box) that carries one, in the pattern's order; then Processes. A control pinned in
 * two places is listed under each, once; a process control under Processes wherever it is pinned.
 *
 * A product's rows for a control are its rows wherever the control is put in place, so they are
 * listed once, under the first place the control is listed; at any other place the line says what
 * to do there, from the pin. `plays`, where given, names the boxes the products chosen play (a
 * bought product's client and service): the rows go under the first of those that lists the
 * control, not under a box of yours (your own gateway, say).
 */
export function componentModel(
  archetype: Archetype,
  sources: Product[] = [],
  fill: (blockId: string) => Fill | undefined = () => undefined,
  plays?: (blockId: string) => boolean,
): Section[] {
  const blocks = new Map(archetype.blocks.map((b) => [b.id, b]));
  const governance = (id: string) => blocks.get(id)?.kind === "governance";
  // Section id -> control id -> the pins put in place there, in pin order.
  const placed = new Map<string, Map<string, MitigationPin[]>>();
  for (const pin of archetype.pins.mitigations) {
    const box = enforcedAt(pin);
    const section = PROCESS_CONTROLS.has(pin.mitigation) || !blocks.has(box) ? PROCESSES : box;
    const here = placed.get(section) ?? new Map<string, MitigationPin[]>();
    placed.set(section, here);
    here.set(pin.mitigation, [...(here.get(pin.mitigation) ?? []), pin]);
  }
  const components = flowOrder(archetype).filter((id) => placed.has(id) && !governance(id));
  const services = archetype.blocks.filter((b) => governance(b.id) && placed.has(b.id)).map((b) => b.id);
  const order = [...components, ...services, ...(placed.has(PROCESSES) ? [PROCESSES] : [])];
  // Control id -> the section its rows are listed under.
  const home = new Map<string, string>();
  const played = (section: string) => Boolean(plays && components.includes(section) && plays(section));
  for (const section of [...order.filter(played), ...order]) for (const id of placed.get(section)!.keys()) if (!home.has(id)) home.set(id, section);
  const line = (section: string, id: string, pins: MitigationPin[]): LineControl => ({
    id,
    n: archetype.mitigations.indexOf(id) + 1,
    do: pins[0].do,
    why: pins[0].why,
    risks: risksHere(archetype, id),
    settings: home.get(id) === section ? settingsHere(sources, id) : [],
  });
  const controlsOf = (section: string) => [...placed.get(section)!.entries()].map(([id, pins]) => line(section, id, pins)).sort((a, b) => a.n - b.n);
  return order.map((id): Section => {
    if (id !== PROCESSES) return { id, kind: governance(id) ? "service" : "component", title: blocks.get(id)!.title, fill: fill(id), boxes: [id], controls: controlsOf(id) };
    // Processes lights the boxes its controls are pinned on.
    const boxes = [...new Set(archetype.pins.mitigations.filter((p) => placed.get(PROCESSES)!.has(p.mitigation)).map(enforcedAt).filter((b) => blocks.has(b)))];
    return { id, kind: "processes", title: PROCESSES_TITLE, boxes, controls: controlsOf(id) };
  });
}

/** The steps the sections are in: the components in step 2, the shared services and Processes in step 3. */
export const componentSections = (sections: Section[]) => sections.filter((s) => s.kind === "component");
export const enterpriseSections = (sections: Section[]) => sections.filter((s) => s.kind !== "component");

const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;
const and = (parts: string[]) => (parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0] ?? "");

/** "18 controls across 8 components", "5 controls across 2 shared services and Processes". */
export function coverageLine(sections: Section[]): string {
  const controls = new Set(sections.flatMap((s) => s.controls.map((c) => c.id))).size;
  const components = sections.filter((s) => s.kind === "component").length;
  const services = sections.filter((s) => s.kind === "service").length;
  const where = [components ? plural(components, "component") : "", services ? plural(services, "shared service") : "", sections.some((s) => s.kind === "processes") ? PROCESSES_TITLE : ""].filter(Boolean);
  return `${plural(controls, "control")} across ${and(where)}`;
}

/** The section a control is first listed in: where a chip picked on the drawing lands. */
export const firstSectionOf = (sections: Section[], controlId: string | null): string | undefined =>
  controlId ? sections.find((s) => s.controls.some((c) => c.id === controlId))?.id : undefined;

// --- Step 1's choices ---------------------------------------------------------------------------

/** One choice of stack: the recommended one, a platform pack, or an add-on; and the stack choosing it sets. */
export interface StackChoice {
  /** RECOMMENDED, or the pack's id. */
  id: string;
  name: string;
  /** Open source, commercial or both, where the catalogue says. */
  kind?: "open" | "commercial" | "mixed";
  /** Why it is recommended, or when it fits: its tooltip. */
  why?: string;
  recommended?: boolean;
  /** An add-on: switched on and off, on top of the rest. */
  addon?: boolean;
  /** True while it is in effect. */
  on: boolean;
  next: Stack;
}

export const RECOMMENDED = "recommended";

/** The recommended stack in a few words: the recommended pack's name, else what is recommended box by box. */
export function recommendedName(platform: CloudProduct): string {
  const pack = recommendedPack(platform);
  if (pack) return packShort(pack);
  return hasRecommendation(platform) ? "Recommended per component" : `The ${platformWords(platform.cloud).service}s drawn`;
}

/**
 * The stacks a platform offers this pattern: the recommended one first (the recommended pack, or
 * each box's recommended product), then the other platform packs and the add-ons. The recommended
 * one is in effect while no other platform pack is chosen; add-ons stay as they are.
 */
export function stackChoices(archetype: Archetype, platform: CloudProduct, stack: Stack): { recommended: StackChoice; packs: StackChoice[]; addons: StackChoice[] } {
  const { platform: packs, addons } = packsFor(platform);
  const pack = recommendedPack(platform);
  const titles = new Map(archetype.blocks.map((b) => [b.id, b.title]));
  const perBox = platform.implementation.bindings.filter((b) => b.recommended).map((b) => `${titles.get(b.block) ?? b.block}: ${b.recommended}`);
  return {
    recommended: {
      id: RECOMMENDED,
      name: recommendedName(platform),
      kind: pack?.kind,
      why: pack?.why ?? (perBox.length ? perBox.join("\n") : undefined),
      recommended: true,
      on: !stack.pack || stack.pack === MIX || stack.pack === pack?.id,
      next: { pack: null, addons: stack.addons },
    },
    packs: packs
      .filter((p) => p.id !== pack?.id)
      .map((p) => ({ id: p.id, name: packShort(p), kind: p.kind, why: `${p.name}. ${p.fits}`, on: stack.pack === p.id, next: { pack: p.id, addons: stack.addons } })),
    addons: addons.map((p) => ({ id: p.id, name: packShort(p), kind: p.kind, why: `${p.name}, an add-on. ${p.fits}`, addon: true, on: stack.addons.includes(p.id), next: toggleAddon(archetype, platform, stack, p.id) })),
  };
}

/**
 * The products a stack puts in the boxes, each once, components in data-flow order and the shared
 * services after: for the recommended stack, what is recommended for each box; for a pack, its own
 * products.
 */
export function stackProducts(archetype: Archetype, platform: CloudProduct, choice: StackChoice): string[] {
  const order = flowOrder(archetype);
  const rank = (id: string) => (isControlBox(archetype, id) ? 1000 : 0) + order.indexOf(id);
  const bound = [...platform.implementation.bindings].filter((b) => b.options?.length).sort((a, b) => rank(a.block) - rank(b.block));
  const names = bound.flatMap((b) => {
    if (choice.id !== RECOMMENDED) return productsInEffect(b, { pack: choice.addon ? null : choice.id, addons: choice.addon ? [choice.id] : [] }, isControlBox(archetype, b.block)).map((o) => o.name);
    const f = fillFor(archetype, platform, b.block, NO_STACK);
    return f?.recommended ? f.names : [];
  });
  return [...new Set(names)];
}

/** A way of hosting the pattern on the platform, as step 1 or a menu offers it. */
export interface HostingChoice {
  id: string;
  /** The vendor's name, and in a few words (the abbreviation it gives in brackets). */
  name: string;
  short: string;
  kind: HostingKind;
  /** The option the mapping describes: the recommended one. */
  recommended: boolean;
  on: boolean;
  /** The `host` choosing it sets; a managed service is another pattern, linked rather than chosen. */
  next: string | null;
  why: string;
  pattern?: string;
}

const bracketed = (name: string) => name.match(/\(([^()]+)\)\s*$/)?.[1] ?? name;

export function hostingChoices(platform: CloudProduct, host: string | null): HostingChoice[] {
  const inEffect = hostingInEffect(platform, host)?.id;
  return hostingOptionsFor(platform).map((o) => ({
    id: o.id,
    name: o.name,
    short: bracketed(o.name),
    kind: o.kind,
    recommended: Boolean(o.mapped),
    on: o.id === inEffect,
    next: o.mapped ? null : o.id,
    why: o.compare.fits,
    pattern: o.kind === "managed" ? o.pattern : undefined,
  }));
}

/** A framework the pattern can be built with: the platform's own guides' default is the recommended one. */
export interface FrameworkChoice {
  id: string;
  name: string;
  recommended: boolean;
  on: boolean;
  why?: string;
}

export function frameworkChoices(products: Product[], platform: CloudProduct | null, framework: Product | null): FrameworkChoice[] {
  const defaults = platform ? defaultBuilders(platform) : [];
  return products.flatMap((p) =>
    p.kind === "tool" ? [{ id: p.id, name: p.tool.name, recommended: isDefaultBuilder(p.tool.name, defaults), on: framework?.id === p.id, why: p.tool.builder?.what }] : [],
  );
}

/** One product that can fill a component, as the component's menu lists it. */
export interface OptionChoice {
  name: string;
  kind: "open" | "commercial";
  url: string;
  note?: string;
  recommended: boolean;
  on: boolean;
  /** The stack that puts it in the box, and in a few words how; none where no pack carries it. */
  next?: Stack;
  via?: string;
}

/**
 * What can fill one component on a platform, each with the stack that puts it there, so the
 * choice is the same state step 1 sets: an add-on that carries it (switched on), the recommended
 * stack (for the recommended product), or a platform pack that carries it. A product no pack
 * carries is listed with its own page, and chosen by nothing here.
 */
export function componentChoices(archetype: Archetype, platform: CloudProduct, blockId: string, stack: Stack): OptionChoice[] {
  const binding = bindingFor(platform, blockId);
  const options = binding?.options ?? [];
  if (!options.length || isControlBox(archetype, blockId)) return [];
  const { platform: packs, addons } = packsFor(platform);
  const names = (s: Stack) => fillFor(archetype, platform, blockId, s)?.names ?? [];
  const now = names(stack);
  const recommended = fillFor(archetype, platform, blockId, NO_STACK);
  // The add-ons that cover this box are let go of where something else is put there.
  const others = stack.addons.filter((a) => !boxesFilledBy(platform, a).includes(blockId));
  return options.map((o) => {
    const ways: { stack: Stack; via: string }[] = [
      ...addons
        .filter((p) => o.packs?.includes(p.id))
        .map((p) => ({ stack: stack.addons.includes(p.id) ? stack : toggleAddon(archetype, platform, stack, p.id), via: o.name.includes(packShort(p)) ? "an add-on" : `${packShort(p)} add-on` })),
      { stack: { pack: null, addons: others }, via: "the recommended stack" },
      { stack: NO_STACK, via: "the recommended stack" },
      ...packs.filter((p) => o.packs?.includes(p.id)).map((p) => ({ stack: { pack: p.id, addons: others }, via: `with ${packShort(p)}` })),
    ];
    const way = ways.find((w) => names(w.stack).includes(o.name));
    return {
      name: o.name,
      kind: o.kind,
      url: o.url,
      note: o.note,
      recommended: Boolean(recommended?.recommended && recommended.names.includes(o.name)),
      on: now.includes(o.name),
      next: way?.stack,
      via: way?.via,
    };
  });
}
