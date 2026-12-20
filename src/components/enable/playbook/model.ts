/**
 * PROTOTYPE: the playbook model. For a platform and the way it is deployed there, the components
 * in the order you build them, each with its build steps (content.ts) and the settings that
 * deliver its controls (the same rows Enable shows), then the shared services and processes.
 */
import { cloudProductFor, hostedAs, hostingOptionsFor, NO_STACK, type CloudProduct } from "@/components/cloud/model";
import type { Archetype } from "@/lib/types";
import { componentModel, componentSections, enterpriseSections, fillFor, recommendedRows, type LineControl, type Section, type ShownSetting } from "../component-model";
import { BUILDS, buildKey, DEPLOY_TARGETS, type BuildCode, type BuildStep, type DeployTarget } from "./content";

/** The order components are built in when a path has no authored build: what is depended on first. */
const BUILD_ORDER = ["sources", "storage", "registry", "runtime", "api", "gateway", "consumers"];

/** One setting to put in place, with the controls it delivers here. */
export interface SetRow {
  row: ShownSetting;
  controls: LineControl[];
}

export interface PlaybookComponent {
  block: string;
  title: string;
  /** What fills it on the path chosen. */
  fill?: string;
  steps: BuildStep[];
  code: BuildCode[];
  /** Every setting that delivers a control put in place here, once each. */
  rows: SetRow[];
  /** Controls here that no setting delivers on this path: a practice, said as what to do. */
  practices: LineControl[];
}

export interface Playbook {
  platform: CloudProduct;
  targets: DeployTarget[];
  target: DeployTarget;
  /** True when the catalogue maps this path's settings; false for a managed service it only lists. */
  mapped: boolean;
  /** True when the build steps were written for this path; otherwise the vendor's quickstarts lead. */
  authored: boolean;
  quickstart: { title: string; url: string }[];
  components: PlaybookComponent[];
  enterprise: { section: Section; rows: SetRow[]; practices: LineControl[] }[];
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

export function playbookFor(archetype: Archetype, cloudId: string | null, host: string | null): Playbook | null {
  const mappedProduct = cloudProductFor(archetype.id, cloudId);
  if (!mappedProduct) return null;
  const targets = DEPLOY_TARGETS[mappedProduct.id] ?? [{ host: null, label: mappedProduct.cloud.short, line: "" }];
  const target = targets.find((t) => t.host === host) ?? targets[0];
  const option = hostingOptionsFor(mappedProduct).find((o) => o.id === target.host);
  const mapped = !option || option.kind !== "managed";
  const platform = mapped ? hostedAs(mappedProduct, target.host) : mappedProduct;

  // The controls and settings, as Enable lists them on this path.
  const sections: Section[] = mapped
    ? componentModel(archetype, [{ ...platform, settings: recommendedRows(archetype, platform, NO_STACK) }], (id) => fillFor(archetype, platform, id, NO_STACK))
    : [];
  const bySection = new Map(componentSections(sections).map((s) => [s.id, s]));

  const builds = BUILDS[buildKey(mappedProduct.id, target.host)];
  const blockTitle = (id: string) => archetype.blocks.find((b) => b.id === id)?.title ?? id;
  const order = builds
    ? [...builds.map((b) => b.block), ...[...bySection.keys()].filter((id) => !builds.some((b) => b.block === id))]
    : [...bySection.keys()].sort((a, b) => BUILD_ORDER.indexOf(a) - BUILD_ORDER.indexOf(b));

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
    };
  });

  const enterprise = enterpriseSections(sections)
    .map((section) => {
      const { rows, practices } = rowsOf(section.controls);
      return { section, rows: rows.filter((r) => !claimed.has(r.row.setting.id)), practices };
    })
    .filter((e) => e.rows.length || e.practices.length);
  const quickstart = (option?.quickstart ?? platform.implementation.quickstart ?? []).map((q) => ({ title: q.title, url: q.url }));
  return { platform, targets, target, mapped, authored: Boolean(builds), quickstart, components, enterprise };
}

/** A setting's id, for the steps that name it. */
export const rowId = (r: SetRow) => r.row.setting.id;

/** The rows a step puts in place, and the rows of a component no step names. */
export function wovenRows(c: PlaybookComponent): { at: Map<number, SetRow[]>; rest: SetRow[] } {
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
