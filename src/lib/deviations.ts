/**
 * Where this map's picture differs from CoSAI's data, in reader-facing words.
 *
 * The taxonomy is entirely CoSAI's. The composition is SAIF's, because that layout is what
 * makes the diagram readable. Everywhere the two disagree the choice is declared — in
 * `src/lib/bands.ts` and `src/lib/map-layout.ts` for the build to check, and here for the
 * Components tab to show.
 */
import { BAND_DEVIATIONS } from "./bands";
import { componentTitle } from "./data";
import { CHANNEL_EDGES, CHANNELS, CONTAINMENT_EDGES, EDGE_DEVIATIONS, UNDRAWN_EDGES } from "./map-layout";
import { MAP_ABBREVIATION, NAME_REASON } from "./naming";

export interface ComponentNote {
  kind: "band" | "direction" | "label";
  text: string;
}

const BAND_LABEL: Record<string, string> = {
  application: "Application",
  externalTools: "Tool Invocation Path",
  model: "Model",
  modelInfrastructure: "Infrastructure",
  dataInfrastructure: "Data Infrastructure",
};

/** Every note that applies to one component. */
export function notesFor(componentId: string): ComponentNote[] {
  const notes: ComponentNote[] = [];

  const band = BAND_DEVIATIONS[componentId];
  if (band) {
    notes.push({
      kind: "band",
      text: `Drawn in the ${BAND_LABEL[band.band]} band rather than the one CoSAI's category implies. ${band.reason}.`,
    });
  }

  const label = NAME_REASON[componentId];
  if (label) notes.push({ kind: "label", text: label });

  const flipped = EDGE_DEVIATIONS.filter((e) => e.from === componentId || e.to === componentId);
  if (flipped.length) {
    notes.push({ kind: "direction", text: flipped[0].reason });
  }

  for (const e of CONTAINMENT_EDGES) {
    if (e.from === componentId || e.to === componentId) {
      notes.push({ kind: "direction", text: `${e.reason} No arrow is drawn for a flow that nesting already shows.` });
    }
  }

  // A channel: CoSAI's own port pair, a tag where the flows leave and a matching tag where
  // each lands. One note per channel, from whichever side this component is on.
  const list = (ids: string[]) =>
    ids.length < 3 ? ids.join(" and ") : `${ids.slice(0, -1).join(", ")} and ${ids.at(-1)}`;
  for (const c of CHANNELS) {
    const out = CHANNEL_EDGES.filter((e) => e.concern === c.concern && e.from === componentId);
    const into = CHANNEL_EDGES.filter((e) => e.concern === c.concern && e.to === componentId);
    if (out.length) {
      notes.push({
        kind: "direction",
        text: `Its flows to ${list(out.map((e) => componentTitle(e.to)))} are shown by the “${c.concern}” tags rather than lines: one where they leave, and a matching tag on each box they reach. ${c.reason}`,
      });
    }
    if (into.length) {
      notes.push({
        kind: "direction",
        text: `Its ${into.length === 1 ? "flow" : "flows"} from ${list(into.map((e) => componentTitle(e.from)))} ${into.length === 1 ? "is" : "are"} shown by the “${c.concern}” tag on its box rather than a line. ${c.reason}`,
      });
    }
  }

  if (MAP_ABBREVIATION[componentId]) {
    notes.push({
      kind: "label",
      text: `Labelled “${MAP_ABBREVIATION[componentId]}” on the map, as CoSAI's own diagram labels it: its ADR-036 shortens “policy enforcement point” to PEP on the drawing only. The full title is used everywhere else.`,
    });
  }

  // One note per reason: a sink with twenty-two undrawn writers gets one note, not twenty-two.
  const undrawn = UNDRAWN_EDGES.filter((e) => e.from === componentId || e.to === componentId);
  const byReason = new Map<string, number>();
  for (const e of undrawn) byReason.set(e.reason, (byReason.get(e.reason) ?? 0) + 1);
  for (const [reason, n] of byReason) {
    notes.push({
      kind: "direction",
      text: `${n === 1 ? "One of this component's flows is" : `${n} of this component's flows are`} not drawn on the map. ${reason}`,
    });
  }

  return notes;
}

/** The three loci of input and output handling, explained once. */
export const HANDLING_EXPLAINER = {
  title: "Why there are four Input and Output Handling pairs",
  body: [
    "CoSAI defines a component as an architectural shape, and says a second component is earned by a second locus — a distinct place where something is decided or enforced. Input and output handling appears four times because an AI system has four distinct trust boundaries, each enforced somewhere different.",
    "Application handling sits between the application and what reaches it from outside, through its network enforcement point and its consent surface, and checks what goes back out the same way. Agent handling does the same for the agent's reasoning core: the user's query, the system instructions and outside input pass through it on the way in, and responses on the way out. SAIF called the agent pair perception and rendering, and the map keeps those names.",
    "Orchestration handling sits between model serving and the memory and retrieved content it reads and writes. Tool handling is on the tool provider's side of the boundary: it checks each call before the tool server acts on it, and each response before it goes back toward the agent.",
    "CoSAI titles each pair after its layer — Application, Agent, Orchestration and Tool Input Handling — and the map uses those titles for every pair except the agent's.",
  ],
};
