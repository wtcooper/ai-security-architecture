// The browser is given a light copy of this (next.config.ts) and loads the rest a page at a time:
// see src/lib/data-split.ts for what it leaves out and src/lib/data-loader.ts for how a page loads it.
import raw from "@/data/generated/dataset.json";
import { bandFor, type BandId } from "./bands";
import { isOnPattern } from "./data-split";
import { deriveIncidentPattern } from "./incident-patterns";
import { ACTORS, actorById } from "./map-layout";
import { DISPLAY_NAME } from "./naming";
import type {
  Archetype,
  Mitigation,
  Component,
  Control,
  Dataset,
  FeedItem,
  IncidentPattern,
  IncidentPatternAuthored,
  Persona,
  Risk,
  RiskOverlay,
  Tool,
  DisplayStatus,
  AdoptionStatus,
  CloudImplementation,
  ComponentChoice,
  OrgControl,
  ProductStatusEntry,
  CloudPlatform,
  ProductSetting,
  ThreatModel,
  PatternPlaybook,
  PlaybookService,
} from "./types";

export const dataset = raw as unknown as Dataset;

export const {
  components,
  componentCategories,
  risks,
  riskCategories,
  controls,
  controlCategories,
  personas,
  frameworks,
  frameworkEntries,
  authoredMappings,
  frameworkNotes,
  lifecycleStages,
  impactTypes,
  actorAccessLevels,
  overlays,
  incidents,
  surfaces,
  mitigations,
  mitigationAliases,
  mitigationGaps,
  archetypes,
  guidance,
  vendors,
  tools,
  toolingAttribution,
  status,
  orgControls,
  productStatus,
  clouds,
  enablement,
  threatModels,
  atlasTechniques,
  meta,
} = dataset;

/** The tools and platforms whose settings have implementations to fetch (public/data/implement/<id>.json). */
export const implementedProducts: ReadonlySet<string> = new Set(dataset.implemented ?? []);

const index = <T extends { id: string }>(items: T[]) => new Map(items.map((i) => [i.id, i]));

export const componentById = index(components);
export const riskById = index(risks);
export const controlById = index(controls);

/** A control in the catalogue is a MITRE mitigation or an authored specialisation of one. */
export const specializationsOf = (id: string) => mitigations.filter((m) => m.parent === id);
export const personaById = index(personas);
export const frameworkById = index(frameworks);
export const overlayByRisk = new Map(overlays.map((o) => [o.risk, o]));
export const incidentById = index(incidents);

// --- The feed (data/feed/) --------------------------------------------------------------
//
// Not here. The feed grows every day, so it stays out of this dataset, which every page loads:
// the pages that show a few items are given them when they are built (src/lib/feed-server.ts),
// /feed/ loads its months as the reader goes, and the helpers that work on a list of items are
// in src/lib/feed.ts.

// --- Incident patterns (data/incident-patterns/) ----------------------------------------------

/** Every incident pattern, by `order`. A dataset built before they existed reads as none. */
export const incidentPatterns: IncidentPattern[] = dataset.incidentPatterns ?? [];
export const incidentPatternById = index(incidentPatterns);
export const incidentPatternBySlug = new Map(incidentPatterns.map((p) => [p.slug, p]));

/**
 * An incident pattern with its deep dives, feed count and landings: as the build derived them
 * from the whole feed, or, when a test passes a feed of its own, worked out from that one.
 */
export const incidentPatternView = (pattern: IncidentPatternAuthored, items?: FeedItem[]): IncidentPattern =>
  !items && "landsOn" in pattern ? (pattern as IncidentPattern) : deriveIncidentPattern(pattern, incidents, items ?? [], archetypes.map((a) => a.id));

const vocab = new Map(
  [...lifecycleStages, ...impactTypes, ...actorAccessLevels].map((v) => [v.id, v.title]),
);
export const vocabTitle = (id: string) => vocab.get(id) ?? id;

const actorLabel = new Map(ACTORS.map((a) => [a.id, a.label]));

/** Boundary actors are not CoSAI components but can be named by risks and incidents. */
export const isActor = (id: string) => actorLabel.has(id);
export { actorById };

/**
 * Every incident step that names this component or actor. The boundary actors carry no CoSAI
 * risks or controls of their own, so the incidents are the only thing that gives them content.
 */
export function incidentStepsFor(targetId: string) {
  return incidents.flatMap((incident) =>
    incident.steps
      .filter((step) => step.components?.includes(targetId))
      .map((step) => ({ incident, step })),
  );
}

