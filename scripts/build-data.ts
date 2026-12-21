/**
 * Compile the vendored CoSAI-RM YAML, the risk-component overlay, the incident patterns and the
 * deep dives into a single typed JSON dataset the app imports at build time, and the feed and the
 * security tools into files of their own (see writeFeed), so the feed never rides in the bundle
 * every page loads. The browser is given a light copy of the dataset and loads the rest a page at a
 * time (scripts/lib/client-data.ts). Everything written here is generated and never committed.
 *
 * Every cross-reference is checked; a dangling id fails the build rather than rendering
 * an empty box in the UI.
 *
 *   npm run data
 */
import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { parse as parseYaml } from "yaml";
import { loadMitigations } from "./lib/mitigations";
import { loadControlCrosswalks } from "./lib/control-crosswalks";
import { loadEnablement, loadOrgControls } from "./lib/enablement";
import { standIn } from "../src/components/drawing/crossings";
import { checkSettings, loadClouds, loadProductStatus } from "./lib/products";
import { loadImplementations, writeImplementations } from "./lib/implement";
import { writeClientData } from "./lib/client-data";
import { loadPlaybooks } from "./lib/playbook";
import { isOnPattern } from "../src/lib/data-split";
import { loadSpecializations } from "./lib/specializations";
import { loadThreatModels } from "./lib/threat-models";
import { loadFeed, publicFeed } from "./lib/feed";
import { loadSecurityTools } from "./lib/security-tools";
import { categoryProblem, loadIncidentPatterns } from "./lib/incident-patterns";
import { deriveIncidentPatterns } from "../src/lib/incident-patterns";
import { byMonth, feedIndexOf, feedTitles, incidentItems, withSecurityTools, withStories } from "../src/lib/feed";
import { CROSSING_KINDS, THREAT_LISTS, defaultEnforcedAt } from "../src/lib/types";

import type {
  Archetype,
  AuthoredMappings,
  Mitigation,
  Component,
  ComponentCategory,
  Control,
  Dataset,
  FeedItem,
  FeedOverviews,
  Framework,
  FrameworkEntryInfo,
  FrameworkNote,
  Guidance,
  Incident,
  Persona,
  ProductSetting,
  Risk,
  RiskOverlay,
  SecurityTool,
  Surface,
  Tool,
  ToolVendor,
  Vocabulary,
} from "../src/lib/types";
import {
  FULL_LIST_FRAMEWORKS,
  PHASES,
  TOOL_COVERAGES,
  TOOL_SURFACE_CLASSES,
} from "../src/lib/types";
import { BAND_DEVIATIONS, bandFor, cosaiBandFor, type BandId } from "../src/lib/bands";
import { ICON_NAMES } from "../src/lib/icon-names";
import {
  ACTOR_IDS,
  bandAt,
  BOXES,
  CHANNEL_EDGES,
  CHANNELS,
  CONTAINMENT_EDGES,
  EDGE_DEVIATIONS,
  EDGES,
  LINK_LAYERS,
  UNDRAWN_EDGES,
} from "../src/lib/map-layout";

const ROOT = process.cwd();
const COSAI_DIR = join(ROOT, "data", "cosai");
const OUT_DIR = join(ROOT, "src", "data", "generated");
/** Served as /data/feed/: what /feed/ and site search load in the browser. Generated, never committed. */
const PUBLIC_FEED_DIR = join(ROOT, "public", "data", "feed");
const COSAI_REF = "622605a13fafaa2784acbdbe3f8d23ee22da4be7";

const errors: string[] = [];
const fail = (msg: string) => errors.push(msg);

async function loadYaml<T>(path: string): Promise<T> {
  return parse(await readFile(path, "utf8")) as T;
}

const cosai = <T>(name: string) => loadYaml<T>(join(COSAI_DIR, `${name}.yaml`));

async function loadIncidents(): Promise<Incident[]> {
  const dir = join(ROOT, "data", "incidents");
  const files = (await readdir(dir)).filter((f) => f.endsWith(".yaml")).sort();
  return Promise.all(files.map((f) => loadYaml<Incident>(join(dir, f))));
}

/**
 * The keys an architecture file may author. Anything else fails the load — retired grammar
 * (the 2026-08 `flows:` mechanism in particular) must not survive as silently ignored data.
 */
const ARCHETYPE_KEYS = new Set([
  "id", "surface", "rank", "title", "abbrev", "summary", "overview", "description", "distinguishedBy",
  "exemplars", "blocks", "edges", "zones", "pins", "walkthrough", "scenarios", "deviations",
  "sources",
]);

/** One file per architecture, so each stays reviewable on its own. */
async function loadArchetypes(): Promise<{ file: string; arch: AuthoredArchetype }[]> {
  const dir = join(ROOT, "data", "reference", "architectures");
  const files = (await readdir(dir)).filter((f) => f.endsWith(".yaml")).sort();
  return Promise.all(
    files.map(async (f) => {
      try {
        const arch = await loadYaml<AuthoredArchetype>(join(dir, f));
        const unknown = Object.keys(arch).filter((k) => !ARCHETYPE_KEYS.has(k));
        if (unknown.length)
          throw new Error(`unknown top-level key(s) ${unknown.join(", ")} — retired grammar is deleted, not ignored`);
        return { file: f, arch };
      } catch (e) {
        throw new Error(`architectures/${f}: ${(e as Error).message}`);
      }
    }),
  );
}

/**
 * The controls-guidance layer: one document per architecture. Guidance files are named after
 * the architecture file they implement, so the pairing is visible in a directory listing.
 */
async function loadGuidance(): Promise<{ file: string; doc: Guidance }[]> {
  const dir = join(ROOT, "data", "reference", "guidance");
  const files = (await readdir(dir)).filter((f) => f.endsWith(".yaml")).sort();
  const docs: { file: string; doc: Guidance }[] = [];
  for (const f of files) {
    try {
      docs.push({ file: f, doc: await loadYaml<Guidance>(join(dir, f)) });
    } catch (e) {
      throw new Error(`guidance/${f}: ${(e as Error).message}`);
    }
  }
  return docs;
}

/**
 * The AI tooling registry: data/tooling/vendors.yaml plus one file per product family under
 * data/tooling/<vendor>/. Each file carries a `tools:` list — one entity per product ×
 * reference architecture; the UI shells a product ships as are `variants` on the entity.
 */
async function loadTooling(): Promise<{
  attribution: string;
  vendors: ToolVendor[];
  tools: { file: string; tool: Tool }[];
}> {
  const dir = join(ROOT, "data", "tooling");
  const vendorsDoc = await loadYaml<{ attribution?: string; vendors?: ToolVendor[] }>(
    join(dir, "vendors.yaml"),
  );
  const tools: { file: string; tool: Tool }[] = [];
  const subdirs = (await readdir(dir, { withFileTypes: true }))
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
  for (const sub of subdirs) {
    const files = (await readdir(join(dir, sub))).filter((f) => f.endsWith(".yaml")).sort();
    for (const f of files) {
      const file = `${sub}/${f}`;
      try {
        const doc = await loadYaml<{ vendor?: string; family?: string; tools?: Partial<Tool>[] }>(
          join(dir, sub, f),
        );
        for (const t of doc.tools ?? []) {
          // File-level vendor and family are defaults; a tool may restate them.
          tools.push({
            file,
            tool: { vendor: doc.vendor, family: doc.family, ...t } as Tool,
          });
        }
      } catch (e) {
        throw new Error(`tooling/${file}: ${(e as Error).message}`);
      }
    }
  }
  return { attribution: vendorsDoc.attribution ?? "", vendors: vendorsDoc.vendors ?? [], tools };
}

/**
 * An architecture as authored: the build computes the geometry and derives the risk and
 * mitigation lists from the pins.
 */
type AuthoredArchetype = Omit<Archetype, "layout" | "risks" | "mitigations">;

