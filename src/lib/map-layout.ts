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
 *  3. EDGE HONESTY  — every arrow drawn is a real CoSAI edge, and every CoSAI edge is either
 *                     drawn or listed in UNDRAWN_EDGES with a reason. Nothing invented,
 *                     nothing silently dropped.
 *
 * On (3): CoSAI's October release declares 96 edges. Drawing all of them turns the picture
 * into a wiring diagram, and CoSAI's own generated diagram does not draw them all either
 * (its ADR-036 lifts the audit sink and routes the identity fan-out through ports). The
 * same three families are left undrawn here, each with its reason: writes into the audit
 * record repository, the identity and authorization consults CoSAI's ADR-030 D9 types as
 * "consult" rather than data flow, and the runtime-hosting substrate. Every one of them stays
 * visible on the Components tab, which lists each component's full "receives from / sends to".
 *
 * Arrows drawn dashed (`soft`) are the consult and containment edges ADR-030 D9 says are not
 * data flow; `both` draws a mirrored pair CoSAI declares in each direction as one double-headed
 * line, as CoSAI's own emitter collapses them.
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
 * selected for an explanation of what it contains.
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

export interface Caption {
  text: string;
  x: number;
  y: number;
  /** Small grey column headings inside the agent group. */
  small?: boolean;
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
    height: 418,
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
    sublabel: "Model core",
    y: 456,
    height: 100,
    width: MAIN_RIGHT - BAND_LEFT,
  },
  {
    id: "modelInfrastructure",
    label: "Infrastructure",
    sublabel: "Deployment · Registries · Identity · Training",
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
    h: 282,
    band: "application",
    hint: "CoSAI's Agent components — perception, a reasoning core, rendering, a consent surface, the agent's network enforcement point and its tool transport — with the orchestration over memory and retrieval that SAIF drew inside the agent.",
    members: [
      "componentAgentInputHandling",
      "componentAgentSystemInstruction",
      "componentAgentUserQuery",
      "componentReasoningCore",
      "componentAgentConsentSurface",
      "componentAgentOutputHandling",
      "componentAgentNetworkPolicyEnforcementPoint",
      "componentAgentToolTransport",
      "componentOrchestrationInputHandling",
      "componentMemory",
      "componentRAGContent",
      "componentOrchestrationOutputHandling",
    ],
  },
];

