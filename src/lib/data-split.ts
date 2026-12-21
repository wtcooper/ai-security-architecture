/**
 * The dataset as the browser gets it, and the parts a page loads when it needs them.
 *
 * Nearly all of dataset.json is detail only one page shows: every product's settings and the
 * vendor's steps for every control (the tooling registry), and every platform's settings and how
 * each pattern is built on it (the clouds). Bundled whole it was one chunk of several megabytes
 * on every page. So the browser is given a light copy (src/data/generated/client.json, put in
 * place of dataset.json for the browser by next.config.ts): everything a list, a search, a link
 * or a drawing reads, without that detail. The detail is written to public/data/ as patches, one
 * page's worth each, which the page fetches and applies to the light copy in place
 * (src/lib/data-loader.ts), so the accessors in data.ts keep working unchanged:
 *
 *   pattern/<archetypeId>.json  a pattern page: its products in full, each platform's mapping of it
 *                               with the settings that mapping names, its flows, its sources and
 *                               its threat model
 *   cloud/<cloudId>.json        a platform's page: the platform in full, with its own services
 *   control/<controlId>.json    a control's "On each cloud": every platform setting that delivers it
 *
 * The server, the build scripts and the tests read dataset.json whole, so for them nothing is ever
 * missing. Nothing here reads the dataset: the build and the tests pass it in.
 */
import type { Archetype, CloudImplementation, CloudPlatform, Dataset, PatternPlaybook, ProductSetting, TechPack, ThreatModel, Tool } from "./types";

/** The fields of a tool only its pattern page shows (Enable and the tool's record). */
export const TOOL_DETAIL = ["summary", "facts", "items", "riskNotes", "controls", "settings", "advisories", "sources"] as const;
/** The fields of a pattern only its own page shows: the flows and the sources. The drawing stays light. */
export const ARCHETYPE_DETAIL = ["walkthrough", "scenarios", "sources"] as const;
/** The fields of a pattern no page reads: the build checks them, the browser never needs them. */
export const ARCHETYPE_UNREAD = ["deviations", "distinguishedBy"] as const;

/** What a page loads: tools, platforms, patterns and threat models, each by id, merged into what is there. */
export interface DataPatch {
  /** Tools in full. */
  tools?: Tool[];
  /** Some settings of tools not given in full (a platform's own service, for one control), by id. */
  toolSettings?: { id: string; settings: ProductSetting[] }[];
  clouds?: {
    id: string;
    /** Settings, merged by id; every one the platform has, in its order, where `allSettings`. */
    settings?: ProductSetting[];
    allSettings?: boolean;
    packs?: TechPack[];
    /** Mappings in full, each by the pattern it maps. */
    implementations?: CloudImplementation[];
  }[];
  /** The fields of a pattern the light copy leaves out (ARCHETYPE_DETAIL). */
  archetypes?: ({ id: string } & Partial<Archetype>)[];
  /** Threat models in full. */
  threatModels?: ThreatModel[];
  /** The pattern's playbook in full (Enable). */
  playbooks?: PatternPlaybook[];
}

/** Where a patch is served, under the base path (fileHref): "pattern/archChatAgent" -> /data/pattern/archChatAgent.json. */
export const patchPath = (name: string) => `/data/${name.split("/").map(encodeURIComponent).join("/")}.json`;
export const patternPatchName = (archetypeId: string) => `pattern/${archetypeId}`;
export const cloudPatchName = (cloudId: string) => `cloud/${cloudId}`;
export const controlPatchName = (controlId: string) => `control/${controlId}`;

/**
 * Whether a product is on a pattern: it instantiates it, or it is a framework that builds it although
 * catalogued on another (an agent framework builds every agent pattern). toolsForArchetype's rule.
 */
export const isOnPattern = (tool: Pick<Tool, "architecture" | "builder">, archetypeId: string) =>
  tool.architecture === archetypeId || Boolean(tool.builder?.also?.some((o) => o.architecture === archetypeId));