async function main() {
  const [
    componentsDoc,
    risksDoc,
    controlsDoc,
    personasDoc,
    frameworksDoc,
    lifecycleDoc,
    impactDoc,
    actorDoc,
    overlayDoc,
    incidents,
  ] = await Promise.all([
    cosai<{ categories: ComponentCategory[]; components: Component[] }>("components"),
    cosai<{ risks: Risk[] }>("risks"),
    cosai<{ categories: { id: string; title: string }[]; controls: Control[] }>("controls"),
    cosai<{ personas: Persona[] }>("personas"),
    cosai<{ frameworks: Framework[] }>("frameworks"),
    cosai<{ lifecycleStages: Vocabulary[] }>("lifecycle-stage"),
    cosai<{ impactTypes: Vocabulary[] }>("impact-type"),
    cosai<{ actorAccessLevels: Vocabulary[] }>("actor-access"),
    loadYaml<{ overlays: RawOverlay[] }>(join(ROOT, "data", "overlay", "risk-components.yaml")),
    loadIncidents(),
  ]);

  const archetypeFiles = await loadArchetypes();
  const authoredArchetypes = archetypeFiles.map((e) => e.arch);

  const entriesDoc = await loadYaml<{
    frameworks: Record<string, { source: string; entries: Record<string, FrameworkEntryInfo> }>;
  }>(join(ROOT, "data", "frameworks", "entries.yaml"));

  const authoredDoc = await loadYaml<{
    frameworks: (Framework & { mappings: AuthoredMappings })[];
    notes: Record<string, FrameworkNote>;
  }>(join(ROOT, "data", "overlay", "frameworks-authored.yaml"));

  const mitigationsDoc = await loadMitigations(ROOT);
  const mitigationGaps = (await loadYaml<{ gaps: Dataset["mitigationGaps"] }>(join(ROOT, "data/overlay/mitigation-gaps.yaml"))).gaps;

  const components = componentsDoc.components;
  const risks = risksDoc.risks;
  const controls = controlsDoc.controls;

  const componentIds = new Set(components.map((c) => c.id));
  // Risks and incidents may also point at a boundary actor (the User, external sources).
  // Actors are drawn on the map but are not CoSAI components.
  const mapTargets = new Set([...componentIds, ...ACTOR_IDS]);
  const riskIds = new Set(risks.map((r) => r.id));
  const controlIds = new Set(controls.map((c) => c.id));
  const personaIds = new Set(personasDoc.personas.map((p) => p.id));

  // --- CoSAI internal integrity ------------------------------------------------
  for (const c of components) {
    for (const edge of [...(c.edges?.to ?? []), ...(c.edges?.from ?? [])]) {
      if (!componentIds.has(edge)) fail(`component ${c.id}: unknown edge target ${edge}`);
    }
  }
  for (const r of risks) {
    for (const id of r.controls) {
      if (!controlIds.has(id)) fail(`risk ${r.id}: unknown control ${id}`);
    }
    for (const id of r.personas) {
      if (!personaIds.has(id)) fail(`risk ${r.id}: unknown persona ${id}`);
    }
  }
  for (const c of controls) {
    if (Array.isArray(c.components)) {
      for (const id of c.components) {
        if (!componentIds.has(id)) fail(`control ${c.id}: unknown component ${id}`);
      }
    }
    if (Array.isArray(c.risks)) {
      for (const id of c.risks) {
        if (!riskIds.has(id)) fail(`control ${c.id}: unknown risk ${id}`);
      }
    }
  }

  // --- Map fidelity --------------------------------------------------------------
  checkMapFidelity(components);

  // --- Authored frameworks and notes -------------------------------------------------
  const mitigationIds = new Set(mitigationsDoc.mitigations.map((c) => c.id));
  checkMitigations(mitigationsDoc, {
    controlCategories: controlsDoc.categories,
    controls,
    riskIds,
    componentIds,
  });
  // Authored specialisations narrow a MITRE entry that is too coarse to pin or report on. They
  // join the control list here so pins, tool rows and org records resolve to them like any other.
  const specializations = await loadSpecializations(ROOT, mitigationsDoc.mitigations, {
    controls: controlIds,
    risks: riskIds,
    components: componentIds,
    surfaces: new Set(mitigationsDoc.surfaces.map((s) => s.id)),
    legacy: new Set(Object.keys(mitigationsDoc.aliases)),
  });
  mitigationsDoc.mitigations.push(...specializations.specializations);
  for (const s of specializations.specializations) mitigationIds.add(s.id);
  const crosswalks = await loadControlCrosswalks(ROOT, controlIds);
  authoredDoc.frameworks.push(...crosswalks.frameworks);
  // CoSAI's six, plus any framework authored here. Kept in one list so the UI treats them
  // alike, with `authored` marking which is which.
  const allFrameworks = markSuperseded([
    ...frameworksDoc.frameworks,
    ...authoredDoc.frameworks.map(stripMappings),
  ]);
  for (const gap of mitigationGaps) {
    if (!controlIds.has(gap.control) || !gap.missing?.trim() || !["unmapped", "partial"].includes(gap.assessment)) fail(`Invalid mitigation gap: ${gap.control}`);
    for (const id of gap.related) if (!mitigationIds.has(id)) fail(`Mitigation gap ${gap.control}: unknown ${id}`);
    if (gap.assessment === "unmapped" && mitigationsDoc.mitigations.some((c) => c.controls.includes(gap.control))) fail(`Mitigation gap ${gap.control}: marked unmapped but has a mapping`);
  }
  for (const control of controls) {
    if (!mitigationsDoc.mitigations.some((c) => c.controls.includes(control.id)) && !mitigationGaps.some((g) => g.control === control.id && g.assessment === "unmapped")) fail(`Control ${control.id}: unmapped mitigation requirement needs an explicit gap record`);
  }
  const authoredMappings = checkAuthoredFrameworks(authoredDoc, {
    riskIds,
    controlIds,
    mitigationIds,
    frameworksDoc,
  });

  const declaredEntries = { ...entriesDoc.frameworks, ...crosswalks.entries };

  // --- Framework entry reference text ----------------------------------------------
  const frameworkEntries = checkFrameworkEntries(declaredEntries, {
    frameworks: allFrameworks,
    risks,
    controls,
    personas: personasDoc.personas,
    authoredMappings,
  });

  // --- Mitigations ------------------------------------------------------------

  // --- Reference architectures ---------------------------------------------------
  const archetypes = checkArchetypes(authoredArchetypes, {
    surfaces: mitigationsDoc.surfaces,
    mitigations: mitigationsDoc.mitigations,
    riskIds,
    // The order the site codes risks in (R01, R02…): by category, then as authored.
    riskOrder: new Map(RISK_CATEGORIES.flatMap((c) => risks.filter((r) => r.category === c.id)).map((r, i) => [r.id, i])),
    mapTargets,
    fileById: new Map(archetypeFiles.map((e) => [e.arch.id, e.file])),
  });

  // --- AI tooling registry -------------------------------------------------------
  const toolingLoaded = await loadTooling();
  const tools = checkTooling(toolingLoaded, { archetypes, riskIds, mitigationIds });
  const clouds = await loadClouds(ROOT, {
    archetypes,
    mitigationIds,
    fail,
    toolIds: new Set(tools.map((t) => t.id)),
    services: tools.filter((t) => t.platform).map((t) => ({ id: t.id, platform: t.platform!, architecture: t.architecture, mitigations: (t.settings ?? []).flatMap((s) => s.mitigations) })),
  });
  // How to implement each setting row: data/implement/, checked against the rows, served from public/data/implement/.
  const rowsOf = new Map<string, ProductSetting[]>([...tools.map((t) => [t.id, t.settings ?? []] as const), ...clouds.map((c) => [c.id, c.settings] as const)]);
  const implementations = await loadImplementations(ROOT, { rows: (id) => rowsOf.get(id), fail });
  // Enable as a playbook: data/playbook/, checked against the patterns, platforms, products and settings it names.
  const { playbooks, enterprise: playbookEnterprise } = await loadPlaybooks(ROOT, { archetypes, clouds, tools, onPattern: isOnPattern, fail });
  // A product that is a service of one platform: that platform exists and hosts the pattern.
  for (const t of tools.filter((x) => x.platform)) {
    const cloud = clouds.find((c) => c.id === t.platform);
    if (!cloud) fail(`tooling ${t.id}: platform "${t.platform}" is not a platform in data/clouds`);
    else if (!cloud.implementations.some((i) => i.architecture === t.architecture)) fail(`tooling ${t.id}: ${t.platform} has no mapping of ${t.architecture}, the pattern this service is catalogued on`);
    if (!t.fills?.length) fail(`tooling ${t.id}: a platform's service needs fills: the box it is`);
    // Its rows are listed with the platform's, so no id may be used twice.
    const own = new Set(cloud?.implementations.find((i) => i.architecture === t.architecture)?.settings ?? []);
    for (const st of t.settings ?? []) if (own.has(st.id)) fail(`tooling ${t.id}: setting ${st.id} has the same id as a ${t.platform} row on ${t.architecture}`);
  }
  // Every hosted pattern is mapped onto every platform, or the platform says why it cannot be.
  for (const a of archetypes.filter((x) => x.surface === "surfaceCloud")) {
    for (const c of clouds) {
      if (!c.implementations.some((i) => i.architecture === a.id) && !c.notOffered?.some((n) => n.architecture === a.id)) fail(`clouds ${c.id}: ${a.id} is neither mapped nor listed under notOffered with a reason`);
    }
  }

  // --- Controls guidance ---------------------------------------------------------
  const guidanceLoaded = await loadGuidance();
  const guidance = checkGuidance(guidanceLoaded, {
    archetypes,
    archetypeFileById: new Map(archetypeFiles.map((e) => [e.arch.id, e.file])),
    toolIds: new Set(tools.map((t) => t.id)),
  });

  // --- What the pattern finder says about each pattern -----------------------------
  {
    const doc = await loadYaml<{ patterns?: Record<string, { useWhen?: string; keywords?: string[] }> }>(join(ROOT, "data", "overlay", "patterns.yaml"));
    const fileOf = new Map(archetypeFiles.map(({ file, arch }) => [arch.id, file]));
    const slugs = new Set<string>();
    for (const a of archetypes) {
      const entry = doc.patterns?.[a.id];
      if (!entry?.useWhen?.trim()) fail(`patterns.yaml: ${a.id} needs a useWhen line`);
      a.slug = fileOf.get(a.id)!.replace(/\.yaml$/, "");
      if (!/^[a-z0-9-]+$/.test(a.slug) || slugs.has(a.slug)) fail(`architectures/${fileOf.get(a.id)}: the file name is the pattern's URL slug and must be unique, lower-case and hyphenated`);
      slugs.add(a.slug);
      a.useWhen = entry!.useWhen!.trim();
      a.keywords = entry!.keywords ?? [];
    }
    for (const id of Object.keys(doc.patterns ?? {})) if (!archetypes.some((a) => a.id === id)) fail(`patterns.yaml: unknown architecture ${id}`);
  }

  // --- Threat models (data/reference/threat-models/), named after each pattern's file ------------
  const { threatModels, atlasTechniques, atlasIds, describeAtlas } = await loadThreatModels(ROOT, {
    archetypes,
    riskIds,
    incidentIds: new Set(incidents.map((i) => i.id)),
    frameworkEntries,
    fail,
  });

  // --- Enable layers and the organisation's own controls (data/org/) -----------------
  const enablement = await loadEnablement(ROOT, mitigationsDoc.mitigations, mitigationsDoc.surfaces, archetypes, frameworkEntries["nist-csf"] ?? {});
  // The CSF crosswalk for controls is the Enable grouping itself, so the two cannot disagree.
  authoredMappings["nist-csf"] = {
    ...authoredMappings["nist-csf"],
    mitigations: Object.fromEntries(enablement.groups.flatMap((g) => g.mitigations.map((id) => [id, [g.id]]))),
  };
  const { orgControls, status } = await loadOrgControls(ROOT, mitigationsDoc.mitigations);
  const productStatus = await loadProductStatus(ROOT, tools, clouds);

  // --- Overlay -----------------------------------------------------------------
  const overlays = resolveOverlays(overlayDoc.overlays, { risks, controls, componentIds: mapTargets });
  await checkAgainstSaifSeed(overlays, risks);

  // --- Incident patterns (data/incident-patterns/): the source of truth for `category` ----------
  const authoredIncidentPatterns = await loadIncidentPatterns(
    ROOT,
    {
      controlIds: mitigationIds,
      riskIds,
      owaspIds: new Set(THREAT_LISTS.flatMap((l) => Object.keys(frameworkEntries[l] ?? {}))),
      atlasIds,
      deepDiveIds: new Set(incidents.map((i) => i.id)),
    },
    fail,
  );
  const categoryIds = authoredIncidentPatterns.map((p) => p.id);
  // The page names each ATLAS technique an incident pattern lists, as it does a threat model's.
  for (const id of authoredIncidentPatterns.flatMap((p) => p.atlas ?? [])) if (atlasIds.has(id)) atlasTechniques[id] = describeAtlas(id);

  // --- Deep dives (data/incidents/) ------------------------------------------------
  const archetypeIds = new Set(archetypes.map((a) => a.id));
  for (const inc of incidents) {
    const where = `incident ${inc.id}`;
    // Each incident replays on one reference architecture as well as on the risk map.
    if (!inc.archetype || !archetypeIds.has(inc.archetype)) {
      fail(`${where}: archetype "${inc.archetype}" is not a reference architecture`);
    }
    for (const id of inc.risks) if (!riskIds.has(id)) fail(`${where}: unknown risk ${id}`);
    for (const id of inc.controls ?? []) if (!controlIds.has(id)) fail(`${where}: unknown control ${id}`);
    if (!inc.sources?.length) fail(`${where}: needs at least one source`);
    const badCategory = categoryProblem(inc.category, categoryIds);
    if (badCategory) fail(`${where}: ${badCategory}`);
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(inc.date ?? "")) fail(`${where}: date "${inc.date}" must be YYYY-MM (the latest event)`);
    if (incidents.filter((i) => i.id === inc.id).length > 1) fail(`${where}: duplicate incident id`);
    // /incidents/feed/ forwards to the feed; a deep dive by that id would take its address.
    if (inc.id === "feed") fail(`${where}: "feed" is the old address of the feed; choose another id`);
    // The last step lights these on the drawing, so each must be a control pinned there.
    const pinnedHere = new Set(archetypes.find((a) => a.id === inc.archetype)?.mitigations ?? []);
    if (!inc.breaks?.length || inc.breaks.length > 6) fail(`${where}: needs 1–6 breaks (controls that stop the chain)`);
    for (const b of inc.breaks ?? []) {
      if (!pinnedHere.has(b.control)) fail(`${where}: breaks names ${b.control}, which is not pinned on ${inc.archetype}`);
      if (!b.how?.trim()) fail(`${where}: break ${b.control} needs a "how"`);
    }
    if (inc.steps.at(-1)?.phase !== "mitigated") fail(`${where}: the last step must be the mitigated one — it is where the breaks light`);
    // The replay on the reference architecture is authored, not inferred: every step names
    // the edges it rides and the blocks it lands in, on the incident's own archetype. Edges
    // must exist (the reverse of a bidirectional one is fine), blocks must exist, and the
    // edges of a step must hang together — a step is one movement, not three corners.
    const arch = archetypes.find((a) => a.id === inc.archetype);
    const archBlocks = new Set(arch?.blocks.map((b) => b.id) ?? []);
    const archEdges = new Set(arch?.edges.map((e) => `${e.from}->${e.to}`) ?? []);
    const archBidir = new Set(arch?.edges.filter((e) => e.bidir || e.outbound).map((e) => `${e.from}->${e.to}`) ?? []);
    const parentOf = new Map(arch?.blocks.map((b) => [b.id, b.parent]) ?? []);
    const lineage = (id: string) => {
      const out = [id];
      for (let p = parentOf.get(id); p; p = parentOf.get(p)) out.push(p);
      return out;
    };
    for (const step of inc.steps) {
      const at = `${where} step ${step.n}`;
      if (!PHASES.includes(step.phase)) fail(`${at}: bad phase ${step.phase}`);
      for (const id of step.components ?? []) {
        if (!mapTargets.has(id)) fail(`${at}: unknown component or actor ${id}`);
      }
      if (!step.path?.length) fail(`${at}: needs a path on ${inc.archetype} — edges and blocks the step touches`);
      const reached = new Set<string>();
      for (const ref of step.path ?? []) {
        if (!ref.includes("->")) {
          if (!archBlocks.has(ref)) fail(`${at}: path names unknown block ${ref} on ${inc.archetype}`);
          for (const id of lineage(ref)) reached.add(id);
          continue;
        }
        const [a, b] = ref.split("->");
        if (!archEdges.has(ref) && !archBidir.has(`${b}->${a}`)) {
          fail(`${at}: path edge "${ref}" is not an edge of ${inc.archetype} (reverse needs bidir: true or outbound: true)`);
          continue;
        }
        const ends = [...lineage(a), ...lineage(b)];
        if (reached.size && !ends.some((id) => reached.has(id))) {
          fail(`${at}: path edge "${ref}" touches nothing earlier in the step — one movement per step`);
        }
        for (const id of ends) reached.add(id);
      }
      for (const id of step.risks ?? []) {
        if (!riskIds.has(id)) fail(`${at}: unknown risk ${id}`);
        // The incident header lists the risks this case study is about; a step that names a
        // risk missing from that list makes the header an incomplete summary of its own steps.
        if (!inc.risks.includes(id)) fail(`${at}: risk ${id} is not in the incident's risk list`);
      }
    }
  }

  // --- The feed (data/feed/<YYYY-MM>.yaml, stories.yaml, overviews.yaml and decisions.yaml); no files at all is an empty feed --
  const loadedFeed = await loadFeed(
    ROOT,
    {
      patternIds: archetypeIds,
      incidentIds: new Set(incidents.map((i) => i.id)),
      categoryIds: new Set(categoryIds),
      productIds: new Set(tools.map((t) => t.id)),
      controlIds: mitigationIds,
    },
    fail,
  );

  // --- Security tools (data/security-tools/<id>.yaml), each under the controls it helps deliver ------
  const securityTools = await loadSecurityTools(ROOT, { controlIds: mitigationIds, feedIds: new Set(loadedFeed.feed.map((f) => f.id)) }, fail);
  // An item that says it added a security tool must name one that is there.
  const securityToolIds = new Set(securityTools.map((t) => t.id));
  for (const f of loadedFeed.feed) {
    const u = f.update;
    if (u?.action === "toolOption" && u.status === "applied" && !u.target.includes("/") && !securityToolIds.has(u.target))
      fail(`feed/${loadedFeed.fileOf.get(f.id)} item ${f.id}: update: applied, but its target "${u.target}" is not a security tool (data/security-tools/)`);
  }
  // What the site has of an item: its story's title, the tools it announced, and none of the review material.
  const feed = withSecurityTools(withStories(publicFeed(loadedFeed.feed), loadedFeed.stories), securityTools);

  // What each incident pattern's page derives: its deep dives, how many incidents, where it lands.
  const incidentPatterns = deriveIncidentPatterns(authoredIncidentPatterns, incidents, feed, archetypes.map((a) => a.id));

  if (errors.length) {
    console.error(`\nData integrity check failed (${errors.length}):`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }

  const dataset: Dataset = {
    meta: {
      cosaiRef: COSAI_REF,
      generatedAt: new Date().toISOString(),
      counts: {
        components: components.length,
        risks: risks.length,
        controls: controls.length,
        personas: personasDoc.personas.length,
        incidents: incidents.length,
        feed: feed.length,
        feedIncidents: incidentItems(feed).length,
        securityTools: securityTools.length,
        incidentPatterns: incidentPatterns.length,
        mitigations: mitigationsDoc.mitigations.length,
        specializations: specializations.specializations.length,
        archetypes: archetypes.length,
        guidance: guidance.length,
        tools: tools.length,
        vendors: toolingLoaded.vendors.length,
        statuses: Object.values(status).filter((s) => s.status).length,
        threatModels: threatModels.length,
      },
    },
    componentCategories: componentsDoc.categories,
    components,
    risks,
    riskCategories: RISK_CATEGORIES,
    controls,
    controlCategories: controlsDoc.categories,
    personas: personasDoc.personas,
    frameworks: allFrameworks,
    frameworkEntries,
    authoredMappings,
    frameworkNotes: authoredDoc.notes ?? {},
    lifecycleStages: lifecycleDoc.lifecycleStages,
    impactTypes: impactDoc.impactTypes,
    actorAccessLevels: actorDoc.actorAccessLevels,
    overlays,
    incidents,
    incidentPatterns,
    surfaces: mitigationsDoc.surfaces,
    specializations: specializations.specializations,
    specializationsAttribution: specializations.attribution,
    mitigations: mitigationsDoc.mitigations,
    mitigationsAttribution: mitigationsDoc.attribution ?? "",
    mitigationAliases: mitigationsDoc.aliases,
    mitigationGaps,
    archetypes,
    guidance,
    vendors: toolingLoaded.vendors,
    tools,
    toolingAttribution: toolingLoaded.attribution,
    status,
    orgControls,
    productStatus,
    clouds,
    enablement,
    threatModels,
    atlasTechniques,
    implemented: implementations.map((p) => p.product),
    playbooks,
    playbookEnterprise,
  };

  await mkdir(OUT_DIR, { recursive: true });
  await writeFile(join(OUT_DIR, "dataset.json"), JSON.stringify(dataset) + "\n");
  // The light copy the browser bundles, and the detail each page loads (scripts/lib/client-data.ts).
  await writeClientData(ROOT, OUT_DIR, dataset);
  await writeFeed(feed, loadedFeed.overviews, securityTools);
  await writeImplementations(ROOT, implementations);

  const authored = overlays.filter((o) => o.source === "authored").length;
  console.log(
    `dataset.json: ${risks.length} risks (${overlays.length - authored} SAIF-seeded, ` +
      `${authored} authored), ${controls.length} CoSAI controls, ${components.length} components, ` +
      `${incidentPatterns.length} incident patterns, ${incidents.length} deep dives, ${feed.length} feed items (${feedIndexOf(feed).months.length} months), ` +
      `${securityTools.length} security tools, ${mitigationsDoc.mitigations.length} controls in the catalogue, ` +
      `${archetypes.length} archetypes, ${guidance.length} guidance docs, ` +
      `${tools.length} tools, ${threatModels.length} threat models, ${orgControls.length} of your own controls recorded`,
  );
}

