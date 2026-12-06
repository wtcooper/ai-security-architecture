# Notes for CoSAI (Risk Map at 622605a)

Points found while moving this site to CoSAI's October 2026 Risk Map
(https://github.com/cosai-oasis/secure-ai-tooling, commit `622605a`), drafted for filing upstream.
Each one was checked against the pinned `risk-map/yaml` files on 2026-12-06. None blocks this
site; the last column says how the site handles it meanwhile.

## 1. Agent and tool controls still point at the orchestration handlers

The October edges take the orchestration handlers off the tool path: Orchestration Input
Handling connects only to Model Serving, Memory, RAG Content, the Audit Record Repository and
Orchestration Output Handling, and the Agent Network Policy Enforcement Point says orchestration
"has no PEP of its own and no edge to this one". Yet 9 controls still list
`componentOrchestrationInputHandling` or `componentOrchestrationOutputHandling`, 7 of them agent
or tool controls: controlAgentObservability, controlAgentInventoryManagement,
controlAgentIntegrityManagement, controlAgentCredentialIsolation,
controlInterComponentTransportSecurity, controlComponentIdentityProvenance and
controlAgentExecutionBounds. No control lists any of the ten new tool-path, identity or audit
components (Agent and Tool Network Policy Enforcement Points, Agent Tool Transport Channel, Tool
Input and Output Handling, Authorization Policy Enforcement Point, Tool Server, Federation Proxy,
Identity Provider, Audit Record Repository).

- **Suggested fix:** re-point those controls' `components` at the tool-path components the
  October edges route through.
- **Here meanwhile:** the authored risk highlights for tool, MCP and agent-to-agent risks follow
  the edges, not the controls (data/PROVENANCE.md, Overlay). Runaway Agent Tool Loops keeps the
  orchestration handlers, because controlAgentExecutionBounds sets its limits "at the
  orchestration layer".

## 2. ATLAS mappings are stamped 5.0.1 while the framework record says 2026.09

`frameworks.yaml` gives `mitre-atlas` version `2026.09`, `supersedes: mitre-atlas@5.0.1`, but all
53 ATLAS mappings in `risks.yaml` (37) and `controls.yaml` (16) are stamped `@5.0.1`, and at
least one mapped technique (AML.T0019) is not in 2026.09.

- **Suggested fix:** re-map against 2026.09 and restamp, or keep the framework record at 5.0.1
  until the mappings move.
- **Here meanwhile:** ATLAS text stays at 5.0.1 to match the stamps; the frameworks page notes
  "mappings stamped 5.0.1".

## 3. No component for an agent's own built-in tools

External Tool Capabilities are what "a third-party provider exposes for an agent to operate
on", and the External tools category is "third-party services an AI system integrates with but
does not own". A harness's built-in file, shell and computer-use tools are neither: they are the
agent's own code, often the most powerful tools it has, and no component names them.

- **Suggested fix:** say where built-in tools belong (Reasoning Core, or a new agent-side
  component), or widen External Tool Capabilities to cover them.
- **Here meanwhile:** "Native tools" blocks on the reference architectures anchor to Reasoning
  Core.

## 4. "External" does not fit local or first-party tool servers

The category text says third-party and not owned, but the Tool Server "can range from a local
subprocess sharing the host's user context to a multi-tenant remote service", and the Agent Tool
Transport Channel runs "over either a local inter-process stream or a networked session". A local
MCP server, or an organisation's own internal tool server, sits in a category called External.

- **Suggested fix:** describe the category as the tool invocation path (its own subcategory
  name), with ownership and location left to deployment.
- **Here meanwhile:** the risk map labels the column Tool Invocation Path.

## 5. Old-model wording left in descriptions

componentsOrchestration still says these resources give the model "its ability to act in the
physical world", although tool calls no longer pass through orchestration in the October edges.

- **Suggested fix:** reword to memory and retrieval only.
- **Here meanwhile:** the edges are treated as authoritative.
