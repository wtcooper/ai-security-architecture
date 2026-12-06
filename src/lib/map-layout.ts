/**
 * Hand-authored SVG geometry for the CoSAI Risk Map.
 *
 * ONE diagram, all 42 CoSAI components (the October 2026 agentic component model), laid out
 * in the stacked style of the original SAIF map — model creation flowing bottom-up into the
 * model, model usage above it, and the agent expanded into the perception / reasoning /
 * rendering frame SAIF used for its agent view. CoSAI's External tools category sits in a
 * column on the right, where SAIF drew the external sources an agent reaches out to.
 *
 * What the build enforces (see checkMapFidelity in scripts/build-data.ts):
 *
 *  1. COVERAGE      — every CoSAI component is drawn exactly once, and nothing else is.
 *  2. BANDS         — each box sits in the band `bandFor()` gives it, so any divergence from
 *                     CoSAI's own classification has to be declared in BAND_DEVIATIONS.
 *  3. EDGE HONESTY  — every arrow drawn is a real CoSAI edge, and every CoSAI edge is drawn,
 *                     nested, carried by a channel's port tags, or listed in UNDRAWN_EDGES
 *                     with a reason. Nothing invented, nothing silently dropped.
 *
 * On (3): CoSAI's October release declares 96 edges. Drawing all of them turns the picture
 * into a wiring diagram, and CoSAI's own generated diagram does not draw them all either.
 * Its ADR-036 lifts the audit sink, and routes each fan-out that would cross the whole
 * diagram through a pair of labelled ports instead of a line. The map does the same: the
 * audit writes are lifted (UNDRAWN_EDGES), and the identity and authorization consults, the
 * runtime-hosting substrate and the tool registry's endpoint check are CHANNELS, a tag where
 * they leave and a matching tag where they land. Every edge also stays on the Components tab,
 * which lists each component's full "receives from / sends to", and any of these hidden sets
 * can be drawn on the map on demand (LINK_LAYERS, routed in map-links.ts).
 *
 * Arrows drawn dashed (`soft`) are the consult edges ADR-030 D9 says are not data flow;
 * `both` draws a mirrored pair CoSAI declares in each direction as one double-headed line,
 * as CoSAI's own emitter collapses them.
 */
import type { BandId } from "./bands";

export type { BandId };

export interface Band {
  id: BandId;
  label: string;
  /** The CoSAI grouping this band renders, shown small beneath the label. */
  sublabel: string;
  /** Hover text on the band's label, where the label departs from CoSAI's wording. */
  hint?: string;
  y: number;
  height: number;
  /** A column band beside the others rather than a full-width row; labelled across its top. */
  x?: number;
  width?: number;
}

export interface Box {
  /** CoSAI component id. Every box on this map is a real component. */
  id: string;
  /** Second line, for the group boxes that carry SAIF's transformation wording. */
  sublabel?: string;
  /** This component visually contains others, as SAIF drew Perception. */
  group?: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Larger type for the anchor nodes. */
  emphasis?: boolean;
  /** Smaller type for the thin orchestration bars. */
  compact?: boolean;
  /** A sink whose incoming edges are lifted: the box states how many components write to it. */
  liftedSink?: boolean;
}

/**
 * A grouping box. Not a CoSAI component — CoSAI's Agent is a subcategory, not one element —
 * but it is the shape practitioners point at, so it is drawn as a parent box and can be
 * selected for an explanation of what it contains. Other subcategories are named by a FRAME.
 */
export interface Group {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  band: BandId;
  hint: string;
  /** The CoSAI components this group is made of. */
  members: string[];
}

export interface Edge {
  from: string;
  to: string;
  d: string;
  /** Dashed: a consult or containment relation (CoSAI ADR-030 D9), not a data flow. */
  soft?: boolean;
  /** CoSAI declares this edge in both directions; drawn once with a head at each end. */
  both?: boolean;
}

/** A light frame naming a CoSAI subcategory. Not selectable; it only says what is inside. */
export interface Frame {
  id: string;
  /** CoSAI's subcategory title. */
  label: string;
  /** Lighter text after the label, where the frame sits outside its CoSAI category. */
  note?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  hint: string;
}

export const WIDTH = 1226;
/** Left edge of the coloured bands; the rails and band labels sit to its left. */
export const BAND_LEFT = 92;
/** Right edge of the Application and Model bands; the External tools column sits beyond. */
export const MAIN_RIGHT = 920;
/** Right edge of the coloured bands. Boundary actors sit outside this, to read as external. */
export const BAND_RIGHT = 1170;
export const HEIGHT = 1054;
/** Headroom above the diagram for the User actor, which sits outside the system. */
export const TOP_MARGIN = 48;