/**
 * The feed and the security tools, kept out of dataset.json so they never ride in the bundle every
 * page loads. Two files only the build reads (the pages that show a few items take them as props
 * when they are built, and /feed.xml is made from them; feed.json holds the items and the
 * overviews), and public/data/feed/ for the browser: one file per month, the index /feed/ starts
 * from (its months, the Latest day and every week with its counts and overview), and the titles
 * site search finds. None carries an item's site update or the owner's decision on it. The public
 * folder is emptied first, so a month that no longer has items leaves no file behind.
 */
async function writeFeed(feed: FeedItem[], overviews: FeedOverviews, securityTools: SecurityTool[]) {
  await writeFile(join(OUT_DIR, "feed.json"), JSON.stringify({ items: feed, overviews }) + "\n");
  await writeFile(join(OUT_DIR, "security-tools.json"), JSON.stringify(securityTools) + "\n");
  await rm(PUBLIC_FEED_DIR, { recursive: true, force: true });
  await mkdir(PUBLIC_FEED_DIR, { recursive: true });
  await writeFile(join(PUBLIC_FEED_DIR, "index.json"), JSON.stringify(feedIndexOf(feed, overviews)) + "\n");
  await writeFile(join(PUBLIC_FEED_DIR, "titles.json"), JSON.stringify(feedTitles(feed)) + "\n");
  for (const { month, items } of byMonth(feed)) await writeFile(join(PUBLIC_FEED_DIR, `${month}.json`), JSON.stringify(items) + "\n");
}

/**
 * The MITRE mitigation overlay: defensive techniques and mitigations mapped onto CoSAI
 * controls, risks and components, with per-surface applicability. Same contract as the
 * other overlays — a dangling id fails the build, and the shipped dataset carries no
 * posture statuses (those belong to forks).
 */
function checkMitigations(
  doc: { attribution?: string; surfaces: Surface[]; mitigations: Mitigation[] },
  ctx: {
    controlCategories: { id: string; title: string }[];
    controls: Control[];
    riskIds: Set<string>;
    componentIds: Set<string>;
  },
) {
  if (!doc.attribution?.trim()) fail("mitigations: attribution is required");

  const surfaceIds = doc.surfaces?.map((s) => s.id) ?? [];
  if (surfaceIds.length < 3) fail("mitigations: expected at least three surfaces");
  if (new Set(surfaceIds).size !== surfaceIds.length) fail("mitigations: duplicate surface ids");

  const categoryIds = new Set(ctx.controlCategories.map((c) => c.id));
  const controlById = new Map(ctx.controls.map((c) => [c.id, c]));
  const seen = new Set<string>();

  for (const cap of doc.mitigations ?? []) {
    const where = `mitigation ${cap.id}`;
    if (!/^(D3-[A-Z]+|AML\.M\d{4})$/.test(cap.id)) fail(`${where}: needs a MITRE source-native identifier`);
    if (seen.has(cap.id)) fail(`${where}: duplicate id`);
    seen.add(cap.id);

    if (!cap.description?.length) fail(`${where}: needs a description`);
    if (!cap.examples?.length) fail(`${where}: needs example technology classes`);
    if (!cap.controls?.length) fail(`${where}: needs at least one control`);
    if (!cap.components?.length) fail(`${where}: needs at least one component`);
    if (!cap.implementation?.trim()) fail(`${where}: needs an authored implementation scope`);
    if (!["function", "support"].includes(cap.kind)) fail(`${where}: needs a function/support kind`);
    const mapped = cap.controlMappings?.map((m) => m.control) ?? [];
    if (new Set(mapped).size !== mapped.length || mapped.length !== cap.controls.length || cap.controls.some((id) => !mapped.includes(id))) {
      fail(`${where}: control contribution metadata must match controls`);
    }
    for (const m of cap.controlMappings ?? []) {
      if (m.relationship !== "supports" || !m.rationale?.trim()) fail(`${where}: invalid control contribution`);
    }

    if (!categoryIds.has(cap.category)) fail(`${where}: unknown category ${cap.category}`);
    for (const id of cap.controls ?? []) {
      if (!controlById.has(id)) fail(`${where}: unknown control ${id}`);
    }
    // The primary category places the mitigation in exactly one matrix row; requiring a
    // mapped control of that category keeps the placement honest rather than cosmetic.
    if (
      categoryIds.has(cap.category) &&
      !(cap.controls ?? []).some((id) => controlById.get(id)?.category === cap.category)
    ) {
      fail(`${where}: no mapped control belongs to its primary category ${cap.category}`);
    }
    for (const id of cap.risks ?? []) {
      if (!ctx.riskIds.has(id)) fail(`${where}: unknown risk ${id}`);
    }
    for (const id of cap.components ?? []) {
      if (!ctx.componentIds.has(id)) fail(`${where}: unknown component ${id}`);
    }

    // Every declared surface must get a conscious decision — mirrors the overlay's
    // per-phase completeness rule.
    const keys = Object.keys(cap.surfaces ?? {});
    for (const id of surfaceIds) {
      if (!keys.includes(id)) fail(`${where}: missing surface ${id}`);
    }
    for (const key of keys) {
      if (!surfaceIds.includes(key)) fail(`${where}: unknown surface ${key}`);
      const info = cap.surfaces[key];
      if (typeof info?.applies !== "boolean") fail(`${where}: surface ${key} needs applies`);
      if (!["customer-operated", "customer-configurable", "provider-inherited", "not-applicable", "unknown"].includes(info?.responsibility)) {
        fail(`${where}: surface ${key} needs a responsibility disposition`);
      }
      if (info.applies !== ["customer-operated", "customer-configurable"].includes(info.responsibility)) {
        fail(`${where}: surface ${key} applicability contradicts responsibility`);
      }
    }
    if (!keys.some((k) => cap.surfaces[k]?.applies)) {
      fail(`${where}: must apply to at least one surface`);
    }
  }
}

/**
 * The flow-style reference architectures. Same contract as everything else here: a dangling id
 * fails the build. The rules specific to this dataset encode its editorial discipline:
 *
 *   - Every risk and mitigation on the page is pinned to a specific block or flow. The
 *     architecture-level lists are derived from the pins, so the side rail can never claim
 *     something the drawing does not show.
 *   - A pinned mitigation must apply on the architecture's surface per mitigations.yaml, which
 *     is what stops this tab and the Mitigations tab drifting into contradiction.
 *   - Scenario steps walk real edges. A step may follow a bidirectional edge in reverse, or
 *     an outbound one back as its reply; a one-way edge walked backwards is a wrong diagram,
 *     not a wrong scenario.
 */
const BLOCK_KINDS = new Set(["actor", "service", "provider", "external", "governance", "boundary", "origin"]);
const PATH_CLASSES = new Set(["primary", "external"]);
const ICONS = new Set<string>(ICON_NAMES);

