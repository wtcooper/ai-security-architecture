/**
 * Enable as a checklist: the same controls and settings as the "By control" view, regrouped by
 * what a team stands up. On a pattern the organisation builds, a row per component of the drawing
 * in request-path order, then the shared services, then what is a process and not a setting; on
 * one it buys, a group per way a setting is set (admin console, MDM, a config file and so on), then
 * the controls no setting of the product delivers.
 *
 * Nothing here is new data: the rows are the pattern's own pins, the settings are what the "By
 * control" view names for each control (optionsFor), and a row's service is what the drawing writes
 * in the box (boxProduct). Ticks are the reader's own and stay in their browser.
 */
import { bindingFor, boxProduct, isControlBox, optionsFor, productShort, type CloudProduct, type Stack } from "@/components/cloud/model";
import { componentChoiceFor, controlName, type Product } from "@/lib/data";
import type { Archetype, MitigationPin, ProductSetting, SettingVia } from "@/lib/types";
import { recommendedOf } from "./SettingParts";
import { SETTING_VIA_META } from "./labels";
import { controlsDelivered } from "./model";

// --- The gate ------------------------------------------------------------------------------

export type ChecklistKind = "component" | "setVia";
export type EnableView = "checklist" | "controls";

/**
 * The patterns the checklist is offered on, and how each groups it. A prototype approved on two
 * patterns, so it is gated here in code, not by a field on the pattern: the pattern files stay as
 * they are, and offering it on another pattern is one line. Every other pattern's Enable tab is the
 * "By control" view alone, with no toggle.
 */
export const CHECKLIST_PATTERNS: Readonly<Record<string, ChecklistKind>> = {
  archChatAgent: "component",
  archCodingAgentThirdParty: "setVia",
};

export const checklistKind = (archetypeId: string): ChecklistKind | null => CHECKLIST_PATTERNS[archetypeId] ?? null;

/** The view an address names (`?view=checklist|controls`): the checklist by default where it is offered, else the table. */
export const viewFrom = (archetypeId: string, param: string | null | undefined): EnableView =>
  checklistKind(archetypeId) ? (param === "controls" ? "controls" : "checklist") : "controls";

// --- Where a control is put in place --------------------------------------------------------

/**
 * Controls delivered by a process rather than a product setting: a test gate in the release
 * pipeline, a review of a supplier, a threat model, a red-team exercise, a risk assessment. No
 * component is switched on to deliver them, so the component checklist lists them in a group of
 * their own instead of under the box they are pinned on. A small explicit list rather than a field
 * on the control, because it is how this view reads the catalogue, not a fact about the control.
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
 * authored `enforcedAt` where the pattern overrides the rule, else the arrow's destination when that
 * is a control point, else its source.
 */
export function enforcedAt(pin: Pick<MitigationPin, "at" | "enforcedAt">): string {
  if (!pin.at.includes("->")) return pin.at;
  if (pin.enforcedAt) return pin.enforcedAt;
  const [from, to] = pin.at.split("->");
  return CONTROL_POINTS.has(to) ? to : from;
}

/**
 * The request path, front to back: entry, the agent, its native tools and memory, the gateway, the
 * tool services and the enterprise data behind them. Rows read in this order; any other box that
 * carries a control (an external one, say) follows in the order the pattern lists its boxes.
 */
const PATH_ORDER = ["entry", "events", "agent", "harness", "localTools", "toolPlane", "memory", "gateway", "aiGateway", "internalTools", "hostedTools", "orgData"];

/** One control as a row lists it. */
export interface ChecklistControl {
  id: string;
  /** Its chip number on the drawing. */
  n: number;
  /** The pins put in place here; none where a shared service only cites the control. */
  pins: MitigationPin[];
  /** What to do and why, from the pin here, or from the control's first pin where none is. */
  do: string;
  why: string;
  /** What to do and why at each of those pins, with where it is on the drawing; the first pin's where none is here. */
  steps: { where: string; do: string; why: string }[];
  /** The arrows among those pins, as "From → To". */
  arrows: string[];
  /** The other rows it shows under, by title. */
  alsoAt: string[];
}