/** Every incident whose case study names this risk. */
export const incidentsForRisk = (riskId: string) =>
  incidents.filter((inc) => inc.risks.includes(riskId));

/**
 * What a component is called throughout the UI. See src/lib/naming.ts — CoSAI's titles are
 * built for a table and collide on a diagram, so a small number are renamed, consistently
 * everywhere. CoSAI's own title is always shown on the Components tab.
 */
export const componentTitle = (id: string) =>
  actorLabel.get(id) ?? DISPLAY_NAME[id] ?? componentById.get(id)?.title ?? id;
export const riskTitle = (id: string) => riskById.get(id)?.title ?? id;
export const controlTitle = (id: string) => controlById.get(id)?.title ?? id;
export const personaTitle = (id: string) => personaById.get(id)?.title ?? id;

/** Risks in a stable display order: grouped by category, then as authored upstream. */
export const risksInOrder: Risk[] = riskCategories.flatMap((cat) =>
  risks.filter((r) => r.category === cat.id),
);

export const controlsForRisk = (riskId: string): Control[] =>
  (riskById.get(riskId)?.controls ?? [])
    .map((id) => controlById.get(id))
    .filter((c): c is Control => Boolean(c));

export const risksForControl = (controlId: string): Risk[] => {
  const control = controlById.get(controlId);
  if (!control) return [];
  if (control.risks === "all") return risks;
  return control.risks.map((id) => riskById.get(id)).filter((r): r is Risk => Boolean(r));
};

export const componentsForControl = (controlId: string): Component[] => {
  const control = controlById.get(controlId);
  if (!control) return [];
  if (control.components === "all") return components;
  if (control.components === "none") return [];
  return control.components
    .map((id) => componentById.get(id))
    .filter((c): c is Component => Boolean(c));
};

/** Every risk whose overlay touches this component, with the phases in which it does. */
export function risksForComponent(componentId: string) {
  const out: { risk: Risk; phases: string[] }[] = [];
  for (const overlay of overlays) {
    const phases = (["introduced", "exposed", "mitigated"] as const).filter((p) =>
      overlay[p].includes(componentId),
    );
    if (!phases.length) continue;
    const risk = riskById.get(overlay.risk);
    if (risk) out.push({ risk, phases });
  }
  return out;
}

export const controlsForComponent = (componentId: string): Control[] =>
  controls.filter(
    (c) => c.components === "all" || (Array.isArray(c.components) && c.components.includes(componentId)),
  );

/** CoSAI keeps the two legacy SAIF personas in the file, flagged as superseded. */
export const activePersonas: Persona[] = personas.filter((p) => !p.deprecated);
export const legacyPersonas: Persona[] = personas.filter((p) => Boolean(p.deprecated));

export const risksForPersona = (personaId: string): Risk[] =>
  risks.filter((r) => r.personas.includes(personaId));

export const controlsForPersona = (personaId: string): Control[] =>
  controls.filter((c) => c.personas.includes(personaId));

export const personasForRisk = (riskId: string): Persona[] =>
  (riskById.get(riskId)?.personas ?? [])
    .map((id) => personaById.get(id))
    .filter((p): p is Persona => Boolean(p));

export const overlayFor = (riskId: string): RiskOverlay | undefined => overlayByRisk.get(riskId);

export const mitigationById = index(mitigations);
export const surfaceById = index(surfaces);

export const controlsForMitigation = (mitigationId: string): Control[] =>
  (mitigationById.get(mitigationId)?.controls ?? [])
    .map((id) => controlById.get(id))
    .filter((c): c is Control => Boolean(c));

export const mitigationsForControl = (controlId: string): Mitigation[] =>
  mitigations.filter((m) => m.controls.includes(controlId));

export const risksForMitigation = (mitigationId: string): Risk[] =>
  (mitigationById.get(mitigationId)?.risks ?? [])
    .map((id) => riskById.get(id))
    .filter((r): r is Risk => Boolean(r));

export const componentsForMitigation = (mitigationId: string): Component[] =>
  (mitigationById.get(mitigationId)?.components ?? [])
    .map((id) => componentById.get(id))
    .filter((c): c is Component => Boolean(c));

/** Which stack layers this mitigation touches, via its anchored components. */
export const bandsForMitigation = (mitigationId: string): Set<BandId> =>
  new Set(
    componentsForMitigation(mitigationId).map((c) => bandFor(c.id, c.category, c.subcategory)),
  );