export const BANDS: Band[] = [
  {
    id: "application",
    label: "Application",
    sublabel: "Application core · Agent",
    y: 26,
    height: 326,
    width: MAIN_RIGHT - BAND_LEFT,
  },
  {
    id: "externalTools",
    // CoSAI calls this category External tools, but its own Tool Server "can range from a local
    // subprocess sharing the host's user context to a multi-tenant remote service", so the
    // column is named for its subcategory: the path a tool call travels, wherever the tool runs.
    label: "Tool Invocation Path",
    sublabel: "Local or remote tools · CoSAI's External tools",
    hint: "CoSAI's External tools category. A tool server can be a local subprocess on the user's machine or a remote service; this column is the path a tool call travels, not a statement that the tool runs outside your organisation.",
    x: 932,
    width: BAND_RIGHT - 932,
    y: 152,
    height: 404,
  },
  {
    id: "model",
    label: "Model",
    sublabel: "Model core · Orchestration",
    y: 364,
    height: 192,
    width: MAIN_RIGHT - BAND_LEFT,
  },
  {
    id: "modelInfrastructure",
    label: "Infrastructure",
    sublabel: "Identity · Registries · Deployment · Model training",
    y: 568,
    height: 236,
  },
  {
    id: "dataInfrastructure",
    label: "Data Infrastructure",
    sublabel: "Data components",
    y: 816,
    height: 208,
  },
];

/** The band a point falls in. Column bands are checked first, since they sit beside rows. */
export function bandAt(x: number, y: number): BandId | undefined {
  const inside = (b: Band) =>
    y >= b.y &&
    y < b.y + b.height &&
    x >= (b.x ?? BAND_LEFT) &&
    x < (b.x ?? BAND_LEFT) + (b.width ?? BAND_RIGHT - BAND_LEFT);
  return BANDS.find((b) => b.x !== undefined && inside(b))?.id ?? BANDS.find(inside)?.id;
}

export const RAILS = [
  { label: "Model usage", y: 26, height: 530 },
  { label: "Model creation", y: 568, height: 456 },
];

export const GROUPS: Group[] = [
  {
    id: "agent",
    label: "Agent",
    x: 122,
    y: 150,
    w: 790,
    h: 194,
    band: "application",
    hint: "CoSAI's Agent subcategory: perception (with the system instructions and the user's query inside it), a reasoning core, rendering, a consent surface, the agent's network enforcement point and its tool transport channel. Memory and retrieval are not part of it: CoSAI files them under Model, reached through model serving.",
    members: [
      "componentAgentInputHandling",
      "componentAgentSystemInstruction",
      "componentAgentUserQuery",
      "componentReasoningCore",
      "componentAgentConsentSurface",
      "componentAgentOutputHandling",
      "componentAgentNetworkPolicyEnforcementPoint",
      "componentAgentToolTransport",
    ],
  },
];

export const GROUP_IDS = GROUPS.map((g) => g.id);

/**
 * CoSAI subcategories drawn as a light frame with their name, where the band alone does not
 * say which subcategory a box belongs to. CoSAI's own diagram nests a subgraph per
 * subcategory; these frames are the same idea, kept to the places it helps.
 */
export const FRAMES: Frame[] = [
  {
    id: "orchestration",
    label: "Orchestration",
    x: 122,
    y: 370,
    w: 548,
    h: 82,
    hint: "CoSAI's Orchestration subcategory, in its Model category: memory, retrieved content and their handlers. CoSAI reaches it only through model serving and calls it the served model's own machinery, so it sits with the model, not inside the agent.",
  },
  {
    id: "toolNetworkControls",
    label: "Tool network controls",
    x: 938,
    y: 200,
    w: 226,
    h: 96,
    hint: "CoSAI's Tool network controls subcategory: the tool provider's network enforcement point. The rest of the column is CoSAI's Tool invocation path.",
  },
  {
    id: "identity",
    label: "Identity",
    x: 112,
    y: 576,
    w: 180,
    h: 220,
    hint: "CoSAI's Identity subcategory. The enforcement points consult it for a verdict; it carries no traffic. Its tag lists the five places it is consulted, each marked with a matching tag, as CoSAI's own diagram does.",
  },
  {
    id: "modelTraining",
    label: "Model training",
    note: "CoSAI: Model",
    x: 630,
    y: 576,
    w: 284,
    h: 220,
    hint: "CoSAI files training, evaluation and framework code under its Model category. SAIF drew them in the creation layer beneath the model, and so does this map, so the creation pipeline reads bottom-up in one column.",
  },
];

