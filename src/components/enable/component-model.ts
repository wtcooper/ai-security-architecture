/**
 * Enable by component: the one model the three layouts on the review patterns render (sections,
 * tables, side panel). The components of the drawing in data-flow order, each with the controls
 * put in place there; then Organisation-wide, the controls that belong to no single component
 * (those pinned on the governance boxes, and the processes). Under each control, the risks it
 * addresses on this pattern and the settings that deliver it on what was chosen.
 *
 * Nothing here is new data: the components and controls are the pattern's own pins, the risks are
 * the control's risks this pattern pins, the settings are the product's own rows (optionsFor), and
 * what fills a component is what the platform's mapping, its recommendation or the stack chosen
 * puts there.
 */
import { bindingFor, boxProduct, isControlBox, optionsFor, packsFor, stackChosen, type CloudProduct, type Stack } from "@/components/cloud/model";
import { componentChoiceFor, fillsOn, risksForMitigation, type Product } from "@/lib/data";
import { namesProduct, type Archetype, type MitigationPin, type ProductSetting, type TechPack } from "@/lib/types";

// --- The gate ------------------------------------------------------------------------------

/** How Enable is laid out: three layouts by component for the owner to compare, or "By control" (the tab every pattern has). */
export type EnableLayout = "a" | "b" | "c" | "controls";

export const LAYOUTS: { id: EnableLayout; letter?: string; label: string }[] = [
  { id: "a", letter: "A", label: "Sections" },
  { id: "b", letter: "B", label: "Tables" },
  { id: "c", letter: "C", label: "Side panel" },
  { id: "controls", label: "By control" },
];

/**
 * The patterns the layouts are offered on, one per surface, for the owner's review: the hosted
 * chat agent, the third-party coding agents and the enterprise AI chat bought as a service. Gated
 * here in code, not by a field on the pattern; every other pattern's Enable tab is "By control"
 * alone, with no selector.
 */
export const LAYOUT_PATTERNS: readonly string[] = ["archChatAgent", "archCodingAgentThirdParty", "archEnterpriseAiChat"];

export const offersLayouts = (archetypeId: string) => LAYOUT_PATTERNS.includes(archetypeId);

/**
 * The layout an address names: `?layout=a|b|c|controls`, or an older link's `?view=controls`
 * (the checklist's toggle), so it still lands on "By control". A by default where the layouts are
 * offered; "By control" everywhere else.
 */
export function layoutFrom(archetypeId: string, layout: string | null | undefined, view?: string | null): EnableLayout {
  if (!offersLayouts(archetypeId)) return "controls";
  const named = LAYOUTS.find((l) => l.id === layout?.trim().toLowerCase());
  if (named) return named.id;
  return view === "controls" ? "controls" : "a";
}

// --- Where a control is put in place --------------------------------------------------------

/**
 * Controls delivered by a process rather than by a component: a test gate in the release
 * pipeline, a review of a supplier, a threat model, a red-team exercise, a risk assessment. They
 * go under Organisation-wide wherever they are pinned. A small explicit list rather than a field on
 * the control, because it is how this view reads the catalogue, not a fact about the control.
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

export const ORG_WIDE = "organisation-wide";
export const ORG_WIDE_TITLE = "Organisation-wide";

/** A component of the drawing with the controls put in place there, or Organisation-wide. */
export interface Section {
  /** The block id, or ORG_WIDE. */
  id: string;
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
 * Every component that carries a control, in data-flow order, then Organisation-wide. A control
 * pinned in two places is listed under each, once; a process control, and one put in place by a
 * governance box, under Organisation-wide.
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
    const section = PROCESS_CONTROLS.has(pin.mitigation) || governance(box) || !blocks.has(box) ? ORG_WIDE : box;
    const here = placed.get(section) ?? new Map<string, MitigationPin[]>();
    placed.set(section, here);
    here.set(pin.mitigation, [...(here.get(pin.mitigation) ?? []), pin]);
  }
  const order = [...flowOrder(archetype).filter((id) => placed.has(id) && !governance(id)), ...(placed.has(ORG_WIDE) ? [ORG_WIDE] : [])];
  // Control id -> the section its rows are listed under.
  const home = new Map<string, string>();
  const played = (section: string) => Boolean(plays && section !== ORG_WIDE && plays(section));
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
  return order.map((id) =>
    id === ORG_WIDE
      ? // Organisation-wide lights the governance boxes its controls are pinned on.
        {
          id,
          title: ORG_WIDE_TITLE,
          boxes: [...new Set(archetype.pins.mitigations.filter((p) => placed.get(ORG_WIDE)!.has(p.mitigation)).map(enforcedAt).filter(governance))],
          controls: controlsOf(id),
        }
      : { id, title: blocks.get(id)!.title, fill: fill(id), boxes: [id], controls: controlsOf(id) },
  );
}

/** What Organisation-wide gathers here, in a few words: the governance boxes its controls are pinned on, and process where one is pinned elsewhere. */
export function orgWideWords(archetype: Archetype, section: Section): string {
  const titles = section.boxes.map((id) => archetype.blocks.find((b) => b.id === id)?.title ?? id);
  const processElsewhere = section.controls.some((c) => PROCESS_CONTROLS.has(c.id) && archetype.pins.mitigations.some((p) => p.mitigation === c.id && !section.boxes.includes(enforcedAt(p))));
  return [...titles, ...(processElsewhere ? ["Processes"] : [])].join(" · ");
}

/** "23 controls across 8 components and Organisation-wide". */
export function coverageLine(sections: Section[]): string {
  const controls = new Set(sections.flatMap((s) => s.controls.map((c) => c.id))).size;
  const components = sections.filter((s) => s.id !== ORG_WIDE).length;
  const org = sections.some((s) => s.id === ORG_WIDE);
  return `${controls} ${controls === 1 ? "control" : "controls"} across ${components} ${components === 1 ? "component" : "components"}${org ? ` and ${ORG_WIDE_TITLE}` : ""}`;
}

/** The section a control is first listed in: where a chip picked on the drawing lands. */
export const firstSectionOf = (sections: Section[], controlId: string | null): string | undefined =>
  controlId ? sections.find((s) => s.controls.some((c) => c.id === controlId))?.id : undefined;