function checkArchetypes(
  authored: AuthoredArchetype[],
  ctx: {
    surfaces: Surface[];
    mitigations: Mitigation[];
    riskIds: Set<string>;
    riskOrder: Map<string, number>;
    mapTargets: Set<string>;
    /** Architecture id -> its file under data/reference/architectures, so a pin's error names the file. */
    fileById?: Map<string, string>;
  },
): Archetype[] {
  const surfaceIds = new Set(ctx.surfaces.map((s) => s.id));
  const mitigationById = new Map(ctx.mitigations.map((c) => [c.id, c]));
  const seen = new Set<string>();
  const bySurface = new Map<string, number>();
  const rankSeen = new Set<string>();

  const out = authored.map((arch) => {
    const where = `architecture ${arch.id}`;
    if (!/^arch[A-Z]/.test(arch.id ?? "")) fail(`${where}: id must match ^arch[A-Z]`);
    if (seen.has(arch.id)) fail(`${where}: duplicate id`);
    seen.add(arch.id);
    if (!surfaceIds.has(arch.surface)) fail(`${where}: unknown surface ${arch.surface}`);
    bySurface.set(arch.surface, (bySurface.get(arch.surface) ?? 0) + 1);
    // Ordered by how common the archetype is, and the ordering is deliberate: a missing or
    // duplicated rank silently reshuffles the catalogue, so both fail.
    if (!Number.isInteger(arch.rank) || arch.rank < 1) {
      fail(`${where}: needs a positive integer rank (display order within its surface)`);
    } else {
      const key = `${arch.surface}#${arch.rank}`;
      if (rankSeen.has(key)) fail(`${where}: rank ${arch.rank} already used on ${arch.surface}`);
      rankSeen.add(key);
    }

    if (!arch.summary?.length) fail(`${where}: needs a summary`);
    if (!arch.description?.length) fail(`${where}: needs a description`);
    // What How it works opens with: what the pattern is and what sets it apart, in a few sentences.
    if (!arch.overview?.trim()) fail(`${where}: needs an overview: what it is and what sets it apart, in at most 420 characters`);
    else if (arch.overview.trim().length > 420) fail(`${where}: overview is ${arch.overview.trim().length} characters; keep it to 420`);
    if (!arch.sources?.length) fail(`${where}: needs at least one source`);
    if (!arch.blocks?.length) fail(`${where}: needs blocks`);
    // Every architecture declares its ownership bands. Mandatory since the 2026-08-30
    // migration: the whole catalogue is on this grammar, so a drawing without bands is an
    // unfinished drawing rather than an older one.
    if (!arch.zones?.length) fail(`${where}: needs zones (data/ONTOLOGY.md §4a)`);
    if (!arch.edges?.length) fail(`${where}: needs edges`);
    for (const ex of arch.exemplars ?? []) {
      // Named products age fast. An undated one silently becomes a wrong claim.
      if (!ex.asOf?.trim()) fail(`${where}: exemplar "${ex.name}" needs an asOf date`);
      if (!ex.note?.trim()) fail(`${where}: exemplar "${ex.name}" needs a note`);
      // On a hosted pattern an example is an example of one box: a framework, a server, an isolation technology.
      if (arch.surface === "surfaceCloud" && !ex.fills) fail(`${where}: exemplar "${ex.name}" needs fills: the box it is an example of`);
      if (ex.fills && !arch.blocks.some((b) => b.id === ex.fills)) fail(`${where}: exemplar "${ex.name}" fills "${ex.fills}", which is not a block of this pattern`);
    }
    for (const d of arch.deviations ?? []) {
      if (!d.reason?.trim()) fail(`${where}: deviation "${d.subject}" has no reason`);
    }

    // --- Item packs ----------------------------------------------------------
    // A block may name a canonical pack instead of re-listing its items, so the same
    // component drawn in five architectures is provably identical rather than similar in four
    // and subtly different in the fifth. An explicit item with the same label wins, which is
    // how a drawing attaches its own note to a standard item without forking the pack.
    for (const block of arch.blocks ?? []) {
      const packName = (block as { pack?: string }).pack;
      if (!packName) continue;
      const pack = ITEM_PACKS.get(packName);
      if (!pack)
        fail(
          `${where} block ${block.id}: unknown item pack "${packName}" — see itemPacks in data/reference/vocabulary.yaml`,
        );
      const explicit = block.items ?? [];
      const overridden = new Set(explicit.map((i) => i.label));
      block.items = [
        ...pack!
          .filter((p) => !overridden.has(p.label))
          .map((p) => ({ id: packItemId(p.label), label: p.label, icon: p.icon })),
        ...explicit,
      ];
    }

    // --- Blocks --------------------------------------------------------------
    const blockIds = new Set<string>();
    for (const block of arch.blocks ?? []) {
      const at = `${where} block ${block.id}`;
      if (blockIds.has(block.id)) fail(`${at}: duplicate block id`);
      blockIds.add(block.id);
      if (!BLOCK_KINDS.has(block.kind)) fail(`${at}: unknown kind ${block.kind}`);
      if (!block.title?.trim()) fail(`${at}: needs a title`);
      // The title tab is as wide as the block; a longer title draws outside it.
      if (block.kind !== "actor" && (block.title?.length ?? 0) > 24) {
        fail(`${at}: title "${block.title}" is longer than 24 characters and will overflow its tab`);
      }
      if (
        !Number.isInteger(block.col) ||
        block.col < 0 ||
        !Number.isInteger(block.row) ||
        block.row < 0
      ) {
        fail(`${at}: needs non-negative integer col and row`);
      }
      if (block.icon && !ICONS.has(block.icon)) fail(`${at}: unknown icon ${block.icon}`);
      if (block.kind === "actor" && !block.icon) fail(`${at}: an actor block needs an icon`);
      if (block.cosaiComponent && !ctx.mapTargets.has(block.cosaiComponent)) {
        fail(`${at}: unknown component or actor ${block.cosaiComponent}`);
      }
      const itemIds = new Set<string>();
      for (const item of block.items ?? []) {
        if (itemIds.has(item.id)) fail(`${at}: duplicate item ${item.id}`);
        itemIds.add(item.id);
        if (!item.label?.trim()) fail(`${at} item ${item.id}: needs a label`);
        if (!ICONS.has(item.icon)) fail(`${at} item ${item.id}: unknown icon ${item.icon}`);
        if (item.cosaiComponent && !ctx.mapTargets.has(item.cosaiComponent)) {
          fail(`${at} item ${item.id}: unknown component or actor ${item.cosaiComponent}`);
        }
      }
    }
    // No two blocks may claim the same grid cell — overlap is a wrong drawing, not a layout bug.
    // Scoped per container, because a nested block's col/row address its parent's local grid.
    const cells = new Map<string, string>();
    for (const block of arch.blocks ?? []) {
      for (let r = block.row; r < block.row + (block.rowSpan ?? 1); r++) {
        const key = `${block.parent ?? ""}|${block.col},${r}`;
        const holder = cells.get(key);
        if (holder) fail(`${where}: blocks ${holder} and ${block.id} both occupy grid cell ${key.split("|")[1]}${block.parent ? ` inside ${block.parent}` : ""}`);
        cells.set(key, block.id);
      }
    }

    // --- Edges ---------------------------------------------------------------
    const edgeKeys = new Set<string>();
    const bidir = new Set<string>();
    for (const edge of arch.edges ?? []) {
      const key = `${edge.from}->${edge.to}`;
      const at = `${where} edge ${key}`;
      if (edgeKeys.has(key)) fail(`${at}: duplicate edge`);
      edgeKeys.add(key);
      // Reverse is legal on a bidirectional edge, and on an outbound one as the reply it carries.
      if (edge.bidir || edge.outbound) bidir.add(key);
      if (edge.bidir && edge.outbound) fail(`${at}: bidir and outbound are exclusive — outbound means only ${edge.from} opens it`);
      if (edge.from === edge.to) fail(`${at}: loops back on itself`);
      if (!blockIds.has(edge.from)) fail(`${at}: unknown source block ${edge.from}`);
      if (!blockIds.has(edge.to)) fail(`${at}: unknown target block ${edge.to}`);
      if (!PATH_CLASSES.has(edge.path)) {
        fail(`${at}: path must be one of ${[...PATH_CLASSES].join(", ")}`);
      }
      if (edge.route && !["hv", "vh", "hvh", "vhv", "under", "over"].includes(edge.route)) {
        fail(`${at}: route must be "hv", "vh", "hvh", "vhv", "under" or "over"`);
      }
    }

    // --- Boundary-drawing wording (optional, src/components/drawing) -----------
    // A block's one-liner, a zone's gloss and an edge's crossing are authored here so the
    // drawing's words live with the pattern, not in the renderer.
    for (const block of arch.blocks ?? []) {
      if (block.cell !== undefined) {
        const { col, row, rowSpan } = block.cell;
        const whole = (v: unknown) => Number.isInteger(v) && (v as number) >= 0;
        if (!whole(col) || !whole(row) || (rowSpan !== undefined && (!whole(rowSpan) || rowSpan < 1)))
          fail(`${where} block ${block.id}: cell needs whole-number col and row (and rowSpan of at least 1)`);
      }
      if (block.summary !== undefined && (typeof block.summary !== "string" || !block.summary.trim() || block.summary.length > 140))
        fail(`${where} block ${block.id}: summary must be one short line (at most 140 characters)`);
    }
    for (const zone of arch.zones ?? []) {
      if (zone.gloss !== undefined && (typeof zone.gloss !== "string" || !zone.gloss.trim() || zone.gloss.length > 40))
        fail(`${where} zone ${zone.id}: gloss must be a few words (at most 40 characters)`);
    }
    for (const edge of arch.edges ?? []) {
      if (edge.crossing === undefined) continue;
      const at = `${where} edge ${edge.from}->${edge.to}`;
      if (!CROSSING_KINDS.includes(edge.crossing.kind)) fail(`${at}: crossing.kind must be one of ${CROSSING_KINDS.join(", ")}`);
      if (typeof edge.crossing.via !== "string" || !edge.crossing.via.trim()) fail(`${at}: crossing needs a via line`);
      // A person or caller stands outside whatever zone its block names, so its flows cross.
      const ownerOfZone = new Map((arch.zones ?? []).map((z) => [z.id, z.owner as string]));
      const standOfBlock = new Map((arch.blocks ?? []).map((b) => [b.id, standIn(b, ownerOfZone)]));
      if (standOfBlock.get(edge.from) === standOfBlock.get(edge.to)) fail(`${at}: crossing is authored on an edge that stays inside one zone`);
    }

    // --- Pins ----------------------------------------------------------------
    // A pin may name a bidirectional or outbound edge from either end; it is stored under the authored
    // direction, because every renderer looks edges up by that key and would drop the pin.
    const resolvePin = (at: string, ref: string): string => {
      if (blockIds.has(ref) || edgeKeys.has(ref)) return ref;
      const [a, b] = (ref ?? "").split("->");
      if (a && b && bidir.has(`${b}->${a}`)) return `${b}->${a}`;
      fail(`${at}: "${ref}" is neither a block id nor an edge "from->to"`);
      return ref;
    };
    const risks: string[] = [];
    for (const pin of arch.pins?.risks ?? []) {
      const at = `${where} risk pin ${pin.risk} @ ${pin.at}`;
      if (!ctx.riskIds.has(pin.risk)) fail(`${at}: unknown risk`);
      pin.at = resolvePin(at, pin.at);
      if (!risks.includes(pin.risk)) risks.push(pin.risk);
    }
    const mitigations: string[] = [];
    for (const pin of arch.pins?.mitigations ?? []) {
      const at = `${where} mitigation pin ${pin.mitigation} @ ${pin.at}`;
      // The row a reader acts on: one plain instruction and why, not the architect's note.
      for (const [field, max] of [["do", 260], ["why", 220]] as const) {
        const text = pin[field]?.trim();
        if (!text) fail(`${at}: needs a "${field}" line — ${field === "do" ? "what to put in place here, starting with a verb" : "what goes wrong without it"}, in plain words`);
        else {
          if (text.length > max) fail(`${at}: "${field}" is ${text.length} characters; keep it to ${max}`);
          if (!/^[A-Z]/.test(text) || !/[.?]$/.test(text)) fail(`${at}: "${field}" must be a sentence: capital first, full stop last`);
          if (/[—–]/.test(text)) fail(`${at}: "${field}" uses a dash; write two plain sentences or use a comma`);
        }
      }
      // How, on any product: numbered steps a person can follow before choosing a platform.
      if (pin.how !== undefined) {
        if (!Array.isArray(pin.how) || pin.how.length < 3 || pin.how.length > 8) fail(`${at}: "how" is a list of 3 to 8 steps`);
        else
          pin.how.forEach((step, i) => {
            const text = typeof step === "string" ? step.trim() : "";
            if (!text) fail(`${at}: how step ${i + 1} is empty`);
            else {
              if (text.length > 240) fail(`${at}: how step ${i + 1} is ${text.length} characters; keep it to 240`);
              if (!/^[A-Z]/.test(text) || !/[.?]$/.test(text)) fail(`${at}: how step ${i + 1} must be a sentence: capital first, full stop last`);
              if (/[—–]/.test(text)) fail(`${at}: how step ${i + 1} uses a dash; write two plain sentences or use a comma`);
            }
          });
      }
      const mitigation = mitigationById.get(pin.mitigation);
      if (!mitigation) fail(`${at}: unknown mitigation`);
      else if (mitigation.surfaces?.[arch.surface]?.applies === false) {
        fail(
          `${at}: mitigation does not apply on ${arch.surface} per mitigations.yaml — ` +
            "fix one of the two, they cannot both be right",
        );
      }
      pin.at = resolvePin(at, pin.at);
      // Who puts an arrow's control in place, where the rule (the destination when it is a control
      // point, else the source; types.ts defaultEnforcedAt) would name the wrong box.
      if (pin.enforcedAt !== undefined) {
        const file = `architectures/${ctx.fileById?.get(arch.id) ?? `${arch.id}.yaml`} pin ${pin.mitigation} @ ${pin.at}`;
        if (typeof pin.enforcedAt !== "string" || !pin.enforcedAt.trim()) fail(`${file}: enforcedAt is the id of the box that puts the control in place`);
        else if (!pin.at.includes("->")) fail(`${file}: enforcedAt is for a pin on an arrow; a pin on a box is enforced there`);
        else if (!blockIds.has(pin.enforcedAt)) fail(`${file}: enforcedAt "${pin.enforcedAt}" is not a box of this pattern`);
        else if (pin.enforcedAt === defaultEnforcedAt(pin.at)) fail(`${file}: enforcedAt "${pin.enforcedAt}" is the box the rule already gives; leave it out`);
      }
      if (!mitigations.includes(pin.mitigation)) mitigations.push(pin.mitigation);
    }
    if (!risks.length) fail(`${where}: needs at least one pinned risk`);
    if (!mitigations.length) fail(`${where}: needs at least one pinned mitigation`);
    // Every cluster reads in number order: chips by the number they are drawn with (first
    // appearance), tags by their risk code. A stable sort keeps the numbering itself unchanged.
    arch.pins.mitigations.sort((x, y) => mitigations.indexOf(x.mitigation) - mitigations.indexOf(y.mitigation));
    arch.pins.risks.sort((x, y) => (ctx.riskOrder.get(x.risk) ?? 0) - (ctx.riskOrder.get(y.risk) ?? 0));

    // --- Walks: one walkthrough, plus the adversarial scenarios ---------------
    // Same shape, validated the same way. The walkthrough is what the canvas numbers at rest;
    // a scenario re-numbers it. Every architecture needs the walkthrough, because a drawing
    // that cannot say how the thing is meant to work is not finished.
    const walks: { at: string; walk: { steps?: { follow: string; label?: string }[] } }[] = [
      ...(arch.walkthrough ? [{ at: `${where} walkthrough`, walk: arch.walkthrough }] : []),
      ...(arch.scenarios ?? []).map((s) => ({ at: `${where} scenario "${s.title}"`, walk: s })),
    ];
    if (!arch.walkthrough) fail(`${where}: needs a walkthrough — the idealised main use`);
    if (arch.walkthrough && !arch.walkthrough.moves?.trim())
      fail(`${where} walkthrough: needs a "moves" line saying what the architecture is for`);
    // The sequence diagram labels every arrow with the edge's label, so an edge without one
    // draws an unlabelled arrow there.
    for (const e of arch.edges) {
      if (!e.label?.trim()) fail(`${where}: edge ${e.from}->${e.to} needs a label — every sequence arrow shows one`);
    }
    // A walk is one connected sequence. Every step after the first has to touch a block the
    // walk has already reached — as the next hop, or as a second input converging on a block
    // already on the path. A block nested in a container counts as reached when the container
    // is. Without this, a scenario could name three edges in three corners of the drawing and
    // call it a data flow; the third-party coding agent's "poisoned document" walk did.
    const parentOf = new Map(arch.blocks.map((b) => [b.id, b.parent]));
    const lineage = (id: string) => {
      const out = [id];
      for (let p = parentOf.get(id); p; p = parentOf.get(p)) out.push(p);
      return out;
    };
    for (const { at, walk } of walks) {
      if (!walk.steps?.length) fail(`${at}: has no steps`);
      const reached = new Set<string>();
      (walk.steps ?? []).forEach((step, i) => {
        const [a, b] = (step.follow ?? "").split("->");
        if (!edgeKeys.has(step.follow) && !(a && b && bidir.has(`${b}->${a}`))) {
          fail(`${at}: step "${step.follow}" follows no edge (reverse needs bidir: true or outbound: true)`);
        }
        // A step label sits on a sequence arrow between two lifelines; past ~40 characters it
        // collides with its neighbours.
        if (step.label !== undefined && (!step.label.trim() || step.label.length > 44)) {
          fail(`${at}: step ${i + 1} label must be 1–44 characters ("${step.label}")`);
        }
        if (!a || !b) return;
        const ends = [...lineage(a), ...lineage(b)];
        if (i > 0 && !ends.some((id) => reached.has(id))) {
          fail(
            `${at}: step ${i + 1} "${step.follow}" touches nothing the walk has reached — ` +
              "a sequence data flow has to be one connected path",
          );
        }
        for (const id of ends) reached.add(id);
      });
    }

    // Items may claim the mitigations they implement; the claim must match a real pin.
    for (const b of arch.blocks) {
      for (const id of b.mitigations ?? []) {
        if (!mitigationById.has(id)) fail(`${where}: block ${b.id} claims unknown mitigation ${id}`);
        else if (!mitigations.includes(id))
          fail(`${where}: block ${b.id} claims mitigation ${id}, which is not pinned on this architecture`);
      }
      for (const it of b.items ?? []) {
        for (const id of it.mitigations ?? []) {
          if (!mitigationById.has(id))
            fail(`${where}: item ${b.id}.${it.id} claims unknown mitigation ${id}`);
          else if (!mitigations.includes(id))
            fail(
              `${where}: item ${b.id}.${it.id} claims mitigation ${id}, which is not pinned on this architecture`,
            );
        }
      }
    }

    // --- Zones and flows (data/ONTOLOGY.md §4a, §4b) --------------------------
    const zoneIds = new Set((arch.zones ?? []).map((z) => z.id));
    const zoneOwner = new Map((arch.zones ?? []).map((z) => [z.id, z.owner]));
    if (arch.zones?.length) {
      if (zoneIds.size !== arch.zones.length) fail(`${where}: duplicate zone id`);
      // Band titles are a closed set keyed by owner: a band means the same thing on every
      // drawing, or cross-architecture comparison is worthless. Architecture-specific detail
      // belongs in the zone note.
      for (const z of arch.zones) {
        const canon = ZONE_TITLES[z.owner];
        if (!canon) continue;
        if (!z.title) z.title = canon;
        else if (z.title !== canon)
          fail(
            `${where}: zone ${z.id} is titled "${z.title}" — the standard title for owner ${z.owner} is "${canon}" (put the architecture-specific detail in the zone note)`,
          );
      }
      for (const b of arch.blocks) {
        if (!b.zone) fail(`${where}: block ${b.id} has no zone (this architecture declares zones)`);
        else if (!zoneIds.has(b.zone)) fail(`${where}: block ${b.id} has unknown zone ${b.zone}`);
      }
      // Band geometry. The renderer derives each band's rect from the min..max column of its
      // members, so a band whose columns are not contiguous stretches across the drawing and
      // swallows its neighbours. Bands must also appear left-to-right in owner order, because
      // that ordering is what makes a crossing read as a horizontal move.
      const BAND_ORDER = ["user", "endpoint", "cloud", "vendor", "external"];
      const spanByOwner = new Map<string, { lo: number; hi: number }>();
      for (const b of arch.blocks) {
        if (b.parent) continue; // nested blocks sit on a local grid, not the band grid
        const owner = zoneOwner.get(b.zone ?? "");
        if (!owner || owner === "governance") continue;
        const s = spanByOwner.get(owner) ?? { lo: b.col, hi: b.col };
        spanByOwner.set(owner, { lo: Math.min(s.lo, b.col), hi: Math.max(s.hi, b.col) });
      }
      const spans = BAND_ORDER.filter((o) => spanByOwner.has(o)).map(
        (o) => [o, spanByOwner.get(o)!] as const,
      );
      // Overlap is a rendering defect and always fails. Left-to-right band ORDER is a strong
      // convention rather than a law: an ingest-shaped architecture (a training pipeline) has
      // its outside world on the left because that is where the material comes from, and
      // forcing external to the right would make the drawing lie about direction.
      for (let i = 0; i < spans.length; i++) {
        for (let j = i + 1; j < spans.length; j++) {
          const [aOwner, a] = spans[i];
          const [bOwner, b] = spans[j];
          const overlaps = a.lo <= b.hi && b.lo <= a.hi;
          if (overlaps)
            fail(
              `${where}: the ${aOwner} band spans columns ${a.lo}-${a.hi} and the ${bOwner} band spans ${b.lo}-${b.hi} — they overlap, so the bands will draw on top of each other. Give each band its own contiguous run of columns.`,
            );
        }
      }

      // The crossing rule used to live here and has been removed (2026-08-30). It required
      // every edge in or out of a band we operate to terminate at a component marked
      // `crossing: true`. The intent — that traffic crossing our boundary meets a control we
      // run — is sound, but the rule encoded an assumption that is false: that traffic flows
      // through a logical *sequence* of bands. It does not. A managed endpoint reaches our
      // cloud, a vendor, or an uncontracted third party directly, and a vendor reaches back.
      //
      // Worse, it was a hard failure, so an honest drawing with no crossing could only be made
      // to build by inventing one. That produced four fabricated components across four
      // architectures. A rule that makes a drawing dishonest to satisfy itself is a broken rule.
      //
      // What survives is the observation, reported and never blocking: an edge leaving a band
      // we operate without passing through a component that carries an inline mitigation pin.
      const ownerOf = new Map(arch.blocks.map((b) => [b.id, zoneOwner.get(b.zone ?? "")]));
      const byId = new Map(arch.blocks.map((b) => [b.id, b]));
      const OURS = new Set(["endpoint", "cloud"]);
      const inlinePinned = new Set(
        (arch.pins?.mitigations ?? [])
          .filter((p) => INLINE_MITIGATIONS.has(p.mitigation))
          .flatMap((p) => p.at.split("->")),
      );
      for (const e of arch.edges) {
        const from = ownerOf.get(e.from);
        const to = ownerOf.get(e.to);
        if (!from || !to || from === to) continue;
        if (from === "governance" || to === "governance") continue;
        if (!OURS.has(from) && !OURS.has(to)) continue;
        if (from === "user" || to === "user") continue;
        if (inlinePinned.has(e.from) || inlinePinned.has(e.to)) continue;
        // A control pinned on a boundary that encloses an end (a sandbox round the tools) holds at the crossing.
        const enclosed = (id: string) => {
          for (let p = byId.get(byId.get(id)?.parent ?? ""); p; p = byId.get(p.parent ?? "")) if (p.kind === "boundary" && inlinePinned.has(p.id)) return true;
          return false;
        };
        if (enclosed(e.from) || enclosed(e.to)) continue;
        uncontrolledCrossings.push(
          `${where}: ${e.from}->${e.to} leaves the ${from} band for ${to} without an inline control pinned at either end`,
        );
      }

      // Nothing outside an agreement reaches back in. Between a band we operate and the
      // external band, an edge is a call our side opens (`outbound`, one arrowhead, the reply
      // riding it) or a one-way pull of content into a mirror or store. Two-way would draw the
      // outsider connecting into our systems; a party we let do that holds an agreement and
      // belongs in the vendor band.
      const parentOf = new Map(arch.blocks.map((b) => [b.id, b.parent]));
      const bandOf = (id: string) => {
        let b: string | undefined = id;
        while (b && !ownerOf.get(b)) b = parentOf.get(b);
        return b ? ownerOf.get(b) : undefined;
      };
      for (const e of arch.edges) {
        const ends = [bandOf(e.from), bandOf(e.to)];
        if (!ends.includes("external") || !ends.some((o) => OURS.has(o ?? ""))) continue;
        if (e.bidir)
          fail(`${where}: ${e.from}->${e.to} is two-way between our band and the external band — draw it outbound from our side, or move a party we hold an agreement with to the vendor band`);
        if (e.outbound && ends[0] === "external")
          fail(`${where}: ${e.from}->${e.to} is outbound from the external band — an outbound edge starts on our side`);
      }

      // No reference design connects to a tool surface outside any agreement. A tool or service
      // the enterprise connects to holds an agreement and sits in the vendor band; the external
      // band keeps what we only read or pull: the open web, public source control, and public
      // package, model and training sources.
      for (const b of arch.blocks) {
        if (bandOf(b.id) === "external" && (b.title === "Tool services" || b.title === "Downstream services"))
          fail(`${where}: ${b.title} (${b.id}) sits in the external band — a service we connect to holds an agreement and belongs in the vendor band; the external band keeps the open web, public source control and public sources`);
      }
    }
    // A risk nobody walks past is the defect worth catching. The blunt version of this rule
    // demanded that every drawn edge belong to some named route, which is what `flows:` existed
    // to satisfy — and satisfying it meant naming routes nobody wanted to read. An ordinary
    // arrow with a note, a chip and a tag is perfectly legible unvisited. An arrow carrying a
    // risk is different: the tag says *that* something can go wrong there, and only a walk says
    // how it plays out. The low-code builder's connector path was the case that proved it.
    const canonical = (ref: string) => {
      if (edgeKeys.has(ref)) return ref;
      const [a, b] = ref.split("->");
      return bidir.has(`${b}->${a}`) ? `${b}->${a}` : undefined;
    };
    const walked = new Set(
      walks.flatMap(({ walk }) => (walk.steps ?? []).map((st) => canonical(st.follow)!)),
    );
    for (const pin of arch.pins.risks) {
      if (!pin.at.includes("->")) continue;
      const key = canonical(pin.at);
      if (key && !walked.has(key))
        fail(
          `${where}: risk ${pin.risk} is pinned on ${pin.at}, which no walk visits — add the ` +
            "step to the walkthrough or a scenario, or move the pin to a block",
        );
    }

    return { ...arch, risks, mitigations } satisfies Archetype;
  });

  // The catalogue is being rebuilt flow-style one architecture at a time (the zone-style set is
  // archived), so an empty surface is reported rather than failed while the pilots settle.
  const emptySurfaces = ctx.surfaces.filter((s) => !bySurface.get(s.id)).map((s) => s.id);

  const anchored = new Set(
    out
      .flatMap((a) => [
        ...a.blocks.map((b) => b.cosaiComponent),
        ...a.blocks.flatMap((b) => (b.items ?? []).map((i) => i.cosaiComponent)),
      ])
      .filter(Boolean),
  );
  const pinCount = out.reduce((s, a) => s + a.pins.risks.length + a.pins.mitigations.length, 0);
  console.log(
    `architectures: ${out.length} flow-style architectures, ${pinCount} pins, ` +
      `${anchored.size} risk-map components anchored` +
      (emptySurfaces.length ? ` — no architecture yet for: ${emptySurfaces.join(", ")}` : ""),
  );
  checkVocabulary(out);
  return out;
}