export type RowGroup = "path" | "shared" | "process";

/** A row of the component checklist: a box of the drawing (or the process group) and the controls put in place there. */
export interface ComponentRow {
  /** The block id, or "process". */
  id: string;
  group: RowGroup;
  title: string;
  /** What fills the box on the chosen platform: its service, the product a stack puts there, or its role. */
  service?: string;
  /** True when the service is the organisation's own recorded choice. */
  ours?: boolean;
  controls: ChecklistControl[];
}

export const PROCESS_ROW = "process";

/** A place on the drawing as a reader sees it: a box's title, or an arrow as "From → To". */
const placeTitle = (archetype: Archetype, at: string) => at.split("->").map((id) => archetype.blocks.find((b) => b.id === id)?.title ?? id).join(" → ");

/** One control as a line lists it, from the pins put in place there (none: a shared service citing it, which reads the first pin). */
export function checklistControl(archetype: Archetype, id: string, pins: MitigationPin[]): Omit<ChecklistControl, "alsoAt"> {
  const lead = pins[0] ?? archetype.pins.mitigations.find((p) => p.mitigation === id)!;
  return {
    id,
    n: archetype.mitigations.indexOf(id) + 1,
    pins,
    do: lead.do,
    why: lead.why,
    steps: (pins.length ? pins : [lead]).map((p) => ({ where: placeTitle(archetype, p.at), do: p.do, why: p.why })),
    arrows: [...new Set(pins.filter((p) => p.at.includes("->")).map((p) => placeTitle(archetype, p.at)))],
  };
}

/** What fills a box on a platform, as the drawing writes it there. */
function serviceFor(archetype: Archetype, platform: CloudProduct, blockId: string, stack: Stack): { text: string; ours?: boolean } | undefined {
  const ours = componentChoiceFor(platform.id, archetype.id, blockId);
  if (ours) return { text: ours.uses, ours: true };
  const binding = bindingFor(platform, blockId);
  if (!binding) return undefined;
  const { text, inEffect } = boxProduct(archetype, binding, stack);
  // A control-plane box can be played by several products of a stack at once.
  if (isControlBox(archetype, blockId) && inEffect.length) return { text: inEffect.map((o) => o.name).join(" + ") };
  return { text };
}

/**
 * The component checklist: a row per box that carries a control, in request-path order, then the
 * shared services (the governance boxes, with the controls they deliver), then the process group.
 * A control placed in several rows is listed under each, and each says where else it is.
 */
