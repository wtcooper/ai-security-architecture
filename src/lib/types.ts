/**
 * Types for the compiled CoSAI-RM dataset.
 *
 * Derived from the upstream JSON Schemas at risk-map/schemas/ in
 * cosai-oasis/secure-ai-tooling. Prose fields arrive from YAML as string arrays
 * (one entry per paragraph); the build step normalises them to Paragraph[].
 */

import type { FeedEvidence, FeedFit, FeedKind, FeedWeight, IncidentPerspective, SecurityToolKind, SecurityToolStatus } from "./feed-vocabulary";

/** An incident pattern's id (data/incident-patterns/): the `category` every deep dive and feed item carries. */
export type IncidentCategory = string;

export type Phase = "introduced" | "exposed" | "mitigated";
export const PHASES: Phase[] = ["introduced", "exposed", "mitigated"];

/**
 * Frameworks whose full published list is shown, not only the part that has something mapped
 * to it. An entry with nothing mapped is a finding worth surfacing, not an omission to hide.
 * The others are open-ended — ATLAS alone has 130 techniques — so only cited entries appear.
 *
 * Lives here because both the build check and the render need it, and disagreeing copies
 * silently drop the unmapped entries this list exists to show.
 */
export const FULL_LIST_FRAMEWORKS = [
  "owasp-top10-llm",
  "owasp-llm-2026",
  "stride",
  "owasp-agentic",
  "owasp-mcp",
  "nist-csf",
];

/** A paragraph of CoSAI prose, already split from the YAML block scalars. */
export type Paragraph = string | string[];

export interface ExternalReference {
  type: string;
  id: string;
  title: string;
  url: string;
}

/** Framework id -> list of mapped identifiers, e.g. { "owasp-top10-llm": ["LLM01:2025"] }. */
export type Mappings = Record<string, string[]>;

export interface Framework {
  id: string;
  name: string;
  fullName?: string;
  description?: string;
  baseUri?: string;
  version?: string | null;
  techniqueUriPattern?: string;
  documentUri?: string;
  applicableTo?: string[];
  /** True for a framework CoSAI does not carry, whose mappings are authored here. */
  authored?: boolean;
  /** One line, shown inline. The long form goes behind a disclosure. */
  summary?: string;
  /** Why it is here and whose judgement the mappings are. Required when authored. */
  attribution?: string;
  /** How the authored mappings were decided, and what was deliberately left unmapped. */
  mappingRationale?: string;
  /**
   * The framework id this one replaces. That framework is hidden from the UI. CoSAI also uses
   * it for an earlier edition of the same framework ("mitre-atlas@5.0.1"), which hides nothing.
   */
  supersedes?: string;
  /** CoSAI's edition identifier, e.g. "mitre-atlas@2026.09". */
  versionId?: string;
  /** Earlier editions CoSAI's mappings were carried forward from. */
  priorVersions?: string[];
  /**
   * Set by the build on the framework named by someone else's `supersedes`. Its data stays —
   * it is what CoSAI actually publishes, and the crosswalk is built from it — but it is not
   * offered as a lens, because an obsolete edition of a list is noise next to the current one.
   */
  superseded?: boolean;
}

/** Entity id -> framework entry ids, per entity kind. Personas carry no authored mappings. */
export type AuthoredMappings = {
  risks?: Record<string, string[]>;
  controls?: Record<string, string[]>;
  mitigations?: Record<string, string[]>;
};

/** An editorial note on a framework CoSAI does carry, where upstream has moved on. */
export interface FrameworkNote {
  headline: string;
  body: string;
  /** Where the newer edition's facts came from, when the edition itself is not open. */
  sourceNote?: string;
  link?: { label: string; url: string };
  /** Identifier translation, where a newer edition renumbered the list. */
  crosswalk?: FrameworkCrosswalkRow[];
}

export interface FrameworkCrosswalkRow {
  from: string;
  to: string;
  title: string;
  change: string;
}

/**
 * What one external-framework identifier means, in that framework's own words. CoSAI
 * publishes bare ids; this is the reference text for them. See data/frameworks/entries.yaml.
 */
export interface FrameworkEntryInfo {
  label: string;
  description: string;
  /** Set where the framework's own data disagrees with the version CoSAI declares. */
  note?: string;
  /** A per-entry deep link, where the framework has one (organisation catalogues). */
  url?: string;
  /** A heading the entry sits under in its own catalogue, e.g. a control domain. */
  group?: string;
  /** Category names sometimes have no official identifier. Never present our key as one. */
  identifierKind?: "official" | "repository-key";
  sourceLocation?: string;
  mappingNotes?: { kind: "controls"; entity: string; relationship: string; rationale: string }[];
}

export interface ComponentCategory {
  id: string;
  title: string;
  description?: Paragraph[];
  subcategory?: ComponentSubcategory[];
}

export interface ComponentSubcategory {
  id: string;
  title: string;
  description?: Paragraph[];
}

export interface Component {
  id: string;
  title: string;
  description?: Paragraph[];
  category: string;
  subcategory?: string;
  edges: { to?: string[]; from?: string[] };
  mappings?: Mappings;
  externalReferences?: ExternalReference[];
}

export interface Risk {
  id: string;
  title: string;
  shortDescription: Paragraph[];
  longDescription: Paragraph[];
  category: string;
  personas: string[];
  controls: string[];
  examples?: Paragraph[];
  tourContent?: Record<Phase, Paragraph[]>;
  mappings?: Mappings;
  lifecycleStage?: string[] | "all" | "none";
  impactType?: string[] | "all" | "none";
  actorAccess?: string[] | "all" | "none";
  externalReferences?: ExternalReference[];
}

export interface Control {
  id: string;
  title: string;
  description: Paragraph[];
  category: string;
  personas: string[];
  components: string[] | "all" | "none";
  risks: string[] | "all";
  mappings?: Mappings;
  lifecycleStage?: string[] | "all" | "none";
  impactType?: string[] | "all" | "none";
  actorAccess?: string[] | "all" | "none";
  externalReferences?: ExternalReference[];
}

export interface Persona {
  id: string;
  title: string;
  description: Paragraph[];
  responsibilities?: string[];
  identificationQuestions?: string[];
  /** CoSAI retains the two legacy SAIF personas, flagged as superseded. */
  deprecated?: boolean | string;
  mappings?: Mappings;
}

/** Shared shape for lifecycle-stage / impact-type / actor-access vocabularies. */
export interface Vocabulary {
  id: string;
  title: string;
  description?: Paragraph[];
}

/**
 * The status vocabulary an organisation sets on its own controls in data/org/controls.yaml.
 * Nothing ships with a status: a catalogue control with none of the organisation's controls
 * mapped to it reads "Not set". Every other status on the site is a rollup of those.
 */
export type Status = "enabled" | "inProgress" | "gap";
export type DisplayStatus = Status | "notSet";
export const STATUSES: Status[] = ["enabled", "inProgress", "gap"];

/** A catalogue control's status, worked out from the organisation's controls that map to it. */
export interface ControlRollup {
  status?: Status;
  note?: string;
}

/**
 * One of the organisation's own controls (data/org/controls.yaml). It maps to one or more
 * catalogue controls, and several may map to the same one. Pages show its name; its id is for
 * the organisation's records and is never shown.
 */
export interface OrgControl {
  id: string;
  name: string;
  status?: Status;
  /** Catalogue control ids it delivers: MITRE mitigations or authored specialisations. */
  maps: string[];
  note?: string;
  /** The organisation's policy, standard or evidence for it. */
  link?: string;
}

/**
 * Control families. Every control sits under exactly one NIST CSF 2.0 category; a pattern's
 * enterprise controls are the ones it pins, shown under those categories in CSF order. The
 * baseline is the subset every AI deployment needs, set up once and reused.
 */
export interface EnablementGroup {
  /** The CSF category id, e.g. "PR.AA". */
  id: string;
  /** The category's name, from data/frameworks/nist-csf.yaml. */
  title: string;
  /** The CSF function it belongs to: Govern, Identify, Protect, Detect, Respond or Recover. */
  function: string;
  blurb: string;
  /** The heading a reader sees: what the category is for, in everyday words. */
  plain: string;
  /** The blurb on one surface, keyed by surface id, where it reads differently there. */
  surfaces?: Record<string, { blurb?: string }>;
  mitigations: string[];
}

export interface Enablement {
  framework: "nist-csf";
  groups: EnablementGroup[];
  /** Controls every AI deployment needs, whatever the pattern. */
  baseline: string[];
}

/** A deployment surface where AI is consumed: endpoint, cloud you operate, vendor SaaS. */
export interface Surface {
  id: string;
  title: string;
  description?: Paragraph[];
}

export interface MitigationSurfaceInfo {
  /** Selected for customer deployment in this profile, not universal availability. */
  applies: boolean;
  responsibility: "customer-operated" | "customer-configurable" | "provider-inherited" | "not-applicable" | "unknown";
  /** How it shows up (or why it cannot) on this surface. */
  note?: string;
}

/**
 * A selected MITRE defensive technique or AI mitigation. No custom mitigation identifiers.
 * Upstream definitions are vendored; CoSAI mappings and deployment scope are authored here.
 */
