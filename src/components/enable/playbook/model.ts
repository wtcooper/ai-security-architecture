/**
 * Enable as a playbook. For what is chosen in step 1 (a platform and the way it is deployed
 * there, or the product the organisation uses and the device it runs on), the components in the
 * order you build them, each with its build steps (data/playbook/<pattern>.yaml) and the settings
 * that deliver its controls; then the shared services and processes (data/playbook/enterprise.yaml).
 *
 * The controls and settings are Enable's own (component-model.ts), so nothing the old steps
 * showed is lost: a setting no step names is listed after the steps, and a control no setting
 * delivers is said as a practice. Where no build is written for a path, the components are listed
 * in data-flow order with their settings, and the vendor's quickstarts lead.
 */
import { cloudProductFor, hostedAs, hostingOptionsFor, NO_STACK, productShort, type CloudProduct, type Stack } from "@/components/cloud/model";
import { fillsOn, playbookDataFor, playbookServices, type Product } from "@/lib/data";
import type { Archetype, PatternPlaybook, PlaybookCode, PlaybookDevice, PlaybookStep, PlaybookTarget } from "@/lib/types";
import { boughtBoxes, componentModel, componentSections, enterpriseSections, fillFor, recommendedRows, type LineControl, type Section, type ShownSetting } from "../component-model";

/** One setting to put in place, with the controls it delivers here. */
export interface SetRow {
  row: ShownSetting;
  controls: LineControl[];
  /** Where a setting several parts need is first set: it is set there, and only named here. */
  sameAs?: string;
}

export interface PlaybookComponent {
  block: string;
  title: string;
  /** What fills it on the path chosen. */
  fill?: string;
  steps: PlaybookStep[];
  code: PlaybookCode[];
  /** Every setting that delivers a control put in place here, once each. */
  rows: SetRow[];
  /** Controls here that no setting delivers on this path: a practice, said as what to do. */
  practices: LineControl[];
  /** Every control this component puts in place: its own, and those its settings deliver. */
  controls: LineControl[];
}

/** A shared service or Processes in step 3: its steps, and the settings that deliver its controls. */
export interface EnterpriseItem extends Omit<PlaybookComponent, "block" | "code"> {
  id: string;
  line?: string;
}

/** What step 1 chose. */
export type PlaybookChoice =
  | { kind: "cloud"; platform: CloudProduct; host: string | null; stack?: Stack; framework?: Product | null }
  | { kind: "product"; product: Product; device?: string | null };

export interface Playbook {
  /** Which path this is, for what is kept per path. */
  key: string;
  /** Who "use" is keyed by: the platform's id, or the product's. */
  useKey: string;
  /** In a few words, as step 1's summary says it. */
  words: string;
  choice: PlaybookChoice;
  /** On a platform: the best practice first, then the fall-backs, and the one chosen. */
  targets: PlaybookTarget[];
  target?: PlaybookTarget;
  /** The platform as hosted on the path chosen. */
  platform?: CloudProduct;
  /** False for a managed service the catalogue lists but does not map the settings of. */
  mapped: boolean;
  /** True when the build steps are written for this path; otherwise the vendor's quickstarts lead. */
  authored: boolean;
  quickstart: { title: string; url: string }[];
  components: PlaybookComponent[];
  enterprise: EnterpriseItem[];
  /** The day the steps were last checked, where they are written. */
  verified?: string;
}

/** A pattern's playbook data, or an empty one. */
export const playbookData = (archetypeId: string): PatternPlaybook => playbookDataFor(archetypeId) ?? { pattern: archetypeId };

/** The devices an endpoint pattern's steps are written for, the recommended first. */
export const devicesFor = (archetypeId: string): PlaybookDevice[] => playbookData(archetypeId).devices ?? [];

/** The product the playbook recommends among those on the pattern, if it names one. */
export const recommendedProduct = (archetypeId: string): string | undefined => playbookData(archetypeId).recommended;

/**
 * Where a pattern can be deployed on a platform: the targets written for it, or, where none are,
 * the mapping itself and then each other way of hosting it the catalogue maps.
 */
export function targetsFor(archetypeId: string, platform: CloudProduct): PlaybookTarget[] {
  const written = playbookData(archetypeId).targets?.[platform.id];
  if (written?.length) return written;
  const options = hostingOptionsFor(platform);
  const own = options.find((o) => o.mapped);
  const first: PlaybookTarget = { host: null, label: own?.name ?? platform.cloud.short, line: own?.compare.runs ?? "" };
  const rest = options
    .filter((o) => !o.mapped && o.kind !== "managed")
    .map((o): PlaybookTarget => ({ host: o.id, label: o.name, line: o.summary ?? o.compare.runs ?? "", ifNot: own ? own.name : platform.cloud.short }));
  return [first, ...rest];
}