/**
 * Vocabulary conformance (data/ONTOLOGY.md via data/reference/vocabulary.yaml), reported as
 * warnings rather than failures while the catalogue is remediated: canonical item labels
 * must carry the canonical icon, canonical block titles the canonical kind, and inline
 * mitigations need an embodying component or a deviation recording the absorption.
 */
/**
 * Canonical band titles, the components that may terminate a band crossing, the control
 * labels that may never be items, the named item packs a block can reference by name, and the
 * retirement redirects that point an author at the surviving name for a concept.
 */
/** Band crossings with no inline control pinned at either end. Observation, never a failure. */
const uncontrolledCrossings: string[] = [];

const {
  ZONE_TITLES,
  CONTROL_ITEM_LABELS,
  CONTROL_BLOCK_TITLES,
  INLINE_MITIGATIONS,
  ITEM_PACKS,
  DEPRECATED_TITLES,
  KNOWN_LABELS,
} =
  (() => {
    try {
      const v = parseYaml(
        readFileSync(join(ROOT, "data", "reference", "vocabulary.yaml"), "utf8"),
      ) as {
        zones?: Record<string, { title: string }>;
        components?: {
          title: string;
          crossing?: boolean;
          deprecated?: string;
          pack?: string;
          items?: { label: string; icon: string }[];
        }[];
        controlItemLabels?: string[];
        controlBlockTitles?: string[];
        mitigationEnforcement?: { inline?: Record<string, string[]> };
        itemPacks?: Record<string, { items?: { label: string; icon: string }[] }>;
      };
      const packs = new Map(
        Object.entries(v.itemPacks ?? {}).map(([k, p]) => [k, p.items ?? []]),
      );
      // Every label the vocabulary knows about, from both component item lists and packs —
      // the basis of the "reuse before you create" check.
      const labels = new Set<string>();
      for (const c of v.components ?? []) for (const it of c.items ?? []) labels.add(it.label);
      for (const items of packs.values()) for (const it of items) labels.add(it.label);
      return {
        ZONE_TITLES: Object.fromEntries(
          Object.entries(v.zones ?? {}).map(([k, z]) => [k, z.title]),
        ) as Record<string, string>,
        CONTROL_ITEM_LABELS: new Set(v.controlItemLabels ?? []),
        CONTROL_BLOCK_TITLES: new Set(v.controlBlockTitles ?? []),
        INLINE_MITIGATIONS: new Set(Object.keys(v.mitigationEnforcement?.inline ?? {})),
        ITEM_PACKS: packs,
        DEPRECATED_TITLES: new Map(
          (v.components ?? [])
            .filter((c) => c.deprecated)
            .map((c) => [c.title, c.deprecated as string]),
        ),
        KNOWN_LABELS: labels,
      };
    } catch {
      return {
        ZONE_TITLES: {} as Record<string, string>,
        CONTROL_ITEM_LABELS: new Set<string>(),
        CONTROL_BLOCK_TITLES: new Set<string>(),
        INLINE_MITIGATIONS: new Set<string>(),
        ITEM_PACKS: new Map<string, { label: string; icon: string }[]>(),
        DEPRECATED_TITLES: new Map<string, string>(),
        KNOWN_LABELS: new Set<string>(),
      };
    }
  })();