export const BOXES: Box[] = [
  // --- Application core -----------------------------------------------------------------
  // CoSAI's application loop: in through the network enforcement point and input handling,
  // out through output handling and back to the enforcement point, with the consent surface
  // between output and input.
  { id: "componentApplicationNetworkPolicyEnforcementPoint", x: 116, y: 36, w: 172, h: 102 },
  { id: "componentApplicationInputHandling", x: 312, y: 36, w: 210, h: 26, compact: true },
  { id: "componentApplicationConsentSurface", x: 312, y: 74, w: 210, h: 26, compact: true },
  { id: "componentApplicationOutputHandling", x: 312, y: 112, w: 210, h: 26, compact: true },
  { id: "componentApplication", x: 548, y: 36, w: 200, h: 102, emphasis: true },

  // --- Agent · perception, reasoning, rendering ------------------------------------------
  // Perception is a parent box: CoSAI routes System Instructions and User Query into it, and
  // SAIF drew it containing them.
  { id: "componentAgentInputHandling", sublabel: "Input Transformation", group: true, x: 134, y: 198, w: 156, h: 136 },
  { id: "componentAgentSystemInstruction", x: 144, y: 248, w: 136, h: 38 },
  { id: "componentAgentUserQuery", x: 144, y: 290, w: 136, h: 38 },
  { id: "componentReasoningCore", x: 306, y: 206, w: 156, h: 64, emphasis: true },
  { id: "componentAgentConsentSurface", x: 306, y: 280, w: 156, h: 54 },
  { id: "componentAgentOutputHandling", sublabel: "Output Transformation", x: 478, y: 198, w: 156, h: 136 },

  // --- Agent · the agent's gate and its wire to the tools ---------------------------------
  { id: "componentAgentNetworkPolicyEnforcementPoint", x: 650, y: 198, w: 156, h: 136 },
  { id: "componentAgentToolTransport", x: 820, y: 198, w: 86, h: 136 },

  // --- Model · orchestration, reached only through serving ---------------------------------
  { id: "componentOrchestrationInputHandling", x: 134, y: 392, w: 130, h: 52 },
  { id: "componentMemory", x: 282, y: 396, w: 226, h: 18, compact: true },
  { id: "componentRAGContent", x: 282, y: 424, w: 226, h: 20, compact: true },
  { id: "componentOrchestrationOutputHandling", x: 526, y: 392, w: 130, h: 52 },

  // --- Model core ------------------------------------------------------------------------------
  // Serving is the model's only runtime door: everything reaching the model arrives through it.
  { id: "componentModelServing", x: 134, y: 470, w: 486, h: 58 },
  { id: "componentTheModel", x: 650, y: 470, w: 258, h: 58, emphasis: true },

  // --- Tool invocation path ------------------------------------------------------------------
  { id: "componentToolNetworkPolicyEnforcementPoint", x: 944, y: 222, w: 214, h: 66 },
  { id: "componentToolInputHandling", x: 944, y: 316, w: 102, h: 44 },
  { id: "componentToolOutputHandling", x: 1056, y: 316, w: 102, h: 44 },
  { id: "componentAuthorizationPolicyEnforcementPoint", x: 944, y: 378, w: 150, h: 62 },
  { id: "componentToolServer", x: 944, y: 462, w: 214, h: 30 },
  { id: "componentTools", x: 944, y: 508, w: 214, h: 36 },

  // --- Infrastructure · identity ---------------------------------------------------------------
  { id: "componentIdentityProvider", x: 130, y: 600, w: 150, h: 36 },
  { id: "componentAuthorizationPolicyDecisionPoint", x: 130, y: 648, w: 150, h: 58 },
  { id: "componentFederationProxy", x: 130, y: 718, w: 150, h: 46 },

  // --- Infrastructure · registry and storage beneath serving, and the audit sink -------------
  { id: "componentModelRegistry", x: 312, y: 600, w: 150, h: 44 },
  { id: "componentModelStorage", x: 476, y: 600, w: 136, h: 36 },
  { id: "componentAuditRecordRepository", x: 332, y: 690, w: 260, h: 48, liftedSink: true },

  // --- Infrastructure · training, beneath the model ------------------------------------------
  { id: "componentModelTrainingTuning", x: 690, y: 636, w: 180, h: 44 },
  { id: "componentModelFrameworksAndCode", x: 640, y: 728, w: 136, h: 44 },
  { id: "componentModelEvaluation", x: 800, y: 728, w: 106, h: 44 },

  // --- Infrastructure · tool registry, and the hosting substrate ------------------------------
  // The isolation runtime is the confinement both hosting substrates run in (CoSAI's ADR-030
  // D9 types those two edges as containment), so it is drawn around them.
  { id: "componentToolRegistry", x: 944, y: 596, w: 214, h: 56 },
  { id: "componentIsolationRuntime", group: true, x: 944, y: 664, w: 214, h: 132 },
  { id: "componentToolHosting", x: 956, y: 700, w: 190, h: 30 },
  { id: "componentRuntimeHosting", x: 956, y: 738, w: 190, h: 50 },

  // --- Data infrastructure ----------------------------------------------------------------------
  { id: "componentDataStorage", x: 300, y: 830, w: 520, h: 32 },
  { id: "componentTrainingData", x: 300, y: 876, w: 520, h: 32 },
  { id: "componentDataFilteringAndProcessing", x: 270, y: 922, w: 580, h: 32 },
  { id: "componentDataSources", x: 200, y: 968, w: 720, h: 38, emphasis: true },
];