const omit = <T extends object>(o: T, keys: readonly string[]): T =>
  Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k))) as T;
const pick = <T extends object>(o: T, keys: readonly string[]) =>
  Object.fromEntries(keys.filter((k) => k in o).map((k) => [k, (o as Record<string, unknown>)[k]])) as Partial<T>;

/**
 * A platform's mapping of a pattern as every page sees it, before the pattern's own page loads it:
 * which pattern it maps and the settings it names (the pattern finder, search, a control's
 * "Used on"), what plays each box (every drawing sizes its boxes for every platform's words) and
 * each way of hosting it (whether a pattern is another's managed option). A field any page reads
 * outside a pattern's own page belongs here.
 */
const lightImplementation = (i: CloudImplementation) =>
  ({
    architecture: i.architecture,
    settings: i.settings,
    bindings: i.bindings.map((b) => pick(b, ["block", "service", "build"])),
    ...(i.hosting ? { hosting: i.hosting.map((o) => pick(o, ["id", "kind", "name", "mapped", "pattern", "tool"])) } : {}),
  }) as CloudImplementation;

/** The dataset as the browser gets it: everything but the detail the patches carry. */
export function lightDataset(full: Dataset): Dataset {
  return {
    ...full,
    partial: true,
    // Read by no page: the build and the tests use them.
    guidance: [],
    specializations: [],
    tools: full.tools.map((t) => ({
      ...omit(t, [...TOOL_DETAIL, "variants"]),
      // Search and the pattern finder match a product's variants by name.
      ...(t.variants ? { variants: t.variants.map((v) => ({ name: v.name })) } : {}),
    })) as Tool[],
    clouds: full.clouds.map((c): CloudPlatform => ({ ...omit(c, ["packs"]), settings: [], implementations: c.implementations.map(lightImplementation) })),
    archetypes: full.archetypes.map((a) => omit(a, [...ARCHETYPE_DETAIL, ...ARCHETYPE_UNREAD])),
    // Search finds a threat by its title and says how it is rated.
    threatModels: full.threatModels.map((m) => ({ pattern: m.pattern, threats: m.threats.map((t) => pick(t, ["id", "title", "rating"])) }) as ThreatModel),
    // Only Enable reads a playbook, and its pattern page loads it.
    playbooks: (full.playbooks ?? []).map((p) => ({ pattern: p.pattern })),
  };
}

/** A pattern page: its products, each platform's mapping of it with the settings it names, its flows and sources, its threat model. */
export function patternPatch(full: Dataset, archetypeId: string): DataPatch {
  const archetype = full.archetypes.find((a) => a.id === archetypeId);
  return {
    tools: full.tools.filter((t) => isOnPattern(t, archetypeId)),
    clouds: full.clouds.flatMap((c) => {
      const impl = c.implementations.find((i) => i.architecture === archetypeId);
      if (!impl) return [];
      // A mapping names its settings by id, and each way of hosting it may add some.
      const named = new Set([...impl.settings, ...(impl.hosting ?? []).flatMap((o) => o.addSettings ?? [])]);
      return [{ id: c.id, settings: c.settings.filter((s) => named.has(s.id)), packs: c.packs, implementations: [impl] }];
    }),
    archetypes: archetype ? [{ id: archetypeId, ...pick(archetype, ARCHETYPE_DETAIL) }] : [],
    threatModels: full.threatModels.filter((m) => m.pattern === archetypeId),
    playbooks: (full.playbooks ?? []).filter((p) => p.pattern === archetypeId),
  };
}

/** A platform's page: the platform in full, and its own managed services. */
export function cloudPatch(full: Dataset, cloudId: string): DataPatch {
  const cloud = full.clouds.find((c) => c.id === cloudId);
  if (!cloud) return {};
  return {
    tools: full.tools.filter((t) => t.platform === cloudId),
    clouds: [{ id: cloud.id, settings: cloud.settings, allSettings: true, packs: cloud.packs, implementations: cloud.implementations }],
  };
}