/** The settings of some controls, once each, each with every control here it delivers. */
function rowsOf(controls: LineControl[]): { rows: SetRow[]; practices: LineControl[] } {
  const byId = new Map<string, SetRow>();
  const practices: LineControl[] = [];
  for (const c of controls) {
    if (!c.settings.length) practices.push(c);
    for (const r of c.settings) {
      const key = `${r.product.id}:${r.setting.id}`;
      const hit = byId.get(key);
      if (hit) hit.controls.push(c);
      else byId.set(key, { row: { ...r, same: undefined }, controls: [c] });
    }
  }
  return { rows: [...byId.values()], practices };
}

/** A step is for the device chosen, or for every device. */
const onDevice = (device: string | null | undefined) => (s: PlaybookStep) => !s.on || !device || s.on.includes(device);

export function playbookFor(archetype: Archetype, choice: PlaybookChoice): Playbook {
  const data = playbookData(archetype.id);
  let sections: Section[];
  let targets: PlaybookTarget[] = [];
  let target: PlaybookTarget | undefined;
  let platform: CloudProduct | undefined;
  let mapped = true;
  let buildKey: string;
  let quickstart: { title: string; url: string }[] = [];
  let words: string;
  let useKey: string;
  let device: string | null | undefined;

  if (choice.kind === "cloud") {
    const base = choice.platform;
    targets = targetsFor(archetype.id, base);
    target = targets.find((t) => t.host === choice.host) ?? targets[0];
    const option = hostingOptionsFor(base).find((o) => o.id === target!.host);
    mapped = !option || option.kind !== "managed";
    platform = mapped ? hostedAs(base, target.host) : base;
    const stack = choice.stack ?? NO_STACK;
    const framework = choice.framework ?? null;
    const builds = new Set(framework?.kind === "tool" ? fillsOn(framework.tool, archetype.id) : []);
    const sources = [{ ...platform, settings: recommendedRows(archetype, platform, stack) }, framework].filter((p): p is Product => Boolean(p));
    sections = mapped
      ? componentModel(archetype, sources, (id) => {
          const f = fillFor(archetype, platform!, id, stack);
          return f && framework && builds.has(id) ? { ...f, text: `${f.text}, built with ${framework.name}` } : f;
        })
      : [];
    buildKey = `${base.id}:${target.host ?? "mapped"}`;
    quickstart = (option?.quickstart ?? platform.implementation.quickstart ?? []).map((q) => ({ title: q.title, url: q.url }));
    words = [base.cloud.short, target.label, framework?.name].filter(Boolean).join(" · ");
    useKey = base.id;
  } else {
    const product = choice.product;
    device = choice.device;
    const boxes = new Set(boughtBoxes(archetype, product));
    sections = componentModel(
      archetype,
      [product],
      (id) => (boxes.has(id) ? { text: productShort(product), names: [product.name] } : undefined),
      (id) => boxes.has(id),
    );
    buildKey = product.id;
    const deviceLabel = device ? data.devices?.find((d) => d.id === device)?.label : undefined;
    words = [deviceLabel, product.name].filter(Boolean).join(" · ");
    useKey = product.id;
    quickstart = product.kind === "tool" ? (product.tool.sources ?? []).filter((s) => /quickstart|get started|getting started|set ?up|install|admin/i.test(s.title)).slice(0, 2).map((s) => ({ title: s.title, url: s.url })) : [];
  }

  const bySection = new Map(componentSections(sections).map((s) => [s.id, s]));
  const written = data.builds?.[buildKey];
  const builds = written?.map((b) => ({ ...b, steps: b.steps.filter(onDevice(device)) }));
  const blockTitle = (id: string) => archetype.blocks.find((b) => b.id === id)?.title ?? id;
  // Written builds lead, in their order; any component they leave out follows, in data-flow order.
  const order = builds ? [...builds.map((b) => b.block), ...[...bySection.keys()].filter((id) => !builds.some((b) => b.block === id))] : [...bySection.keys()];

  // A setting a build step puts in place is turned on there, wherever Enable lists it (a shared
  // service's row set as the endpoint is created, say), and not repeated in step 3.
  const everyRow = new Map<string, SetRow>();
  for (const s of sections) for (const r of rowsOf(s.controls).rows) if (!everyRow.has(r.row.setting.id)) everyRow.set(r.row.setting.id, r);
  const claimed = new Set((builds ?? []).flatMap((b) => b.steps.flatMap((st) => st.sets ?? [])).filter((id) => everyRow.has(id)));

  const components = order.map((block): PlaybookComponent => {
    const build = builds?.find((b) => b.block === block);
    const section = bySection.get(block);
    const own = rowsOf(section?.controls ?? []);
    const mine = new Set((build?.steps ?? []).flatMap((st) => st.sets ?? []));
    const stepRows = [...mine].filter((id) => claimed.has(id)).map((id) => everyRow.get(id)!);
    // Its own rows not claimed by another component's steps, then those its steps claim.
    const rows = [...own.rows.filter((r) => !claimed.has(r.row.setting.id) || mine.has(r.row.setting.id)), ...stepRows].filter((r, i, all) => all.findIndex((x) => x.row.setting.id === r.row.setting.id) === i);
    return {
      block,
      title: build?.title ?? section?.title ?? blockTitle(block),
      fill: section?.fill?.text,
      steps: build?.steps ?? [],
      code: build?.code ?? [],
      rows,
      practices: own.practices,
      controls: controlsOf(section?.controls ?? [], rows),
    };
  });

  // Step 3: the shared services in their order, each with the pattern's own steps where it has
  // them, the settings its steps put in place (from wherever Enable lists them) and the rest of
  // its own; then any service Enable lists that has no steps written.
  const shown = new Set<string>(claimed);
  const services = enterpriseSections(sections);
  const enterprise: EnterpriseItem[] = [];
  for (const svc of playbookServices) {
    const steps = (data.enterprise?.[svc.id] ?? svc.steps).filter(onDevice(device));
    const section = services.find((x) => x.id === svc.id);
    const named = steps.flatMap((st) => st.sets ?? []).filter((id) => everyRow.has(id) && !shown.has(id));
    named.forEach((id) => shown.add(id));
    const own = rowsOf(section?.controls ?? []);
    const rest = own.rows.filter((r) => !shown.has(r.row.setting.id));
    rest.forEach((r) => shown.add(r.row.setting.id));
    const rows = [...new Set(named)].map((id) => everyRow.get(id)!).concat(rest);
    if (!steps.length && !rows.length && !own.practices.length) continue;
    enterprise.push({ id: svc.id, title: svc.title, line: svc.line, fill: section?.fill?.text, steps, rows, practices: own.practices, controls: controlsOf(section?.controls ?? [], rows) });
  }
  for (const section of services) {
    if (playbookServices.some((e) => e.id === section.id)) continue;
    const { rows, practices } = rowsOf(section.controls);
    const left = rows.filter((r) => !shown.has(r.row.setting.id));
    left.forEach((r) => shown.add(r.row.setting.id));
    if (left.length || practices.length) enterprise.push({ id: section.id, title: section.title, fill: section.fill?.text, steps: [], rows: left, practices, controls: controlsOf(section.controls, left) });
  }

  // A setting more than one part needs is set where it first comes, and only named after that.
  const first = new Map<string, string>();
  for (const part of [...components, ...enterprise])
    part.rows = part.rows.map((r) => {
      const k = `${r.row.product.id}:${rowId(r)}`;
      const at = first.get(k);
      if (at) return { ...r, sameAs: at };
      first.set(k, part.title);
      return r;
    });

  return {
    key: `${archetype.id}:${buildKey}${device ? `:${device}` : ""}`,
    useKey,
    words,
    choice,
    targets,
    target,
    platform,
    mapped,
    authored: Boolean(builds),
    quickstart,
    components,
    enterprise,
    verified: data.verified,
  };
}