/** Mitigations in display order: grouped by control category, then as authored. */
export const mitigationsInOrder: Mitigation[] = controlCategories.flatMap((cat) =>
  mitigations.filter((c) => c.category === cat.id),
);

// --- Reference architectures -----------------------------------------------------

export const archetypeById = index(archetypes);

/** A pattern's threat model, where one has been written (data/reference/threat-models/). */
const threatModelByPattern = new Map(threatModels.map((m) => [m.pattern, m]));
export const threatModelFor = (archetypeId: string): ThreatModel | undefined => threatModelByPattern.get(archetypeId);

/** A pattern's playbook, where one has been written (data/playbook/); on the page, once its patch has loaded. */
const playbookByPattern = new Map((dataset.playbooks ?? []).map((p) => [p.pattern, p]));
export const playbookDataFor = (archetypeId: string): PatternPlaybook | undefined => playbookByPattern.get(archetypeId);
/** The shared services of Enable's step 3 (data/playbook/enterprise.yaml). */
export const playbookServices: PlaybookService[] = dataset.playbookEnterprise ?? [];

/**
 * Stable short codes for the risk tags on the diagrams, F5's LLM01 treatment applied to CoSAI:
 * the same risk carries the same code on every architecture, in the catalogue's display order.
 */
const riskCodes = new Map(risksInOrder.map((r, i) => [r.id, `R${String(i + 1).padStart(2, "0")}`]));
export const riskCode = (id: string) => riskCodes.get(id) ?? id;

/** Architectures in display order: grouped by surface, most common first within each. */
export const archetypesInOrder: Archetype[] = surfaces.flatMap((s) =>
  archetypes.filter((a) => a.surface === s.id).sort((a, b) => a.rank - b.rank),
);

export const archetypesForSurface = (surfaceId: string): Archetype[] =>
  archetypes.filter((a) => a.surface === surfaceId);

/** Every architecture that pins this risk to a block or a flow. */
export const archetypesForRisk = (riskId: string): Archetype[] =>
  archetypes.filter((a) => a.risks.includes(riskId));

export const archetypesForMitigation = (mitigationId: string): Archetype[] =>
  archetypes.filter((a) => a.mitigations.includes(mitigationId));

/** Every architecture drawing a block or block internal anchored to this risk-map component. */
export const archetypesForComponent = (componentId: string): Archetype[] =>
  archetypes.filter((a) =>
    a.blocks.some(
      (b) =>
        b.cosaiComponent === componentId ||
        (b.items ?? []).some((i) => i.cosaiComponent === componentId),
    ),
  );

/** Every architecture whose mitigation set reaches this control, via mitigations.yaml. */
export const archetypesForControl = (controlId: string): Archetype[] =>
  archetypes.filter((a) =>
    a.mitigations.some((id) => mitigationById.get(id)?.controls.includes(controlId)),
  );

export const mitigationsForArchetype = (archetypeId: string): Mitigation[] =>
  (archetypeById.get(archetypeId)?.mitigations ?? [])
    .map((id) => mitigationById.get(id))
    .filter((c): c is Mitigation => Boolean(c));

export const risksForArchetype = (archetypeId: string): Risk[] =>
  (archetypeById.get(archetypeId)?.risks ?? [])
    .map((id) => riskById.get(id))
    .filter((r): r is Risk => Boolean(r));

/**
 * The controls an archetype reaches, grouped by CoSAI control category. Derived through the
 * mitigation layer rather than authored, so the archetype cannot claim a control its own tooling
 * does not implement.
 */
export function controlsForArchetype(archetypeId: string): Control[] {
  const ids = new Set(mitigationsForArchetype(archetypeId).flatMap((c) => c.controls));
  return controls.filter((c) => ids.has(c.id));
}

// --- Controls guidance -----------------------------------------------------------

/** The controls-guidance document for an architecture, where one has been authored. */
export const guidanceByArchetype = new Map(guidance.map((g) => [g.archetype, g]));

// --- AI tooling registry ----------------------------------------------------------

export const vendorById = index(vendors);
export const toolById = index(tools);

/** Tools in display order: vendors as listed in vendors.yaml, then family, then name. */
export const toolsInOrder: Tool[] = vendors.flatMap((v) =>
  tools
    .filter((t) => t.vendor === v.id)
    .sort((a, b) => a.family.localeCompare(b.family) || a.name.localeCompare(b.name)),
);

export const toolsForVendor = (vendorId: string): Tool[] =>
  toolsInOrder.filter((t) => t.vendor === vendorId);