export interface Mitigation {
  id: string;
  title: string;
  /** Short label for dense UI (matrix chips); falls back to title. */
  abbrev?: string;
  /** Primary CoSAI control category — the matrix row this mitigation lives in. */
  category: string;
  description: Paragraph[];
  kind: "function" | "support";
  origin: {
    framework: "MITRE D3FEND" | "MITRE ATLAS";
    version: string;
    entityType: "defensive-technique" | "mitigation" | "specialisation";
    url?: string;
  };
  /**
   * Set on an authored specialisation: the MITRE entry it narrows. A specialisation is one
   * actionable countermeasure where the parent is too coarse to pin or report on; it inherits
   * the parent's definition, controls and surfaces unless it overrides them.
   */
  parent?: string;
  /** The retired home-grown ids this entry restores; drives the data migration. */
  legacy?: string[];
  /** Practice items when the countermeasure is run as a process, beside any technology. */
  process?: { title: string; note: string }[];
  /** Authored implementation scope, separate from the upstream definition. */
  implementation: string;
  /** Implementation checks within the upstream function; never additional mitigation IDs. */
  features?: string[];
  controlMappings: { control: string; relationship: "supports"; rationale: string }[];
  /** Vendor-neutral example technology classes. */
  examples: string[];
  controls: string[];
  risks: string[];
  components: string[];
  /** Keyed by surface id; the build requires every declared surface to be present. */
  surfaces: Record<string, MitigationSurfaceInfo>;
  sources?: { title: string; url: string }[];
}

/**
 * ------------------------------------------------------------------ Reference architectures
 *
 * An architecture is a class of AI application drawn in the F5 reference-architecture grammar:
 * mitigation blocks connected by typed data paths, with risks and mitigations pinned onto
 * specific blocks and flows. Blocks are placed on an authored coarse grid (`col`, `row`), which
 * the boundary drawing lays out in the browser (components/drawing/layout.ts).
 */

/**
 * How a block is drawn and read. `service` is a mitigation block the operator runs; `provider`
 * is vendor-operated, with only the published interface drawn; `external` is data or services
 * outside the system that the agent reads or acts on; `governance` is the management plane;
 * `actor` is a person or peer system, drawn unboxed.
 */
export type BlockKind =
  | "actor"
  | "service"
  | "provider"
  | "external"
  | "governance"
  /** Pure containment — a sandbox, a shipped application, a tenant. Dashed, no items of its own. */
  | "boundary"
  /** An anonymous edge source: occupies a cell, draws nothing, so a line starts in empty space. */
  | "origin";

/** An icon-plus-label sub-component inside a block, as in F5's block internals. */
export interface ArchBlockItem {
  id: string;
  label: string;
  /** One of ICON_NAMES in icon-names.ts. */
  icon: string;
  note?: string;
  /** Risk-map anchor for this specific internal. */
  cosaiComponent?: string;
  /**
   * Mitigations this item implements, each of which must also be pinned on the architecture.
   * Their chip numbers render beside the item, so a reader can map a numbered control to the
   * technology that delivers it without hovering — most useful on the governance band, where
   * the items ARE the control technologies.
   */
  mitigations?: string[];
}

/**
 * An ownership zone (data/ONTOLOGY.md §4a), drawn as a labelled background band. A band says who
 * operates an environment, not a step in a pipeline; nothing in the external band connects into
 * an endpoint or cloud band (the build checks it).
 */
export interface ArchZone {
  id: string;
  /** Fixed per owner (data/reference/vocabulary.yaml); the build fills it in or fails. */
  title?: string;
  /**
   * Bands measure ONE axis: who operates the environment. They are surfaces — locations and
   * trust domains — never functions, and their titles are fixed catalogue-wide. "Crossing" is
   * deliberately not a band: a gateway is a thing that lives somewhere, so crossing-ness is a
   * property of the component. See data/ONTOLOGY.md §4a.
   *
   * `user`       the person's own devices and channels
   * `endpoint`   devices the organisation manages           (surfaceEndpoint)
   * `cloud`      infrastructure the organisation operates   (surfaceCloud)
   * `vendor`     vendor-operated environments under agreement (surfaceSaas)
   * `external`   outside the company, no agreement: public hubs, the open web, senders
   * `governance` the oversight band, drawn full-width beneath the others because it applies
   *              to all of them, including what may be reached externally
   */
  owner: "user" | "endpoint" | "cloud" | "vendor" | "external" | "governance";
  note?: string;
  /**
   * A few plain words for what this zone is on this pattern, shown after the canonical title on
   * the boundary drawing ("MANAGED ENDPOINT · developer's machine"). The title stays fixed.
   */
  gloss?: string;
}

/**
 * Spike grammar: a numbered data flow with its own identity. Flows are first-class here —
 * they carry what moves, the threats that ride them, and the controls that must apply — so a
 * reviewer designs the flow rather than inferring it from the connectors left between blocks.
 */
export interface ArchBlock {
  id: string;
  kind: BlockKind;
  /** Drawn as the tab on the block's top edge, uppercased. */
  title: string;
  /** Spike grammar: the ownership zone this block sits in. */
  zone?: string;
  /** For actor blocks and blocks without items. */
  icon?: string;
  /**
   * Containment. A block naming a `parent` is drawn inside it, on a grid local to that parent,
   * and nests to any depth — a sandbox holding a harness that itself holds a supervisor and its
   * subagents is three levels through one mechanism. Nested blocks stay ordinary blocks: they
   * keep their edges, pins, items and mitigation chips, which is what makes containment
   * expressible without breaking the flows.
   */
  parent?: string;
  /**
   * One short line for the boundary drawing's box, under the title. Where it is absent the box
   * shows the block's item labels, so the drawing never says less than the data.
   */
  summary?: string;
  /** Authored coarse grid position, within the parent when there is one. */
  col: number;
  row: number;
  /** Vertical span, for tall side columns like a governance plane. */
  rowSpan?: number;
  /**
   * The block's grid cell on the drawing, where it should differ from `col` and `row`.
   * Used to fold a wide zone into fewer columns.
   */
  cell?: { col: number; row: number; rowSpan?: number };
  note?: string;
  /** Risk-map anchor, so the block links back to the component it instantiates. */
  cosaiComponent?: string;
  items?: ArchBlockItem[];
  /**
   * Mitigations this block delivers, each of which must also be pinned somewhere on the
   * architecture. Their chip numbers render on the block. Used by the governance band, whose
   * services are call-outs naming where a numbered control is implemented — they are
   * deliberately unconnected, because governance is a set of services and processes that
   * apply across every band, not another hop in the data path.
   */
  mitigations?: string[];
}

/**
 * The connector classes. `primary` is any data flow inside the system — one green keeps the
 * drawings simple; `external` crosses into content or services nobody in the diagram operates.
 * There is no governance connector: the control plane is call-outs, not hops, and the dotted
 * "governance relationship" line was retired as noise nothing drew.
 */
export type PathClass = "primary" | "external";

export interface ArchEdge {
  from: string;
  to: string;
  path: PathClass;
  /** Drawn with arrowheads at both ends. */
  bidir?: boolean;
  /**
   * Only `from` opens this connection, and what comes back rides it: drawn with one arrowhead,
   * at `to`, and a walk may follow it in reverse as the reply. Every edge from our side to a
   * party outside any agreement is drawn this way — nothing external reaches back in.
   */
  outbound?: boolean;
  /**
   * For diagonal connections only: leave the source horizontally then turn (`hv`, the default),
   * or vertically then turn (`vh`). Authored when the default leg would cross another block —
   * the router is simple on purpose, and the fix for a collision is this hint or a better grid.
   * `hvh` runs along the gap beside the target's column and enters its facing side; `vhv` runs
   * along the gap above or below the target's row. Those two let blocks share a column or a row
   * with a neighbour the arrow would otherwise have to pass through. `under` leaves the bottom
   * of both blocks and runs beneath them — an escalation back to a person boxed in by the flow;
   * `over` is its mirror above them.
   */
  route?: "hv" | "vh" | "hvh" | "vhv" | "under" | "over";
  label?: string;
  note?: string;
  /**
   * For an edge whose ends sit in different zones: what the crossing passes through on our
   * side, where the derived answer (src/components/drawing/crossings.ts) is not the right one.
   */
  crossing?: { kind: CrossingKind; via: string };
}

/**
 * What stands in the path where a flow crosses a trust boundary: a control point we run, the
 * vendor's own governance, the person at the device, or nothing of ours at all.
 */
export type CrossingKind = "brokered" | "vendor" | "person" | "direct";
export const CROSSING_KINDS: CrossingKind[] = ["brokered", "vendor", "person", "direct"];

/** A risk tag pinned to a block or a flow, leader-lined like F5's OWASP tags. */
export interface RiskPin {
  risk: string;
  /** A block id, or an edge as "from->to". */
  at: string;
  note?: string;
}

/**
 * A mitigation pinned where it must be deployed — the numbered chips, F5's design-requirements
 * treatment. Numbering is the authored order, per architecture.
 */
export interface MitigationPin {
  mitigation: string;
  /** A block id, or an edge as "from->to". */
  at: string;
  /**
   * What to do at this spot on this pattern, as one plain sentence starting with a verb. This is
   * the headline of the control's row on Enable, written for someone who has to put it in place
   * and is not a security architect.
   */
  do: string;
  /** Why, in one or two plain sentences: what goes wrong without it. */
  why: string;
  /**
   * How to put it in place on any product, as numbered steps: what Enable shows before a platform
   * is chosen, and wherever no product setting delivers the control. Plain sentences, one action
   * each, no product names unless as an example; the last is a check where one can be made.
   */
  how?: string[];
  /** The precise version, for an architect: what the control does at this spot and what it does not. */
  note?: string;
  /**
   * On a pin placed on an arrow: the box that puts the control in place, where the rule
   * (`defaultEnforcedAt`: the arrow's destination when it is a control point, else its source)
   * names the wrong one, for example where the control is configured in the data store, the
   * identity provider or the agent. A block id of this pattern, never the box the rule already gives.
   */
  enforcedAt?: string;
}