export function componentRows(archetype: Archetype, platform: CloudProduct | null = null, stack: Stack = { pack: null, addons: [] }): ComponentRow[] {
  const blocks = new Map(archetype.blocks.map((b) => [b.id, b]));
  const title = (id: string) => blocks.get(id)?.title ?? id;
  const pinned = new Set(archetype.mitigations);

  // Box id -> control id -> the pins put in place there.
  const placed = new Map<string, Map<string, MitigationPin[]>>();
  const place = (box: string, control: string, pin?: MitigationPin) => {
    const here = placed.get(box) ?? new Map<string, MitigationPin[]>();
    placed.set(box, here);
    const pins = here.get(control) ?? [];
    if (pin) pins.push(pin);
    here.set(control, pins);
  };
  const process = new Map<string, MitigationPin[]>();
  for (const pin of archetype.pins.mitigations) {
    if (PROCESS_CONTROLS.has(pin.mitigation)) process.set(pin.mitigation, [...(process.get(pin.mitigation) ?? []), pin]);
    else place(enforcedAt(pin), pin.mitigation, pin);
  }
  // A shared service delivers the controls it cites, though the pin that puts each in place is elsewhere.
  for (const b of archetype.blocks) {
    if (b.kind !== "governance") continue;
    for (const id of b.mitigations ?? []) if (!PROCESS_CONTROLS.has(id) && pinned.has(id)) place(b.id, id);
  }

  const order = (id: string) => {
    const i = PATH_ORDER.indexOf(id);
    return i === -1 ? PATH_ORDER.length + archetype.blocks.findIndex((b) => b.id === id) : i;
  };
  const boxes = [...placed.keys()].filter((id) => blocks.has(id));
  const path = boxes.filter((id) => blocks.get(id)!.kind !== "governance").sort((a, b) => order(a) - order(b));
  const shared = archetype.blocks.filter((b) => b.kind === "governance" && placed.has(b.id)).map((b) => b.id);

  const control = (id: string, pins: MitigationPin[]) => checklistControl(archetype, id, pins);
  const rowOf = (id: string, group: RowGroup): Omit<ComponentRow, "controls"> & { controls: Omit<ChecklistControl, "alsoAt">[] } => {
    const service = platform ? serviceFor(archetype, platform, id, stack) : undefined;
    return {
      id,
      group,
      title: title(id),
      service: service?.text,
      ours: service?.ours,
      controls: [...placed.get(id)!.entries()].map(([c, pins]) => control(c, pins)).sort((a, b) => a.n - b.n),
    };
  };
  const rows = [
    ...path.map((id) => rowOf(id, "path")),
    ...shared.map((id) => rowOf(id, "shared")),
    ...(process.size
      ? [{ id: PROCESS_ROW, group: "process" as const, title: "Process, not a setting", controls: [...process.entries()].map(([c, pins]) => control(c, pins)).sort((a, b) => a.n - b.n) }]
      : []),
  ];
  // Where else each control shows, so a row can say so.
  const rowsOf = new Map<string, string[]>();
  for (const r of rows) for (const c of r.controls) rowsOf.set(c.id, [...(rowsOf.get(c.id) ?? []), r.title]);
  return rows.map((r) => ({ ...r, controls: r.controls.map((c) => ({ ...c, alsoAt: rowsOf.get(c.id)!.filter((t) => t !== r.title) })) }));
}

/** Where on the drawing a process control is pinned, as a reader sees it. */
export const pinnedAt = (archetype: Archetype, pins: MitigationPin[]): string[] => [...new Set(pins.map((p) => placeTitle(archetype, p.at)))];

/** The settings that deliver one control on the products chosen: what the "By control" view names for it. */
export const settingsFor = (chosen: Product[], controlId: string): { product: Product; options: ProductSetting[] }[] =>
  chosen.map((product) => ({ product, options: optionsFor(product, controlId) }));

/** "No setting on AWS: done in your own code or process", where none of the products chosen has one. */
export const noSettingLine = (chosen: Product[]) => `No setting on ${chosen.map(productShort).join(" or ")}: done in your own code or process`;

// --- By where you set it ---------------------------------------------------------------------

/** The ways a setting is set, in the order an administrator works through them. */
export const SET_VIA_ORDER: SettingVia[] = ["adminConsole", "mdm", "configFile", "identityProvider", "cloudPolicy", "clusterPolicy", "apiCli", "code"];

export const SET_VIA_TITLE: Record<SettingVia, string> = {
  adminConsole: "Admin console",
  mdm: "Device management (MDM)",
  configFile: "Config file",
  identityProvider: "Identity provider",
  cloudPolicy: "Cloud policy",
  clusterPolicy: "Cluster policy",
  apiCli: "API / CLI",
  code: "Your own code",
};

export const NOT_A_SETTING = "none";

export interface ViaGroup {
  /** A way of setting, or "none" for the controls no setting of the product delivers. */
  id: SettingVia | typeof NOT_A_SETTING;
  title: string;
  blurb: string;
  settings: ProductSetting[];
  /** On the "none" group: the controls, in chip order. */
  controls: string[];
}

/**
 * One product's settings grouped by how each is set, a setting set several ways under the first it
 * lists; within a group, in the order of the controls they deliver, those that deliver none last.
 * Then the pattern's controls that no setting of the product delivers.
 */