/**
 * CoSAI's edges that are drawn. Routed short and local, in SAIF's idiom. The rest are shown
 * by nesting (CONTAINMENT_EDGES), through a pair of port tags (CHANNELS), or listed with a
 * reason (UNDRAWN_EDGES).
 */
export const EDGES: Edge[] = [
  // --- Model creation, bottom up -------------------------------------------------------
  { from: "componentDataSources", to: "componentDataFilteringAndProcessing", d: "M 560 968 L 560 956" },
  { from: "componentDataFilteringAndProcessing", to: "componentTrainingData", d: "M 560 922 L 560 910" },
  { from: "componentTrainingData", to: "componentDataStorage", d: "M 560 876 L 560 864" },
  { from: "componentDataStorage", to: "componentModelTrainingTuning", d: "M 789 830 L 789 682" },
  { from: "componentModelFrameworksAndCode", to: "componentModelTrainingTuning", d: "M 708 728 L 708 682" },
  { from: "componentModelEvaluation", to: "componentModelTrainingTuning", d: "M 853 728 L 853 682" },
  { from: "componentModelTrainingTuning", to: "componentTheModel", d: "M 858 636 L 858 530" },
  { from: "componentTheModel", to: "componentModelEvaluation", d: "M 896 528 L 896 726" },
  { from: "componentModelTrainingTuning", to: "componentModelStorage", d: "M 690 658 L 544 658 L 544 638" },
  { from: "componentModelTrainingTuning", to: "componentModelRegistry", d: "M 690 658 L 387 658 L 387 646" },
  { from: "componentModelRegistry", to: "componentModelStorage", d: "M 462 618 L 474 618" },
  { from: "componentModelRegistry", to: "componentModelServing", d: "M 387 600 L 387 530" },
  { from: "componentModelStorage", to: "componentModelServing", d: "M 544 600 L 544 530" },

  // --- The model's only runtime door ------------------------------------------------------
  { from: "componentModelServing", to: "componentTheModel", both: true, d: "M 622 499 L 648 499" },
  { from: "componentTheModel", to: "componentModelServing", both: true, d: "M 622 499 L 648 499" },

  // --- Application core -------------------------------------------------------------------
  { from: "componentApplicationNetworkPolicyEnforcementPoint", to: "componentApplicationInputHandling", d: "M 288 49 L 310 49" },
  { from: "componentApplicationInputHandling", to: "componentApplication", d: "M 522 49 L 546 49" },
  { from: "componentApplication", to: "componentApplicationOutputHandling", d: "M 548 125 L 524 125" },
  { from: "componentApplicationOutputHandling", to: "componentApplicationNetworkPolicyEnforcementPoint", d: "M 312 125 L 290 125" },
  { from: "componentApplicationOutputHandling", to: "componentApplicationConsentSurface", d: "M 417 112 L 417 102" },
  { from: "componentApplicationConsentSurface", to: "componentApplicationInputHandling", d: "M 417 74 L 417 64" },

  // --- The application's gate: to the agent's gate and to serving --------------------------
  { from: "componentApplicationNetworkPolicyEnforcementPoint", to: "componentAgentNetworkPolicyEnforcementPoint", both: true, d: "M 202 140 L 202 144 L 726 144 L 726 196" },
  { from: "componentAgentNetworkPolicyEnforcementPoint", to: "componentApplicationNetworkPolicyEnforcementPoint", both: true, d: "M 202 140 L 202 144 L 726 144 L 726 196" },
  { from: "componentApplicationNetworkPolicyEnforcementPoint", to: "componentModelServing", both: true, d: "M 114 87 L 104 87 L 104 499 L 132 499" },
  { from: "componentModelServing", to: "componentApplicationNetworkPolicyEnforcementPoint", both: true, d: "M 114 87 L 104 87 L 104 499 L 132 499" },

  // --- Inside the agent ----------------------------------------------------------------------
  { from: "componentAgentNetworkPolicyEnforcementPoint", to: "componentAgentInputHandling", d: "M 664 198 L 664 186 L 212 186 L 212 196" },
  { from: "componentAgentInputHandling", to: "componentReasoningCore", d: "M 290 239 L 304 239" },
  { from: "componentReasoningCore", to: "componentAgentOutputHandling", d: "M 462 239 L 476 239" },
  { from: "componentAgentOutputHandling", to: "componentAgentNetworkPolicyEnforcementPoint", d: "M 634 250 L 648 250" },
  { from: "componentAgentOutputHandling", to: "componentAgentConsentSurface", d: "M 478 307 L 464 307" },
  { from: "componentAgentConsentSurface", to: "componentAgentInputHandling", d: "M 306 307 L 292 307" },

  // --- The agent's gate: to serving and out along the tool wire ------------------------------
  { from: "componentAgentNetworkPolicyEnforcementPoint", to: "componentModelServing", both: true, d: "M 726 336 L 726 458 L 604 458 L 604 468" },
  { from: "componentModelServing", to: "componentAgentNetworkPolicyEnforcementPoint", both: true, d: "M 726 336 L 726 458 L 604 458 L 604 468" },
  { from: "componentAgentNetworkPolicyEnforcementPoint", to: "componentAgentToolTransport", both: true, d: "M 806 266 L 818 266" },
  { from: "componentAgentToolTransport", to: "componentAgentNetworkPolicyEnforcementPoint", both: true, d: "M 806 266 L 818 266" },
  { from: "componentAgentToolTransport", to: "componentToolNetworkPolicyEnforcementPoint", both: true, d: "M 908 266 L 942 266" },
  { from: "componentToolNetworkPolicyEnforcementPoint", to: "componentAgentToolTransport", both: true, d: "M 908 266 L 942 266" },

  // --- Orchestration, reached through serving --------------------------------------------------
  { from: "componentModelServing", to: "componentOrchestrationInputHandling", d: "M 199 470 L 199 446" },
  { from: "componentOrchestrationInputHandling", to: "componentMemory", d: "M 264 405 L 280 405" },
  { from: "componentOrchestrationInputHandling", to: "componentRAGContent", d: "M 264 434 L 280 434" },
  { from: "componentOrchestrationInputHandling", to: "componentOrchestrationOutputHandling", d: "M 264 419 L 524 419" },
  { from: "componentMemory", to: "componentOrchestrationOutputHandling", d: "M 508 405 L 524 405" },
  { from: "componentRAGContent", to: "componentOrchestrationOutputHandling", d: "M 508 434 L 524 434" },
  { from: "componentOrchestrationOutputHandling", to: "componentModelServing", d: "M 580 444 L 580 468" },

  // --- Tool invocation path: in through the tool gate, authorized, served, and back out --------
  { from: "componentToolNetworkPolicyEnforcementPoint", to: "componentToolInputHandling", d: "M 995 288 L 995 314" },
  { from: "componentToolInputHandling", to: "componentAuthorizationPolicyEnforcementPoint", d: "M 995 360 L 995 376" },
  { from: "componentAuthorizationPolicyEnforcementPoint", to: "componentToolServer", d: "M 995 440 L 995 460" },
  { from: "componentToolServer", to: "componentToolOutputHandling", d: "M 1126 462 L 1126 362" },
  { from: "componentToolOutputHandling", to: "componentToolNetworkPolicyEnforcementPoint", d: "M 1107 316 L 1107 290" },
  { from: "componentToolServer", to: "componentTools", both: true, d: "M 1051 494 L 1051 506" },
  { from: "componentTools", to: "componentToolServer", both: true, d: "M 1051 494 L 1051 506" },
  { from: "componentTools", to: "componentToolRegistry", d: "M 1051 544 L 1051 594" },
  { from: "componentToolHosting", to: "componentToolServer", d: "M 956 715 L 938 715 L 938 477 L 942 477" },

  // --- Consult edges drawn where they stay local (CoSAI ADR-030 D9) -----------------------------
  { from: "componentIdentityProvider", to: "componentAuthorizationPolicyDecisionPoint", soft: true, d: "M 205 636 L 205 646" },
  { from: "componentIdentityProvider", to: "componentFederationProxy", soft: true, d: "M 130 618 L 120 618 L 120 741 L 128 741" },
];