/**
 * Boxes that are control points: what passes through them is checked there. A control pinned on an
 * arrow into one of these is put in place by it (the front end, the AI gateway, the package
 * registry); on any other arrow, by the box the call leaves.
 */
export const ENFORCEMENT_CONTROL_POINTS: ReadonlySet<string> = new Set(["entry", "gateway", "aiGateway", "registry"]);

/** The box the rule names for a pin, before any authored `enforcedAt`: a box pin's own box, an arrow's control point or source. */
export function defaultEnforcedAt(at: string): string {
  if (!at.includes("->")) return at;
  const [from, to] = at.split("->");
  return ENFORCEMENT_CONTROL_POINTS.has(to) ? to : from;
}

/** The box that puts a pinned control in place: the pin's authored `enforcedAt`, else the rule's. */
export const pinEnforcedAt = (pin: Pick<MitigationPin, "at" | "enforcedAt">): string => pin.enforcedAt ?? defaultEnforcedAt(pin.at);

/** One step of a scenario walk: an edge followed in a stated direction. */
export interface ScenarioStep {
  /** "from->to"; the reverse direction of a bidirectional edge is legal. */
  follow: string;
  /**
   * What this arrow carries on this walk, in a few words — shown on the sequence arrow. Falls
   * back to the edge's label, which is too generic once a walk crosses one edge for several
   * different reasons.
   */
  label?: string;
  note?: string;
  /*
   * The three below are set only on a walk as drawn for one platform (lib/shape.ts), never in a
   * pattern's file.
   */
  /** The step's number in the pattern's own walk, which every leg of a step split by an inserted box shares. */
  n?: number;
  /** A later leg of a step split by an inserted box: lit with the step, numbered only on its first leg. */
  continues?: boolean;
  /** The step's arrow is not drawn on this platform: why. The step is listed with this note and not drawn. */
  skipped?: string;
}

/**
 * A sequence data flow: ordered steps over the canvas, each following a real edge.
 *
 * One shape, and every instance behaves identically. The **walkthrough** happens to be the
 * complete walk through the architecture and is listed first; the **scenarios** are variations
 * on it. Nothing in the interface treats them differently — selecting any of them numbers its
 * steps onto the drawing, dims what it does not touch, and opens its sequence diagram below.
 *
 * The resting drawing carries no numbers at all. A number is only ever on a diagram because a
 * reader asked for that walk, which is what makes it mean one thing: the step you are on.
 *
 * This replaced a second, parallel mechanism. `flows:` named every route, carried its own
 * threat list and control list, and stamped its own badges — and it turned out that scenarios
 * visited no edge flows did not, and that every one of the 171 flow controls was already drawn
 * as a mitigation chip because the build required it. Two presentations of the same walk, one
 * of which carried almost no data of its own.
 */
export interface Scenario {
  title: string;
  /** One line on what the walk is for. Carried by the walkthrough; optional on a scenario. */
  moves?: string;
  steps: ScenarioStep[];
}

/**
 * A named real-world instance. The architecture itself stays vendor-neutral like the mitigation
 * taxonomy; product names are confined here, dated, and rendered as illustration. See
 * data/PROVENANCE.md.
 */
export interface ArchetypeExemplar {
  name: string;
  note: string;
  url?: string;
  /** When this was true, e.g. "2026-08". This field ages; the taxonomy should not. */
  asOf?: string;
  /**
   * The box this is an example of, on a hosted pattern: a framework fills the agent, an isolation
   * technology fills the sandbox. Absent where the example is the whole pattern (a product).
   */
  fills?: string;
}