/** A control's "On each cloud": the settings of every platform, and of every platform's own service, that deliver it. */
export function controlPatch(full: Dataset, controlId: string): DataPatch {
  const delivers = (s: ProductSetting) => s.mitigations.includes(controlId);
  return {
    clouds: full.clouds.map((c) => ({ id: c.id, settings: c.settings.filter(delivers) })).filter((c) => c.settings.length),
    toolSettings: full.tools
      .filter((t) => t.platform)
      .map((t) => ({ id: t.id, settings: (t.settings ?? []).filter(delivers) }))
      .filter((t) => t.settings.length),
  };
}

/**
 * Merge rows by id into a list, in place. A row already there keeps its identity (a page may hold
 * it); `complete` says the rows given are the whole list, in its order.
 */
function mergeById<T extends { id: string }>(list: T[], rows: T[], complete: boolean) {
  const byId = new Map(list.map((x) => [x.id, x]));
  for (const row of rows) {
    const own = byId.get(row.id);
    if (own) Object.assign(own, row);
    else byId.set(row.id, row);
  }
  list.splice(0, list.length, ...(complete ? rows.map((r) => byId.get(r.id)!) : byId.values()));
}

/**
 * Apply a patch to a dataset, in place: the records the light copy has are filled in, so every list
 * and index made from them sees the detail. Applying one twice, or several in any order, comes to
 * the same thing. A record the light copy does not have is not added: data.ts's indexes are made once.
 */
export function applyPatch(dataset: Dataset, patch: DataPatch) {
  const tools = new Map(dataset.tools.map((t) => [t.id, t]));
  for (const { settings, ...rest } of patch.tools ?? []) {
    const own = tools.get(rest.id);
    if (!own) continue;
    Object.assign(own, rest);
    if (settings) mergeById((own.settings ??= []), settings, true);
  }
  for (const { id, settings } of patch.toolSettings ?? []) {
    const own = tools.get(id);
    if (own) mergeById((own.settings ??= []), settings, false);
  }
  const clouds = new Map(dataset.clouds.map((c) => [c.id, c]));
  for (const c of patch.clouds ?? []) {
    const own = clouds.get(c.id);
    if (!own) continue;
    if (c.settings) mergeById(own.settings, c.settings, Boolean(c.allSettings));
    if (c.packs) own.packs = c.packs;
    for (const impl of c.implementations ?? []) {
      const stub = own.implementations.find((i) => i.architecture === impl.architecture);
      if (stub) Object.assign(stub, impl);
    }
  }
  const archetypes = new Map(dataset.archetypes.map((a) => [a.id, a]));
  for (const a of patch.archetypes ?? []) {
    const own = archetypes.get(a.id);
    if (own) Object.assign(own, a);
  }
  const models = new Map(dataset.threatModels.map((m) => [m.pattern, m]));
  for (const m of patch.threatModels ?? []) {
    const own = models.get(m.pattern);
    if (own) Object.assign(own, m);
  }
  const playbooks = new Map((dataset.playbooks ?? []).map((p) => [p.pattern, p]));
  for (const p of patch.playbooks ?? []) {
    const own = playbooks.get(p.pattern);
    if (own) Object.assign(own, p);
  }
}

/** Every patch the build writes, by name. */
export function allPatches(full: Dataset): [string, DataPatch][] {
  return [
    ...full.archetypes.map((a): [string, DataPatch] => [patternPatchName(a.id), patternPatch(full, a.id)]),
    ...full.clouds.map((c): [string, DataPatch] => [cloudPatchName(c.id), cloudPatch(full, c.id)]),
    ...full.mitigations.map((m): [string, DataPatch] => [controlPatchName(m.id), controlPatch(full, m.id)]),
  ];
}