/** Turn `id` into a stable item id when a pack supplies the label. */
const packItemId = (label: string) =>
  label
    .replace(/[^A-Za-z0-9 ]/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .map((w, i) => (i === 0 ? w.toLowerCase() : w[0].toUpperCase() + w.slice(1).toLowerCase()))
    .join("");

type PatternLeg = {
  from: string;
  to: string;
  fromBand?: string;
  toBand?: string;
  path?: string;
  bidir?: boolean;
  outbound?: boolean;
  route?: string;
  label?: string;
  /** Other registered names for the same leg, for a drawing whose subject the standard label leaves out. */
  labelVariants?: string[];
};
type PatternSpec = {
  requires?: string[];
  requiresItem?: string;
  legs?: PatternLeg[];
  viaVendor?: PatternLeg[];
};

/**
 * Pattern conformance (ONTOLOGY.md rule 9, mechanised). A shared pattern is drawn identically
 * everywhere it appears — so if an architecture has all the blocks a registered pattern
 * requires, it must draw that pattern's legs with the registered path class, direction,
 * routing and label. This is what catches the failure the rule was written for: one drawing
 * reaching Enterprise data straight from the gateway while its sibling goes through Tool
 * services.
 */
function checkPatterns(
  arch: Archetype,
  patterns: Record<string, PatternSpec>,
): string[] {
  if (!arch.zones?.length) return []; // patterns are expressed in band terms
  const out: string[] = [];
  const ownerOfZone = new Map(arch.zones.map((z) => [z.id, z.owner]));
  const bandOf = (b: (typeof arch.blocks)[number]) => ownerOfZone.get(b.zone ?? "") ?? "";
  const edge = new Map(arch.edges.map((e) => [`${e.from}->${e.to}`, e]));

  // Candidate block ids for one side of a leg: "actor" means any actor block; otherwise
  // match on canonical title, narrowed by band where the leg names one.
  const idsFor = (title: string, band?: string) =>
    arch.blocks
      .filter((b) => (title === "actor" ? b.kind === "actor" : b.title === title))
      .filter((b) => !band || bandOf(b) === band)
      .map((b) => b.id);

  for (const [name, spec] of Object.entries(patterns)) {
    const requires = spec.requires ?? [];
    if (!requires.length || !spec.legs?.length) continue;
    // The pattern applies only if every block it needs is on this drawing — resolved WITH the
    // legs' band qualifiers, because "Tool services" exists in three bands and a pattern about
    // the endpoint one says nothing about a drawing that has only the cloud one.
    const resolvable = spec.legs.every(
      (leg) => idsFor(leg.from, leg.fromBand).length > 0 && idsFor(leg.to, leg.toBand).length > 0,
    );
    if (!resolvable || !requires.every((t) => idsFor(t).length > 0)) continue;
    // Some patterns are about a capacity rather than a shape, and a title alone cannot tell
    // you whether the drawing has it. `requiresItem` names the item that proves it does.
    if (
      spec.requiresItem &&
      !arch.blocks.some((b) => (b.items ?? []).some((i) => i.label === spec.requiresItem))
    )
      continue;

    // patternModelPath has a registered vendor-interposed variant; satisfying either is
    // conformance, so try the variant first and only report if neither shape is drawn.
    const shapes = spec.viaVendor ? [spec.legs, spec.viaVendor] : [spec.legs];
    const misses = shapes.map((legs) =>
      legs.flatMap((leg) => {
        const froms = idsFor(leg.from, leg.fromBand);
        const tos = idsFor(leg.to, leg.toBand);
        const found = froms
          .flatMap((f) => tos.map((t) => edge.get(`${f}->${t}`) ?? edge.get(`${t}->${f}`)))
          .find(Boolean);
        if (!found)
          return [
            `${arch.id}: ${name} requires an edge ${leg.from}${leg.fromBand ? `[${leg.fromBand}]` : ""} -> ${leg.to}${leg.toBand ? `[${leg.toBand}]` : ""}, which is not drawn`,
          ];
        const drift: string[] = [];
        // Path class, direction and label are what the pattern means. `route` is a layout hint
        // for collision avoidance — two drawings can legitimately need different routing for
        // the same chain, so enforcing it would set the registry against the collision checker.
        if (leg.path && found.path !== leg.path) drift.push(`path ${found.path} (pattern says ${leg.path})`);
        if (leg.bidir && !found.bidir) drift.push("not bidirectional (pattern is)");
        if (leg.outbound && !found.outbound) drift.push("not outbound (pattern is)");
        // A registered variant of the label is the same leg under a name one drawing needs.
        if (leg.label && found.label !== leg.label && !(leg.labelVariants ?? []).includes(found.label ?? ""))
          drift.push(`label "${found.label ?? ""}" (pattern says "${leg.label}")`);
        return drift.length
          ? [`${arch.id}: ${name} leg ${found.from}->${found.to} diverges — ${drift.join("; ")}`]
          : [];
      }),
    );
    if (misses.some((m) => m.length === 0)) continue; // one registered shape is fully drawn
    out.push(...misses.reduce((a, b) => (a.length <= b.length ? a : b)));
  }
  return out;
}

function checkVocabulary(archs: Archetype[]) {
  let vocab: {
    components?: {
      title: string;
      kind?: string;
      deprecated?: string;
      items?: { label: string; icon: string }[];
    }[];
    itemPacks?: Record<string, { items?: { label: string; icon: string }[] }>;
    patterns?: Record<string, PatternSpec>;
    mitigationEnforcement?: { inline?: Record<string, string[]> };
    governanceGroups?: Record<string, string[]>;
  };
  try {
    vocab = parseYaml(
      readFileSync(join(ROOT, "data", "reference", "vocabulary.yaml"), "utf8"),
    ) as typeof vocab;
  } catch {
    return; // no vocabulary file, nothing to check
  }
  const warnings: string[] = [];
  const controlBlocks: string[] = [];
  const byTitle = new Map((vocab.components ?? []).map((c) => [c.title, c]));
  const iconByLabel = new Map<string, string>();
  for (const c of vocab.components ?? [])
    for (const it of c.items ?? []) if (!iconByLabel.has(it.label)) iconByLabel.set(it.label, it.icon);
  for (const p of Object.values(vocab.itemPacks ?? {}))
    for (const it of p.items ?? []) if (!iconByLabel.has(it.label)) iconByLabel.set(it.label, it.icon);

  // The vocabulary must not contradict itself: a label it denies as a control cannot also
  // appear in its own item packs. This file licensed the exact violation it reported for
  // months, so the contradiction is a hard failure rather than a warning.
  for (const c of vocab.components ?? [])
    for (const it of c.items ?? [])
      if (CONTROL_ITEM_LABELS.has(it.label))
        fail(
          `vocabulary: component "${c.title}" lists "${it.label}" as an item, but controlItemLabels denies it — ` +
            "the denylist and the item packs cannot both be right",
        );
  for (const [name, p] of Object.entries(vocab.itemPacks ?? {}))
    for (const it of p.items ?? [])
      if (CONTROL_ITEM_LABELS.has(it.label))
        fail(`vocabulary: itemPack "${name}" lists denied control label "${it.label}"`);

  for (const arch of archs) {
    for (const block of arch.blocks) {
      const canon = byTitle.get(block.title);
      if (!canon && block.kind !== "actor")
        warnings.push(
          `${arch.id}: block "${block.title}" is not in the vocabulary — reuse a canonical component or add it to data/reference/vocabulary.yaml`,
        );
      // Retired names carry their replacement, so the message says what to do rather than
      // only what is wrong — this is the "reuse before you create" rule, mechanised.
      if (canon?.deprecated)
        warnings.push(
          `${arch.id}: block "${block.title}" is retired — use "${canon.deprecated}" instead (data/reference/vocabulary.yaml)`,
        );
      // A block title naming a control rather than a thing. The distinction that matters is
      // provenance, not wording: "AI gateway" is a tier somebody runs (LiteLLM), so it stays;
      // "Egress control" is the name of a mitigation in our own catalogue and was only ever
      // drawn because a rule demanded a component. If you cannot name the product class, it is
      // a pin. Report-only while the catalogue is rebuilt; an error in Wave F.
      if (CONTROL_BLOCK_TITLES.has(block.title))
        controlBlocks.push(
          `${arch.id}: block "${block.title}" names a control, not a thing we run — a control belongs as a numbered pin where it is enforced and a call-out in the governance band. If a real tier sits here, name the tier.`,
        );
      // A block nested inside a provider-kind block is operated by that provider: the
      // container's operator is the child's (ONTOLOGY.md, the fused-runtime exception,
      // 2026-09-09), so a canonical service-kind component drawn provider-kind there is not
      // a vocabulary drift, it is what containment means.
      const insideProvider = (() => {
        for (let pid = block.parent; pid; ) {
          const pb = arch.blocks.find((b) => b.id === pid);
          if (!pb) return false;
          if (pb.kind === "provider") return true;
          pid = pb.parent;
        }
        return false;
      })();
      if (canon?.kind && block.kind !== canon.kind && block.kind !== "actor" && !(block.kind === "provider" && insideProvider))
        warnings.push(`${arch.id}: block "${block.title}" is kind ${block.kind}, vocabulary says ${canon.kind}`);
      for (const item of block.items ?? []) {
        if (CONTROL_ITEM_LABELS.has(item.label))
          warnings.push(
            `${arch.id}: item "${block.title}.${item.label}" names a control — controls belong as numbered pins where they are enforced, and as call-outs in the security and governance band, not as items inside the component they govern`,
          );
        else if (!KNOWN_LABELS.has(item.label))
          warnings.push(
            `${arch.id}: item "${block.title}.${item.label}" is a new label — reuse an existing one if it means the same thing, or register it in data/reference/vocabulary.yaml in this change`,
          );
        const icon = iconByLabel.get(item.label);
        if (icon && item.icon !== icon)
          warnings.push(`${arch.id}: item "${item.label}" uses icon ${item.icon}, vocabulary says ${icon}`);
      }
    }
    warnings.push(...checkPatterns(arch, vocab.patterns ?? {}));
    const inline = vocab.mitigationEnforcement?.inline ?? {};
    const names = new Set<string>();
    for (const b of arch.blocks) {
      names.add(b.title);
      for (const i of b.items ?? []) names.add(i.label);
    }
    // An absorption is recorded per control: the deviation has to name the control id it absorbs.
    const deviationTexts = (arch.deviations ?? []).map((d) => `${d.subject} ${d.reason}`);
    // Zone 2 of the three-zone rule (ONTOLOGY.md §3): pins anchored on or toward a
    // provider-kind block are customer configuration of a vendor surface — the inline
    // embodiment rule applies only to customer-owned components.
    const providerBlocks = new Set(arch.blocks.filter((b) => b.kind === "provider").map((b) => b.id));
    for (const pin of arch.pins.mitigations) {
      const embodiments = inline[pin.mitigation];
      if (!embodiments) continue;
      if (pin.at.split("->").some((ref) => providerBlocks.has(ref))) continue;
      const embodied = embodiments.some((e) => names.has(e));
      const absorbed = deviationTexts.some((t) => t.includes(pin.mitigation));
      if (!embodied && !absorbed)
        warnings.push(
          `${arch.id}: inline mitigation ${pin.mitigation} pinned at ${pin.at} with no embodying component (${embodiments.join(", ")}) and no recorded absorption`,
        );
    }
    // One governance group per control: cited under its own group's call-out wherever
    // that block is drawn, and never under another.
    const groupOf = new Map(Object.entries(vocab.governanceGroups ?? {}).flatMap(([g, ids]) => ids.map((id) => [id, g] as const)));
    const gov = new Map(arch.blocks.filter((b) => b.kind === "governance").map((b) => [b.id, b.mitigations ?? []]));
    for (const [block, ids] of gov)
      for (const id of ids) {
        const g = groupOf.get(id);
        if (g && g !== block) warnings.push(`${arch.id}: ${id} is cited under ${block}; its governance group is ${g}`);
      }
    for (const id of new Set(arch.pins.mitigations.map((p) => p.mitigation))) {
      const g = groupOf.get(id);
      if (g && gov.has(g) && !gov.get(g)!.includes(id)) warnings.push(`${arch.id}: ${id} is pinned but not cited under ${g}`);
    }
  }
  // The census. Name sprawl is the thing the registry exists to reverse, so every build
  // prints it: reuse before you create means these numbers only ever go down.
  const titles = new Map<string, number>();
  const labels = new Map<string, number>();
  for (const arch of archs) {
    for (const b of arch.blocks) {
      titles.set(b.title, (titles.get(b.title) ?? 0) + 1);
      for (const it of b.items ?? []) labels.set(it.label, (labels.get(it.label) ?? 0) + 1);
    }
  }
  const once = (m: Map<string, number>) => [...m.values()].filter((n) => n === 1).length;
  const zoned = archs.filter((a) => a.zones?.length).length;
  // The provenance test, an error since the rebuild took the backlog from six to zero. A
  // component is a tier somebody runs; a name that only describes a check is a control, and a
  // control belongs on the drawing as a pin and in the governance band as a call-out.
  if (controlBlocks.length) {
    for (const w of controlBlocks) console.log(`  ~ ${w}`);
    fail(`${controlBlocks.length} control(s) drawn as components — pin them instead`);
  }
  if (uncontrolledCrossings.length) {
    console.log(`band crossings with no inline control pinned: ${uncontrolledCrossings.length} (observation)`);
    for (const c of uncontrolledCrossings) console.log(`  ~ ${c}`);
  }
  console.log(
    `vocabulary census: ${titles.size} distinct block titles (${once(titles)} used once), ` +
      `${labels.size} distinct item labels (${once(labels)} used once), ` +
      `${zoned}/${archs.length} architectures on the zone grammar`,
  );
  // Conformance became a build failure on 2026-08-30, when the migration reached zero
  // warnings across all 13 architectures. The criterion recorded in docs/ONTOLOGY-AUDIT.md
  // was "the backlog is empty and one full authoring cycle has passed without a false
  // positive"; the first-party coding agent was that cycle, and the three false positives it
  // did surface were fixed in the checker rather than waived in the data.
  if (warnings.length) {
    for (const w of warnings) console.log(`  ~ ${w}`);
    fail(
      `vocabulary: ${warnings.length} conformance violation(s) — reuse a canonical name, ` +
        "register a new one in data/reference/vocabulary.yaml in this change, or record a deviation",
    );
  } else {
    console.log("vocabulary: conformant");
  }
}

/**
 * The controls-guidance layer: what an organisation enforces around each architecture, for
 * admins, architects and security teams. Same contract as everything else here — a dangling
 * id fails the build — plus the rule that encodes this layer's editorial discipline:
 *
 *   - Every guidance item cites at least one mitigation, and each must be pinned on its
 *     architecture. Guidance cannot recommend deploying something the drawing does not show;
 *     when it needs to, the fix is a pin, exactly as controlsForArchetype() treats controls.
 *
 * Tool references resolve against the AI tooling registry (checkTooling), which carries the
 * vendor-specific discipline itself.
 */
const GUIDANCE_MODES = new Set(["build", "use", "hybrid"]);
const GUIDANCE_STATUSES = new Set(["draft", "reviewed"]);

const checkLinks = (where: string, links: { title?: string; url?: string }[] | undefined) => {
  for (const link of links ?? []) {
    if (!link.title?.trim() || !link.url?.trim()) fail(`${where}: link needs a title and a url`);
  }
};

function checkGuidance(
  docs: { file: string; doc: Guidance }[],
  ctx: {
    archetypes: Archetype[];
    archetypeFileById: Map<string, string>;
    toolIds: Set<string>;
  },
): Guidance[] {
  const archetypeById = new Map(ctx.archetypes.map((a) => [a.id, a]));
  const toolIds = ctx.toolIds;

  const seenArchetypes = new Set<string>();
  for (const { file, doc } of docs) {
    const where = `guidance ${file}`;
    const archetype = archetypeById.get(doc.archetype);
    if (!archetype) {
      fail(`${where}: unknown architecture ${doc.archetype}`);
      continue;
    }
    if (seenArchetypes.has(doc.archetype)) fail(`${where}: second document for ${doc.archetype}`);
    seenArchetypes.add(doc.archetype);
    const archetypeFile = ctx.archetypeFileById.get(doc.archetype);
    if (archetypeFile && archetypeFile !== file) {
      fail(`${where}: must be named ${archetypeFile} after its architecture's file`);
    }

    if (!GUIDANCE_MODES.has(doc.mode)) {
      fail(`${where}: mode must be one of ${[...GUIDANCE_MODES].join(", ")}`);
    }
    if (!GUIDANCE_STATUSES.has(doc.status)) {
      fail(`${where}: status must be one of ${[...GUIDANCE_STATUSES].join(", ")}`);
    }
    if (!doc.attribution?.trim()) fail(`${where}: attribution is required`);
    if (!doc.overview?.length) fail(`${where}: needs an overview`);
    if (!doc.items?.length) fail(`${where}: needs at least one item`);
    for (const item of doc.items ?? []) {
      const at = `${where} item "${item.title}"`;
      if (!item.title?.trim()) fail(`${where}: an item needs a title`);
      if (!item.body?.length) fail(`${at}: needs a body`);
      if (!item.mitigations?.length) fail(`${at}: needs at least one mitigation`);
      for (const id of item.mitigations ?? []) {
        if (!archetype.mitigations.includes(id)) {
          fail(`${at}: ${id} is not pinned on ${archetype.id} — add a pin or drop the claim`);
        }
      }
      for (const id of item.tools ?? []) {
        if (!toolIds.has(id)) fail(`${at}: unknown tool ${id}`);
      }
      checkLinks(at, item.links);
    }
    if (!doc.sources?.length) fail(`${where}: needs at least one source`);
    checkLinks(where, doc.sources);
  }

  return docs.map((e) => e.doc);
}

/**
 * The AI tooling registry. A tool is a named product mapped onto one reference architecture,
 * and the architecture fixes its reference control set: a tool may only describe how it
 * implements mitigations pinned on that drawing. Every entry is dated and sourced from the
 * vendor's own documentation, and every operator step links to the page that documents it.
 */
const TOOL_STATUSES = new Set(["ga", "beta", "preview", "announced"]);
const SURFACE_CLASSES = new Set<string>(TOOL_SURFACE_CLASSES);
const COVERAGES = new Set<string>(TOOL_COVERAGES);

function checkTooling(
  loaded: { attribution: string; vendors: ToolVendor[]; tools: { file: string; tool: Tool }[] },
  ctx: { archetypes: Archetype[]; riskIds: Set<string>; mitigationIds: Set<string> },
): Tool[] {
  const archetypeById = new Map(ctx.archetypes.map((a) => [a.id, a]));
  const vendorIds = new Set<string>();
  if (loaded.tools.length && !loaded.attribution.trim()) fail("tooling: attribution is required");
  for (const v of loaded.vendors) {
    if (!v.id?.trim() || !v.name?.trim()) fail(`tooling vendor ${v.id}: needs an id and a name`);
    if (vendorIds.has(v.id)) fail(`tooling vendor ${v.id}: duplicate id`);
    vendorIds.add(v.id);
  }

  const seen = new Set<string>();
  for (const { file, tool } of loaded.tools) {
    const where = `tooling ${file} ${tool.id}`;
    if (!/^tool[A-Z]/.test(tool.id ?? "")) fail(`${where}: id must match ^tool[A-Z]`);
    if (seen.has(tool.id)) fail(`${where}: duplicate id`);
    seen.add(tool.id);
    if (!tool.name?.trim()) fail(`${where}: needs a name`);
    if (!tool.family?.trim()) fail(`${where}: needs a family`);
    if (!vendorIds.has(tool.vendor)) fail(`${where}: unknown vendor ${tool.vendor} — add it to vendors.yaml`);
    // Product configuration surfaces age as fast as the products; an undated claim silently
    // becomes a wrong one, the same rule exemplars carry.
    if (!tool.asOf?.trim()) fail(`${where}: needs an asOf date`);
    if (tool.status && !TOOL_STATUSES.has(tool.status)) {
      fail(`${where}: status must be one of ${[...TOOL_STATUSES].join(", ")}`);
    }
    if (!tool.summary?.length) fail(`${where}: needs a summary`);
    if (!tool.surfaceClasses?.length) fail(`${where}: needs at least one surface class`);
    for (const c of tool.surfaceClasses ?? []) {
      if (!SURFACE_CLASSES.has(c)) fail(`${where}: unknown surface class ${c}`);
    }
    for (const v of tool.variants ?? []) {
      if (!v.name?.trim()) fail(`${where}: a variant needs a name`);
      if (!tool.surfaceClasses?.includes(v.class)) {
        fail(`${where} variant "${v.name}": class ${v.class} is not in the tool's surfaceClasses`);
      }
    }

    const arch = archetypeById.get(tool.architecture);
    if (!arch) {
      fail(`${where}: architecture "${tool.architecture}" is not a reference architecture`);
    }
    // On a hosted pattern a tool is what a box is built with, not an alternative to where it runs.
    if (arch?.surface === "surfaceCloud" && !tool.fills?.length) fail(`${where}: needs fills: the box or boxes of ${arch.id} it is used to build`);
    for (const id of tool.fills ?? []) {
      if (arch && !arch.blocks.some((blk) => blk.id === id)) fail(`${where}: fills "${id}", which is not a block of ${arch.id}`);
    }
    // What it is, for someone choosing what to build with, and the other patterns it builds.
    const b = tool.builder;
    if (arch?.surface === "surfaceCloud" && tool.fills?.length && !tool.platform && !b) fail(`${where}: needs builder: its kind, one line on what it is, and its languages`);
    const alsoPinned = new Set<string>();
    if (b) {
      if (!["framework", "providerSdk", "codingAgent", "server"].includes(b.kind)) fail(`${where}: builder.kind must be framework, providerSdk, codingAgent or server`);
      if (!b.what?.trim() || b.what.length > 150) fail(`${where}: builder.what is one line of at most 150 characters (${b.what?.length ?? 0})`);
      if (!b.languages?.length) fail(`${where}: builder.languages names at least one language`);
      if (b.usage) {
        const u = b.usage;
        if (!(u.downloads > 0) || !u.registry?.trim() || !u.package?.trim() || !/^\d{4}-\d{2}$/.test(u.asOf ?? "") || !u.url?.startsWith("https://"))
          fail(`${where}: builder.usage needs downloads, registry, package, asOf (YYYY-MM) and an https url`);
      }
      const seen = new Set<string>();
      for (const o of b.also ?? []) {
        const other = archetypeById.get(o.architecture);
        const at = `${where} builder.also ${o.architecture}`;
        if (!other) {
          fail(`${at}: not a reference architecture`);
          continue;
        }
        if (other.surface !== "surfaceCloud") fail(`${at}: only a hosted pattern is built with a framework`);
        if (o.architecture === tool.architecture || seen.has(o.architecture)) fail(`${at}: listed twice`);
        seen.add(o.architecture);
        if (!o.fills?.length) fail(`${at}: needs fills: the box or boxes it builds there`);
        for (const id of o.fills ?? []) if (!other.blocks.some((blk) => blk.id === id)) fail(`${at}: fills "${id}", which is not a block of ${other.id}`);
        if (!o.url?.startsWith("https://")) fail(`${at}: needs the https page that shows it builds this`);
        for (const m of other.mitigations) alsoPinned.add(m);
        // Offered on a pattern only with the settings that deliver what that pattern pins.
        const here = new Set(other.mitigations);
        const rows = (tool.settings ?? []).filter((st) => st.mitigations.some((m) => here.has(m))).length;
        if (rows < 5) fail(`${at}: only ${rows} settings deliver a control pinned there; at least five are needed to offer it`);
      }
    }

    // A third-party SaaS architecture is the browser-based interface only. A vendor's desktop and
    // mobile apps show the same synced chats and need no shell of their own there; whatever a
    // desktop app runs or reaches locally is an endpoint product, recorded on an endpoint drawing.
    const ENDPOINT_CLASSES = new Set(["endpointCli", "ideExtension", "desktopApp", "browserExtension", "agenticBrowser"]);
    if (arch?.surface === "surfaceSaas") {
      for (const c of tool.surfaceClasses ?? [])
        if (ENDPOINT_CLASSES.has(c))
          fail(`${where}: surface class ${c} on a SaaS architecture — SaaS drawings are browser-based; record the local app as its own entity on an endpoint architecture`);
    }

    // The reference control set is the architecture's own pins. A tool cannot claim to
    // implement — or lack — a control the drawing does not show; the fix is a pin.
    const pinned = new Set(arch?.mitigations ?? []);
    const covered = new Set<string>();
    for (const c of tool.controls ?? []) {
      const at = `${where} control ${c.mitigation}`;
      if (!pinned.has(c.mitigation) && arch) {
        fail(`${at}: not pinned on ${arch.id} — add a pin or drop the claim`);
      }
      if (covered.has(c.mitigation)) fail(`${at}: listed twice`);
      covered.add(c.mitigation);
      if (!COVERAGES.has(c.coverage)) {
        fail(`${at}: coverage must be one of ${[...COVERAGES].join(", ")}`);
      }
      if (c.migration?.reviewRequired && c.coverage !== "unknown") fail(`${at}: reassess migration evidence before claiming coverage`);
      for (const step of c.steps ?? []) {
        if (!step.title?.trim()) fail(`${at}: a step needs a title`);
        if (!step.body?.length) fail(`${at} step "${step.title}": needs a body`);
      }
      for (const e of c.evidence ?? []) {
        if (!e.title?.trim() || !e.url?.trim()) fail(`${at}: evidence needs a title and a url`);
      }
      // A claim that the vendor offers nothing, or that a control does not apply, still needs
      // a place a reader can check it; a settable control shows that through its steps.
      if (!(c.steps ?? []).some((s) => s.url) && !(c.evidence ?? []).length) {
        fail(`${at}: ${c.coverage} with no step url and no evidence — say where this was checked`);
      }
    }
    for (const rn of tool.riskNotes ?? []) {
      if (!ctx.riskIds.has(rn.risk)) fail(`${where}: unknown risk ${rn.risk}`);
      else if (arch && !arch.risks.includes(rn.risk)) {
        fail(`${where}: risk ${rn.risk} is not pinned on ${arch.id}`);
      }
      if (!rn.note?.trim()) fail(`${where}: risk note ${rn.risk} needs a note`);
    }
    for (const f of tool.facts ?? []) {
      if (!f.label?.trim() || !f.value?.trim()) fail(`${where}: a fact needs a label and a value`);
    }
    for (const item of tool.items ?? []) {
      if (!item.title?.trim()) fail(`${where}: an item needs a title`);
      if (!item.body?.length) fail(`${where} item "${item.title}": needs a body`);
      checkLinks(`${where} item "${item.title}"`, item.links);
    }
    // The settings table: rows to the baseline rubric, each control it names pinned on the
    // tool's drawing. Once a tool has its table, every control it rates Built-in or Partial
    // must be backed by at least one row, so the rating and the table cannot drift apart.
    // A framework's setting may deliver a control pinned on any pattern it builds.
    checkSettings(where, tool.settings, { mitigationIds: ctx.mitigationIds, pinned: alsoPinned.size ? new Set([...pinned, ...alsoPinned]) : pinned, fail });
    if (tool.settings?.length) {
      const delivered = new Set(tool.settings.flatMap((st) => st.mitigations));
      for (const c of tool.controls ?? [])
        if ((c.coverage === "native" || c.coverage === "partial") && !delivered.has(c.mitigation))
          fail(`${where}: rated ${c.coverage} on ${c.mitigation}, but no setting delivers it`);
    }
    checkLinks(`${where} advisories`, tool.advisories);
    if (!tool.sources?.length) fail(`${where}: needs at least one vendor documentation source`);
    checkLinks(where, tool.sources);
  }

  console.log(`tooling: ${loaded.tools.length} tools across ${vendorIds.size} vendors`);
  return loaded.tools.map((e) => ({ ...e.tool, items: e.tool.items ?? [], controls: e.tool.controls ?? [] }));
}

/**
 * CoSAI declares risk categories only in the risks JSON Schema enum, not in risks.yaml,
 * so the display titles live here.
 */
const RISK_CATEGORIES = [
  { id: "risksSupplyChainAndDevelopment", title: "Supply chain and development" },
  { id: "risksDeploymentAndInfrastructure", title: "Deployment and infrastructure" },
  { id: "risksRuntimeInputSecurity", title: "Runtime input security" },
  { id: "risksRuntimeDataSecurity", title: "Runtime data security" },
  { id: "risksRuntimeOutputSecurity", title: "Runtime output security" },
];

interface RawOverlay {
  risk: string;
  source: "saif" | "authored";
  introduced: string[];
  exposed: string[];
  mitigated: string[] | "derived";
}

function resolveOverlays(
  raw: RawOverlay[],
  ctx: { risks: Risk[]; controls: Control[]; componentIds: Set<string> },
): RiskOverlay[] {
  const byRisk = new Map(raw.map((o) => [o.risk, o]));
  const controlById = new Map(ctx.controls.map((c) => [c.id, c]));
  const allComponentIds = [...ctx.componentIds];

  for (const o of raw) {
    if (!ctx.risks.some((r) => r.id === o.risk)) fail(`overlay: unknown risk ${o.risk}`);
  }

  return ctx.risks.map((risk) => {
    const o = byRisk.get(risk.id);
    if (!o) {
      fail(`overlay: missing entry for risk ${risk.id}`);
      return blankOverlay(risk.id);
    }

    const mitigated = o.mitigated === "derived" ? deriveMitigated(risk) : o.mitigated;
    const mitigatedDerived = o.mitigated === "derived";

    const resolved: RiskOverlay = {
      risk: risk.id,
      source: o.source,
      introduced: o.introduced ?? [],
      exposed: o.exposed ?? [],
      mitigated,
      mitigatedDerived,
    };

    for (const phase of PHASES) {
      const ids = resolved[phase];
      if (!ids.length) fail(`overlay ${risk.id}: phase "${phase}" has no components`);
      for (const id of ids) {
        if (!ctx.componentIds.has(id)) {
          fail(`overlay ${risk.id}/${phase}: unknown component ${id}`);
        }
      }
    }
    return resolved;
  });

  function deriveMitigated(risk: Risk): string[] {
    const out = new Set<string>();
    for (const id of risk.controls) {
      const control = controlById.get(id);
      if (!control) continue;
      if (control.components === "all") allComponentIds.forEach((c) => out.add(c));
      else if (Array.isArray(control.components)) control.components.forEach((c) => out.add(c));
    }
    return [...out];
  }
}

/**
 * The map must be a faithful rendering of components.yaml, not an artist's impression.
 * Three things are checked, and any failure stops the build:
 *
 *   1. Coverage      — every CoSAI component appears on the map exactly once, and the map
 *                      draws nothing that isn't a CoSAI component.
 *   2. Band accuracy — each box sits in the band its own CoSAI category/subcategory implies.
 *   3. Edge fidelity — the drawn arrows are exactly the CoSAI edge graph: none invented,
 *                      none dropped, none reversed.
 */
function checkMapFidelity(components: Component[]) {
  const declared = new Set(components.map((c) => c.id));
  const drawn = BOXES.map((b) => b.id);
  const drawnSet = new Set(drawn);

  if (drawn.length !== drawnSet.size) fail("map: a component is drawn more than once");
  for (const id of declared) {
    if (!drawnSet.has(id)) fail(`map coverage: ${id} is in components.yaml but not on the map`);
  }
  for (const id of drawnSet) {
    if (!declared.has(id)) fail(`map coverage: ${id} is drawn but is not a CoSAI component`);
  }

  // Band placement must match bandFor(), so any divergence from CoSAI's own classification
  // has to be declared in BAND_DEVIATIONS with a reason.
  // A box belongs to the band its whole rectangle sits in; a box straddling two bands fails.
  const bandOfBox = new Map<string, BandId>();
  for (const box of BOXES) {
    const corners = [
      bandAt(box.x, box.y),
      bandAt(box.x + box.w - 1, box.y),
      bandAt(box.x, box.y + box.h - 1),
      bandAt(box.x + box.w - 1, box.y + box.h - 1),
    ];
    if (corners[0] && corners.every((c) => c === corners[0])) bandOfBox.set(box.id, corners[0]);
    else fail(`map bands: ${box.id} is not wholly inside one band`);
  }
  let deviations = 0;
  for (const component of components) {
    const expected = bandFor(component.id, component.category, component.subcategory);
    const actual = bandOfBox.get(component.id);
    if (!actual) {
      fail(`map bands: ${component.id} does not sit inside any band`);
      continue;
    }
    if (actual !== expected) {
      fail(
        `map bands: ${component.id} is drawn in "${actual}" but resolves to "${expected}" ` +
          "— add a BAND_DEVIATIONS entry or move the box",
      );
      continue;
    }
    const cosai = cosaiBandFor(component.category, component.subcategory);
    if (cosai !== actual) {
      if (!BAND_DEVIATIONS[component.id]?.reason) {
        fail(`map bands: ${component.id} diverges from CoSAI but has no documented reason`);
      }
      deviations++;
    }
  }
  for (const id of Object.keys(BAND_DEVIATIONS)) {
    if (!declared.has(id)) fail(`map bands: BAND_DEVIATIONS names unknown component ${id}`);
  }

  // Every drawn arrow must be a real CoSAI edge, and every CoSAI edge must be drawn or
  // explicitly listed as undrawn with a reason.
  const cosaiEdges = new Set<string>();
  for (const c of components) {
    for (const to of c.edges?.to ?? []) cosaiEdges.add(`${c.id} -> ${to}`);
    for (const from of c.edges?.from ?? []) cosaiEdges.add(`${from} -> ${c.id}`);
  }
  const drawnEdges = new Set(EDGES.map((e) => `${e.from} -> ${e.to}`));
  const undrawn = new Set(UNDRAWN_EDGES.map((e) => `${e.from} -> ${e.to}`));
  const contained = new Set(CONTAINMENT_EDGES.map((e) => `${e.from} -> ${e.to}`));
  const channelled = new Set(CHANNEL_EDGES.map((e) => `${e.from} -> ${e.to}`));
  const flipped = new Set(EDGE_DEVIATIONS.map((e) => `${e.from} -> ${e.to}`));
  const reverse = (edge: string) => edge.split(" -> ").reverse().join(" -> ");

  if (drawnEdges.size !== EDGES.length) fail("map edges: the same edge is drawn twice");
  // A double-headed line stands for a pair CoSAI declares both ways: both halves are listed,
  // on the same path, and both must be real.
  for (const e of EDGES.filter((x) => x.both)) {
    const twin = EDGES.find((x) => x.from === e.to && x.to === e.from);
    if (!twin?.both || twin.d !== e.d) fail(`map edges: "${e.from} -> ${e.to}" is drawn both ways but its reverse is not listed on the same path`);
  }
  for (const edge of drawnEdges) {
    if (cosaiEdges.has(edge)) continue;
    // A drawn edge CoSAI does not declare is only allowed if it is a declared direction
    // flip of an edge CoSAI does declare.
    if (flipped.has(edge) && cosaiEdges.has(reverse(edge))) continue;
    fail(`map edges: the map draws "${edge}", which CoSAI does not declare`);
  }
  for (const e of EDGE_DEVIATIONS) {
    const edge = `${e.from} -> ${e.to}`;
    if (!drawnEdges.has(edge)) fail(`map edges: EDGE_DEVIATIONS names "${edge}", which is not drawn`);
    if (!cosaiEdges.has(reverse(edge))) {
      fail(`map edges: EDGE_DEVIATIONS claims "${edge}" flips a CoSAI edge, but CoSAI has no "${reverse(edge)}"`);
    }
    if (!e.reason?.trim()) fail(`map edges: direction deviation ${edge} has no reason`);
  }
  for (const edge of undrawn) {
    if (!cosaiEdges.has(edge)) fail(`map edges: UNDRAWN_EDGES names "${edge}", which CoSAI does not declare`);
    if (drawnEdges.has(edge)) fail(`map edges: "${edge}" is both drawn and listed as undrawn`);
  }
  // A channel edge is shown by a tag where it leaves and a matching tag where it lands, as
  // CoSAI's own diagram shows it (ADR-036): each must be real, not also drawn, and land on a
  // tag of its channel. Every channel tag must carry at least one edge.
  if (channelled.size !== CHANNEL_EDGES.length) fail("map channels: an edge is listed twice");
  for (const e of CHANNEL_EDGES) {
    const edge = `${e.from} -> ${e.to}`;
    const channel = CHANNELS.find((c) => c.concern === e.concern);
    if (!cosaiEdges.has(edge)) fail(`map channels: "${edge}" is not a CoSAI edge`);
    if (drawnEdges.has(edge) || undrawn.has(edge) || contained.has(edge)) {
      fail(`map channels: "${edge}" is both carried by a channel and drawn, nested or undrawn`);
    }
    if (!channel) fail(`map channels: "${edge}" names unknown channel "${e.concern}"`);
    else if (!channel.arms.some((a) => a.to === e.to)) {
      fail(`map channels: "${edge}" has no "${e.concern}" tag at ${e.to}`);
    }
  }
  for (const c of CHANNELS) {
    if (!c.reason.trim()) fail(`map channels: "${c.concern}" has no reason`);
    for (const a of c.arms) {
      if (!drawnSet.has(a.to)) fail(`map channels: "${c.concern}" lands on ${a.to}, which is not drawn`);
      if (!CHANNEL_EDGES.some((e) => e.concern === c.concern && e.to === a.to)) {
        fail(`map channels: the "${c.concern}" tag at ${a.to} carries no edge`);
      }
    }
  }

  // Every edge the map hides must be drawable on demand, in exactly one link set, and a set
  // may hold only hidden edges: together the sets and the drawing show every CoSAI edge.
  const layered = new Map<string, string>();
  for (const layer of LINK_LAYERS) {
    if (!layer.note.trim()) fail(`map link sets: "${layer.label}" has no note`);
    for (const e of layer.edges) {
      const edge = `${e.from} -> ${e.to}`;
      if (layered.has(edge)) fail(`map link sets: ${edge} is in "${layered.get(edge)}" and "${layer.label}"`);
      layered.set(edge, layer.label);
      if (!channelled.has(edge) && !undrawn.has(edge)) {
        fail(`map link sets: "${layer.label}" holds ${edge}, which is not a hidden edge`);
      }
    }
  }
  for (const edge of [...channelled, ...undrawn]) {
    if (!layered.has(edge)) fail(`map link sets: hidden edge ${edge} is in no link set`);
  }

  const flippedSources = new Set([...flipped].map(reverse));
  for (const edge of cosaiEdges) {
    if (
      drawnEdges.has(edge) ||
      undrawn.has(edge) ||
      contained.has(edge) ||
      channelled.has(edge) ||
      flippedSources.has(edge)
    )
      continue;
    fail(`map edges: CoSAI declares "${edge}" but it is neither drawn nor documented as undrawn`);
  }
  for (const e of [...UNDRAWN_EDGES, ...CONTAINMENT_EDGES]) {
    const edge = `${e.from} -> ${e.to}`;
    if (!cosaiEdges.has(edge)) fail(`map edges: "${edge}" is documented but CoSAI does not declare it`);
    if (!e.reason?.trim()) fail(`map edges: ${edge} has no reason`);
  }

  console.log(
    `map fidelity: ${drawn.length}/${declared.size} components placed ` +
      `(${deviations} documented band deviations), ` +
      `${drawnEdges.size}/${cosaiEdges.size} edges drawn ` +
      `(${flipped.size} direction deviations), ${contained.size} shown by nesting, ` +
      `${channelled.size} through ${CHANNELS.length} port channels, ` +
      `${undrawn.size} documented as undrawn; all ${layered.size} hidden edges drawable in ` +
      `${LINK_LAYERS.length} link sets`,
  );
}

/**
 * Every framework identifier CoSAI maps onto has to have reference text, or the Frameworks
 * tab shows a bare `AML.M0003` with nothing to read. Checked both ways: a mapped id with no
 * entry fails the build, and an entry nobody maps to is reported so the file does not
 * accumulate text for identifiers CoSAI has dropped.
 *
 * The exception is entries deliberately carried for frameworks whose full list we show —
 * OWASP's ten and STRIDE's six — where an unmapped entry is the point: it is a visible gap
 * in CoSAI's cross-reference.
 */
const FULL_LIST = new Set(FULL_LIST_FRAMEWORKS);

/**
 * Flag every framework that another one declares it supersedes. The superseded framework
 * keeps all its data — CoSAI's mappings still point at it and the crosswalk is derived from
 * it — but the UI stops offering it, so nobody reads an obsolete edition by accident.
 */
function markSuperseded(frameworks: Framework[]): Framework[] {
  // CoSAI also uses `supersedes` for an edition of the same framework ("mitre-atlas@5.0.1"
  // on mitre-atlas). That records the framework's own history, not a second framework to
  // hide, so it is left out here.
  const ownEdition = (f: Framework) =>
    !!f.supersedes && (f.supersedes.startsWith(`${f.id}@`) || !!f.priorVersions?.includes(f.supersedes));
  const replaced = new Set(
    frameworks.filter((f) => !ownEdition(f)).map((f) => f.supersedes).filter(Boolean) as string[],
  );
  const ids = new Set(frameworks.map((f) => f.id));
  if (ids.size !== frameworks.length) fail("framework ids must be unique");
  for (const id of replaced) {
    if (!ids.has(id)) fail(`framework supersedes unknown framework "${id}"`);
  }
  return frameworks.map((f) => (replaced.has(f.id) ? { ...f, superseded: true } : f));
}

/** Drop the mappings block, which the dataset carries separately from the framework record. */
function stripMappings(framework: Framework & { mappings?: unknown }): Framework {
  const { mappings, ...rest } = framework;
  void mappings;
  return rest;
}

/**
 * A framework authored here rather than published by CoSAI has to say so and say why, and
 * its mappings have to point at risks that exist. The separation is the whole point: the
 * Frameworks tab shows CoSAI's cross-reference, and anything that is not CoSAI's must be
 * distinguishable from it in the data, not only in the UI.
 */
function checkAuthoredFrameworks(
  doc: {
    frameworks: (Framework & { mappings: AuthoredMappings })[];
    notes?: Record<string, FrameworkNote>;
  },
  ctx: {
    riskIds: Set<string>;
    controlIds: Set<string>;
    mitigationIds: Set<string>;
    frameworksDoc: { frameworks: Framework[] };
  },
): Record<string, AuthoredMappings> {
  const cosaiIds = new Set(ctx.frameworksDoc.frameworks.map((f) => f.id));
  const out: Record<string, AuthoredMappings> = {};

  for (const framework of doc.frameworks) {
    const where = `authored framework ${framework.id}`;
    if (cosaiIds.has(framework.id)) {
      fail(`${where}: CoSAI already declares this framework — it must not be authored here`);
    }
    if (!framework.authored) fail(`${where}: must set authored: true`);
    if (!framework.summary?.trim()) fail(`${where}: needs a one-line summary`);
    if (framework.summary && framework.summary.length > 110) {
      fail(`${where}: summary is ${framework.summary.length} chars — it has to fit on one line`);
    }
    if (!framework.attribution?.trim()) fail(`${where}: needs an attribution`);
    if (!framework.mappingRationale?.trim()) fail(`${where}: needs a mappingRationale`);

    const known: Record<keyof AuthoredMappings, Set<string>> = {
      risks: ctx.riskIds,
      controls: ctx.controlIds,
      mitigations: ctx.mitigationIds,
    };
    const mapped: AuthoredMappings = {};
    for (const kind of ["risks", "controls", "mitigations"] as (keyof AuthoredMappings)[]) {
      const byId = framework.mappings?.[kind];
      if (!byId) continue;
      for (const [id, entries] of Object.entries(byId)) {
        if (!known[kind].has(id)) fail(`${where}: unknown ${kind.slice(0, -1)} ${id}`);
        if (!entries?.length) fail(`${where}: ${id} maps to nothing`);
      }
      mapped[kind] = byId;
    }
    if (!mapped.risks && !mapped.controls && !mapped.mitigations) {
      fail(`${where}: declares no mappings at all`);
    }
    out[framework.id] = mapped;
  }

  const authoredIds = new Set(doc.frameworks.map((f) => f.id));
  for (const id of Object.keys(doc.notes ?? {})) {
    if (!cosaiIds.has(id) && !authoredIds.has(id)) fail(`framework note "${id}" is not a framework`);
  }
  return out;
}

function checkFrameworkEntries(
  declared: Record<string, { source: string; entries: Record<string, FrameworkEntryInfo> }>,
  ctx: {
    frameworks: Framework[];
    risks: Risk[];
    controls: Control[];
    personas: Persona[];
    authoredMappings: Record<string, AuthoredMappings>;
  },
): Record<string, Record<string, FrameworkEntryInfo>> {
  const out: Record<string, Record<string, FrameworkEntryInfo>> = {};
  const frameworkIds = new Set(ctx.frameworks.map((f) => f.id));

  for (const id of Object.keys(declared)) {
    if (!frameworkIds.has(id)) fail(`framework entries: "${id}" is not a framework`);
  }

  let total = 0;
  for (const framework of ctx.frameworks) {
    const entries = declared[framework.id]?.entries ?? {};
    out[framework.id] = entries;

    const mapped = new Set<string>();
    for (const item of [...ctx.risks, ...ctx.controls, ...ctx.personas]) {
      for (const value of item.mappings?.[framework.id] ?? []) mapped.add(value.split("@")[0]);
    }
    for (const byId of Object.values(ctx.authoredMappings[framework.id] ?? {})) {
      for (const ids of Object.values(byId)) {
        for (const value of ids) mapped.add(value.split("@")[0]);
      }
    }

    for (const id of mapped) {
      const entry = entries[id];
      if (!entry) {
        fail(`framework entries: ${framework.id} "${id}" is mapped by CoSAI but has no entry`);
        continue;
      }
      if (!entry.label?.trim()) fail(`framework entries: ${framework.id} "${id}" has no label`);
      if (!entry.description?.trim())
        fail(`framework entries: ${framework.id} "${id}" has no description`);
    }
    for (const id of Object.keys(entries)) {
      if (!mapped.has(id) && !FULL_LIST.has(framework.id)) {
        fail(`framework entries: ${framework.id} "${id}" has an entry but CoSAI maps nothing to it`);
      }
    }
    total += Object.keys(entries).length;
  }

  console.log(`framework entries: ${total} identifiers carry reference text`);
  return out;
}

/**
 * SAIF box id -> CoSAI component id(s). Containers map to nothing; SAIF's single
 * "Agents" box maps to the four CoSAI components that replaced it.
 */
const BOX_TO_COMPONENTS: Record<string, string[]> = {
  box_DataSources: ["componentDataSources"],
  box_DataFiltering: ["componentDataFilteringAndProcessing"],
  box_TrainingData: ["componentTrainingData"],
  box_DataStorage: ["componentDataStorage"],
  box_ModelFrameworks: ["componentModelFrameworksAndCode"],
  box_Evaluation: ["componentModelEvaluation"],
  box_TrainingTuning: ["componentModelTrainingTuning"],
  box_ModelStorage: ["componentModelStorage"],
  box_ModelServing: ["componentModelServing"],
  box_Model: ["componentTheModel"],
  box_InputHandling: ["componentApplicationInputHandling"],
  box_OutputHandling: ["componentApplicationOutputHandling"],
  box_Application: ["componentApplication"],
  box_AgentPlugin: [
    "componentReasoningCore",
    "componentTools",
    "componentMemory",
    "componentRAGContent",
  ],
  box_Perception: ["componentAgentInputHandling"],
  box_UserQuery: ["componentAgentUserQuery"],
  box_SystemInstructions: ["componentAgentSystemInstruction"],
  box_Rendering: ["componentAgentOutputHandling"],
  box_ReasoningCore: ["componentReasoningCore"],
  box_Tools: ["componentTools"],
  box_ContentRAG: ["componentRAGContent"],
  box_Memory: ["componentMemory"],
  box_Agent: [],
  box_Orchestration: [],
};

/**
 * The 15 risks inherited from SAIF must still highlight what SAIF highlighted. Anything
 * the overlay adds on top (CoSAI components that did not exist in SAIF) is allowed; losing
 * one of SAIF's is not.
 */
async function checkAgainstSaifSeed(overlays: RiskOverlay[], risks: Risk[]) {
  const seedPath = join(ROOT, "data", "overlay", "saif-tour-seed.json");
  const seed = JSON.parse(await readFile(seedPath, "utf8")) as {
    steps: { risk: string; phase: string; boxes: string[] }[];
  };
  const byTitle = new Map(risks.map((r) => [r.title, r.id]));
  const byRisk = new Map(overlays.map((o) => [o.risk, o]));
  let checked = 0;

  for (const step of seed.steps) {
    const riskId = byTitle.get(step.risk);
    if (!riskId) {
      fail(`saif seed: no CoSAI risk titled "${step.risk}"`);
      continue;
    }
    const overlay = byRisk.get(riskId);
    if (!overlay) continue;

    const expected = new Set(step.boxes.flatMap((b) => BOX_TO_COMPONENTS[b] ?? []));
    const actual = new Set(overlay[step.phase as keyof RiskOverlay] as string[]);
    for (const id of expected) {
      if (!actual.has(id)) {
        fail(`saif seed drift: ${riskId}/${step.phase} is missing ${id}`);
      }
    }
    checked++;
  }
  console.log(`saif cross-check: ${checked} steps verified against the original SAIF map`);
}

function blankOverlay(risk: string): RiskOverlay {
  return {
    risk,
    source: "authored",
    introduced: [],
    exposed: [],
    mitigated: [],
    mitigatedDerived: false,
  };
}

main();