export interface ArchetypeDeviation {
  subject: string;
  reason: string;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Archetype {
  id: string;
  /** The pattern's URL segment: its data file's name, e.g. "endpoint-coding-agent-third-party". */
  slug: string;
  /** One line on when the pattern applies, in the reader's words. From data/overlay/patterns.yaml. */
  useWhen: string;
  /** Search words a reader might type that the pattern's own text does not contain. */
  keywords: string[];
  /** One of Surface.id — the deployment surface this architecture lives on. */
  surface: string;
  /** Display order within the surface, most common archetype first. Unique per surface. */
  rank: number;
  title: string;
  /** Short label for dense UI; falls back to title. */
  abbrev?: string;
  /** One paragraph, shown in the picker. */
  summary: Paragraph[];
  /** What How it works opens with: what the pattern is and what sets it apart from its nearest neighbour, in a few sentences. */
  overview: string;
  description: Paragraph[];
  /** Why this is not a variant of the architecture next to it. */
  distinguishedBy?: Paragraph[];
  exemplars?: ArchetypeExemplar[];
  blocks: ArchBlock[];
  edges: ArchEdge[];
  /** Spike grammar only: ownership zones drawn as background bands. */
  zones?: ArchZone[];
  pins: { risks: RiskPin[]; mitigations: MitigationPin[] };
  /** The complete walk through the architecture; listed first among the sequence data flows. */
  walkthrough?: Scenario;
  /** Variations on it — the ways it goes wrong. Identical in behaviour to the walkthrough. */
  scenarios?: Scenario[];
  /**
   * Derived by the build from the risk pins, in pin order, deduplicated. The rail and the
   * cross-tab back-links read these, so they cannot drift from the drawing.
   */
  risks: string[];
  /** Derived from the mitigation pins the same way. */
  mitigations: string[];
  deviations?: ArchetypeDeviation[];
  sources: { title: string; url: string }[];
  /** Set only on a copy of the pattern drawn for one platform (lib/shape.ts), never in a pattern's file. */
  drawn?: DrawnShape;
}

/**
 * ------------------------------------------------------------------ Per-platform shapes
 *
 * A hosted pattern has one drawing, shared by every platform it is mapped onto: choosing a
 * platform changes the words in the boxes, not the shape. Where a platform's own documentation
 * shows a different shape (an extra hop, a component that runs outside your network, an arrow
 * that does not exist there, a flow that starts from another box, a flow the pattern does not
 * draw), its mapping records the change
 * and the platform's drawing is the pattern with the changes applied to a copy, before layout. A
 * hosting option's changes apply on top of its mapping's, less those of the mapping's changes it
 * names in `dropShape` (a change it drops carries an `id`). Everything else a platform does
 * differently stays prose (`differences`).
 */

/** A box on an existing arrow: the arrow becomes from->id->to. */
export interface ShapeInsert {
  /** camelCase, new on the pattern. */
  id: string;
  title: string;
  /** The box's one-liner, as on any box. */
  summary?: string;
  /** The arrow it sits on, "from->to" as the pattern authors it. */
  on: string;
  /** Its zone; the zone of `from` where absent. */
  zone?: string;
  /** How it is drawn: a component you run (the default), the provider's, or outside data or service. */
  kind?: "service" | "provider" | "external";
  /**
   * The labels of the two legs, from->id then id->to. The first leg keeps the arrow's label and the
   * second has none, unless given.
   */
  labels?: string[];
  /**
   * The box it is drawn inside, and its cell there, where the derived place is not the right one.
   * null draws it on its own, outside every box: for an arrow that leaves a box (from inside the
   * agent to a store beside it, say) where the new hop runs outside the box the arrow leaves.
   */
  parent?: string | null;
  col?: number;
  row?: number;
}

/**
 * A box drawn in another zone: the provider's, say, for a component that runs outside your network.
 * Or, for a box drawn inside another, its own zone: it is taken out of the box that holds it and
 * drawn beside it there, as its own box (a sandbox the agent calls rather than code in its process).
 */
export interface ShapeMove {
  block: string;
  /** The zone it is drawn in: another, or its own to take it out of the box that holds it. */
  zone: string;
  /** Its cell there, where the derived place is not the right one. */
  col?: number;
  row?: number;
  /**
   * For a box drawn inside another that now stands outside it: the label of the call arrow from
   * the box that held it, since being held no longer shows that it is called.
   */
  call?: string;
}

/**
 * An arrow the pattern does not draw: a flow that exists on this platform alone. Both ends are
 * boxes of the pattern or boxes an earlier change in the same list inserts.
 */
export interface ShapeAdd {
  from: string;
  to: string;
  label: string;
  /**
   * For an arrow whose ends stand in different trust zones, and only there: what it passes
   * through on our side, as a pattern's own crossing says. Its kind is derived from the ends.
   */
  crossing?: { via: string };
}

interface ShapeChangeBase {
  /**
   * camelCase, unique within the mapping and its hosting options: how a hosting option names this
   * change in `dropShape` where it does not hold there. Only a change some option drops needs one.
   */
  id?: string;
  /** One or two plain sentences: why it is drawn so here. Shown under How it works and in the drawing's hover help. */
  why: string;
  /** The vendor's or project's page that says so. */
  url: string;
  /**
   * Where the pins of an arrow this change takes away are drawn instead: a block id or an arrow
   * as "from->to" on this platform's drawing. An inserted box leaves them on its first leg and a
   * rerouted arrow takes them along unless this says otherwise; a dropped arrow that carries pins
   * must say.
   */
  pins?: string;
}

export type ShapeChange = ShapeChangeBase &
  (
    | { insert: ShapeInsert }
    | { move: ShapeMove }
    /** An arrow, "from->to", that does not exist on this platform. */
    | { drop: string }
    /** A flow that starts (or ends) at another box: the arrow `from` is drawn as `to`, which shares one end with it. */
    | { reroute: { from: string; to: string } }
    | { rename: { at: string; label: string } }
    | { add: ShapeAdd }
  );

export const SHAPE_KINDS = ["insert", "move", "drop", "reroute", "rename", "add"] as const;
export type ShapeKind = (typeof SHAPE_KINDS)[number];

/** What a copy of a pattern drawn for one platform carries about how it was changed. */
export interface DrawnShape {
  /** The pattern, platform and hosting option: unique per drawing, and its layout's cache key. */
  key: string;
  /** Where it is drawn, as a sentence names it: "on AWS", "on-premises, hosted on Knative Serving". */
  on: string;
  /** Block id -> why it is drawn so here: a box inserted, or moved to another zone. */
  boxes: Record<string, string>;
  /** Arrow key -> why: an arrow an insert, a reroute, a move, a rename or an add drew. */
  arrows: Record<string, string>;
  /** Each of the pattern's own arrows -> the arrows it is drawn as here, in order; empty where it is not drawn. */
  follows: Record<string, string[]>;
  /** The pattern's own arrows not drawn here -> why. */
  missing: Record<string, string>;
}

/**
 * ------------------------------------------------------------------ Controls guidance
 *
 * The rung below a reference architecture, for admins, architects and security teams: what an
 * organisation enforces around this class of system, and how. Authored in this repository
 * (data/reference/guidance/), one document per architecture. Developer-facing setup guidance
 * and starter templates deliberately live elsewhere (the ai-security-sdlc project); this layer
 * is the org-controls side only.
 */

/**
 * Whether the organisation's teams build this class of system or consume a vendor's. Framing
 * only — the audience is admins either way.
 */
export type GuidanceMode = "build" | "use" | "hybrid";

/** Maturity of one guidance document, rendered as a chip like the catalogue's review state. */
export type GuidanceStatus = "draft" | "reviewed";

export interface GuidanceLink {
  title: string;
  url: string;
}

/** Product-specific detail inside a tool entry: one admin-controlled surface of that product. */
export interface GuidanceToolItem {
  title: string;
  body: Paragraph[];
  links?: GuidanceLink[];
}

/**
 * ------------------------------------------------------------------ AI tooling registry
 *
 * Named products, one entity per product × reference architecture (data/tooling/). This is
 * the only layer that names vendors, so every entry carries the exemplar rule: dated (asOf)
 * and sourced from the vendor's own documentation, with each operator step linking to the page
 * that documents it.
 */

/** How the product reaches the user; a tool may ship as several of these. */
export type ToolSurfaceClass =
  | "endpointCli"
  | "ideExtension"
  | "desktopApp"
  | "browserExtension"
  | "cloudAgent"
  | "managedRuntime"
  | "chatIntegration"
  | "saasChat"
  | "officeAddin"
  | "ciIntegration"
  | "sdkFramework"
  | "selfHostedServer"
  | "remoteMcpServer"
  | "saasAgentPlatform"
  | "agenticBrowser";
export const TOOL_SURFACE_CLASSES: ToolSurfaceClass[] = [
  "endpointCli",
  "ideExtension",
  "desktopApp",
  "browserExtension",
  "cloudAgent",
  "managedRuntime",
  "chatIntegration",
  "saasChat",
  "officeAddin",
  "ciIntegration",
  "sdkFramework",
  "selfHostedServer",
  "remoteMcpServer",
  "saasAgentPlatform",
  "agenticBrowser",
];

export type ToolStatus = "ga" | "beta" | "preview" | "announced";

/**
 * Whether the vendor implements a pinned mitigation on this tool: natively, partially, not at
 * all, only through a third-party product (`external`), or nobody could verify (`unknown`).
 */
export type ToolCoverage = "native" | "partial" | "none" | "external" | "notApplicable" | "unknown";
export const TOOL_COVERAGES: ToolCoverage[] = ["native", "partial", "none", "external", "notApplicable", "unknown"];

/** A named shell of the product: CLI, IDE extension, desktop app, ... */
export interface ToolVariant {
  name: string;
  class: ToolSurfaceClass;
  url?: string;
  note?: string;
}

export interface ToolStep {
  title: string;
  body: Paragraph[];
  url?: string;
}

/** The vendor's implementation of one mitigation pinned on the tool's architecture. */
export interface ToolControl {
  mitigation: string;
  coverage: ToolCoverage;
  /** Where the control is set: a managed file, an MDM key, an admin-console path. */
  mechanism?: string;
  steps?: ToolStep[];
  /** When the steps were checked against the vendor's page, e.g. "2026-09-10". */
  verified?: string;
  note?: string;
  /**
   * Where an absence or an integration claim was checked, for rows with no operator step: the
   * page that shows the vendor offers nothing, names the integration point, or explains why the
   * control does not apply. Not a configuration page — the coverage word never links here.
   */
  evidence?: { title: string; url: string }[];
  migration?: MitigationMigrationEvidence;
}

/**
 * How a setting is applied — the channel an administrator uses. A setting reachable two ways
 * (an admin-console toggle that MDM can also push) lists both.
 */
export type SettingVia = "mdm" | "adminConsole" | "configFile" | "apiCli" | "identityProvider" | "cloudPolicy" | "clusterPolicy" | "code";
export const SETTING_VIAS: SettingVia[] = ["mdm", "adminConsole", "configFile", "apiCli", "identityProvider", "cloudPolicy", "clusterPolicy", "code"];

/** The admin area a setting sits in, in the order a console is usually worked through. */
export type SettingArea = "identity" | "data" | "tools" | "network" | "audit" | "sharing";
export const SETTING_AREAS: SettingArea[] = ["identity", "data", "tools", "network", "audit", "sharing"];

/**
 * One security-relevant setting a product or cloud exposes, with the baseline value this
 * catalogue recommends for it (data/tooling/BASELINE.md). Rows are the unit of the Enable tab's
 * tools step: what to set, where, to what, and which controls on the drawing it delivers.
 */
export interface ProductSetting {
  /** Unique within its product (or cloud), camelCase; the key data/org/products.yaml uses. */
  id: string;
  /** The setting's name exactly as the vendor's page gives it. */
  name: string;
  /** Where it lives: an admin-console path, a policy or settings key, a CLI flag. */
  where: string;
  setVia: SettingVia[];
  area: SettingArea;
  /** The value out of the box, where the vendor documents one. */
  default?: string;
  /** The baseline value, with how to apply it where that takes more than a word. */
  recommended: string;
  /**
   * The recommended value in a few words ("On", "Deny", "EgressDisabled", "Required on every write"),
   * where `recommended` is a sentence. Shown as the value to set; `recommended` then explains it.
   */
  value?: string;
  /** One line: the path the recommended value closes. */
  why: string;
  /** Controls this setting delivers; each must be pinned on the drawing it is shown on. */
  mitigations: string[];
  /** The plan or licence it needs, when it is not on every plan. */
  requires?: string;
  /** The vendor page that documents it. */
  url: string;
  /** When the setting's name and url were checked, e.g. "2026-10-30". */
  verified: string;
  /** A read-only command that shows whether the setting is at its recommended value. */
  check?: SettingCheck;
  /**
   * In a platform's file: the framework or server software this row belongs to, when the row is
   * not the platform's own setting. It applies if that box is built with it.
   */
  builtWith?: string;
  /**
   * On a platform whose boxes carry options (on-premises): the product this row belongs to, as
   * the options name it ("LiteLLM" for the option "LiteLLM Proxy"). It is shown as "If you use
   * LiteLLM". Absent: the row applies whatever is chosen (your own code, a process).
   */
  product?: string;
  /**
   * True when the row is not a setting or configuration (a named field, toggle, policy, config
   * key, IAM or policy statement, or IdP or console setting an admin sets to a value) but a
   * practice: a process, an organisational arrangement, an architecture choice or your own code.
   * It is shown as "How:" with `recommended`, one plain sentence, and never as a value to set: it
   * carries no `value` and no `check`. A row set only in `code` is always a practice.
   */
  practice?: true;
}

/** The languages an implementation's code is written in, as its block is labelled. */
export const IMPLEMENT_LANGS = ["terraform", "cli", "json", "yaml", "bicep", "powershell", "bash", "python", "typescript", "toml", "hcl", "rego", "xml", "ini"] as const;
export type ImplementLang = (typeof IMPLEMENT_LANGS)[number];

/** Code that applies a setting's recommended value: complete once its <placeholders> are filled. */
export interface ImplementCode {
  lang: ImplementLang;
  /** What it is, in a few words: "Terraform, hashicorp/aws", "AWS CLI", "managed-settings.json". */
  label: string;
  /** The reference page every resource, argument, command, flag or key in it is spelled as on. */
  url: string;
  text: string;
}

/**
 * How to put one setting row's recommended value in place (data/implement/<product>.yaml): the
 * screen's clicks in order, and the code where the vendor has a way to apply it as code. Kept out
 * of the dataset every page loads: the build writes it to public/data/implement/<product>.json,
 * and Enable fetches it when a control is opened.
 */
export interface Implementation {
  /** When the steps, names and code were checked against their pages, e.g. "2026-12-03". */
  verified: string;
  /** One click or field per step, with the screen's own labels, in the order the screen gives them. */
  steps?: string[];
  code?: ImplementCode[];
  /** One sentence where it matters: a prerequisite, a limit, or that there is no API for it. */
  note?: string;
}

/** One product's implementations, by setting id, as public/data/implement/<product>.json holds them. */
export interface ProductImplementations {
  product: string;
  settings: Record<string, Implementation>;
}

/**
 * How to look at a setting without changing it. The command only reads, is taken from the
 * vendor's command reference, and has not been run by this project: a reader runs it in their own
 * account. What changes a setting is its Implementation (data/implement/), kept apart so a check
 * stays safe to run anywhere.
 */
export interface SettingCheck {
  /** One line to paste, with identifiers as <placeholders>. */
  command: string;
  /** What a passing result looks like. */
  expect: string;
  /** The reference page for the command. */
  url: string;
}

/** The first word of an operation that only reads, and of one that does not. */
export const READ_ONLY_VERB = /^(get|describe|list|show|view|lookup|search|batch-get|head|read)(-|$)/;
export const CHANGING_VERB =
  /^(create|delete|put|update|set|apply|remove|attach|detach|enable|disable|start|stop|run|add|modify|patch|replace|import|register|deregister|tag|untag|invoke|send|publish|terminate|reboot|revoke|grant|deploy|exec|edit|scale|rollout|restore|reset|rotate|associate|disassociate|rm|mv|cp)(-|$)/;

/** Why a check's command is not acceptable, or null when it only reads. */
export function checkCommandProblem(command: string): string | null {
  const line = command.trim();
  if (!line || /\n/.test(line)) return "is one line";
  // Quoted values and <placeholders> are not shell syntax; what is left must have none.
  if (/[|;&><`]|\$\(/.test(line.replace(/'[^']*'|"[^"]*"|<[A-Za-z0-9_-]+>/g, ""))) return "has no pipes, redirects or chained commands";
  // The operation is among the bare words before the first option.
  const words = line.split(/\s+/);
  const firstOption = words.findIndex((w) => w.startsWith("-"));
  const bare = (firstOption === -1 ? words : words.slice(0, firstOption)).slice(1);
  const changing = bare.find((w) => CHANGING_VERB.test(w));
  if (changing) return `only reads ("${changing}" changes something)`;
  if (!bare.some((w) => READ_ONLY_VERB.test(w))) return "names an operation that only reads (get, describe, list, show)";
  return null;
}

/** Whether the organisation has a product, a cloud or one of their settings switched on. */
export type AdoptionStatus = "enabled" | "testing" | "notEnabled";
export const ADOPTION_STATUSES: AdoptionStatus[] = ["enabled", "testing", "notEnabled"];

/** The organisation's entry for one product or cloud in data/org/products.yaml. */
export interface ProductStatusEntry {
  status?: AdoptionStatus;
  note?: string;
  /** `link` is the organisation's own module, policy or runbook that applies the setting. */
  settings?: Record<string, { status?: AdoptionStatus; value?: string; note?: string; link?: string }>;
  /**
   * Platforms only: which ways of hosting the organisation has approved, keyed by a hosting
   * option's id (`aks`, `containerApps`, `foundryAgentService`). It turns the general comparison
   * into a specific answer for the organisation's own builders.
   */
  hosting?: Record<string, { status?: AdoptionStatus; note?: string }>;
  /**
   * Clouds and on-premises only: what the organisation runs for a component in place of the
   * reference service. Keyed by a block id (every pattern on this platform that has the block)
   * or "<pattern id>/<block id>" (that pattern only, which wins).
   */
  components?: Record<string, ComponentChoice>;
}

/** The organisation's own approved service for one component, and where its module or runbook lives. */
export interface ComponentChoice {
  /** What the organisation runs there, as it should read on the drawing. */
  uses: string;
  /** The organisation's module, golden path or runbook for it. */
  link?: string;
  note?: string;
}

/** One block of a cloud architecture bound to the cloud service that plays it. */
export interface CloudBinding {
  block: string;
  /** The service, or for a block with no managed equivalent, what you run yourself. */
  service: string;
  /** The vendor's page for the service, as checked on `verified`. Absent for what is not a cloud service. */
  url?: string;
  /** The day the row was last checked against the vendor's documentation (YYYY-MM-DD). */
  verified?: string;
  note?: string;
  /** True when no managed service fills the block: the organisation builds or runs it. */
  build?: boolean;
  /**
   * The framework or server software the platform's own guides build this box with. A default,
   * not a requirement: the platform says where the box runs, and what it is built with is the
   * builder's choice.
   */
  builtWith?: string;
  /**
   * The products an organisation chooses between for this box on this platform, open source and
   * commercial; one may be `recommended`, the rest are not ranked. Where a platform has options, `service` names the role, not a product.
   */
  options?: TechOption[];
  /**
   * The option a security architect should default to for this box on this platform, by its exact
   * `name` among `options` (the owner's decision of 2026-12-02). On a named
   * cloud usually the bound service; on a platform with a recommended pack, that pack's product for
   * the box. The other options stay one click away. Authored with `recommendedWhy`.
   */
  recommended?: string;
  /** The security reason for `recommended`, in at most 140 characters; says so where the choice is a close call. */
  recommendedWhy?: string;
  /** Notes on the bound service itself: its limits, edition requirements, preview status, quirks. */
  watch?: WatchNote[];
}

/** A limit, an edition requirement, a preview status or a quirk, with the page that says so. */
export interface WatchNote {
  text: string;
  url?: string;
}

/** A product that can fill a role on a platform. Options are not ranked; a binding may name one as `recommended`. */
export interface TechOption {
  /** As its vendor or project names it. */
  name: string;
  kind: "open" | "commercial";
  /** Its own page. */
  url: string;
  /** What sets it apart, in one line of at most 160 characters. */
  note?: string;
  /** Ids of the platform's packs it is part of: the pack's product for this box. */
  packs?: string[];
  /** Its limits, edition requirements, preview status and quirks. */
  watch?: WatchNote[];
}

/** Words of a name, for comparing names that differ only in case and punctuation. */
const words = (s: string) => ` ${s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;

/**
 * True when an option's name names a product: it is the product ("LiteLLM Proxy"), or carries the
 * product's name as whole words ("Envoy Gateway in front of LiteLLM" names LiteLLM; "Red Hat build
 * of Keycloak" names Keycloak). A setting's `product` is matched to the options this way.
 */
export const namesProduct = (optionName: string, product: string): boolean => words(optionName).includes(words(product));

export const PACK_COMPARE = [
  ["licence", "Licence"],
  ["support", "Support"],
  ["covers", "What it covers"],
  ["bringYourOwn", "What you bring"],
  ["integration", "What comes integrated"],
  ["effort", "What your team operates"],
] as const;
export type PackCompareKey = (typeof PACK_COMPARE)[number][0];

/**
 * A set of technologies their vendor or project documents as working together, that
 * organisations adopt together. A platform pack fills most roles; an add-on replaces some roles of
 * any platform pack. A pack's product for a box is the box's option whose `packs` names it.
 */
export interface TechPack {
  /** camelCase, unique on the platform; the key in the address (`stack=`, `addons=`). */
  id: string;
  name: string;
  kind: "open" | "commercial" | "mixed";
  scope: "platform" | "addon";
  vendor?: string;
  url?: string;
  asOf: string;
  status: "ga" | "preview" | "mixed";
  /** Two sentences: what it is and who runs it. */
  summary: string;
  /** One sentence: when an organisation chooses it. */
  fits: string;
  compare: Record<PackCompareKey, string>;
  /** Where its vendor documents two of its products working together. */
  integrations?: { between: string[]; what: string; url: string }[];
  sources: string[];
  /**
   * True for the one platform pack this catalogue recommends on its platform (at most one), whose
   * products the recommended options on each box it fills come from. Authored with `why`.
   */
  recommended?: true;
  /** The security reason for recommending the pack, in at most 140 characters. */
  why?: string;
}

/** What a supporting service is for, in the words a builder would look for it under. */
export const CLOUD_ROLES = ["identity", "network", "keys", "secrets", "registry", "logging", "ingress", "other"] as const;
export type CloudRole = (typeof CLOUD_ROLES)[number];

/**
 * A place where a cloud does not follow the pattern's drawing in a way the drawing cannot show: a
 * flow that holds only if the builder makes it so, or behaves otherwise there. A difference the
 * drawing can show (an extra hop, a box elsewhere, an arrow that is not there, or one only that
 * platform has) is drawn instead, with `shape`. A difference is stated, never hidden.
 */
export interface CloudDifference {
  /** A flow as "from->to", or a block id. */
  at: string;
  /** What happens on this cloud instead, and what the builder does about it, in plain words. */
  text: string;
  url?: string;
}

/** A service a builder must also stand up on this cloud that is not a box on the drawing. */
export interface CloudSupportingService {
  service: string;
  role: CloudRole;
  why: string;
  url?: string;
}

/** One first-party architecture as built on one cloud: its services, and the settings that secure it. */
export interface CloudImplementation {
  architecture: string;
  /** The cloud's own published reference architecture(s) this implementation follows. */
  reference: GuidanceLink[];
  summary?: Paragraph[];
  asOf: string;
  bindings: CloudBinding[];
  /** Ids into the cloud's settings, in the order they read on this architecture. */
  settings: string[];
  /** The day the component rows and flows were last checked against the vendor's documentation. */
  verified?: string;
  /** Where this cloud does not follow the drawing. */
  differences?: CloudDifference[];
  /** Services needed on this cloud that are not boxes on the drawing. */
  alsoNeeded?: CloudSupportingService[];
  /** The vendor's own pages for building this: a quickstart, tutorial or reference implementation. */
  quickstart?: GuidanceLink[];
  /**
   * The ways this platform can host the pattern, compared row for row. One is `mapped`: the
   * components and settings above describe it. Absent where only one way has been mapped.
   */
  hosting?: HostingOption[];
  /** Where this platform's drawing has another shape than the pattern's, in the order they apply. */
  shape?: ShapeChange[];
}

/**
 * Who runs the thing a hosted pattern is about: the agent, the MCP server, the model server, the
 * training job or the sandbox. On your own cluster and on the platform's own runtime the pattern
 * is the same and only some components and settings change; on a managed service the vendor
 * runs it, so the pattern's own components and settings no longer describe it. For an agent that
 * is a different pattern, which the option names.
 */
export const HOSTING_KINDS = ["cluster", "runtime", "managed"] as const;
export type HostingKind = (typeof HOSTING_KINDS)[number];

/**
 * The rows every hosting option is compared on, in the order they are read. No ranking. The
 * labels here are the general ones; a pattern words them for what it hosts (cloud/model.ts).
 */
export const HOSTING_COMPARE = [
  ["runs", "Who runs it"],
  ["patching", "Who patches the runtime"],
  ["data", "Where data is processed and kept"],
  ["network", "Private networking and outbound control"],
  ["identity", "The identity it runs as"],
  ["accepts", "What it accepts"],
  ["workload", "How it handles the work"],
  ["portability", "What moving off it involves"],
  ["effort", "What your team operates"],
  ["fits", "When the vendor says it fits"],
] as const;
export type HostingCompareKey = (typeof HOSTING_COMPARE)[number][0];

export interface HostingOption {
  /** camelCase, unique within the mapping; the key in the address and in data/org/products.yaml. */
  id: string;
  kind: HostingKind;
  /** The service as the vendor names it. */
  name: string;
  url?: string;
  asOf?: string;
  /** True for the one option the mapping's components and settings describe. */
  mapped?: boolean;
  /** One plain, sourced sentence per row; the same rows for every option. */
  compare: Record<HostingCompareKey, string>;
  /** The vendor pages the comparison rests on. */
  sources?: string[];
  /** Managed only, and only where another pattern draws it (an agent): that pattern, and the product catalogued on it. */
  pattern?: string;
  tool?: string;
  /** Managed only: what the service lets you do, as its documentation lists it. */
  offers?: { name: string; what: string; url?: string }[];
  /** A variant on the same pattern (not the mapped one): only what changes. */
  summary?: string;
  bindings?: CloudBinding[];
  /** Settings of the mapped option that do not apply, and library settings that take their place. */
  dropSettings?: string[];
  addSettings?: string[];
  /** Differences of the mapped option that no longer hold, by place; and this option's own. */
  dropDifferences?: string[];
  differences?: CloudDifference[];
  alsoNeeded?: CloudSupportingService[];
  quickstart?: GuidanceLink[];
  /** The ids of the mapping's changes of shape that do not hold on this variant: it is drawn without them. */
  dropShape?: string[];
  /** A variant's own changes of shape, applied after the mapping's (less those it drops). */
  shape?: ShapeChange[];
}

/** A cloud platform: its security-relevant settings, and how each first-party architecture is built on it. */
export interface CloudPlatform {
  /** ^cloud[A-Z] — shares the namespace data/org/products.yaml keys products by. */
  id: string;
  name: string;
  short: string;
  /**
   * True for infrastructure the organisation owns and operates itself (its own data centre): no
   * provider runs any part, so a component is played by software the organisation deploys.
   */
  selfManaged?: boolean;
  /**
   * Hosted patterns this platform cannot be the place for, each with the reason and the pattern
   * to use there instead (a provider-run service has no equivalent in your own data centre).
   */
  notOffered?: { architecture: string; why: string; instead?: string }[];
  /** How the organisation's own boundary is titled on the drawing when this platform is chosen. */
  boundary?: string;
  /**
   * Where the organisation chooses the products itself (its own data centre): the sets of products
   * documented to work together. The options on each box say which pack each belongs to.
   */
  packs?: TechPack[];
  settings: ProductSetting[];
  implementations: CloudImplementation[];
}

/** Retained pre-migration evidence is not a new coverage attestation. */
export interface MitigationMigrationEvidence {
  from: string[];
  reviewRequired: boolean;
  original: Record<string, unknown>[];
}

export interface ToolVendor {
  id: string;
  name: string;
  url?: string;
  /** Trust centre or security page. */
  trust?: string;
}

export interface Tool {
  id: string;
  vendor: string;
  /** Product family the entity belongs to, e.g. "Claude Code", "GitHub Copilot". */
  family: string;
  name: string;
  surfaceClasses: ToolSurfaceClass[];
  variants?: ToolVariant[];
  /**
   * The one reference architecture this product instantiates. It fixes the reference control
   * set — the drawing's pinned mitigations — so a product inherits "what controls this category
   * of tool needs" from the architecture and only records how the vendor implements each one.
   * A product with two runtimes (a local and a cloud form) is two entities.
   */
  architecture: string;
  /**
   * On a hosted pattern, the box or boxes this is used to build: a framework fills the agent, a
   * server fills the inference runtime. It is what separates "what you build it with" from "where
   * it runs" (a cloud or the organisation's own data centre): the two are chosen independently.
   */
  fills?: string[];
  /** On a hosted pattern, what kind of thing it is and the other patterns it builds. */
  builder?: ToolBuilder;
  /**
   * Set when the product is a service of one platform (a cloud's managed agent service): the
   * platform's id. Choosing that platform then implies this product, so it is not offered as a
   * separate choice, and its settings count towards the platform's coverage of the pattern.
   */
  platform?: string;
  status?: ToolStatus;
  /** When these facts were verified against the vendor's docs, e.g. "2026-09". */
  asOf: string;
  summary: Paragraph[];
  /** Plans, inference location, routing, what leaves the device — a definition list. */
  facts?: { label: string; value: string; url?: string }[];
  /** Admin-configuration detail, rendered on the Controls-guidance panel and the tool page. */
  items: GuidanceToolItem[];
  /** Tool-specific emphasis on risks pinned on the architecture. */
  riskNotes?: { risk: string; note: string }[];
  controls: ToolControl[];
  /** The security-relevant settings the product exposes, with the baseline value for each. */
  settings?: ProductSetting[];
  advisories?: { title: string; url: string; date?: string }[];
  sources: GuidanceLink[];
}

/**
 * What a framework or server on a hosted pattern is, in the terms someone choosing one needs:
 * the kind, one line on what it does, its languages, how widely it is used and the other hosted
 * patterns it builds. A framework is not tied to one pattern: an agent framework builds a chat
 * agent, a single agent workflow and a multi-agent one alike, so it is offered on each, with
 * the settings that deliver the controls that pattern pins.
 */
export type BuilderKind = "framework" | "providerSdk" | "codingAgent" | "server";

export interface ToolBuilder {
  kind: BuilderKind;
  /** What it is and what it is for, in one plain line (at most 150 characters). */
  what: string;
  /** The languages it has a supported library for, e.g. ["Python", "TypeScript"]. */
  languages: string[];
  /** How widely it is used: monthly downloads of its main package, to order the choices. */
  usage?: { downloads: number; registry: string; package: string; asOf: string; url: string };
  /** The other hosted patterns it builds, the boxes it fills on each, and the page that shows it can. */
  also?: { architecture: string; fills: string[]; url: string }[];
}

export interface GuidanceItem {
  title: string;
  /**
   * The mitigations this guidance directs the organisation to deploy. Each must be pinned on
   * the architecture — guidance cannot recommend something the drawing does not show, the same
   * discipline controlsForArchetype() applies to controls.
   */
  mitigations: string[];
  body: Paragraph[];
  /** Refs into the tool registry, where product specifics exist. */
  tools?: string[];
  links?: GuidanceLink[];
}

export interface Guidance {
  /** The architecture this document implements; also fixes the filename. */
  archetype: string;
  mode: GuidanceMode;
  status: GuidanceStatus;
  attribution: string;
  overview: Paragraph[];
  items: GuidanceItem[];
  sources: GuidanceLink[];
}

/** Resolved highlight sets for one risk, per phase. */
export interface RiskOverlay {
  risk: string;
  source: "saif" | "authored";
  introduced: string[];
  exposed: string[];
  mitigated: string[];
  /** True when `mitigated` came from risk.controls -> control.components. */
  mitigatedDerived: boolean;
}

export interface IncidentSource {
  title: string;
  url: string;
  publisher?: string;
  date?: string;
}

export interface IncidentStep {
  n: number;
  title: string;
  phase: Phase;
  narrative: string;
  /**
   * CoSAI components and boundary actors this step touches. Optional: it feeds the Components
   * page's boundary actors only; the replay itself runs on `path`.
   */
  components?: string[];
  /**
   * The step on the incident's reference architecture: edges as "from->to" (the reverse of a
   * bidirectional edge is legal) and, for what happens inside a component, block ids. The
   * Incidents page replays the step by lighting exactly these, so a drawing change is a
   * build failure here rather than a silently wrong replay.
   */
  path: string[];
  risks?: string[];
  cves?: string[];
  sources?: IncidentSource[];
}

export interface IncidentRelated {
  title: string;
  date?: string;
  note: string;
  sources?: IncidentSource[];
}

/** A control pinned on the incident's drawing that would have broken the chain. */
export interface IncidentBreak {
  control: string;
  /** One line: where in the chain it bites. */
  how: string;
}

export interface Incident {
  id: string;
  title: string;
  /** One or two sentences: what happened. The list row and the page header both lead with it. */
  subtitle: string;
  /** "YYYY-MM" when it last came to light (the latest event or disclosure); the list sorts on it, newest first. */
  date: string;
  dateRange: string;
  /** The incident pattern it is an exemplar of: an id in data/incident-patterns/. */
  category: IncidentCategory;
  /** "target" = the AI system was attacked. "weapon" = an AI agent ran the attack. */
  perspective: "target" | "weapon";
  /** The reference architecture the incident is replayed on. */
  archetype: string;
  /** Set when the account rests on one report or on figures nobody has confirmed. */
  caveat?: string;
  summary: string[];
  /** The 3–5 controls, each pinned on the drawing, that would have broken the chain. */
  breaks: IncidentBreak[];
  risks: string[];
  /** CoSAI controls; kept for the older case studies, no longer shown or required. */
  controls?: string[];
  patterns?: string[];
  cves?: string[];
  steps: IncidentStep[];
  alsoSeen?: IncidentRelated[];
  sources: IncidentSource[];
}

/**
 * ------------------------------------------------------------------ The feed
 *
 * The AI security daily (data/feed/<YYYY-MM>.yaml): every real AI security incident tracked, and
 * the product updates, security tools, launches, guidance and research that change how AI is
 * secured, in two or three lines each, each weighed (headline, notable or brief) and, where it
 * belongs to one, under a story (data/feed/stories.yaml). The incident files above are the deep
 * dives: the few incidents that teach something new, told step by step. An incident points at
 * the deep dive that tells it, when there is one. The feed is not in the dataset every page
 * loads: the build writes it apart (src/data/generated/feed.json, read at build time by the pages
 * that show a few items, and one file per month under public/data/feed/, which /feed/ loads as the
 * reader opens older weeks). The change to the site an item implies (its `update` in the YAML) is
 * review material and is not part of an item as the site has it.
 */

/** A security tool as the item that announced it shows it. */
export interface SecurityToolRef {
  id: string;
  name: string;
  by: string;
  kind: SecurityToolKind;
  status: SecurityToolStatus;
  url: string;
}

export interface FeedItem {
  /** Unique across every feed file; kebab-case. Also the item's anchor on the feed page. */
  id: string;
  /** What kind of item it is. An item written before kinds existed is an incident. */
  kind: FeedKind;
  /** How much it weighs: a headline (at most three a day), notable, or a brief (folded by default). */
  weight: FeedWeight;
  /** "YYYY-MM-DD": the day it came to light (its first announcement). Inside the month its file is named for; the weeks group by it. */
  date: string;
  /** "YYYY-MM-DD": the day the daily run filed it. Latest is the newest of these days, and "new since your last visit" counts by it. */
  added: string;
  /** At most 90 characters. */
  title: string;
  /** At most 280 characters: the TL;DR, one to three plain sentences. */
  summary: string;
  /** At most 160 characters: why it matters for security, in one line. Every kind but an incident has one. */
  why?: string;
  /** Who announced it. */
  vendor?: string;
  /** Products on the site it touches: tooling ids (data/tooling/). */
  products?: string[];
  /** Controls it delivers or changes: catalogue ids (a MITRE mitigation or a cap-* specialisation). */
  controls?: string[];
  /** The story it belongs to (data/feed/stories.yaml): its items are shown together, newest first. */
  story?: string;
  /** Derived: the story's title. */
  storyTitle?: string;
  /** Derived: the deep dive the story belongs to, when it has one. */
  storyIncident?: string;
  /** Incidents only: the incident pattern it is filed under, an id in data/incident-patterns/. */
  category?: IncidentCategory;
  /** Incidents only. */
  perspective?: IncidentPerspective;
  /** Incidents only. */
  evidence?: FeedEvidence;
  /** Incidents only: set when the item only loosely fits its incident pattern; `fitNote` says why. */
  fit?: FeedFit;
  /** At most 160 characters: what about it the incident pattern does not cover. */
  fitNote?: string;
  /** Zero to three patterns it touches; for an incident, the patterns it would replay on. */
  patterns: string[];
  /** Incidents only: the deep dive that tells it, as its own file or as one of its "also seen" entries. */
  incident?: string;
  cves?: string[];
  /** Derived: the security tools (data/security-tools/) that name this item as their announcement. */
  securityTools?: SecurityToolRef[];
  /** One to three, the primary first. */
  sources: IncidentSource[];
}

/** An incident: the kind of item that is filed under an incident pattern and carries evidence. */
export type IncidentFeedItem = FeedItem & { kind: "incident"; category: IncidentCategory; perspective: IncidentPerspective; evidence: FeedEvidence };

export const isIncidentItem = (f: FeedItem): f is IncidentFeedItem => f.kind === "incident";

/** A story (data/feed/stories.yaml): items shown together under one title. */
export interface FeedStory {
  /** Kebab-case; a settings roll-up is `settings-<toolId>-<YYYY>-w<NN>`. */
  id: string;
  /** At most 90 characters. */
  title: string;
  /** The deep dive it belongs to (data/incidents/), when it has one. */
  incident?: string;
}

/** The overviews (data/feed/overviews.yaml): a day's and a week's major events, in plain sentences. */
export interface FeedOverviews {
  /** A day the run filed items on (their `added`); at most 400 characters each. */
  days: { date: string; overview: string }[];
  /** `week` is the Monday the ISO week starts on; at most 600 characters each. */
  weeks: { week: string; overview: string }[];
}

/** An item as site search reads it: its title, kind and day, and its incident pattern if it is an incident. */
export interface FeedTitle {
  id: string;
  kind: FeedKind;
  date: string;
  title: string;
  category?: IncidentCategory;
}

/**
 * A section of /feed/ before its items are loaded: how many items it holds, of each kind, and
 * what it says when folded (its overview, or the titles of its headlines when it has none).
 */
export interface FeedSpan {
  count: number;
  /** Items of each kind, so the section's count follows the kind chips. */
  kinds: Record<string, number>;
  /** From data/feed/overviews.yaml. */
  overview?: string;
  /** Without an overview: the titles of its headlines (or, with none, of its first notable items). */
  headlines?: string[];
}

/**
 * What /feed/ knows before it has loaded a month: the months there are and how many items each
 * holds, the newest day and every week as sections, and the counts the filters start from.
 * Written by the build as public/data/feed/index.json.
 */
export interface FeedIndex {
  /** Every item, of every kind. */
  total: number;
  /** The newest day the run filed items on (their `added`); empty for an empty feed. */
  latest: string;
  /** Newest first: "YYYY-MM" and how many items it holds. */
  months: { month: string; count: number }[];
  /** Items of each kind. */
  kinds: Record<string, number>;
  /** Incidents under each incident pattern, of each evidence, and naming each pattern: the Incidents page's filters. */
  incidents: { category: Record<string, number>; evidence: Record<string, number>; pattern: Record<string, number> };
  /** The items filed on the newest `added` day, as the Latest section. Absent for an empty feed. */
  day?: FeedSpan & { date: string };
  /** Every week that has items, newest first, each by the Monday it starts on. */
  weeks: (FeedSpan & { week: string })[];
}

/** What the Incidents page's report list knows before it has loaded a month. */
export type FeedMonthsIndex = Pick<FeedIndex, "months" | "incidents">;

/**
 * ------------------------------------------------------------------ Security tools
 *
 * Open-source and commercial tools that protect AI systems (data/security-tools/<id>.yaml), each
 * listed under the catalogue controls it helps deliver. Shown on each control's page as "Tools
 * that deliver it", and on the feed item that announced it. Kept out of the dataset every page
 * loads: the controls page is given them when it is built.
 */
export interface SecurityTool extends SecurityToolRef {
  /** At most 160 characters. */
  what: string;
  /** One to four catalogue controls it helps deliver. */
  controls: string[];
  /** "YYYY-MM-DD". */
  released: string;
  /** The feed item that announced it. */
  feed?: string;
}

/**
 * ------------------------------------------------------------------ Incident patterns
 *
 * How AI systems are being attacked, clustered from the real incidents
 * (data/incident-patterns/<NN>-<slug>.yaml). Every deep dive and feed item carries one as its
 * `category`. The authored part says what it is and what stops it; its deep dives, feed items and
 * the patterns it lands on are derived by the build, never written.
 */
export interface IncidentPatternStop {
  /** A control in the catalogue (a MITRE mitigation or a cap-* specialisation). */
  control: string;
  /** At most 160 characters: where it bites for this incident pattern. */
  how: string;
}

export interface IncidentPatternContrast {
  /** The id of the nearest incident pattern. */
  pattern: string;
  /** At most 160 characters: the line between the two. */
  why: string;
}

/** A pattern an incident pattern's incidents replay on, and how often. */
export interface IncidentPatternLanding {
  /** The pattern's id. */
  pattern: string;
  /** Distinct incidents: feed items naming it, and deep dives on it that no feed item of theirs already counts. */
  count: number;
  /** Feed items that name it. */
  feed: number;
  /** Deep dives replayed on it. */
  deepDives: number;
}

export interface IncidentPatternAuthored {
  /** camelCase; the key feed items and deep dives carry in `category`. */
  id: string;
  /** kebab-case; its address, /incidents/<slug>/. Never a deep dive's id. */
  slug: string;
  order: number;
  /** At most 60 characters. */
  name: string;
  /** At most 140 characters: one line, what happens. */
  short: string;
  /** "YYYY-MM-DD": when the incident pattern was added. */
  since: string;
  /** At most 700 characters: what it is, why it happens to AI systems, what is at stake. */
  overview?: string;
  /** Three to five steps, each at most 160 characters: the chain in general terms. */
  howItWorks?: string[];
  /** Two to four, each at most 140 characters: what it looks like when it happens. */
  signs?: string[];
  /** Two to six controls from the catalogue. */
  stops?: IncidentPatternStop[];
  /** Risk ids. */
  risks?: string[];
  /** OWASP ids, as the threat models write them (LLM01:2026, ASI01, MCP01:2025). */
  owasp?: string[];
  /** MITRE ATLAS technique ids from the vendored release. */
  atlas?: string[];
  /** One to three: the nearest incident patterns and the line between them. */
  notSameAs?: IncidentPatternContrast[];
}

export interface IncidentPattern extends IncidentPatternAuthored {
  /** Derived: the deep dives filed under it, newest first. */
  deepDives: string[];
  /** Derived: how many feed items are filed under it. The items stay out of the dataset every page loads. */
  feedCount: number;
  /** Derived: the patterns it lands on, most often first. */
  landsOn: IncidentPatternLanding[];
}

/**
 * ------------------------------------------------------------------ Threat models
 *
 * One short threat model per pattern (data/reference/threat-models/<slug>.yaml), read as the
 * pattern page's Threat model tab from the executive summary down. Each threat is placed on the
 * pattern's own boxes and arrows, names the risks it is, the MITRE ATLAS techniques and OWASP
 * items it maps to, and the controls pinned on the pattern that break it. Text names things;
 * ids go only in the id fields.
 */
export const THREAT_RATINGS = ["critical", "high", "medium", "low"] as const;
/** Inherent, for the deployment the model's `scope` describes. */
export type ThreatRating = (typeof THREAT_RATINGS)[number];
/** What shows the threat is real: an incident, a CVE or advisory, research, or nothing yet. */
export const THREAT_EVIDENCE = ["observed", "disclosed", "research", "theoretical"] as const;
export type ThreatEvidence = (typeof THREAT_EVIDENCE)[number];
/** The OWASP lists a threat model may name. The LLM Top 10 applies to every pattern. */
export const THREAT_LISTS = ["owasp-llm-2026", "owasp-agentic", "owasp-mcp"] as const;

export interface ThreatActor {
  who: string;
  /** What they can reach, at most 120 characters. */
  access: string;
  /** What they are after, at most 80 characters. */
  wants: string;
}

export interface Threat {
  /** T1, T2, ... in order, most severe first. */
  id: string;
  title: string;
  rating: ThreatRating;
  evidence: ThreatEvidence;
  /** How it happens on this pattern, at most 320 characters. */
  story: string;
  /** One to four boxes or arrows of the pattern where it happens: block ids or "from->to" (either direction). */
  at: string[];
  /** Risk catalogue ids. */
  risks: string[];
  /** MITRE ATLAS technique or sub-technique ids, in the vendored release. */
  atlas: string[];
  /** OWASP ids, from the lists the model names. */
  owasp: string[];
  /** One to five controls pinned on the pattern that break it. */
  controls: string[];
  incidents?: string[];
  /** At most two: evidence no catalogued incident covers. */
  refs?: { title: string; url: string }[];
}

/** An item of a named OWASP list that no threat names, and why. */
export interface ThreatCoverage {
  id: string;
  why: string;
}

export interface ThreatModel {
  /** The pattern's id. */
  pattern: string;
  /** "YYYY-MM-DD". */
  reviewed: string;
  /** The executive summary, at most 600 characters. */
  summary: string;
  /** Where risk concentrates, at most 300 characters. */
  concentrates: string;
  /** The deployment the ratings assume, at most 300 characters. */
  scope: string;
  /** The OWASP lists that apply, in THREAT_LISTS; the LLM Top 10 always. */
  lists: string[];
  assets: string[];
  actors: ThreatActor[];
  threats: Threat[];
  coverage: ThreatCoverage[];
  /** Design review questions. */
  questions: string[];
}

/** A MITRE ATLAS technique a threat model uses, as the vendored release names it. */
export interface AtlasTechnique {
  id: string;
  /** "LLM Prompt Injection: Indirect" for a sub-technique. */
  name: string;
  /** The tactics it achieves, by name. */
  tactics: string[];
}

/** Everything the app renders, emitted by scripts/build-data.ts. */
export interface Dataset {
  meta: {
    cosaiRef: string;
    generatedAt: string;
    counts: Record<string, number>;
  };
  componentCategories: ComponentCategory[];
  components: Component[];
  risks: Risk[];
  riskCategories: { id: string; title: string }[];
  controls: Control[];
  controlCategories: { id: string; title: string }[];
  personas: Persona[];
  frameworks: Framework[];
  /** framework id -> entry id -> reference text. */
  frameworkEntries: Record<string, Record<string, FrameworkEntryInfo>>;
  /**
   * Mappings authored in this repository rather than published by CoSAI, kept apart from
   * `risk.mappings` so the two are never silently merged.
   * framework -> "risks" | "controls" -> entity id -> entry ids.
   */
  authoredMappings: Record<string, AuthoredMappings>;
  /** framework id -> editorial note. */
  frameworkNotes: Record<string, FrameworkNote>;
  lifecycleStages: Vocabulary[];
  impactTypes: Vocabulary[];
  actorAccessLevels: Vocabulary[];
  overlays: RiskOverlay[];
  /** The deep dives (data/incidents/), in file order. */
  incidents: Incident[];
  /** The incident patterns (data/incident-patterns/), by `order`, with what is derived from the deep dives and the feed. */
  incidentPatterns: IncidentPattern[];
  surfaces: Surface[];
  /** Authored specialisations of MITRE mitigations, also merged into `mitigations`. */
  specializations: Mitigation[];
  specializationsAttribution: string;
  mitigations: Mitigation[];
  /** Provenance statement for the mitigations overlay, carried for YAML round-tripping. */
  mitigationsAttribution: string;
  /** Retired local IDs resolve to all replacement functions, never just the first child. */
  mitigationAliases: Record<string, string[]>;
  mitigationGaps: { control: string; assessment: "unmapped" | "partial"; missing: string; related: string[] }[];
  archetypes: Archetype[];
  guidance: Guidance[];
  vendors: ToolVendor[];
  tools: Tool[];
  /** Provenance statement for the tool registry; each guidance document carries its own. */
  toolingAttribution: string;
  /** Catalogue control id -> its status, worked out from the organisation's controls mapped to it. */
  status: Record<string, ControlRollup>;
  /** The organisation's own controls, in the order it lists them (data/org/controls.yaml). */
  orgControls: OrgControl[];
  /** Tool or cloud id -> the organisation's adoption status and per-setting status, from data/org/products.yaml. */
  productStatus: Record<string, ProductStatusEntry>;
  /** The clouds and the on-premises data centre, and how each hosted pattern is built on them, from data/clouds/. */
  clouds: CloudPlatform[];
  enablement: Enablement;
  /** One per pattern that has one (data/reference/threat-models/), in pattern order. */
  threatModels: ThreatModel[];
  /** The ATLAS techniques the threat models use: id -> name and tactics, from the vendored release. */
  atlasTechniques: Record<string, AtlasTechnique>;
  /** The tools and platforms with a file under data/implement/: public/data/implement/<id>.json is there to fetch. */
  implemented?: string[];
  /** Enable as a playbook, per pattern (data/playbook/<pattern>.yaml); the light copy carries only which patterns have one. */
  playbooks?: PatternPlaybook[];
  /** The shared services step 3 sets up on every pattern (data/playbook/enterprise.yaml). */
  playbookEnterprise?: PlaybookService[];
  /**
   * Set on the light copy the browser is given (src/lib/data-split.ts): the detail only one page
   * shows is left out, and that page loads it. Never set on dataset.json.
   */
  partial?: boolean;
}

// --- Enable as a playbook (data/playbook/) -------------------------------------------------------

/** A standard or framework a process step follows. */
export interface PlaybookStandard {
  name: string;
  url: string;
}

/** What kind of work a step is. Recorded, not shown on every step. */
export type PlaybookStepKind = "people" | "process" | "technology";

/** One step of a playbook: one action, the settings it puts in place, and for some, what to use and the standard it follows. */
export interface PlaybookStep {
  text: string;
  /** Setting ids (rows of the products chosen) this step puts in place. Only those of the products chosen show. */
  sets?: string[];
  kind?: PlaybookStepKind;
  /** What to use, per platform or product id, "*" for any other. */
  use?: Record<string, string>;
  standard?: PlaybookStandard;
  /** On an endpoint pattern: the devices this step is for; on every device when left out. */
  on?: string[];
}

export interface PlaybookCode {
  lang: ImplementLang;
  label: string;
  url: string;
  text: string;
}

/** How one component of the drawing is built on one path. */
export interface PlaybookComponent {
  block: string;
  /** Its name in the build, where the drawing's would mislead. */
  title?: string;
  steps: PlaybookStep[];
  code?: PlaybookCode[];
}

/** A way to deploy a pattern on one platform: a hosting option of its mapping, or the mapping itself (null). */
export interface PlaybookTarget {
  host: string | null;
  label: string;
  /** One line: who runs what. */
  line: string;
  /** For a fall-back: what you would be missing to land here. */
  ifNot?: string;
}

/** A device an endpoint pattern runs on: an operating system or a machine. */
export interface PlaybookDevice {
  id: string;
  label: string;
  line?: string;
}

export interface PatternPlaybook {
  pattern: string;
  /** The day the steps were last checked against their vendors' pages. */
  verified?: string;
  /** Cloud patterns: per platform id, the best practice first, then the fall-backs. */
  targets?: Record<string, PlaybookTarget[]>;
  /** Endpoint patterns: the devices to choose from, the recommended first. */
  devices?: PlaybookDevice[];
  /** Endpoint and SaaS patterns: the product recommended as the best practice. */
  recommended?: string;
  /** How each path is built: "<platform>:<host or mapped>" on a cloud pattern, a product id otherwise. */
  builds?: Record<string, PlaybookComponent[]>;
  /** Steps this pattern adds to a shared service of step 3, by the service's id. */
  enterprise?: Record<string, PlaybookStep[]>;
}

/** A shared service step 3 sets up: the governance box it belongs to, or one of its own. */
export interface PlaybookService {
  id: string;
  title: string;
  line: string;
  steps: PlaybookStep[];
}