/**
 * Every product on this architecture: those that instantiate it, and the frameworks that build
 * it although they are catalogued on another (an agent framework builds every agent pattern).
 */
export const toolsForArchetype = (archetypeId: string): Tool[] => toolsInOrder.filter((t) => isOnPattern(t, archetypeId));

/** The boxes a framework builds on one pattern. */
export const fillsOn = (tool: Tool, archetypeId: string): string[] =>
  tool.architecture === archetypeId ? tool.fills ?? [] : tool.builder?.also?.find((o) => o.architecture === archetypeId)?.fills ?? [];

const BUILDER_ORDER = { framework: 0, providerSdk: 1, codingAgent: 2, server: 3 } as const;

/** A framework's settings as one pattern sees them: those that deliver a control it pins, naming only those. */
function settingsOn(tool: Tool, archetypeId: string): ProductSetting[] {
  if (tool.architecture === archetypeId) return tool.settings ?? [];
  const pinned = new Set(archetypeById.get(archetypeId)?.mitigations ?? []);
  return (tool.settings ?? []).flatMap((s) => {
    const mitigations = s.mitigations.filter((m) => pinned.has(m));
    return mitigations.length ? [{ ...s, mitigations }] : [];
  });
}

// --- Products on the Enable tab: tools and clouds -------------------------------------

export const cloudById = index(clouds);

/**
 * Something an organisation switches on and configures: a registry tool, or a cloud carrying a
 * first-party architecture. Both read as one row of pills and one settings table on Enable.
 */
export type Product =
  | { kind: "tool"; id: string; name: string; tool: Tool; settings: ProductSetting[] }
  | {
      kind: "cloud";
      id: string;
      name: string;
      cloud: CloudPlatform;
      implementation: CloudImplementation;
      /** The platform's own rows for the pattern, then those of its service where the pattern is one. */
      settings: ProductSetting[];
      /** The platform's own managed service the pattern is about, where there is one: its record and its settings come with the platform. */
      service?: Tool;
    };

/**
 * The products on one architecture: its clouds first (where the architecture is built, not bought), then its tools.
 * Their settings are detail: in the browser, only once the pattern's patch is in (useData, src/lib/data-loader.ts).
 */
export function productsForArchetype(archetypeId: string): Product[] {
  const cloudProducts: Product[] = clouds.flatMap((cloud) => {
    const implementation = cloud.implementations.find((i) => i.architecture === archetypeId);
    if (!implementation) return [];
    const byId = new Map(cloud.settings.map((st) => [st.id, st]));
    // A service of this platform (a cloud's managed agent service) is not a second choice: it comes with the platform.
    const service = toolsForArchetype(archetypeId).find((t) => t.platform === cloud.id);
    return [{ kind: "cloud" as const, id: cloud.id, name: cloud.name, cloud, implementation, service, settings: [...implementation.settings.map((id) => byId.get(id)!), ...(service?.settings ?? [])] }];
  });
  // Frameworks in the order someone choosing would want them: open frameworks, then the model
  // providers' SDKs, then coding agents' runtimes, each by how widely it is used.
  const toolProducts: Product[] = toolsForArchetype(archetypeId)
    .filter((tool) => !tool.platform)
    .map((tool, i) => ({ tool, i }))
    .sort((a, b) => {
      const ka = a.tool.builder ? BUILDER_ORDER[a.tool.builder.kind] : 9;
      const kb = b.tool.builder ? BUILDER_ORDER[b.tool.builder.kind] : 9;
      return ka - kb || (b.tool.builder?.usage?.downloads ?? 0) - (a.tool.builder?.usage?.downloads ?? 0) || a.i - b.i;
    })
    .map(({ tool }) => ({ kind: "tool" as const, id: tool.id, name: tool.name, tool, settings: settingsOn(tool, archetypeId) }));
  return [...cloudProducts, ...toolProducts];
}

/** A product's adoption, and whether the organisation recorded it at all: unset reads "Not enabled". */
export const adoptionFor = (productId: string): { status: AdoptionStatus; set: boolean; note?: string } => {
  const entry = productStatus[productId];
  return { status: entry?.status ?? "notEnabled", set: Boolean(entry?.status), note: entry?.note };
};

/** What the organisation recorded for one setting: under the product, or under a platform's own service whose rows are shown with it. */
const settingEntry = (productId: string, settingId: string) =>
  productStatus[productId]?.settings?.[settingId] ??
  tools.filter((t) => t.platform === productId).map((t) => productStatus[t.id]?.settings?.[settingId]).find(Boolean);