export const GROUP_IDS = GROUPS.map((g) => g.id);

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
  { id: "componentAgentInputHandling", sublabel: "Input Transformation", group: true, x: 134, y: 198, w: 160, h: 136 },
  { id: "componentAgentSystemInstruction", x: 144, y: 248, w: 140, h: 38 },
  { id: "componentAgentUserQuery", x: 144, y: 290, w: 140, h: 38 },
  { id: "componentReasoningCore", x: 312, y: 212, w: 160, h: 54, emphasis: true },
  { id: "componentAgentConsentSurface", x: 312, y: 280, w: 160, h: 54 },
  { id: "componentAgentOutputHandling", sublabel: "Output Transformation", group: true, x: 490, y: 198, w: 160, h: 136 },

  // --- Agent · the agent's gate and its wire to the tools ---------------------------------
  { id: "componentAgentNetworkPolicyEnforcementPoint", x: 672, y: 198, w: 130, h: 136 },
  { id: "componentAgentToolTransport", x: 818, y: 198, w: 86, h: 136 },

  // --- Agent · orchestration ---------------------------------------------------------------
  { id: "componentOrchestrationInputHandling", x: 134, y: 362, w: 130, h: 60 },
  { id: "componentMemory", x: 282, y: 362, w: 226, h: 20, compact: true },
  { id: "componentRAGContent", x: 282, y: 392, w: 226, h: 30, compact: true },
  { id: "componentOrchestrationOutputHandling", x: 526, y: 362, w: 130, h: 60 },

  // --- External tools ------------------------------------------------------------------------
  { id: "componentToolNetworkPolicyEnforcementPoint", x: 944, y: 240, w: 214, h: 52 },
  { id: "componentToolInputHandling", x: 944, y: 316, w: 102, h: 44 },
  { id: "componentToolOutputHandling", x: 1056, y: 316, w: 102, h: 44 },
  { id: "componentAuthorizationPolicyEnforcementPoint", x: 944, y: 378, w: 150, h: 62 },
  { id: "componentToolServer", x: 944, y: 462, w: 214, h: 30 },
  { id: "componentTools", x: 944, y: 508, w: 214, h: 36 },

  // --- Model core ------------------------------------------------------------------------------
  // Serving is the model's only runtime door: everything reaching the model arrives through it.
  { id: "componentModelServing", x: 134, y: 470, w: 486, h: 58 },
  { id: "componentTheModel", x: 650, y: 470, w: 258, h: 58, emphasis: true },

  // --- Infrastructure · registries and storage, beneath serving -----------------------------
  { id: "componentModelRegistry", x: 300, y: 584, w: 150, h: 44 },
  { id: "componentModelStorage", x: 466, y: 584, w: 140, h: 36 },

  // --- Infrastructure · identity ---------------------------------------------------------------
  { id: "componentIdentityProvider", x: 134, y: 584, w: 150, h: 36 },
  { id: "componentAuthorizationPolicyDecisionPoint", x: 134, y: 632, w: 150, h: 58 },
  { id: "componentFederationProxy", x: 134, y: 706, w: 150, h: 46 },

  // --- Infrastructure · the audit sink --------------------------------------------------------
  { id: "componentAuditRecordRepository", x: 300, y: 662, w: 320, h: 60, liftedSink: true },

  // --- Infrastructure · training, beneath the model ------------------------------------------
  { id: "componentModelTrainingTuning", x: 700, y: 662, w: 160, h: 44 },
  { id: "componentModelFrameworksAndCode", x: 630, y: 740, w: 142, h: 44 },
  { id: "componentModelEvaluation", x: 790, y: 740, w: 118, h: 44 },

  // --- Infrastructure · tool registry and hosting, beneath the tools ---------------------------
  { id: "componentToolRegistry", x: 944, y: 584, w: 214, h: 34 },
  { id: "componentToolHosting", x: 944, y: 650, w: 102, h: 40 },
  { id: "componentRuntimeHosting", x: 1056, y: 650, w: 102, h: 40 },
  { id: "componentIsolationRuntime", x: 944, y: 716, w: 214, h: 40 },

  // --- Data infrastructure ----------------------------------------------------------------------
  { id: "componentDataStorage", x: 300, y: 834, w: 520, h: 38 },
  { id: "componentTrainingData", x: 300, y: 880, w: 520, h: 38 },
  { id: "componentDataFilteringAndProcessing", x: 270, y: 926, w: 580, h: 38 },
  { id: "componentDataSources", x: 200, y: 972, w: 720, h: 38, emphasis: true },
];

/**
 * CoSAI's edges that are drawn. Routed short and local, in SAIF's idiom. The rest are shown
 * by nesting (CONTAINMENT_EDGES) or listed with a reason (UNDRAWN_EDGES).
 */