/**
 * Edges shown by nesting rather than an arrow. Drawing an arrow from a box to the box it
 * already sits inside adds clutter and says nothing; SAIF drew these by containment too.
 */
export const CONTAINMENT_EDGES: { from: string; to: string; reason: string }[] = [
  {
    from: "componentAgentSystemInstruction",
    to: "componentAgentInputHandling",
    reason: "System Instructions is drawn inside Perception, which is the handler that consumes it.",
  },
  {
    from: "componentAgentUserQuery",
    to: "componentAgentInputHandling",
    reason: "User Query is drawn inside Perception, which is the handler that consumes it.",
  },
  {
    from: "componentIsolationRuntime",
    to: "componentToolHosting",
    reason:
      "Tool Hosting is drawn inside the Isolation Runtime Boundary, the confinement it runs in; " +
      "CoSAI's ADR-030 (D9) types this edge as containment, not data flow.",
  },
  {
    from: "componentIsolationRuntime",
    to: "componentRuntimeHosting",
    reason:
      "Runtime Hosting is drawn inside the Isolation Runtime Boundary, the confinement it runs in; " +
      "CoSAI's ADR-030 (D9) types this edge as containment, not data flow.",
  },
];

/** A port tag: a small labelled pill, in map units. Tags are TAG_H tall. */
export interface Tag {
  x: number;
  y: number;
  w: number;
}