export function setViaGroups(archetype: Archetype, product: Product): ViaGroup[] {
  const order = new Map(archetype.mitigations.map((id, i) => [id, i]));
  const rank = (s: ProductSetting) => order.get(controlsDelivered(archetype, s)[0] ?? "") ?? archetype.mitigations.length;
  const groups: ViaGroup[] = SET_VIA_ORDER.map((via) => ({
    id: via,
    title: SET_VIA_TITLE[via],
    blurb: SETTING_VIA_META[via].blurb,
    settings: product.settings
      .map((s, i) => ({ s, i }))
      .filter(({ s }) => s.setVia[0] === via)
      .sort((a, b) => rank(a.s) - rank(b.s) || a.i - b.i)
      .map(({ s }) => s),
    controls: [],
  })).filter((g) => g.settings.length);
  const covered = new Set(product.settings.flatMap((s) => controlsDelivered(archetype, s)));
  const left = archetype.mitigations.filter((id) => !covered.has(id));
  if (left.length)
    groups.push({
      id: NOT_A_SETTING,
      title: "Not a product setting",
      blurb: `No setting of ${productShort(product)} delivers these: put them in place on the network, in your logging and SIEM, or by a process.`,
      settings: [],
      controls: left,
    });
  return groups;
}

// --- Items, progress and coverage ------------------------------------------------------------

/** What one tick stands for: a control on the component checklist; a setting, or a control with none, on the other. */
export const settingItem = (id: string) => `s:${id}`;
export const controlItem = (id: string) => `c:${id}`;

/** Every item of a checklist, each once. */
export const componentItems = (rows: ComponentRow[]) => [...new Set(rows.flatMap((r) => r.controls.map((c) => controlItem(c.id))))];
export const viaItems = (groups: ViaGroup[]) => groups.flatMap((g) => [...g.settings.map((s) => settingItem(s.id)), ...g.controls.map(controlItem)]);

/** How many of the pattern's pinned controls the checklist lists, and how many a product setting delivers. */
export function coverage(archetype: Archetype, listed: Iterable<string>, bySetting?: Iterable<string>) {
  const pinned = new Set(archetype.mitigations);
  const shown = new Set([...listed].filter((id) => pinned.has(id)));
  return { covered: shown.size, total: pinned.size, bySetting: bySetting ? new Set([...bySetting].filter((id) => pinned.has(id))).size : undefined };
}

export const componentCoverage = (archetype: Archetype, rows: ComponentRow[]) => coverage(archetype, rows.flatMap((r) => r.controls.map((c) => c.id)));

export const viaCoverage = (archetype: Archetype, groups: ViaGroup[]) => {
  const bySetting = groups.flatMap((g) => g.settings.flatMap((s) => controlsDelivered(archetype, s)));
  return coverage(archetype, [...bySetting, ...groups.flatMap((g) => g.controls)], bySetting);
};

// --- Ticks, kept in the reader's browser -----------------------------------------------------

const TICKS = "enable-checklist:v1";
export const TICKS_EVENT = "enable-checklist-ticks";

/** Where one checklist's ticks are kept: by pattern, and by the platform or product it is for. */
export const ticksKey = (archetypeId: string, scope: string) => `${TICKS}:${archetypeId}:${scope}`;

// Writes that could not reach the browser's storage (a private window, storage blocked) are kept
// here for the session, so the page works without it.
const unsaved = new Map<string, string | null>();

export function readTicks(key: string): string | null {
  if (unsaved.has(key)) return unsaved.get(key)!;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeTicks(key: string, items: Iterable<string>) {
  const list = [...items];
  const value = list.length ? JSON.stringify(list) : null;
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
    unsaved.delete(key);
  } catch {
    unsaved.set(key, value);
  }
  try {
    window.dispatchEvent(new Event(TICKS_EVENT));
  } catch {
    // No window: nothing is listening.
  }
}