export const EDGES: Edge[] = [
  // --- Model creation, bottom up -------------------------------------------------------
  { from: "componentDataSources", to: "componentDataFilteringAndProcessing", d: "M 560 972 L 560 966" },
  { from: "componentDataFilteringAndProcessing", to: "componentTrainingData", d: "M 560 926 L 560 920" },
  { from: "componentTrainingData", to: "componentDataStorage", d: "M 560 880 L 560 874" },
  { from: "componentDataStorage", to: "componentModelTrainingTuning", d: "M 780 834 L 780 708" },
  { from: "componentModelFrameworksAndCode", to: "componentModelTrainingTuning", d: "M 709 740 L 709 708" },
  { from: "componentModelEvaluation", to: "componentModelTrainingTuning", d: "M 849 740 L 849 708" },
  { from: "componentModelTrainingTuning", to: "componentTheModel", d: "M 780 662 L 780 530" },
  { from: "componentTheModel", to: "componentModelEvaluation", d: "M 890 528 L 890 738" },
  { from: "componentModelTrainingTuning", to: "componentModelStorage", d: "M 700 684 L 636 684 L 636 642 L 536 642 L 536 622" },
  { from: "componentModelTrainingTuning", to: "componentModelRegistry", d: "M 700 684 L 636 684 L 636 642 L 375 642 L 375 630" },
  { from: "componentModelRegistry", to: "componentModelStorage", d: "M 450 602 L 464 602" },
  { from: "componentModelRegistry", to: "componentModelServing", d: "M 375 584 L 375 530" },
  { from: "componentModelStorage", to: "componentModelServing", d: "M 536 584 L 536 530" },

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
  { from: "componentApplicationNetworkPolicyEnforcementPoint", to: "componentAgentNetworkPolicyEnforcementPoint", both: true, d: "M 202 140 L 202 144 L 737 144 L 737 196" },
  { from: "componentAgentNetworkPolicyEnforcementPoint", to: "componentApplicationNetworkPolicyEnforcementPoint", both: true, d: "M 202 140 L 202 144 L 737 144 L 737 196" },
  { from: "componentApplicationNetworkPolicyEnforcementPoint", to: "componentModelServing", both: true, d: "M 114 87 L 104 87 L 104 499 L 132 499" },
  { from: "componentModelServing", to: "componentApplicationNetworkPolicyEnforcementPoint", both: true, d: "M 114 87 L 104 87 L 104 499 L 132 499" },

  // --- Inside the agent ----------------------------------------------------------------------
  { from: "componentAgentNetworkPolicyEnforcementPoint", to: "componentAgentInputHandling", d: "M 690 198 L 690 186 L 214 186 L 214 196" },
  { from: "componentAgentInputHandling", to: "componentReasoningCore", d: "M 294 239 L 310 239" },
  { from: "componentReasoningCore", to: "componentAgentOutputHandling", d: "M 472 239 L 488 239" },
  { from: "componentAgentOutputHandling", to: "componentAgentNetworkPolicyEnforcementPoint", d: "M 650 250 L 670 250" },
  { from: "componentAgentOutputHandling", to: "componentAgentConsentSurface", d: "M 490 307 L 474 307" },
  { from: "componentAgentConsentSurface", to: "componentAgentInputHandling", d: "M 312 307 L 296 307" },

  // --- The agent's gate: to serving and out along the tool wire ------------------------------
  { from: "componentAgentNetworkPolicyEnforcementPoint", to: "componentModelServing", both: true, d: "M 737 336 L 737 446 L 604 446 L 604 468" },
  { from: "componentModelServing", to: "componentAgentNetworkPolicyEnforcementPoint", both: true, d: "M 737 336 L 737 446 L 604 446 L 604 468" },
  { from: "componentAgentNetworkPolicyEnforcementPoint", to: "componentAgentToolTransport", both: true, d: "M 804 266 L 816 266" },
  { from: "componentAgentToolTransport", to: "componentAgentNetworkPolicyEnforcementPoint", both: true, d: "M 804 266 L 816 266" },
  { from: "componentAgentToolTransport", to: "componentToolNetworkPolicyEnforcementPoint", both: true, d: "M 906 266 L 942 266" },
  { from: "componentToolNetworkPolicyEnforcementPoint", to: "componentAgentToolTransport", both: true, d: "M 906 266 L 942 266" },

  // --- Orchestration, reached through serving --------------------------------------------------
  { from: "componentModelServing", to: "componentOrchestrationInputHandling", d: "M 199 470 L 199 424" },
  { from: "componentOrchestrationInputHandling", to: "componentMemory", d: "M 264 372 L 280 372" },
  { from: "componentOrchestrationInputHandling", to: "componentRAGContent", d: "M 264 407 L 280 407" },
  { from: "componentOrchestrationInputHandling", to: "componentOrchestrationOutputHandling", d: "M 264 387 L 524 387" },
  { from: "componentMemory", to: "componentOrchestrationOutputHandling", d: "M 508 372 L 524 372" },
  { from: "componentRAGContent", to: "componentOrchestrationOutputHandling", d: "M 508 407 L 524 407" },
  { from: "componentOrchestrationOutputHandling", to: "componentModelServing", d: "M 580 422 L 580 468" },

  // --- External tools: in through the tool gate, authorized, served, and back out --------------
  { from: "componentToolNetworkPolicyEnforcementPoint", to: "componentToolInputHandling", d: "M 995 292 L 995 314" },
  { from: "componentToolInputHandling", to: "componentAuthorizationPolicyEnforcementPoint", d: "M 995 360 L 995 376" },
  { from: "componentAuthorizationPolicyEnforcementPoint", to: "componentToolServer", d: "M 995 440 L 995 460" },
  { from: "componentToolServer", to: "componentToolOutputHandling", d: "M 1126 462 L 1126 362" },
  { from: "componentToolOutputHandling", to: "componentToolNetworkPolicyEnforcementPoint", d: "M 1107 316 L 1107 294" },
  { from: "componentToolServer", to: "componentTools", both: true, d: "M 1051 494 L 1051 506" },
  { from: "componentTools", to: "componentToolServer", both: true, d: "M 1051 494 L 1051 506" },
  { from: "componentTools", to: "componentToolRegistry", d: "M 1051 544 L 1051 582" },
  { from: "componentToolHosting", to: "componentToolServer", d: "M 944 670 L 938 670 L 938 477 L 942 477" },

  // --- Consult and containment edges drawn where they stay local (CoSAI ADR-030 D9) ------------
  { from: "componentIdentityProvider", to: "componentAuthorizationPolicyDecisionPoint", soft: true, d: "M 209 620 L 209 630" },
  { from: "componentIdentityProvider", to: "componentFederationProxy", soft: true, d: "M 134 602 L 124 602 L 124 729 L 132 729" },
  { from: "componentIsolationRuntime", to: "componentToolHosting", soft: true, d: "M 995 716 L 995 692" },
  { from: "componentIsolationRuntime", to: "componentRuntimeHosting", soft: true, d: "M 1107 716 L 1107 692" },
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
  "Repository, a write-only sink. CoSAI's own diagram lifts these writes rather than drawing " +
  "them (its ADR-036), because a line from each writer buries the flows the map exists to " +
  "show; the box states how many components write to it.";

const CONSULT_REASON =
  "Identity and authorization are consulted by the enforcement points for a verdict; they do " +
  "not carry the traffic. CoSAI's ADR-030 (D9) types these as consult edges rather than data " +
  "flow, and its own diagram collapses the fan-out into one \"identity & authz\" broadcast. " +
  "Drawing each one would run a line from the infrastructure band to every gate on the map.";

const HOSTING_REASON =
  "Runtime Hosting is the substrate the application, the agent's reasoning core and model " +
  "serving run on, not a flow between them. CoSAI's own diagram routes it through a single " +
  "\"runtime hosting\" port rather than lines; here the box sits with the rest of Deployment.";

/**
 * CoSAI edges deliberately not drawn. Each still appears on the Components tab under the
 * component's "receives from / sends to". The build requires every undrawn edge to be here.
 */
export const UNDRAWN_EDGES: { from: string; to: string; reason: string }[] = [
  ...AUDIT_WRITERS.map((from) => ({ from, to: "componentAuditRecordRepository", reason: AUDIT_REASON })),
  ...[
    "componentAgentNetworkPolicyEnforcementPoint",
    "componentApplicationNetworkPolicyEnforcementPoint",
    "componentToolNetworkPolicyEnforcementPoint",
    "componentModelServing",
  ].map((to) => ({ from: "componentIdentityProvider", to, reason: CONSULT_REASON })),
  ...[
    "componentAgentNetworkPolicyEnforcementPoint",
    "componentApplicationNetworkPolicyEnforcementPoint",
    "componentToolNetworkPolicyEnforcementPoint",
    "componentAuthorizationPolicyEnforcementPoint",
    "componentModelServing",
  ].map((to) => ({ from: "componentAuthorizationPolicyDecisionPoint", to, reason: CONSULT_REASON })),
  ...[
    "componentAgentNetworkPolicyEnforcementPoint",
    "componentToolNetworkPolicyEnforcementPoint",
  ].map((to) => ({ from: "componentFederationProxy", to, reason: CONSULT_REASON })),
  {
    from: "componentToolRegistry",
    to: "componentAgentNetworkPolicyEnforcementPoint",
    reason:
      "The agent's enforcement point checks the tool registry before it admits a connection to " +
      "a tool endpoint. CoSAI's ADR-030 (D9, D14) types this as a consult, not a data flow, and " +
      "the line would run from the infrastructure band up through the whole agent.",
  },
  ...["componentApplication", "componentReasoningCore", "componentModelServing"].map((to) => ({
    from: "componentRuntimeHosting",
    to,
    reason: HOSTING_REASON,
  })),
];

/**
 * Edges drawn in the opposite direction to CoSAI's declaration. Empty since CoSAI's October
 * release: its new application loop runs through the network enforcement point, and the map
 * draws it as declared. The build still checks any entry added here.
 */
export const EDGE_DEVIATIONS: { from: string; to: string; reason: string }[] = [];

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
    x: 604,
    y: -40,
    w: 88,
    h: 24,
    d: "M 648 -16 L 648 34",
    hint: "The person the system acts for — and the untrusted side of the application boundary.",
    borders: ["componentApplication"],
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
    d: "M 560 1030 L 560 1012",
    directed: true,
    hint: "Data gathered from outside the organisation before it ever reaches the pipeline.",
    borders: ["componentDataSources"],
  },
];

export const ACTOR_IDS = ACTORS.map((a) => a.id);
export const actorById = new Map(ACTORS.map((a) => [a.id, a]));

export const CAPTIONS: Caption[] = [
  { text: "Orchestration", x: 395, y: 354, small: true },
];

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