export const TAG_H = 16;

/**
 * A channel: CoSAI's own way of showing a fan-out without drawing it (its ADR-036). The edges
 * leave through one labelled egress tag, which counts its arms, and arrive at a tag with the
 * same label beside each component they reach. A reader matches the labels instead of
 * following a line across the whole map. The labels are CoSAI's own channel names.
 */
export interface Channel {
  concern: string;
  reason: string;
  /** Where the channel leaves: on the source component, or on the frame of its sources. */
  egress: Tag;
  /** One tag at each component the channel lands on. */
  arms: (Tag & { to: string })[];
}

export const CHANNELS: Channel[] = [
  {
    concern: "identity & authz",
    reason:
      "The enforcement points and model serving consult the identity provider, the policy " +
      "decision point and the federation proxy for a verdict; no traffic passes through them. " +
      "CoSAI's ADR-030 (D9) types these as consult edges, and its own diagram routes them as " +
      "one \"identity & authz\" broadcast to five places (its ADR-036), so the map does the same.",
    egress: { x: 130, y: 772, w: 150 },
    arms: [
      { to: "componentApplicationNetworkPolicyEnforcementPoint", x: 142, y: 116, w: 120 },
      { to: "componentAgentNetworkPolicyEnforcementPoint", x: 668, y: 292, w: 120 },
      { to: "componentToolNetworkPolicyEnforcementPoint", x: 991, y: 266, w: 120 },
      { to: "componentAuthorizationPolicyEnforcementPoint", x: 959, y: 418, w: 120 },
      { to: "componentModelServing", x: 253, y: 506, w: 120 },
    ],
  },
  {
    concern: "runtime hosting",
    reason:
      "Runtime Hosting is the substrate the application, the agent's reasoning core and model " +
      "serving run on, not a flow between them. CoSAI's own diagram routes it through a " +
      "\"runtime hosting\" port to each of the three (its ADR-036), so the map does the same.",
    egress: { x: 979, y: 768, w: 144 },
    arms: [
      { to: "componentApplication", x: 591, y: 116, w: 114 },
      { to: "componentReasoningCore", x: 336, y: 198, w: 114 },
      { to: "componentModelServing", x: 387, y: 506, w: 114 },
    ],
  },
  {
    concern: "endpoint enumeration",
    reason:
      "The agent's enforcement point checks the tool registry before it admits a connection to " +
      "a tool endpoint. CoSAI's ADR-030 (D9, D14) types this as a consult, and its own diagram " +
      "routes it through an \"endpoint enumeration\" port (its ADR-036) rather than a line up " +
      "through the whole agent, so the map does the same.",
    egress: { x: 964, y: 630, w: 174 },
    arms: [{ to: "componentAgentNetworkPolicyEnforcementPoint", x: 656, y: 312, w: 144 }],
  },
];

const IDENTITY_TARGETS = {
  componentIdentityProvider: [
    "componentAgentNetworkPolicyEnforcementPoint",
    "componentApplicationNetworkPolicyEnforcementPoint",
    "componentToolNetworkPolicyEnforcementPoint",
    "componentModelServing",
  ],
  componentAuthorizationPolicyDecisionPoint: [
    "componentAgentNetworkPolicyEnforcementPoint",
    "componentApplicationNetworkPolicyEnforcementPoint",
    "componentToolNetworkPolicyEnforcementPoint",
    "componentAuthorizationPolicyEnforcementPoint",
    "componentModelServing",
  ],
  componentFederationProxy: [
    "componentAgentNetworkPolicyEnforcementPoint",
    "componentToolNetworkPolicyEnforcementPoint",
  ],
};

