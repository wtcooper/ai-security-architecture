/**
 * What each component is called in this UI.
 *
 * CoSAI's titles are written for a table, where length is cheap. A few carry a prefix that
 * is redundant once you can see where the box sits, and the agent's handling pair has a
 * shorter, older name in SAIF. The names below are used everywhere in the product, so a chip
 * in a panel always matches the box on the map. CoSAI's own title, id and category are
 * always shown on the Components tab.
 *
 * Only components whose display name differs from CoSAI's title appear here. Everything
 * else uses CoSAI's title unchanged.
 */
export const DISPLAY_NAME: Record<string, string> = {
  componentAgentInputHandling: "Perception",
  componentAgentOutputHandling: "Rendering",
  componentAgentUserQuery: "User Query",
  componentAgentSystemInstruction: "System Instructions",
  componentRAGContent: "Content / RAG",
};

/** Why each name differs, shown on the Components tab. */
export const NAME_REASON: Record<string, string> = {
  componentAgentInputHandling:
    "CoSAI titles this “Agent Input Handling”. It is the agent's input transformation — the point where user instructions and contextual data are collected and made safe — and SAIF's map names that boundary Perception, so the map keeps SAIF's name. System Instructions and User Query are drawn inside it, because CoSAI's edges route both of them into it.",
  componentAgentOutputHandling:
    "CoSAI titles this “Agent Output Handling”. It is the agent's output transformation — formatting a response for display inside a trusted application, which CoSAI's own description calls response rendering — so the map keeps SAIF's name for that boundary, Rendering.",
  componentAgentUserQuery:
    "CoSAI titles this “Agent User Query”. It is simply the user's query; the “Agent” prefix is redundant once the box is drawn inside the agent.",
  componentAgentSystemInstruction:
    "CoSAI titles this “Agent System Instructions”, for the same reason. Drawn as “System Instructions”.",
  componentRAGContent:
    "CoSAI titles this “Retrieval Augmented Generation & Content”, which does not fit the box. Shortened to SAIF's label.",
};

/**
 * Shorter labels used on the map drawing only, never in panels or prose. CoSAI's own generated
 * diagram renders "policy enforcement point" as "PEP" (its ADR-036, D8: a closed set of one
 * standard acronym, applied at display time), because the full phrase was what pushed every
 * enforcement point past its box. The map follows the same rule, and nothing else; the full
 * title shows on hover and everywhere else in the product.
 */
export const MAP_ABBREVIATION: Record<string, string> = {
  componentApplicationNetworkPolicyEnforcementPoint: "Application Network PEP",
  componentAgentNetworkPolicyEnforcementPoint: "Agent Network PEP",
  componentToolNetworkPolicyEnforcementPoint: "Tool Network PEP",
  componentAuthorizationPolicyEnforcementPoint: "Authorization PEP",
  componentModelServing: "Model Serving Infrastructure & PEP",
};