/** One setting's adoption on one product. */
export const settingAdoptionFor = (productId: string, settingId: string): { status: AdoptionStatus; set: boolean; value?: string; note?: string } => {
  const entry = settingEntry(productId, settingId);
  return { status: entry?.status ?? "notEnabled", set: Boolean(entry?.status), value: entry?.value, note: entry?.note };
};

/**
 * What the organisation runs for one component on one platform, if it recorded a choice. An entry
 * for the pattern ("archChatAgent/gateway") wins over one for the component everywhere ("gateway").
 */
export const componentChoiceIn = (status: Record<string, ProductStatusEntry>, platformId: string, archetypeId: string, blockId: string): ComponentChoice | undefined => {
  const choices = status[platformId]?.components;
  return choices?.[`${archetypeId}/${blockId}`] ?? choices?.[blockId];
};
export const componentChoiceFor = (platformId: string, archetypeId: string, blockId: string) => componentChoiceIn(productStatus, platformId, archetypeId, blockId);

/** Whether the organisation has approved one way of hosting on a platform, if it recorded it. */
export const hostingAdoptionFor = (platformId: string, optionId: string): { status: AdoptionStatus; set: boolean; note?: string } => {
  const entry = productStatus[platformId]?.hosting?.[optionId];
  return { status: entry?.status ?? "notEnabled", set: Boolean(entry?.status), note: entry?.note };
};

/** The organisation's own module, policy or runbook for one setting. */
export const settingLinkFor = (productId: string, settingId: string): string | undefined => settingEntry(productId, settingId)?.link;

/** The architectures a vendor's products instantiate, in catalogue order. */
export const archetypesForVendor = (vendorId: string) =>
  archetypesInOrder.filter((a) => toolsInOrder.some((t) => t.vendor === vendorId && t.architecture === a.id));

/**
 * A tool's reference control set is its architecture's pinned mitigations, in pin order; the
 * tool's own record for each is joined on, absent where the vendor has not been assessed.
 */
export const controlsForTool = (toolId: string) => {
  const tool = toolById.get(toolId);
  if (!tool) return [];
  const own = new Map(tool.controls.map((c) => [c.mitigation, c]));
  return mitigationsForArchetype(tool.architecture).map((mitigation) => ({
    mitigation,
    control: own.get(mitigation.id),
  }));
};

// --- Status and the organisation's own controls (data/org/controls.yaml) -----------

/** A catalogue control's name. Pages show names, never ids. */
export const controlName = (id: string) => mitigationById.get(id)?.title ?? id;

/** The organisation's own controls that map to one catalogue control, in the order it lists them. */
export const orgControlsFor = (id: string): OrgControl[] => orgControls.filter((c) => c.maps.includes(id));

/**
 * Several statuses read as one. Enabled only when every part is; a gap when nothing is under
 * way; anything else — some enabled, some not yet set — is in progress, because one part
 * switched on is only partial evidence for the whole.
 */
function rollup(values: DisplayStatus[]): DisplayStatus {
  if (values.every((v) => v === "notSet")) return "notSet";
  if (values.every((v) => v === "enabled")) return "enabled";
  if (values.every((v) => v === "gap" || v === "notSet")) return "gap";
  return "inProgress";
}

/**
 * A control's status: its own entry, else — for a MITRE parent — the rollup of its
 * specialisations' entries.
 */
export function statusFor(id: string): DisplayStatus {
  const own = status[id]?.status;
  if (own) return own;
  return rollup(specializationsOf(id).map((s) => status[s.id]?.status ?? "notSet"));
}

/** A CoSAI control's status is never authored: it rolls up from the catalogue controls that support it. */
export const controlStatusFor = (controlId: string): DisplayStatus =>
  rollup(mitigationsForControl(controlId).filter((m) => !m.parent).map((m) => statusFor(m.id)));

// --- Enable groups ----------------------------------------------------------------

const groupByControl = new Map(enablement.groups.flatMap((g) => g.mitigations.map((id) => [id, g] as const)));
const baselineIds = new Set(enablement.baseline);

/** The security domain a control is grouped under on Enable. Every pinned control has one. */
export const enableGroupFor = (controlId: string) => groupByControl.get(controlId);

/** Whether every AI deployment needs this control, whatever the architecture. */
export const isBaseline = (controlId: string) => baselineIds.has(controlId);