/**
 * Every CoSAI edge carried by a channel. The build checks each is a real CoSAI edge, is not
 * also drawn, and lands on a tag of its channel.
 */
export const CHANNEL_EDGES: { from: string; to: string; concern: string }[] = [
  ...Object.entries(IDENTITY_TARGETS).flatMap(([from, tos]) =>
    tos.map((to) => ({ from, to, concern: "identity & authz" })),
  ),
  ...["componentApplication", "componentReasoningCore", "componentModelServing"].map((to) => ({
    from: "componentRuntimeHosting",
    to,
    concern: "runtime hosting",
  })),
  {
    from: "componentToolRegistry",
    to: "componentAgentNetworkPolicyEnforcementPoint",
    concern: "endpoint enumeration",
  },
];

/** The components that write their records into the audit record repository. */
const AUDIT_WRITERS = [
  "componentAgentInputHandling",
  "componentAgentNetworkPolicyEnforcementPoint",
  "componentAgentOutputHandling",
  "componentApplication",
  "componentApplicationInputHandling",
  "componentApplicationNetworkPolicyEnforcementPoint",
  "componentApplicationOutputHandling",
  "componentAuthorizationPolicyDecisionPoint",
  "componentAuthorizationPolicyEnforcementPoint",
  "componentFederationProxy",
  "componentIdentityProvider",
  "componentModelRegistry",
  "componentModelServing",
  "componentOrchestrationInputHandling",
  "componentOrchestrationOutputHandling",
  "componentReasoningCore",
  "componentToolInputHandling",
  "componentToolNetworkPolicyEnforcementPoint",
  "componentToolOutputHandling",
  "componentToolRegistry",
  "componentToolServer",
  "componentTools",
];

const AUDIT_REASON =
  "Every component that makes or enforces a decision writes its record to the Audit Record " +
  "Repository, a write-only sink. CoSAI's own diagram lifts the 17 writes that arrive from " +
  "other categories rather than drawing them (its ADR-036), keeping only the five from inside " +
  "Infrastructure; this map lifts all 22, since those five would still run across the band. " +
  "The box is drawn dashed, as CoSAI marks a lifted sink, and states how many components " +
  "write to it.";

/**
 * CoSAI edges deliberately not drawn. Each still appears on the Components tab under the
 * component's "receives from / sends to". The build requires every undrawn edge to be here.
 */
export const UNDRAWN_EDGES: { from: string; to: string; reason: string }[] = AUDIT_WRITERS.map(
  (from) => ({ from, to: "componentAuditRecordRepository", reason: AUDIT_REASON }),
);

/**
 * Edges drawn in the opposite direction to CoSAI's declaration. Empty since CoSAI's October
 * release: its new application loop runs through the network enforcement point, and the map
 * draws it as declared. The build still checks any entry added here.
 */
export const EDGE_DEVIATIONS: { from: string; to: string; reason: string }[] = [];

/**
 * The CoSAI edges the map does not draw by default, in sets a reader can draw on demand. Each
 * channelled and each undrawn edge belongs to exactly one set (the build checks it), so with
 * every set drawn, every one of CoSAI's edges is on the map. `style` says how the line reads:
 * a consult (dashed, as ADR-030 D9 types it), a hosting relation (dotted), or a write (solid).
 */
export interface LinkLayer {
  id: string;
  label: string;
  note: string;
  style: "consult" | "hosts" | "flow";
  edges: { from: string; to: string }[];
}

const channelEdges = (concern: string) => CHANNEL_EDGES.filter((e) => e.concern === concern);

export const LINK_LAYERS: LinkLayer[] = [
  {
    id: "identity",
    label: "Identity & authz",
    note: "The enforcement points and model serving consult the identity services for a verdict.",
    style: "consult",
    edges: channelEdges("identity & authz"),
  },
  {
    id: "endpoints",
    label: "Endpoint enumeration",
    note: "The agent's network enforcement point checks the tool registry before admitting a tool endpoint.",
    style: "consult",
    edges: channelEdges("endpoint enumeration"),
  },
  {
    id: "hosting",
    label: "Runtime hosting",
    note: "The substrate the application, the reasoning core and model serving run on.",
    style: "hosts",
    edges: channelEdges("runtime hosting"),
  },
  {
    id: "audit",
    label: "Audit writes",
    note: "Every component that makes or enforces a decision writes its record here.",
    style: "flow",
    edges: UNDRAWN_EDGES,
  },
];