export function parseTicks(raw: string | null): Set<string> {
  if (!raw) return new Set();
  try {
    const list = JSON.parse(raw);
    return new Set(Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

// --- Export ------------------------------------------------------------------------------------

const box = (on: boolean) => (on ? "[x]" : "[ ]");
const code = (text: string) => `\`${text.replace(/`/g, "'")}\``;
const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

/** One setting as a Markdown line: its name, the value to set, the default, how and where it is set. */
function settingLine(s: ProductSetting, owner?: string) {
  const { value, how } = recommendedOf(s);
  const parts = [
    `**${oneLine(s.name)}**${owner ? ` (${owner})` : ""}`,
    value ? `set to ${code(value)}` : `${oneLine(how ?? s.recommended)}`,
    s.default ? `default: ${oneLine(s.default)}` : null,
    `via ${s.setVia.map((v) => SETTING_VIA_META[v].label).join(", ")}`,
    `where: ${code(oneLine(s.where))}`,
    s.product ? `if you use ${s.product}` : null,
  ];
  return parts.filter(Boolean).join(" · ");
}

export interface ExportHead {
  /** "AWS · AgentCore Runtime · stack: AWS native", or the product's name. */
  context: string;
  done: number;
  total: number;
  covered: number;
  controls: number;
  /** The address the checklist was exported from. */
  url?: string;
}

const head = (archetype: Archetype, h: ExportHead) =>
  [
    `# ${archetype.title}: enable checklist`,
    "",
    `${h.context}`,
    `${h.done} / ${h.total} done · covers ${h.covered} of ${h.controls} controls`,
    ...(h.url ? [`From ${h.url}`] : []),
    "",
  ].join("\n");

/** The component checklist as Markdown, for pasting into tickets. */
export function componentMarkdown(archetype: Archetype, rows: ComponentRow[], chosen: Product[], ticks: Set<string>, h: ExportHead): string {
  const groups: [RowGroup, string][] = [
    ["path", "Along the request path"],
    ["shared", "Shared services"],
    ["process", "Process, not a setting"],
  ];
  const out = [head(archetype, h)];
  for (const [group, heading] of groups) {
    const here = rows.filter((r) => r.group === group);
    if (!here.length) continue;
    out.push(`## ${heading}`, "");
    for (const r of here) {
      const done = r.controls.filter((c) => ticks.has(controlItem(c.id))).length;
      if (group !== "process") out.push(`### ${r.title}${r.service ? `: ${oneLine(r.service)}` : ""} (${done} / ${r.controls.length})`, "");
      for (const c of r.controls) {
        const also = c.alsoAt.length ? ` (also at ${c.alsoAt.join(", ")})` : "";
        out.push(`- ${box(ticks.has(controlItem(c.id)))} ${c.n}. ${controlName(c.id)}: ${oneLine(c.do)}${also}`);
        if (group === "process") out.push(`  - Pinned at ${pinnedAt(archetype, c.pins).join("; ")}`);
        const named = settingsFor(chosen, c.id);
        for (const { product, options } of named) for (const s of options) out.push(`  - ${settingLine(s, chosen.length > 1 ? productShort(product) : undefined)}`);
        if (named.length && named.every(({ options }) => !options.length)) out.push(`  - ${noSettingLine(chosen)}`);
      }
      out.push("");
    }
  }
  return `${out.join("\n").trim()}\n`;
}

/** The where-you-set-it checklist as Markdown. */
export function viaMarkdown(archetype: Archetype, groups: ViaGroup[], ticks: Set<string>, h: ExportHead): string {
  const number = new Map(archetype.mitigations.map((id, i) => [id, i + 1]));
  const firstPin = (id: string) => archetype.pins.mitigations.find((p) => p.mitigation === id);
  const out = [head(archetype, h)];
  for (const g of groups) {
    const items = [...g.settings.map((s) => settingItem(s.id)), ...g.controls.map(controlItem)];
    out.push(`## ${g.title} (${items.filter((i) => ticks.has(i)).length} / ${items.length})`, "");
    for (const s of g.settings) {
      const others = s.setVia.slice(1).map((v) => SETTING_VIA_META[v].label);
      out.push(`- ${box(ticks.has(settingItem(s.id)))} ${settingLine(s)}${others.length ? ` (also set via ${others.join(", ")})` : ""}`);
      const delivers = controlsDelivered(archetype, s);
      if (delivers.length) out.push(`  - Delivers ${delivers.map((id) => `${number.get(id)}. ${controlName(id)}`).join("; ")}`);
    }
    for (const id of g.controls) out.push(`- ${box(ticks.has(controlItem(id)))} ${number.get(id)}. ${controlName(id)}: ${oneLine(firstPin(id)?.do ?? "")}`);
    out.push("");
  }
  return `${out.join("\n").trim()}\n`;
}