/** The cloud choice for a page: its platform, if the pattern is mapped onto it. */
export const platformFor = (archetypeId: string, cloudId: string | null) => cloudProductFor(archetypeId, cloudId);

/** The controls of a section and of its settings, once each, in chip order. */
export function controlsOf(own: LineControl[], rows: SetRow[]): LineControl[] {
  const byId = new Map<string, LineControl>();
  for (const c of [...own, ...rows.flatMap((r) => r.controls)]) if (!byId.has(c.id)) byId.set(c.id, c);
  return [...byId.values()].sort((a, b) => a.n - b.n);
}

/** A setting's id, for the steps that name it. */
export const rowId = (r: SetRow) => r.row.setting.id;

/** The rows a step puts in place, and the rows of a component no step names. */
export function wovenRows(c: { steps: { sets?: string[] }[]; rows: SetRow[] }): { at: Map<number, SetRow[]>; rest: SetRow[] } {
  const at = new Map<number, SetRow[]>();
  const used = new Set<string>();
  c.steps.forEach((s, i) => {
    const hits = c.rows.filter((r) => s.sets?.includes(rowId(r)) && !used.has(rowId(r)));
    hits.forEach((r) => used.add(rowId(r)));
    if (hits.length) at.set(i, hits);
  });
  return { at, rest: c.rows.filter((r) => !used.has(rowId(r))) };
}

/** Every setting in the playbook, once: for the download. */
export const allRows = (p: Playbook): SetRow[] => {
  const seen = new Set<string>();
  return [...p.components.flatMap((c) => c.rows), ...p.enterprise.flatMap((e) => e.rows)].filter((r) => {
    const k = `${r.row.product.id}:${rowId(r)}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
};

/** Every control the playbook puts in place, once, and where it is first: a component's block or a service's id. */
export function homeOf(p: Playbook): Map<string, string> {
  const at = new Map<string, string>();
  for (const c of p.components) for (const x of c.controls) if (!at.has(x.id)) at.set(x.id, c.block);
  for (const e of p.enterprise) for (const x of e.controls) if (!at.has(x.id)) at.set(x.id, `svc:${e.id}`);
  return at;
}