/**
 * On a phone the map folds each of these CoSAI subcategories into one labelled tile, so the
 * whole map reads at a glance; a tile opens when a step lights something inside it, or when
 * it is tapped. The members are the boxes drawn inside the outline.
 */
export interface Fold {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  members: string[];
}

const boxesInside = (r: { x: number; y: number; w: number; h: number }) =>
  BOXES.filter((b) => b.x >= r.x && b.y >= r.y && b.x + b.w <= r.x + r.w && b.y + b.h <= r.y + r.h).map(
    (b) => b.id,
  );

export const FOLDS: Fold[] = [
  ...GROUPS.map((g) => ({ id: g.id, label: g.label, x: g.x, y: g.y, w: g.w, h: g.h, members: g.members })),
  ...FRAMES.filter((f) => boxesInside(f).length > 1).map((f) => ({
    id: f.id,
    label: f.label,
    x: f.x,
    y: f.y,
    w: f.w,
    h: f.h,
    members: boxesInside(f),
  })),
  ...BOXES.filter((b) => b.group && b.id === "componentIsolationRuntime").map((b) => ({
    id: b.id,
    label: "Isolation Runtime Boundary",
    x: b.x,
    y: b.y,
    w: b.w,
    h: b.h,
    members: boxesInside(b),
  })),
];

/**
 * Boundary actors: the User and the external world. Neither is a CoSAI component — CoSAI
 * models the system, not what sits outside it — but SAIF drew them, and they carry real
 * meaning: they are where untrusted input and third-party services cross into the system.
 * Most of the 2026 incidents live on exactly these edges, so they are highlightable and
 * risks and incident steps may name them.
 */
export interface Actor {
  id: string;
  /** Drawn on the pill, and used everywhere the actor is named. Unique across actors. */
  label: string;
  /** Highlight pill. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Label runs vertically, for the right-hand rail. */
  rotated?: boolean;
  /** Connector into the system boundary. */
  d: string;
  /** One-way flows get an arrowhead; boundaries that carry traffic both ways do not. */
  directed?: boolean;
  hint: string;
  /** What the actor's connector meets — a component id, or a group id. */
  borders: string[];
}

export const ACTORS: Actor[] = [
  {
    id: "actorUser",
    label: "User",
    x: 373,
    y: -40,
    w: 88,
    h: 24,
    // CoSAI's application loop takes input in through Application Input Handling, which
    // filters "inputs, whether from a user or more generally from anything outside the trusted
    // system"; the application itself sits behind it.
    d: "M 417 -16 L 417 34",
    hint: "The person the system acts for — and the untrusted side of the application boundary, whose input Application Input Handling filters before the application sees it.",
    borders: ["componentApplicationInputHandling"],
  },
  {
    id: "actorExternalSources",
    label: "External Sources",
    x: 1186,
    y: 454,
    w: 26,
    h: 144,
    rotated: true,
    d: "M 1160 526 L 1184 526",
    hint: "Third-party services, package proxies and content the agent's tools reach out to at runtime.",
    borders: ["componentTools"],
  },
  {
    id: "actorExternalData",
    label: "External Data",
    x: 484,
    y: 1030,
    w: 152,
    h: 24,
    d: "M 560 1030 L 560 1008",
    directed: true,
    hint: "Data gathered from outside the organisation before it ever reaches the pipeline.",
    borders: ["componentDataSources"],
  },
];

export const ACTOR_IDS = ACTORS.map((a) => a.id);
export const actorById = new Map(ACTORS.map((a) => [a.id, a]));

export const BAND_TOKENS: Record<BandId, { fill: string; edge: string; rail: string }> = {
  application: {
    fill: "var(--band-app-fill)",
    edge: "var(--band-app-edge)",
    rail: "var(--band-app-rail)",
  },
  externalTools: {
    fill: "var(--band-tools-fill)",
    edge: "var(--band-tools-edge)",
    rail: "var(--band-tools-rail)",
  },
  model: {
    fill: "var(--band-model-fill)",
    edge: "var(--band-model-edge)",
    rail: "var(--band-model-rail)",
  },
  modelInfrastructure: {
    fill: "var(--band-infra-fill)",
    edge: "var(--band-infra-edge)",
    rail: "var(--band-infra-rail)",
  },
  dataInfrastructure: {
    fill: "var(--band-data-fill)",
    edge: "var(--band-data-edge)",
    rail: "var(--band-data-rail)",
  },
};

export const boxById = new Map(BOXES.map((b) => [b.id, b]));
