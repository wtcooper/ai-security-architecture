# Ontology for the reference-architecture catalogue

This document is the authority on what the reference architectures are made of and how each
kind of thing is represented. `data/reference/vocabulary.yaml` is its machine half: the
canonical component registry, icon semantics, and mitigation enforcement classification the
build checks against. `data/PROVENANCE.md` records where content comes from; this document
records what content is allowed to look like. When the two disagree, this one wins.

## 1. Entities

| Entity | Where it lives | Identity |
| --- | --- | --- |
| Surface | mitigations.yaml | `surfaceEndpoint` / `surfaceCloud` / `surfaceSaas` |
| Architecture | data/reference/architectures/*.yaml | `arch[A-Z]…`, ranked within a surface |
| Component (block) | architecture `blocks:` | canonical title from vocabulary, or a recorded custom |
| Subcomponent (item) | block `items:` | canonical label+icon from vocabulary where the concept recurs |
| Flow (edge) | architecture `edges:` | `from->to`, one of three path classes |
| Container | architecture `blocks:` via `parent` | a `boundary` block, or any block with children; nests without limit |
| CoSAI control | data/cosai/ | CoSAI control identifiers; required protections; status is a rollup of the controls that deliver it |
| Control (`mitigation` in data and code) | data/overlay/mitigations.yaml, data/overlay/specializations.yaml | A MITRE mitigation with its MITRE-native ID from pinned D3FEND/ATLAS, or an authored specialisation of one (`cap-*`, exactly one MITRE parent); the pin unit on every drawing, with per-diagram chip numbers and an authored per-surface decision; its status is worked out from the organisation's controls mapped to it |
| Organisation's control | data/org/controls.yaml | The adopter's own `id` (unique, never shown on a page) and `name`; maps to one or more controls, many to many; the only entity that carries authored status |
| Boundary-drawing fields | architecture `blocks:`, `zones:`, `edges:` | `summary` (a block's one line), `gloss` (a few words on a zone), `crossing` (kind and via, on every flow between zones) and `cell` (a block's grid cell on the boundary drawing); the rules are in docs/PATTERN-STANDARD.md |
| Control family | data/overlay/enablement.yaml | The NIST CSF 2.0 category a control sits under, on every pattern's Enable tab and in the control catalogue (exactly one for every control), plus the baseline list every AI deployment needs |
| Pattern (`archetype` in data and code) | data/reference/architectures/*.yaml, data/overlay/patterns.yaml | One reference architecture; its URL slug is its file name, and patterns.yaml carries its use-when line and search words |
| Risk | data/overlay/*.yaml | catalogue-stable `R##` codes |
| Scenario walk | architecture `scenarios:` | steps follow real edges |
| Guidance document | data/reference/guidance/*.yaml | one per architecture; `mode: build | use | hybrid` |

Components are the things data flows between. Technology implementations such as a WAF or
gateway can be drawn as components. Their defensive methods are mitigations pinned to those
components or flows, and those mitigations support CoSAI controls. The enforcement
classification below determines where each mitigation must be implemented.

A control is a MITRE mitigation or an authored specialisation of one. The MITRE entry is
the citable identifier and carries the CoSAI controls it supports, the risks it addresses and
an authored decision per surface with the reason. A specialisation (`cap-*`, in
`specializations.yaml`) narrows one MITRE parent to a single actionable countermeasure where
the parent is too coarse to pin or report on; it inherits the parent's definition, CoSAI
controls and surfaces unless it overrides them (its CoSAI controls must be a subset of the
parent's), is the pin unit where it exists, and lists the retired home-grown ids it restores.
In data and code the record is called `mitigation`; the app calls the layer Controls. Status
is authored only on
the organisation's own controls, in `data/org/controls.yaml`: each row has the organisation's
`id` and `name`, an optional status, and `maps`, the controls it delivers. The mapping is many
to many. A control's status is worked out from the rows mapped to it: enabled only when all
are enabled, a gap when all are a gap or unset with at least one set, otherwise in progress.
A parent with no row mapped rolls up its specialisations, and CoSAI control status is the
rollup of the controls that support it. Pages show a control's name, never its id. Products
carry vendor coverage only; which products the organisation uses is recorded separately, in
`data/org/products.yaml`.

Related controls, architectures, and incidents are navigational paths, not inherited coverage
or posture. CoSAI remains canonical; NIST AI RMF is retained verbatim and NIST CSF is an
additional repository-authored crosswalk.

**A dimension states the axis it measures.** Naming rules only help if the concept being
named is coherent: a set of bands that mixes "where it runs" with "what it does" produces
consistent names for a confused idea. Zones measure who operates an environment, and nothing
else; functional properties belong to components, and containment belongs to `parent`. State
the axis in the registry, not just the allowed values.

**Naming is a hard standard, not a preference.** Every recurring component, item and zone band
has one name, registered in `vocabulary.yaml`, and the build reports any drawing that invents
another. This rule exists because it has failed twice in practice: the same gateway was drawn
as both "MCP gateway" and "AI gateway", and the same ownership band as both "Managed endpoint"
and "Vendor application on the endpoint". A reader comparing two architectures cannot tell
whether differently-named things are different things — so a new name is a deliberate act that
adds a registry entry, never a local choice. Architecture-specific meaning belongs in notes.

## 2. The enforcement classification

Every mitigation carries `enforcement` in vocabulary.yaml:

- **inline** — enforced by a separately operated service that data flows THROUGH. An inline
  mitigation pinned on an architecture requires its embodying component (a block, or an item
  on a standard control block) to exist in that drawing, and the chip pins onto it.
  *Absorption* is permitted (option B): a simple diagram may let a functional block absorb the
  duty — the chip pins to the absorbing block and a `deviations:` entry records the
  absorption, naming the control id it absorbs. The build fails an absorption no
  deviation names.
- **embedded** — enforced inside a functional component or on a flow (input validation,
  tenant checks, memory scoping, output bounding, permission gates). Pin only — on the edge
  or block where enforcement happens. Never drawn as a block.
- **management** — off the data path (audit, registry and admission, evaluation of change,
  kill switch, policy authoring, assurance). Governance-plane call-out plus chip pinned to
  that call-out.

Each control has one governance group (`governanceGroups` in vocabulary.yaml): Identity
services, Secrets & key management, Policy & authorization, Supply-chain assurance, or
Observability & response. A control pinned on a drawing is cited under its group's
call-out wherever that block is drawn, and under no other; the build checks both.

The same mitigation may legitimately sit at a different locus in one architecture when the
data path differs — the canonical example is evaluation: a block in the training pipeline
(candidates flow through the gate) and a governance item in the agent architectures (it
gates change, not data). Such departures are recorded in `deviations:`, which is the single
mechanism for every rule in this document.

Two placement principles, verbatim:
- **Risks pin where they materialize; controls pin where they are enforced.**
- **Either/or edges are banned.** A variant that needs a conditional edge is a separate
  architecture.

## 3. The three-zone responsibility rule (build vs buy, by mode)

The architecture's guidance `mode` is a first-class property of the architecture. For
`use`-mode (and the vendor half of `hybrid`) architectures, every control falls in exactly
one zone:

- **Zone 1 — vendor-internal.** What the vendor implements inside their environment. Never
  drawn, never pinned — not even as chips. The single permitted representation is
  `D3-ORA` (supplier operational-risk assessment contribution) on the vendor block: assure it, don't draw it.
- **Zone 2 — customer-configurable vendor surface.** Tenant policy, admin toggles,
  retention, BYOK/CMEK (`AML.M0012`). Pinned on the vendor block or
  the governance→vendor configuration edge.
- **Zone 3 — boundary crossings between their environment and ours.** Full control
  treatment, including the inline rule — because the components there are customer-owned.
  Ownership, not architecture mode, is what activates the inline rule.

**The zone-3 invariant:** any flow from a vendor or provider environment into customer
systems must pass through a customer-owned inline component — the AI gateway (see
vocabulary) being the canonical one. An edge from a vendor block into customer data with no
customer-owned component on it is an audit finding.

## 4. Representation rules

- **Components** are blocks with items; items name things that exist. **A control is never an
  item.** It is a numbered pin where it is enforced, and — where useful — a call-out in the
  security and governance band naming the technology that delivers it. Writing it a third time
  as an item inside the component it governs states the same control in two grammars and is
  what makes a drawing feel arbitrary. This applies to control-surface components too: an AI
  gateway's items name **the traffic classes it brokers** (model proxy, MCP & API gateway,
  skills catalogue), not the checks it runs (destination registry, audit tap, credential
  broker) — and never the network egress of local tools, which is the sandbox's own policy.
  The build warns on the known control labels listed in `vocabulary.yaml`.
- **Mitigations** are numbered chips: the number is per-diagram (position in the
  architecture's derived mitigation list); the catalogue-stable code (C-number, the
  mitigation's position in mitigations.yaml) appears in the legend and hover so a reader
  can relate controls across architectures the way `R##` codes already relate risks.
- **Risks** are coded tags pinned to the block or flow where the risk materializes;
  architecture-level lists are derived from pins, never authored.
- **Flows** use two path classes: `primary` (owned data path) and `external` (crossing a
  trust or ownership boundary, or carrying untrusted content). There is no governance path:
  the control plane is call-outs, never hops, and the dotted "governance relationship" was
  retired (2026-09-02) as a legend entry nothing drew. Labels appear only where the flow's
  nature is not obvious from its endpoints.
- **Boundaries** (sandboxes, shipped applications, tenants) are **containers** — a
  `kind: boundary` block that other blocks name as their `parent` (see §4a). A sandbox is
  defined by what it does, not how it is built: a boundary around running code, enforced
  from outside that code, that denies everything it does not explicitly grant. The technique
  (process sandbox, container, user-space kernel, virtual machine) sets its strength and is
  named only in a cloud's or a tool's own mapping. Sandboxing has
  three canonical forms, chosen by criteria: a **boundary container** when it wraps a set of
  components; a **Sandboxed tools item** when it is a contained execution path inside one
  application; a **Managed sandbox block** when it is a provider-operated product you buy.
- **CoSAI (and OWASP KC, and the F5 grammar) are crosswalks, not the source.** Our component
  registry is authoritative; `cosaiComponent` anchors are kept where a mapping exists
  because they buy the risk-map linkage, and their absence is meaningful (the grey blocks).

## 4a. Zones — the ownership bands

**Bands measure one axis: who operates the environment.** They are surfaces — locations and
trust domains — never functions. Two earlier drafts got this wrong: the first let titles vary
per architecture (so the same band was "Owner surfaces" on one drawing and "Developer
surfaces" on another), and the second standardised onto a *functional* name, "Agent workload",
which cannot be a location because an agent workload can run on an endpoint, in our cloud, or
in a vendor's. Naming rules only help if the dimension being named is coherent.

The set below is purely locational, and three of the five are the catalogue's own surface
taxonomy, so a reader meets the same vocabulary at both levels.

| Order | `owner` | Fixed title | What belongs in it | Maps to |
| --- | --- | --- | --- | --- |
| 1 | `user` | **User surfaces** | The person's own devices and channels — phone, chat client, browser, local terminal | — |
| 2 | `endpoint` | **Managed endpoint** | Devices the organisation manages and whatever runs on them | `surfaceEndpoint` |
| 3 | `cloud` | **Enterprise cloud** | Infrastructure the organisation operates — crossings, agent tiers, our own systems and data | `surfaceCloud` |
| 4 | `vendor` | **Vendor platform** | Environments a vendor operates under an agreement we hold | `surfaceSaas` |
| 5 | `external` | **External** | Outside the company with no agreement — public hubs, the open web, unsolicited senders | — |
| — | `governance` | **Security & governance control plane** | The oversight band, drawn full-width *beneath* every other | — |

An architecture draws only the bands it uses: the personal agent has no vendor band, a cloud
workflow has no endpoint band. **Columns must be assigned in band order** — the renderer
derives each band's rect from the `min..max col` of its members, so a column out of band order
makes two bands overlap. The governance band is the exception: its call-outs are not on the
grid. The layout engine draws the band exactly as wide as the ownership bands together, one
band gutter beneath them, and spaces the call-outs across it in authored (`row`, `col`) order —
their `col` orders them and nothing more. A governance call-out is drawn without a component
box (title, icon, chip numbers only), because it is a control, not a component.

### Nothing external reaches back in

Between a band we operate (`endpoint`, `cloud`) and `external`, an edge is either a call our
side opens or a one-way pull of content into a mirror or store. A call we open is drawn
`outbound: true` from our side: one arrowhead, pointing out, and the reply rides it, so a walk
may follow it back. It is never `bidir`. An outsider that may connect to us — a tool, a peer
agent, a relay — holds an agreement, and so sits in the vendor band; the vendor reaches our
systems through two controlled crossings only — the outbound tunnel to the AI gateway for tool
calls, and a GitHub App on named repositories, admitted from the vendor's published IPs, for our
own source control (GitHub Enterprise Cloud, which always sits in the Enterprise cloud band). A provider's
agent service inside our own cloud account (the managed agent service in your cloud) is the one
exception: it has no tunnel, and its tool calls reach the AI gateway over our private network. Nor does a design connect out to a tool
surface outside any agreement: the external band holds only what our agents read or we pull —
the Open web, public Source control, and public package, model and training sources — plus
model providers and the consumer products drawn to be blocked. Tool services and Downstream
services never sit there. The build fails a two-way edge across
this boundary, and an outbound edge that starts on the external side. *(Failed as: two-headed
arrows between the AI gateway and external Tool services on seven drawings, read as public
tools connecting into our gateway.)*

### Bands are locations, not a pipeline

A band says who operates an environment. It does **not** imply an ordering that traffic must
follow. A managed endpoint reaches our cloud, a vendor, or an uncontracted third party
directly; a vendor reaches back into our cloud; two outside parties talk to each other without
touching us at all. Draw the paths that exist.

**The crossing rule was removed on 2026-08-30, and the reason is worth keeping.** It required
every edge in or out of a band we operate to terminate at a component marked `crossing: true`.
The intent was sound — traffic crossing our boundary should meet a control we run. But it
encoded the pipeline assumption above, and because it was a hard build failure, an honest
drawing with no crossing could only be made to build by *inventing a component*. It produced
four fabricated blocks across four architectures, every one of them a control wearing a
component's clothes.

A rule that makes a drawing dishonest in order to satisfy itself is a broken rule. What
replaced it is an observation the build reports and never blocks on: an edge leaving a band we
operate with no inline control pinned at either end. When the rule was removed, that count
across the whole catalogue was **zero** — the drawings were already right, and the rule had
only ever been forcing boxes where pins sufficed.

### What the crossing band is *not*

The rule says every path out of the workload crosses something we operate. It does **not** say
every path is inspected or brokered — the crossing holds controls with three different jobs,
and conflating them produces architectures nobody would build:

| Destination | Job of the crossing | Typical component |
| --- | --- | --- |
| An **approved vendor's own service** under an enterprise agreement | Destination admission. The vendor's endpoints are allowlisted because third-party risk management cleared them; the session is not inspected, and on a pinned TLS session it cannot be. | Firewall / egress allowlist |
| **Arbitrary destinations** — registries, the open web, third-party servers | Admission *and* inspection, because nothing vouches for what comes back | Egress proxy, SSE, CASB |
| **Our own systems and data** | Brokered access: scoped short-lived grants, our keys, our audit | AI gateway / API gateway |

Drawing an inspection point on a sanctioned vendor path asserts a control nobody operates.
What governs that path is the assessment behind the allowlist entry, the tenant binding in
managed settings, and the agreement itself — pinned as vendor assurance and egress control on
the edge, not drawn as a proxy in the middle of it.

### The governance band

Governance is drawn across the full width beneath the others, because it applies to all of
them — including the external band, since whether an external destination is reachable at all
is a governed decision enforced at our crossings.

**Its services are standalone call-outs with no edges.** Identity services, secrets and key
management, policy and authorization, supply-chain assurance, observability and response —
each an icon carrying the **chip numbers of the controls it implements**, so a reader can map
a numbered control to the technology that delivers it without hovering. They are deliberately
unconnected: governance is a set of services *and processes* that apply across every band, not
another hop in the data path, and drawing arrows to them would force a box-and-arrow reading
onto something that is neither.

Two consequences worth stating. A band holding one component that holds the real content is
nesting for its own sake — the services are blocks, not items of a block. And the *controls*
still pin where they are enforced, which is the crossing, not the call-out: the call-out names
the implementing technology and cites the number. There is no "Control plane" component;
management mitigations never become boxes in the data path, which is the rule that stops a
reference architecture becoming a tool inventory.

### Containment nests, to any depth

An earlier draft claimed a containment frame inside a band "reads as a second boundary of the
same kind" and dropped frames entirely. **That was wrong, and it cost the catalogue its most
important control recommendation** — the sandbox around a personal agent became a sentence in a
note. A band answers *who operates this environment*; a container answers *what contains this
process*. Different questions, and a drawing carries both.

Containment is a block property: `parent: <blockId>`. It nests without limit — a sandbox
holding a harness that itself holds a supervisor and its subagents is three levels through one
mechanism. **Nested blocks stay ordinary blocks**, keeping their edges, pins, items and
mitigation chips, which is the property that makes containment expressible without breaking the
flows.

Two container flavours:
- **`kind: boundary`** — pure containment with no data path of its own. Dashed, a label tab, no
  items. A sandbox, a shipped vendor application, a tenant.
- **A normal block with children** — keeps its border and its own items. An agent harness
  containing a supervisor and its subagents.

### The harness anatomy (2026-09-03)

Every harness we operate is drawn the same way. **Agent harness** is the application — the
loop, context assembly and the MCP client — and it contains **Native tools**, the built-in
tool surface (file and edit tools, shell, local MCP servers, sandboxed tools, skills, computer
use; in the cloud, tool handlers and sandboxed tools). Containment is the call relationship, so
there is no loop-to-tools edge; the edges that are drawn leave Native tools for what the tools
reach: **Memory & state** (file and retrieval tools are how the loop reads and writes it),
**Private pkg registry** (the package manager is a shell command), the **AI gateway** (a local
server's brokered API and MCP calls) and, where the agent searches or fetches, the **Open web**
directly under the endpoint's egress policy. Memory stays outside the harness because it
outlives the process. No frame is drawn around the harness to say "this is the application":
the harness block with its child is the application, and a boundary around one block is
nesting for its own sake. Boundary frames are for real technical or ownership containers — a
microVM sandbox, a vendor tenant. Vendor-operated fused runtimes do not nest; their tools
stay items on the provider block, because we cannot see inside — with one exception since
2026-09-09: the API/SDK managed runtime, whose built-in tools are the vendor's coding-agent
tool surface, enumerated in the definition and bounded by an environment egress policy the
customer authors. What the customer configures, the drawing shows: Native tools nest inside
that runtime as a provider-kind child.

**The block that runs the agent opens every connection, on every surface.** On the endpoint
drawings that is the local harness and its Native tools: git to our Source control on the
developer's own credentials, brokered calls through the AI gateway, the web and packages
directly. On the managed runtimes it is the Managed runtime: git to our Source control through
the GitHub App, tool calls down the tunnel (or over our private network, where the service runs
in our own cloud account), the vendor's connectors, the web and packages from its Native tools. The Vendor service is the control plane and front door — people enter, admins
configure, audit leaves — and opens no data connection; on the endpoint drawings it is also the
API the local harness calls. The API/SDK runtime draws no Vendor service because our own
application is its front door. Where a vendor is one block (the enterprise chat service, the
agent builder platform — rule 8), that block is both and its connections leave it. Our Source
control is never behind the AI gateway or the tunnel.

Every managed runtime reaches the same external set
from its sandbox, under an egress allowlist the customer authors and the provider enforces: the
Open web, public Source control and Public package sources (or the provider's own mirror).

MCP is three things and the drawings keep them apart: the **MCP client** is an item of the
harness; **Local MCP servers** are an item of Native tools, processes on the endpoint whether
spawned by the harness or already running; **Remote MCP servers** are an item of Tool services
in whichever band operates them, the server layer in front of Enterprise data or Downstream
services. Local and remote carry different icons on purpose — the protocol is the same, the
industry vocabulary is not.

One more kind exists for a different job: **`kind: origin`** occupies a grid cell and draws
nothing, so an edge can arrive from a deliberately unnamed source — used where a component is
reached from several surfaces and naming any one of them would be arbitrary.

## 4b. Walks and the sequence view

Every walk step carries a `label` — a few words for what that arrow carries on that walk —
because the edge's own label is too generic once a walk crosses one edge for several reasons:
a client that reaches its authorization server five times in one flow is doing five different
things, and "authorization" five times is not a sequence anyone can read. The sequence view
draws a step as a reply (dashed) only when it answers a request still open on the same pair;
a second request on a pair it has already used is drawn as a call. A walkthrough that begins
at an actor returns to one, so the diagram closes (2026-09-03).


A static drawing answers "what is connected to what". It cannot answer "in what order, and in
which direction" — and for this catalogue's most-misread path, an instruction typed on a phone
that ends up executing on the user's own laptop by way of a vendor relay, the ordering *is* the
architecture.

So every architecture carries **one walkthrough** — the idealised main use, how the thing is
meant to work — and two or three **scenarios**, the adversarial variants. They are the same
data shape: ordered steps, each following a real edge, each with its own note (a round trip
reuses one edge in both directions and means something different each time, which is why the
note lives on the step rather than the edge).

They are presented as one list — "sequence data flows" — and behave identically. **The resting
drawing carries no step numbers at all.** Selecting any walk numbers its steps onto the arrows
it uses, dims what it does not touch, and opens its sequence diagram beneath the canvas. So a
number appears only because a reader asked for that walk, which is what lets it mean one thing:
the step you are on. The drawing and the sequence are the same walk seen twice, and the numbers
match in both directions.

Nothing in the interface marks the walkthrough as special. It is first in the list because it
is the complete walk; that is the whole of its privilege. A drawing that needed a badge to say
which walk was the important one would be admitting the list was not really one kind of thing.

### What this replaced, and why

There was a second, parallel mechanism. `flows:` named every route the architecture had, each
with its own id, threat list and control list, and each stamping its own badges onto the
canvas. It was introduced for a real reason — the older grammar made components first-class
and paths incidental, so edges were unnamed leftovers nobody had designed — and it did fix
that. What it never should have had is its own reader-facing presentation, because scenario
walks already had one.

The measurements that settled it:

- **Every one of the 171 flow `controls` was already drawn as a mitigation chip**, because the
  build required each to be pinned. The field could not carry anything new.
- **Scenarios visited no edge that flows did not**, on all thirteen drawings. One was a strict
  subset of the other.
- A reader who had used the catalogue for weeks did not know the sequence view existed, and
  read `F1` as "step one" — which is what ordinal notation means, and which flows could never
  deliver, because they all run at once.

Flow `threats` prose moved into step notes and risk-pin notes. Everything else was deleted.

### The rule that survived

Flows carried one check worth keeping: every drawn edge had to belong to some named route. The
replacement is narrower and truer — **an edge carrying a risk pin must be visited by some
walk.** An ordinary arrow with a note, a chip and a tag is perfectly legible unvisited; an
arrow with a risk tag is not, because the tag says *that* something can go wrong there and
only a walk says how it plays out. The low-code builder's connector path was the case that
proved it: prompt injection pinned on an arrow no story went near.

## 4c. Reuse before you create

The catalogue's measured failure is name sprawl: at the point this rule was written, 66% of
block titles and 75% of item labels were used exactly once, and there was nothing to stop a
fourteenth name for the ninth version of the same idea. Every build now prints a census line so
the number is visible; it should only ever go down.

Before authoring a block or an item:

1. **Search `vocabulary.yaml` first** — `components:`, `itemPacks:` and `patterns:`. If a
   canonical name means what you mean, use it, even if you would have phrased it differently.
2. **Prefer a registered pack to a hand-written item list.** `pack: toolServicesRemote` is a
   promise that this block is identical to the same block on four other drawings; five
   hand-copied items are a promise that they are similar.
3. **Prefer a registered pattern to a hand-drawn chain.** If your drawing has the blocks a
   pattern requires, draw the pattern — the build checks it.
4. **A new name is a registry entry made in the same change**, with a one-line note saying why
   an existing name did not fit. Never a local choice.
5. **Retired names carry their replacement.** The build reports `deprecated:` entries with the
   surviving name, so the message says what to do rather than only what is wrong.

The bar for a new name is not "is this slightly different?" but "would a reader comparing two
drawings be misled by using the existing one?" Location is never a reason for a new name — the
band already says where a thing is (rule 7).

## 5. Layout conventions

Actors in column 0 (or on the user's path); Remote device on the user's path; governance
plane rightmost; model provider top-right; the external band holds only Open web, public
Source control and public sources; Memory & state adjacent to the harness; customer
crossings (egress control and AI gateway) between the workload column and what they govern.
These are conventions checked in review, not by the build — the build checks collisions.

## 6. The rules, in one place

Every one of these exists because it failed at least once. They are listed together so a change
to any architecture can be checked against them without reading the whole document.

1. **One name per thing.** Block titles, item labels and band titles come from
   `vocabulary.yaml`. A new name is a registry entry made in the same change, never a local
   choice. *(Failed as: MCP gateway vs AI gateway; Owner surfaces vs Developer surfaces.)*
2. **A dimension states the axis it measures.** Zones measure who operates an environment and
   nothing else. Functional properties belong to components. *(Failed as: "Agent workload" and
   "Enterprise crossing" sitting among locational bands.)*
3. **A control is a pin, not an item, and not a box** unless data flows through it. Inline
   controls are components; embedded controls are pins; management controls are call-outs in
   the security and governance band. *(Failed as: egress allowlist and audit tap drawn as
   gateway items while also pinned.)*
4. **Bands are locations, not a pipeline.** A band says who operates an environment; it implies
   no ordering traffic must follow. Draw the paths that exist. *(Failed as: the crossing rule,
   removed 2026-08-30 — see §4a for why, and for what four invented components it cost.)*
5. **Risks pin where they materialize; controls pin where they are enforced.** A governance
   call-out cites a control's number; it does not claim to be the enforcement point. A control
   pinned on an arrow is read as enforced by the arrow's destination when that is a control
   point (front end, AI gateway, registry) and by its source otherwise; where neither is right,
   the pin names the box with `enforcedAt` (the Enable checklist files it there).
6. **Either/or edges are banned.** A variant needing a conditional edge is its own
   architecture. *(Failed as: the vendored/OSS coding agent sharing one drawing.)*
7. **The same kind of thing keeps the same name across bands.** Tool services are Tool
   services on the endpoint, in our cloud, at a vendor and on the internet; the band says
   where, the item pack says what. *(Failed as: "Internal MCP & APIs" and "Remote tool
   services".)*
8. **Vendor internals are assured, not drawn.** What a vendor implements inside their
   environment gets `D3-ORA` (supplier operational-risk assessment contribution) on the vendor block and nothing else.
9. **A shared pattern is drawn identically everywhere it appears, and a change to it
   propagates in the same commit.** Two architectures of the same family should differ only
   where they genuinely differ; everything else — component names, the order of the chain,
   the positions — matches, so a reader flipping between them sees the differences and
   nothing else. The canonical chain for reaching data is
   `harness -> AI gateway -> Tool services -> Enterprise data`, at every band and in every
   architecture that has one. If you change that shape in one drawing, change it in all of
   them before committing; if you cannot, the drawings have diverged and one of them is
   wrong. *(Failed as: the coding agent reaching Enterprise data straight from the gateway
   while the personal agent went through Tool services, and as an Egress control component
   existing in one drawing and not the other.)*
10. **Every claim is checkable.** An item or block that claims a mitigation must reference one
   actually pinned; a flow step must follow a real edge; guidance must cite pinned
   mitigations. If a claim cannot be checked by the build, say why in a deviation.
11. **Zone completeness and naming.** If an architecture declares zones, every block declares
   one and it must exist; every band carries the fixed title for its owner. Omit the title and
   the build fills it in; give it a different one and the build fails. Columns are assigned in
   band order, or two bands draw on top of each other.
12. **A component is a thing somebody runs, not the name of a control.** The test is
   provenance, not wording: an AI gateway is a real tier (LiteLLM-class) and is a component;
   "Egress control" is the name of a mitigation in our own catalogue and belongs as a pin. If
   you cannot name the product class that sits there, it is not a component. *(Failed as: four
   Egress control blocks invented across four architectures to satisfy the crossing rule this
   rule replaced.)*
13. **Flow integrity.** Flow ids match `^F\d+$` and are unique; every path step follows a real
   edge (reverse legal on bidirectional edges, and on outbound edges as the reply); every
   `moves` statement is present; every
   mitigation a flow claims is pinned on the drawing.
14. **Third-party SaaS drawings are browser-based.** A SaaS architecture shows the person's
   browser and the vendor's service, and no endpoint application. The vendor's desktop and mobile
   apps show the same synced sessions and add no path; anything a local application executes or
   reaches — local tools, a local agent mode, a hand-off from a local session to the vendor's
   cloud — is drawn on the endpoint architecture, and its product is an endpoint entity. *(Failed
   as: a Local applications block and a hand-off edge on the coding & desktop session runtime, and
   Claude Desktop and the ChatGPT desktop app recorded on enterprise AI chat.)*

### Families that must stay in step

| Family | Members | May differ in |
| --- | --- | --- |
| Endpoint agents | personal autonomous agent, first-party coding agent, third-party coding agent | The vendor band and its relay; the messaging bridges and unbounded sender set; the heartbeat, scheduling and memory emphasis of an always-on daemon versus a human-triggered session. Nothing else. |
| Cloud agents | single agent workflow, chat agent with tools, durable multi-agent workflow | The trigger (human, schedule, or supervisor); the durability layer and subagent fan-out. The gateway, the tool chain, the enterprise data behind it and the governance band are the same drawing three times. |
| SaaS agents | enterprise AI chat, low-code agent builder, managed agent runtime | What the vendor operates inside the vendor band, and who governs the tenant. The crossing into our systems and the three-zone treatment of vendor internals are identical. |
| Provider-run agent loops | API/SDK managed agent runtime, managed agent service in your cloud | Tenancy, and what follows from it: how our application reaches the runtime (a vendor key over the internet, or our cloud identity over a private endpoint); how the runtime reaches back (a tunnel connector, or our own network); where state lives (the vendor's memory store, or Memory & state in our account); and the code host and package sources only the SaaS runtime draws. The definition, the front end, the gateway and the chain to data behind it, the Managed runtime with Native tools nested in it, the provider-hosted Tool services, the governance call-outs, and the numbers of the sixteen controls they share are the same on both. |

Everything outside that column — the local session path, the tool-services chain, the gateway,
the enterprise data behind it, the governance call-outs, the band set and the positions — is
the same drawing twice, and a difference is a defect in one of them until proven otherwise.

## 7. Authoring checklist (every new or changed architecture)

0. **Reuse before you create (§4c).** Search `vocabulary.yaml` — `components:`, `itemPacks:`,
   `patterns:` — before writing a single block. Reference a pack rather than copying its items;
   draw a registered pattern rather than re-deriving its chain. The census line in
   `npm run data` should go down, never up.
1. Block titles, item labels and zone bands from vocabulary.yaml — the build warns on an
   unregistered component name and fails on a non-standard zone title. A genuinely new
   component is registered in the vocabulary in the same change, never named locally.
2. Inline mitigations embodied or their absorption recorded; zone rules respected for the
   architecture's mode.
3. Risks pinned where they materialize; standard pin patterns applied (untrusted-content
   ingress → R23 + injection defense; downstream write → HITL and/or egress control;
   credential crossing → secrets management; memory → R23 + memory protection;
   supply-chain ingress → R07 + scanning or pinning; governance plane → audit + kill).
4. At least two scenario walks — one happy path, one adversarial.
5. Sources dated; guidance document created or updated in the same change, mode declared.
6. **Sibling check** — if the architecture belongs to a family above, open its siblings and
   confirm the shared patterns still match. A change to a shared pattern lands in every member
   in the same commit, never "later".
7. `npm run data` clean; vocabulary warnings triaged; `npm run audit` regenerated; the
   catalogue document and NODE-REVIEW.md updated when structure changed.
