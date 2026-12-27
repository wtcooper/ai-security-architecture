# AI Security Architecture

**[wtcooper.github.io/ai-security-architecture](https://wtcooper.github.io/ai-security-architecture/)**

Patterns for securely enabling AI. Pick the pattern for the AI tool or application in front of
you; it shows the controls your organisation needs in place and the settings of the product you
chose. Everything else in the app is the evidence behind those two lists.

- **Patterns.** One for each kind of AI tool or application, 21 in all, grouped by where the AI
  runs: tools on your devices, AI services you subscribe to, AI you host yourself. Each is a
  drawing of the components, data flows and trust boundaries, with every control numbered onto
  it where it goes.
- **Enable, per pattern, by component.** Three folded steps: choose what you're enabling (with
  a folded comparison of the options), then the components in data-flow order, then the shared
  services (identity, secrets, observability, supply chain) and processes. Each control names
  the risks it addresses and the settings that deliver it, one line each ("Set X to Y", with the
  vendor's docs); opening a line shows where to set it, why, a read-only check and how to set
  it, as console steps and IaC or CLI an engineer or an agent can apply, and the control copies
  as Markdown for an AI agent. **By control** keeps the older view: the enterprise controls
  grouped by NIST CSF category, then the settings table, the standard a design is reviewed
  against.
- **Three taxonomies, one job each.** NIST CSF 2.0 groups the controls. MITRE D3FEND and ATLAS
  name and identify each one. The CoSAI Risk Map and Google's SAIF explain the risks behind
  them, and live under **Reference** with the framework crosswalks.

The reader's words are **pattern**, **control**, **setting** and **risk**. In data and code a
pattern is still an `archetype` and a control a `mitigation`; a CoSAI control is always written
"CoSAI control".

It began as a recreation of [Google's SAIF Map](https://saif.google/secure-ai-framework), rebuilt
on the broader taxonomy that succeeded it — the
[CoSAI Risk Map](https://github.com/cosai-oasis/secure-ai-tooling/tree/main/risk-map), which
SAIF became after Google donated it to the Coalition for Secure AI at OASIS — and grew into
reference architectures. The risk-first version is kept on the `v1` branch;
[`docs/plans/2026-11-14-patterns-first.md`](docs/plans/2026-11-14-patterns-first.md) records the
restructure around patterns and where every page went.

---

## Why this exists

Google's SAIF Map was an excellent teaching tool: pick a risk, step through three phases, and
watch the components light up. CoSAI then grew that taxonomy substantially — **36 risks instead
of 15**, a full agentic breakdown, eight personas, six framework mappings — and published it as
YAML with no interactive front end at all.

So the taxonomy and the interface had come apart. This puts them back together.

|  | SAIF | CoSAI-RM |
| --- | --- | --- |
| Risks | 15 | **36** (21 net-new, heavily agentic) |
| Components | 14 boxes, one "Agents" | **42**, with the agent, its tool path, identity, orchestration, memory and retrieval broken out |
| Personas | 2 (creator, consumer) | **8** |
| Framework mappings | — | MITRE ATLAS, OWASP LLM Top 10, STRIDE, NIST AI RMF, EU AI Act, ISO 22989 |
| Interactive | yes | no |

## The approach: CoSAI's taxonomy, SAIF's composition

The two frameworks disagree in places, and the disagreements are not cosmetic. CoSAI's data is
built for a table — a category column disambiguates names, and length is cheap. SAIF's diagram is
built to be read. Trying to render CoSAI's classification literally produced a diagram that was
correct and unusable.

The rule that resolved it: **every fact is CoSAI's, every composition decision is SAIF's.** Each
box is a real CoSAI component, each arrow a real CoSAI edge — but where CoSAI's filing would
break the picture, the picture wins and the divergence is *declared*.

Nothing about that is a matter of trust. Every deviation is enumerated in code, checked on every
build, and surfaced in the product on the component it affects:

| | Count | Declared in |
| --- | --- | --- |
| Components drawn outside their CoSAI band | 3 | `BAND_DEVIATIONS` |
| Edges drawn opposite to CoSAI's direction | 0 | `EDGE_DEVIATIONS` |
| Edges shown by nesting instead of an arrow | 4 | `CONTAINMENT_EDGES` |
| Edges shown through port tags, as CoSAI's own diagram shows them | 15 | `CHANNELS` |
| Edges deliberately not drawn | 22 | `UNDRAWN_EDGES` |
| Components renamed for the diagram | 5 | `DISPLAY_NAME` |
| Titles shortened on the drawing only ("PEP", as CoSAI's diagram does) | 5 | `MAP_ABBREVIATION` |

`npm run build` fails if a component is drawn in a band nobody declared, if an arrow appears that
CoSAI does not declare, or if a CoSAI edge is neither drawn, nested, carried by a port tag, nor
documented as omitted, or if a hidden edge (port tag or lifted) is missing from the link sets
(`LINK_LAYERS`) a reader can draw on demand.
Inconsistencies found in CoSAI's own data along the way are drafted for upstream in
[docs/COSAI-UPSTREAM-NOTES.md](docs/COSAI-UPSTREAM-NOTES.md).

### The larger judgement calls

- **Orchestration sits with the model.** SAIF drew memory, retrieval and their handlers inside the
  agent. CoSAI files them under Model, and since October 2026 reaches them only through Model
  Serving: orchestration "is the served model's own machinery under the same authority as
  serving" (its ADR-030). So they are drawn in the Model band, in a frame named Orchestration, and
  the Agent group holds exactly CoSAI's eight Agent components.
- **Tools get a column, named Tool Invocation Path.** CoSAI's October 2026 release added an
  External tools category (the tool's network enforcement point, its input and output handling,
  authorization, the tool server and the capabilities it exposes). It is drawn as a column beside
  the application and model bands, where SAIF drew external sources, and labelled with the name of
  CoSAI's own subcategory, because CoSAI's Tool Server "can range from a local subprocess sharing
  the host's user context to a multi-tenant remote service": a local MCP server is on this path
  too, so "external" would mislead.
- **Data is infrastructure.** CoSAI folds data under Infrastructure, which is a genuine
  improvement on SAIF. The bands are named for it: **Infrastructure** (identity, registries and
  deployment) and **Data Infrastructure**. Model training, evaluation and framework code are the
  map's three remaining band deviations: CoSAI files them under Model, and they are drawn beneath
  the model as SAIF drew them, in a frame marked "CoSAI: Model", so the creation pipeline reads
  bottom up in one column.
- **Subcategories are framed where the band does not say.** CoSAI's own diagram nests each
  subcategory; the map frames the four that the band alone leaves unclear (Orchestration, Tool
  network controls, Identity, Model training). The Isolation Runtime Boundary is drawn around the
  two hosting substrates it confines, since CoSAI types those edges as containment.
- **Four Input/Output Handling pairs, not one.** CoSAI's own contributor guide explains why: a
  second component is earned by "a second *locus* — a distinct place where something is decided
  or enforced". Application, agent, orchestration and tool handling are four real trust
  boundaries. CoSAI titles each pair after its layer and the map uses those titles, except for
  the agent pair, which keeps SAIF's names Perception and Rendering.
- **Fan-outs go through port tags, as in CoSAI's own diagram.** The identity provider, policy
  decision point and federation proxy are consulted by five gates; runtime hosting runs the
  application, the reasoning core and model serving; the agent's gate checks the tool registry.
  Lines for these would cross the whole map, so, as CoSAI's diagram does (its ADR-036), each
  leaves through a tag that counts its arms ("▸ identity & authz ⇢ 5") and arrives at a matching
  tag beside each box it reaches ("identity & authz ▸"). On a laptop or desktop, **Hidden links**
  beside the zoom buttons draws any of these sets, or the audit writes, as curves over the
  dimmed map (identity & authz 11, endpoint enumeration 1, runtime hosting 3, audit writes 22),
  so every one of CoSAI's 96 edges can be shown: drawn, nested or on demand.
- **Audit writes are lifted.** 22 components write to the Audit Record Repository. CoSAI's diagram
  lifts the 17 that cross from other categories; the map lifts all 22 and draws the box dashed,
  as CoSAI marks a lifted sink, with the number of components that write to it.
- **"PEP" on the drawing.** CoSAI's diagram shortens "policy enforcement point" to PEP (its
  ADR-036, D8); the map does the same on the drawing only, with the full title on hover and
  everywhere else.
- **The boundary is drawn.** Three dashed actors — **User**, meeting Application Input Handling
  (which filters "inputs, whether from a user or more generally from anything outside the trusted
  system"), **External Sources** beside the tools and **External Data** upstream of the pipeline —
  mark where untrusted input crosses in.
  CoSAI models the system and not what sits outside it, so none of the three is a component and
  none carries a CoSAI risk or control; but most of the 2026 incidents happen exactly there, so
  incident steps name them and the Components tab explains each one.

`docs/AUDIT.md` is generated from the data and lists every one of these, with reasons.

## How the map knows what to highlight

CoSAI publishes `tourContent` prose for introduced / exposed / mitigated, but **not** the
component lists a map needs to light boxes up. That gap is filled by
[`data/overlay/risk-components.yaml`](data/overlay/risk-components.yaml), and it has two
provenances:

- **The 15 risks inherited from SAIF** use Google's own mapping. The SAIF site drives its
  highlights from an object inside its JavaScript bundle; `npm run extract:saif` recovers all 45
  steps into [`saif-tour-seed.json`](data/overlay/saif-tour-seed.json) and translates them onto
  CoSAI component ids. Every build re-verifies them and **fails on drift**.
- **The 21 risks CoSAI added afterwards** have no upstream mapping and are authored here, from
  each risk's own prose, cross-checked against the components its controls protect. These are
  editorial judgements, marked as such, and listed in full in `docs/AUDIT.md` next to the prose
  they came from — the part of this repo most worth reviewing.

## The pages

The nav leads with what a reader is enabling and keeps the reasoning one menu away —
**Patterns** · **Controls** · **Incidents** · **Daily feed** · **Reference ▾** (Risk map, Risks,
CoSAI controls, Components, Personas, Frameworks, Clouds & on-premises).

| View | What it does |
| --- | --- |
| **Home** (`/`) | A briefing. The headline **Enabling AI securely** and a short paragraph on what the site is for, beside a search box that opens the site search (⌘K); then **Today in AI security**, twelve items of the daily feed in a short list that scrolls on its own: the headline and notable items the daily run filed on its newest day (`added`), then the other headline and notable items newest by date, briefs only to fill (each its kind, a headline's mark and its day, its title and one line on why it matters, opening the item on the feed), worked out when the page is built so the feed stays out of the shared JavaScript; beside it four cards into **Patterns**, **Incidents**, **Controls** and the **Daily feed**, each with its counts; and a row of **Reference** links. The pattern finder is on the Patterns page. |
| **Patterns** (`/patterns/`) | Opens with the three steps of reading a pattern, then the pattern finder: one situation at a time (tools on your devices, AI services you subscribe to, AI you host yourself), a short list of its patterns, and beside it a preview of the one the pointer is on — when it applies, its examples and its drawing. A click opens the pattern. The search box understands product, cloud and everyday words ("copilot", "azure", "chatbot") and searches every situation at once. |
| **Reference › Risk map** | Step through 36 risks × 3 phases. Each phase highlights a different set of components, and the rest of the map steps back; the mitigated step names the controls that break the chain. A component chip under the step zooms the map to it. On a phone the map sits under the phase rail at its own proportions and zooms to what each step lights, and CoSAI's subcategories (Agent, Orchestration, Identity, Model training, the Isolation Runtime Boundary) fold into one tile each until something in them is lit or the visitor taps one (**Open all** / **Fold all** under the map). On a laptop or desktop, **Hidden links** beside the zoom buttons draws the edges the map shows as port tags or lifts into the audit sink. A key in the corner explains the arrows, port tags, the lifted sink and the subcategory frames. |
| **A pattern** (`/patterns/<slug>/`) | One page per pattern. A header says when it applies and gives examples; the drawing carries its numbered control chips, and its toolbar a **Show risks** toggle that tags every risk the pattern pins where it is pinned, in place of the chips (hover a tag for the risk's name, select it to light that risk as opening it under Risks does; a legend line says what the red tags are); beneath it sit five tabs, each of which changes what the drawing shows and the panel under it: How it works, Threat model, Enable, Data flows and Incidents. **How it works** (default) is short: a **How to enable it →** link to Enable, the pattern's overview (`overview`: what it is and what sets it apart from its nearest neighbour, in at most 420 characters), then **In more detail**, the pattern's `description` (two or three short paragraphs, at most 900 characters) shown plainly; then, folded, the risks that enter the pattern (opening one tags it on the drawing), with a platform chosen one fold **On <platform>** (what its drawing shows differently and why, the differences it cannot show, limits to watch, the services also needed, the quickstart links and each named service's checked page), and the sources. What plays each box and its options are in the drawing's hover help, and the examples are named in the header, so there is no component list, examples fold or side-by-side comparison of the platforms. The guidance and the authors' notes on the drawing stay in the data for authors and are not shown. **Threat model** (`?tab=threats`) reads top down: the executive summary, where risk concentrates, and a compact table of the threats, each with a rating chip (critical, high, medium, low), the evidence for it (observed, disclosed, research or theoretical) and its OWASP ids. A row opens, as a control row does on Enable, to how it happens here, where (the boxes and arrows, lit and outlined on the drawing while the row is open, with the controls that break it), the risks it is, its MITRE ATLAS techniques (linked to ATLAS) and OWASP items, the controls that break it as numbered chips linking to their Enable rows, its incidents and sources. Beneath, folded: assets and threat actors, OWASP coverage (each item of each list that applies, with the threats that cover it or why none does), design review questions, and the scope the ratings assume. A pattern whose threat model is not yet written says so. Search finds a pattern's threats by title. **Enable** is where the pattern is put in place. A selector leads it on every pattern, **By component · By control** (`?layout=controls` for By control; By component by default; the retired `?layout=1|2|3|a|b|c` land on By component, an older `?view=controls` on By control). **By component** is three numbered steps, each folded, as is everything in them, so the steps read first: (1) **Choose what you're enabling**: on a hosted pattern a line per choice the pattern has (Platform, Hosting, Stack, Built with), the recommended in bold with its why in a tooltip and the alternatives as name-only chips (a dot for open source or commercial); on a bought one the product pills. Beneath, folded, **Compare options**: a short overview of each choice and its options, in two columns (on a hosted pattern where it runs, how it is hosted there, the stacks and what each puts in place, and what it is built with; on a bought one each product, its settings count and one sentence on what it is). (2) **Add and configure the components**: one expander per component that carries a control, in data-flow order (the order the walkthrough reaches them), each with what fills it. (3) **Set the enterprise controls**: one expander per shared service with a control placed there (`SHARED_SERVICE` in `src/components/enable/component-model.ts` sends identity controls to Identity services, key and secret controls to Secrets & key management, tracing, logging, kill switch and shadow-AI discovery to Observability & response, and registry, signing, provenance, scanning and model-card controls to Supply-chain assurance, when the drawing has that box), then **Processes** (`PROCESS_CONTROLS`: staged rollout, vendor assessment, threat modelling, red teaming, operational risk, wherever pinned). Any other control pinned on a box sits under it; one pinned on an arrow under the box that enforces it, the pin's `enforcedAt`, else the arrow's destination when that is a control point (front end, gateway, AI gateway, registry), else its source; one pinned in two places under each. Every control is the same line: its chip and name, the risks it addresses on this pattern, then, folded, a line per row that delivers it on what was chosen, "Set <name> to <value>" (or, for a row marked `practice: true`, "Do:" and its text) with the path cut short and muted and an explicit **Docs ↗** to the vendor's page. A setting already listed under an earlier control or section says "Same setting as under …" instead of repeating. A setting line opens to a card: **Where** (the whole path), **Set to** or **Do**, **Why**, **Requires**, **Implement** (the console steps and the IaC, CLI or policy text that sets it, each block with its reference page and a Copy button, fetched from `public/data/implement/<product>.json` when opened, from `data/implement/`), **Check** (the read-only command) and the vendor's docs. The control's name opens what to do at each place it is pinned, your own controls, a **Copy for an AI agent** button (the control, its places, every row and its implementation as Markdown an agent can act on), and the full definition; beside it, that nothing here has been run by this project. Every choice sets the address's `cloud`, `host`, `stack`, `addons` and `tool`, as By control's choose step does, so steps 2 and 3 follow it. Picking a chip on the drawing opens its step, section and control. **By control** is folded steps: two for a pattern that is bought, three for one the organisation hosts (controls, then **Choose how you'll build it**, then **Set it**). (1) **Enterprise controls**: one table, a band per NIST CSF category with a plain heading ("Check your suppliers") and one sentence on what it is for, and one line per control: its chip, its name, your organisation's own controls that deliver it, where it goes on the drawing, the chosen product's settings for it, and its status once your organisation records one in `data/org/controls.yaml`. A row opens to what to do and why at each place it is pinned, each setting with the value to set, your own controls, and links to the drawing and the full definition. (2) **Set it in your product** (or **(3) Set it** on a hosted pattern): one pill per product and, for the one picked, its recommended settings as a table built like the controls table: the same bands, the same columns in the same order, and rows that open. A closed row is one line of reference, indented under its band: the chip and name of the control the setting delivers ("+2 more" where it delivers others) above the setting's name; the value to set (a short `value`, tinted so it never reads as the default) with the default; how it is set (MDM, admin console, config file, API/CLI, IdP, cloud policy or your own code); and its status at the right once recorded in `data/org/products.yaml`. Opening a row lights its control on the drawing and shows how to set it and why, the path, every control it delivers, what your organisation recorded, a read-only command to check it where there is one, and the vendor's page. On a hosted pattern, **(2) Choose how you'll build it** comes first, in the order the choices are made: (a) where it runs; (b) how it is hosted there, compared on the same ten rows from the vendor's own pages, none ranked, each marked if your organisation has approved it; (c) on a platform where you choose the products yourself (on-premises), **Your stack**: a card for each platform pack (a set of products its vendor or project documents as working together: name, open source, commercial or mixed, its status if not generally available, when it fits, what it covers and what you bring) and one for **Mix your own**, then add-on cards you can switch on (an add-on replaces the pack's product on the boxes it covers), a side-by-side comparison of the packs behind a fold (licence, support, covers, what you bring, integration, effort, status), and a table of every box's options with their kind and the packs each belongs to, the one in effect marked once a pack is chosen; none ranked. Choosing a pack puts its products in the boxes on the drawing and narrows **Set it** to the rows that apply whatever you choose and those of products in effect; with none chosen, or your own mix, every row is shown, each that belongs to one product tagged "If you use …"; (d) what the boxes you build are built with: on an agent pattern, the frameworks teams build agents with, as cards grouped into open-source frameworks, model or cloud providers' SDKs and coding agents' runtimes, each with one line on what it is, its languages and last month's downloads, most downloaded first. A framework is catalogued once (`builder.also` lists the other patterns it builds) and offered on each with the settings that deliver what that pattern pins. Hovering a component, a chip or a risk lights it on the drawing. Clicking a tab changes the panel, never the scroll position. **Data flows** numbers each sequence flow onto the drawing, with the boundary crossings. **Incidents** lists its **Deep dives**, each labelled with its incident pattern, then the newest feed items that name it (**In the feed**) and a link to all of them in the Incidents page's report list. The tab, the open threat (`threat=T2`), the platform (`cloud=`), its hosting (`host=`), the stack (`stack=<pack>`, `addons=<id,id>`), the open product, the Show risks toggle (`risks=1`), Enable's layout (`layout=controls`; By component is the default) and the open control ride in the address; an old link to the Risks tab lands on How it works. |
| **Incidents** (`/incidents/`) | How AI systems are being attacked, sorted into **incident patterns**, as a catalogue built like the patterns index: a card per incident pattern (its name and one-liner, its deep dives and its feed reports of the last 30 days, its newest report with the date, and the two or three patterns it lands on most); then **Recent incident reports**, the feed's incidents newest first (day, title, the patterns it would replay on, incident pattern, evidence; each opening its item on the feed) with the filters that narrow incidents, all in the address: incident pattern chips (`?category=`), a pattern select (`?pattern=`), an evidence select (`?evidence=`) and `?incident=<deep dive id>` for the reports one deep dive tells; it is built with the last 30 days of reports and loads older months when a filter is on or the reader asks for more; then a compact list of every **deep dive** (date, title, incident pattern, pattern). An old `?type=<id>` link forwards to that incident pattern's page. |
| **An incident pattern** (`/incidents/<slug>/`) | Laid out like a pattern page: the breadcrumb **Incidents ›**, the name and one-liner, then Overview, How it works (numbered), Signs, What stops it (the controls as chips into the control catalogue, each with where it bites), Where it lands (the patterns, with counts), Deep dives (its exemplars: date, title, subtitle, pattern), Recent in the feed (the eight newest and **All N in the feed →**), Risks and frameworks (risk chips, OWASP, ATLAS) and Not the same as. A section whose field is missing is not shown. |
| **A deep dive** (`/incidents/<id>/`) | One real incident walked step by step across its pattern, every step sourced, ending at the controls that would have broken the chain, each a link to its row on the pattern's Enable tab. The breadcrumb reads **Incidents › <incident pattern> › <title>**, its incident pattern chip opens that incident pattern, and "In the feed: N reports" links to the feed items that point to it (one on the feed, several in the Incidents page's report list). Deep dives and incident patterns share the address; the build keeps them apart. |
| **Daily feed** (`/feed/`) | The AI security daily, reviewed every day: six kinds of item (incidents, product updates, security tools, launches, guidance and research), each weighed as a headline (at most three a day), notable or a brief. A header line gives how many items, the newest filing day, **N new since your last visit** (by the day each was filed, remembered in this browser; new items carry a quiet **New**) and an **RSS** link to `/feed.xml`. At the top, kind chips with counts (`?kind=`), which apply to every section below. Then the sections, each with its heading, its count after the chips (and how many are new) and its overview, always visible: **Latest**, the items the daily run filed on its newest day (`added`), whatever day each came to light, headed **Today's feed** when that is today and **Latest feed · <day>** otherwise, always open; **This week** and each week before it, newest first, grouped by the day items came to light (`date`), each folded behind an expander. An open section lists its stories (the story's title, then its items newest first) and its standalone items by weight then date; the headline and notable ones show, the briefs fold behind **+N briefs**. Each item shows its kind, its weight (a headline marked), its date (an incident also its incident pattern chip and evidence tag), the title and summary, **Why it matters**, tags for its vendor, products (each opening that product's settings on its pattern's Enable tab), controls (chips into the control catalogue) and patterns, the security tool it announced, **Deep dive →** for an incident that has one, **Read more →** to its first source and the others after it. A link to an item (`#<id>`) opens its week, and its briefs if it is one. The incident filters are on the Incidents page: an old `/feed/` address with `?category=`, `?pattern=`, `?evidence=` or `?incident=` goes to its report list with the same filters (or, naming an item, stays on the feed at that item). No page shows review material: the site updates items imply, and the owner's decisions on them, stay in the repository (`npm run queue`). The page is built with its newest seven days and everything filed in them; older months load from `/data/feed/<YYYY-MM>.json` when a week is opened or a link names an older item. |
| **Reference › Risks** | All 36 by category: causes, impact, personas, lifecycle / impact / attacker-access facets, framework mappings, linked controls. |
| **Reference › CoSAI controls** (`/reference/cosai-controls/`) | The 37 CoSAI controls in six groups. A CoSAI control's status rolls up from the catalogue controls that deliver it. |
| **Controls** (`/controls/`) | The full catalogue — 60 MITRE mitigations and 17 authored specialisations — as a matrix of NIST CSF category × deployment surface, tinted by status; one switch regroups the rows by CoSAI control group (`/controls?by=cosai`). Filter by pattern, risk category, stack layer or source. A control's detail shows the MITRE definition, the authored implementation scope, example technologies, its CSF category, the CoSAI controls it contributes to and the patterns that pin it. |
| **Reference** (`/reference/`) | What each reference page is for, how risk is described, and where the data comes from. |
| **Reference › Clouds & on-premises** (`/reference/clouds/`) | One platform at a time (AWS, Azure, Google Cloud, your own data centre): the patterns mapped onto it, each with the vendor reference architecture it follows, and the cloud's own setting for every control under its NIST CSF category, with where it is set, the value to set, why, and the patterns that use it. |
| **Reference › Components** | Click any of the 42 components for its description, data flow, the risks that touch it, the controls that protect it — and any place the map differs from CoSAI. The selected box is tinted and haloed, and every component CoSAI connects it to is outlined. **Hidden links** and the folded groups on a phone work as on the Risk map. |
| **Reference › Personas** | CoSAI's eight actors — responsibilities, "is this you?" questions, and the risks and controls each carries. |
| **Reference › Frameworks** | The cross-reference, read backwards. Pick OWASP LLM 2026 / OWASP Agentic / OWASP MCP / ATLAS / STRIDE / NIST / ISO, see what maps to each entry, and watch it light up the map. |

Every diagram supports pan and zoom.

Addresses from before the restructure are forwarded: `/reference?archetype=…` (with its tab,
product and control anchor), `/enable`, `/capabilities` (the old address of the control
catalogue, now `/controls`), `/controls?control=<CoSAI id>` (now
`/reference/cosai-controls?control=<CoSAI id>`), `/map`, `/risks`, `/components`, `/personas`,
`/frameworks`, `/examples`, `/incidents/feed/` (now `/feed/`, with its filters and anchor),
`/feed?category=…`, `?pattern=…`, `?evidence=…` and `?incident=…` (now the Incidents page's
report list, `/incidents?…#reports`, with the same filters) and `/incidents?type=<id>` (now
that incident pattern's page). The site is a static
export, so each retired path keeps a small page that rewrites the address in the browser
(`src/components/shell/LegacyRedirect.tsx`); `src/lib/routes.ts` holds every address in one place.

## Frameworks as a lens

CoSAI maps its entries onto six external frameworks, and each risk or control card lists what
it corresponds to. The more common question is the reverse — *"I am measured against OWASP,
what does that mean here"* — so the Frameworks tab inverts the index and answers it, including
the part most cross-reference tables leave out: **what a framework does not reach**.

The frameworks apply to different things, and CoSAI is explicit about which. A framework with
nothing mapped to it is not listed — CoSAI declares the EU AI Act applicable to personas and
controls but has published no mappings, so its pill led to an empty page. That is a data-driven
filter, not an exclusion list: it returns the moment mappings appear.

| Framework | Applies to | Entries | Coverage |
| --- | --- | --- | --- |
| MITRE ATLAS | risks, controls | 37 | 19/36 risks, 9/37 controls |
| STRIDE | risks | 6 | 26/36 risks |
| NIST AI RMF | controls | 8 | 8/37 controls |
| ISO 22989 | personas | 6 | 6/10 personas |
| **OWASP Agentic Top 10** | risks | 10 | 21/36 risks — **added here** |
| **OWASP LLM Top 10 2026** | risks, controls | 10 | 19/36 risks, 7/37 controls — **added here**, replaces CoSAI's 2025 |

Nothing maps to components, so the mapping block was removed from that tab rather than left
rendering nothing.

### The one framework CoSAI does not carry

CoSAI lists six frameworks, and the OWASP entry among them is the **LLM** Top 10. OWASP
published a separate **[Top 10 for Agentic Applications](https://genai.owasp.org/resource/owasp-top-10-for-agentic-applications-for-2026/)**
on 9 December 2025 — ASI01 to ASI10 — and nothing in CoSAI references it. That is the single
most relevant external framework for CoSAI's newest content, so it is added here, in
[`data/overlay/frameworks-authored.yaml`](data/overlay/frameworks-authored.yaml).

It is the only cross-reference in the product that is not CoSAI's, so it is kept apart in the
data and marked in the UI: the framework card carries a *mappings authored here* badge and an
attribution block, and the badge on a risk card is labelled `authored`. 21 of 36 risks map —
essentially the agentic subset. The other 15 are left unmapped rather than stretched to fit,
and ASI09 *Human-Agent Trust Exploitation* has nothing mapped to it at all, because CoSAI has
no risk for a human over-trusting an agent.

### The LLM Top 10 moved on a week ago

OWASP published the **[2026 edition](https://genai.owasp.org/resource/owasp-genai-llm-top-10-2026/)**
on **4 August 2026** — the first ranked partly on real incident data rather than expert vote
alone. It keeps all ten risks and reorders most of them:

| 2025 | 2026 | |
| --- | --- | --- |
| LLM06 Excessive Agency | **LLM03** | up three |
| LLM10 Unbounded Consumption | **LLM06** | up four |
| LLM09 Misinformation | **LLM07** | up two |
| LLM05 Improper Output Handling | **LLM10** | down five |
| LLM07 System Prompt Leakage | **LLM08 Hidden Context Exposure** | renamed and widened |

**CoSAI still maps to 2025.** Rather than wait, the 2026 edition is added as its own
framework and is the default lens, with titles and descriptions read from OWASP's document.
What is authored is only the renumbering — OWASP kept all ten risks, so each of CoSAI's 19
risk and 7 control mappings is carried onto its 2026 identifier one-for-one, none created,
dropped or reinterpreted.

**The 2025 edition is not shown.** It is superseded, and an obsolete ranking sitting next to
the current one is a trap rather than a feature. Its data stays in the repository — it is what
CoSAI publishes, and the translation is derived from it — so nothing is lost: every 2026 entry
shows the 2025 identifier CoSAI actually maps to, the card holds the full crosswalk, and a
link naming the old edition resolves to its 2026 equivalent instead of breaking.

`LLM09:2026` has nothing mapped to it — the same gap CoSAI leaves at `LLM08:2025`, carried
across honestly.

Every mapping badge elsewhere in the app links into this view.

## Controls, and the CoSAI controls above them

Two vocabularies sit at different altitudes. The app calls the MITRE-level item a **control**
and always writes "CoSAI control" for the layer above it:

| Layer | Source | Role | Status? |
| --- | --- | --- | --- |
| CoSAI controls | CoSAI, 35 | The function the business needs ("Agent Execution Bounds"); personas own them | rolled up |
| **Controls** | MITRE D3FEND + ATLAS, 59, plus 17 authored specialisations (`cap-*`) | The actionable control at a place in the data flow ("Outbound Traffic Filtering on the sandbox egress"); the pins on every drawing and the rows on its Enable tab | **yes** |
| Tools | registry, 54 | Named products; each an instance of one pattern, with its own security settings | adoption |

A control is a MITRE mitigation. The 60 MITRE entries are the citable vocabulary; each
carries the CoSAI controls it supports, the risks it addresses, example technologies that
deliver it, and an authored decision per surface (endpoint / cloud / third-party SaaS). Where
one MITRE entry is too coarse to report on, an authored **specialisation** in
`data/overlay/specializations.yaml` carries a local `cap-*` id and exactly one MITRE parent:
beside Generative AI Guardrails (`AML.M0020`) sit `cap-sensitive-data-redaction`, a DLP
enforcement point, and `cap-retrieval-grounding-checks` on the retrieval path. A specialisation
is a distinct enforcement point, never one technology split by risk type. In data and code the
record is still called `mitigation`, because its identifier is MITRE's; the app calls it a
**control**.

Canonical identifiers, names and definitions come from checksum-pinned snapshots in
`data/mitre/` (D3FEND 1.6.0, ATLAS 2026.10). The selection, implementation guidance, example
technologies, deployment responsibility and CoSAI crosswalk are authored in
`data/overlay/mitigations.yaml`. The build rejects invented IDs and overrides of upstream names
or definitions, and checks each specialisation against its parent.

**33 of 37 CoSAI controls have a supporting mapping; this does not mean they are fulfilled.**
The four unmapped controls and important partial matches are documented in
[the gap assessment](docs/MITRE-CAPABILITY-GAPS.md) and rendered in the app. A separate authored
NIST CSF 2.0 crosswalk maps 36 of the 37 controls at category level; all 22 CSF categories are
visible, including unmapped ones.

### Status and your own controls

Status comes from one file, [`data/org/controls.yaml`](data/org/controls.yaml), which lists the
organisation's own controls, and nothing ships with one: every catalogue control reads
**Not set** until one of yours maps to it. Each row takes an `id` (your own identifier, required
and unique, never shown on a page), a `name` (what pages show), optionally a `status`
(`enabled`, `inProgress` or `gap`), `maps` (the catalogue controls it delivers, one or more),
and optionally a `note` and a `link` to your policy or evidence. The mapping is many to many:
one of your controls can map to several catalogue controls, and several of yours can map to
one. A catalogue control lists your controls beneath it by name, each with its status. Every
Status heading carries an ⓘ saying so.

Status is never set on a catalogue control directly. It is worked out from your controls that
map to it: Enabled only when every one of them is enabled, a Gap when none is under way and at
least one has a status, In progress otherwise. A MITRE parent with none of yours mapped rolls
up its specialisations, and a CoSAI control rolls up the controls that support it, by the same
rule. A rollup describes deployment, not control compliance or mitigation effectiveness.

A second file, [`data/org/products.yaml`](data/org/products.yaml), records the tools, clouds
and data centres your organisation uses, under `products:`, keyed by tool id
(`toolClaudeCode`) or platform id (`cloudAzure`, `cloudOnPrem`): a `status` (`enabled`, `testing` or `notEnabled`) colours the product's pill,
and a `settings:` map gives each of its settings rows its own status and, optionally, the
`value` you actually set and a `link` to your own module, policy or runbook that applies it.
On a platform, a `components:` map records what you run for a component in place of the
reference service (`gateway: { uses: Kong AI Gateway, link: https://… }`), for every pattern or
for one (`archChatAgent/memory`). The drawing shows your choice in that box, marked as yours,
and How it works lists it beside the reference. A `hosting:` map records which ways of hosting
you have approved (`aks: { status: enabled }`), shown on each option in the choosing step. Anything not listed reads **Not enabled**.

### Control families: NIST CSF

[`data/overlay/enablement.yaml`](data/overlay/enablement.yaml) puts every one of the 77 controls
under exactly one **NIST CSF 2.0 category**, and that grouping is used everywhere a list of
controls is shown: the bands of a pattern's Enable tab (in CSF order: Govern, Identify, Protect,
Detect, Respond, Recover) and the rows of the control catalogue. Category names and functions
come from `data/frameworks/nist-csf.yaml`; only a one-line blurb is authored per category, with
an optional blurb per surface.

NIST publishes no mapping from CSF to MITRE D3FEND or ATLAS, so which category a control sits in
is this repository's judgement. Three fits are weak and were decided on purpose: input and
output guardrails sit under Data Security (PR.DS); agent permissions, action policy and human
approval under Identity Management, Authentication, and Access Control (PR.AA), because CSF has
no category for what an agent may do; and release controls are split between Platform Security
(PR.PS) and Risk Assessment (ID.RA). The build copies the grouping into the CSF crosswalk on the
Frameworks page, so the two cannot disagree.

The file's `baseline` list marks the controls **every AI deployment** needs, which are tagged on
their rows. Every control must sit in exactly one category that the CSF framework file declares,
and every baseline control must apply on every surface; the build checks all three.

### Why the control layer looks the way it does

Both frameworks stop at the control *strategy*. CoSAI names "User Data Management"; leadership
asks which tool does that, and on what — the laptop, the cloud service we run, or the vendor AI
we merely subscribe to. The answer differs on all three, and neither framework models the
difference. That is why each control records its own per-surface decision, and why a blank
cell in the control matrix is a finding, not missing data.

Two findings from the original survey are worth keeping in view because they change what a
control mapping can claim: **ISO/IEC 42001's Annex A names no security control at all** — no
red-teaming, no weight protection, no injection defence; it is a governance catalogue. And
**no major cloud provider ships model signing**; AI-BOM and artifact signing are
standards-mandated with no product behind them, which makes them a predictable real-world gap.

Deliberate exclusions: bias and fairness testing and standalone hallucination detection (safety,
not security: CoSAI carries no matching risk), deepfake detection (single-source, no CoSAI
risk), and Zero Trust (an architecture stance, not a purchasable control — it lives inside the
segmentation and identity entries).

## The reference architectures: the drawing layer

The taxonomy answers *what to worry about* and the mitigations answer *what defensive function to
deploy*. The architectures answer the question that comes next in every review: **"so what does
a sound deployment actually look like?"** — one drawing per class of AI application, 21 in all,
across the three deployment surfaces used by the control matrix.

The catalogue is original work: no published source offers "here are the classes of AI
application, each with an architecture" — AWS ships worked scenarios, Google ships agent
patterns, OWASP ships threat taxonomies, all orthogonal to it. The patterns were derived from
those catalogues plus the 2026 incident record, split or merged on one test: two patterns are
separate when their control sets differ, not when their vendors do.

| Surface | Architectures |
| --- | --- |
| **Endpoint** (5) | Third-party coding & desktop agents, first-party coding & desktop agents, personal autonomous agent (the OpenClaw class), local model runtime, browser AI agents & extensions |
| **AI you host yourself** (10; on a cloud or on-premises) | Single agent workflow, multi-agent workflow, chat agent with tools, remote MCP server you publish, self-hosted model inference, model training & release pipeline, agent sandbox for RL & evaluation, agent-to-agent federation, managed agent service in your cloud, agentic software factory |
| **Third-party SaaS** (6) | Enterprise AI chat with connectors; four managed agent runtimes: UI/low-code, coding & desktop sessions, API/SDK, and persistent agents; and the hosted AI app builder (Lovable, Replit, ChatGPT Sites and their kind), the subscribed form of the agentic software factory |

A managed agent service is sorted by tenancy, not by who runs the agent loop. A service that
runs inside a cloud account the organisation governs (its subscription, identity, network,
keys, policy and logs) is "AI you host yourself", drawn as the managed agent service in your
cloud: the provider still runs the loop, inside a provider boundary, and the enterprise wraps
its own cloud controls around it. A service in another company's tenancy, reached over the
internet with that vendor's console, keys and contract, stays with the third-party SaaS
patterns as the API/SDK managed agent runtime.

Every pattern has **one drawing**, the trust-boundary view: each zone is a labelled outline
(managed endpoint, enterprise cloud, vendor platform, external), people stand outside every
boundary, the security and governance control plane runs beneath, and each component is a
plain box with a title, one line and a thin accent for its type. Pointing at a box shows what
it holds, and the box's accessible description says the same, so a screen reader is not left
out. The drawing is laid out automatically for all 21 patterns by
`src/components/drawing/layout.ts`; no pattern has coordinates in code. Four fields in a
pattern's file feed it: a `summary` on every block (its one line), a `gloss` on a zone (a few
words beside the canonical name), a `crossing` on every flow that crosses a boundary (what it
passes through on our side), and, where a wide zone should fold into fewer columns, a `cell`
on a block. People and outside callers stand outside every boundary, and their flows count as
crossings. An earlier second view (the "detailed" canvas, which drew every item with an icon)
was retired on 2026-11-16; incident replays use the same boundary drawing.

The mouse belongs to the page until the drawing is clicked. Click it and the wheel zooms about
the pointer and a drag pans; click anywhere else, or press Esc, and the wheel scrolls the page
again. The − / + / Fit buttons and Ctrl or ⌘ with the wheel work at any time, and Expand opens
the drawing across the whole window.

[`docs/PATTERN-STANDARD.md`](docs/PATTERN-STANDARD.md) states what a complete pattern must
meet: seven measured layout rules, the structure every drawing shares, and the content a
pattern's file must carry. `npm run drawing:audit` scores every pattern against it and the
tests fail if one slips. [`docs/PATTERN-FINDINGS.md`](docs/PATTERN-FINDINGS.md) lists the open
questions about the patterns themselves that the audit and the review turned up.

**A pattern you host can be read as built on a cloud, or in your own data centre.** Nine of
the ten "AI you host yourself" patterns (agents, model inference, MCP servers, pipelines, the
software factory) are mapped onto AWS, Azure, Google Cloud and an on-premises data centre in
`data/clouds/`; the tenth, the managed agent service in your cloud, is mapped onto the three clouds only, because a
provider-run service has no on-premises form (the platform's file says so under `notOffered`,
and the page points to the pattern to build there instead). On that pattern the cloud's own
agent service comes with the cloud: its product record carries `platform:`, its settings are
listed with the cloud's rows, and together they must deliver every pinned control. A **Built on**
switch above the drawing (Generic · AWS · Azure · Google Cloud · On-premises) is one state,
kept in the address as `?cloud=aws` or `?cloud=onprem` on every tab, and it changes four things
together: every box on the drawing names what plays it (or says "you build this"); every
control row on Enable names that platform's own settings for it, and the open row gives each
one's place, value and reason; the settings step lists that platform's settings; and How it
works names what plays each component, with its note, and compares the platforms side by side.
A control-plane box is a function, not one service, so it lists the settings that deliver its
controls. The tests check, for all 39 pattern-and-platform pairs, that every named component
and every pinned control is covered.

**Where it runs is not what it is built with.** A platform says where each box runs and which
of its services plays it; it does not decide the framework. Each catalogued tool on a hosted
pattern says which box it `fills`, each example says which box it is an example of, and a
platform's mapping records the framework its own guides use as `builtWith` beside the service
name ("Your agent on AgentCore Runtime", built with Strands Agents in AWS's guides: a default,
not a requirement). A setting in a platform's file that is really a framework's own carries the
same tag, so it reads "applies if you build this with …". On-premises nobody's guide sets a
default, so what a box is built with is one of its options instead, and a row names its
`product`.

**Who runs the agent is a choice of its own.** Between the platform and the framework sits the
hosting option. Running your code on your own cluster and running it on the platform's
own runtime are the same pattern: the trust boundaries do not move, so a mapping records
the second as a variant that changes only some components and settings (`hosting:` in the
platform's file, chosen as `?host=`). A managed agent service, where the vendor runs the agent
loop, is not a variant: the loop moves into the provider's boundary, which is another pattern
(the managed agent service in your cloud), so the option links there instead of being redrawn
here. For the other hosted patterns a managed option is a service where the provider runs the
server, the model, the training or the sandbox for you; no pattern draws it, so the option says
what the service offers. The
comparison rows are fixed (who runs it, who patches, where the data lives, networking,
identity, what it accepts, how it handles the work, portability, what your team operates, when
the vendor says it fits) and carry no ranking, because the right answer depends
on what an organisation has approved. That is recorded in `data/org/products.yaml` under
`products.<platform>.hosting`, and shown on each option. All eight hosted patterns list their
options on every platform (for example, on Azure: Container Apps, AKS and Foundry Agent
Service for an agent; AKS, managed online endpoints and Foundry Models for inference). The rows
are worded for what the pattern hosts: an agent, an MCP server, a model server, a training job
or a sandbox. Each claim was written by one researcher and re-checked by a second who was not
shown the first one's sources; [`docs/CLOUD-VERIFICATION.md`](docs/CLOUD-VERIFICATION.md) has
the counts and what the second check changed.

*On-premises* is the pattern run on infrastructure the organisation owns and operates, where no
provider runs any part. The organisation's boundary on the drawing then reads **Enterprise data
centre**, and How it works lists what a cloud provider would otherwise have run for you. No
product is the answer there: each box names its **role** ("Self-hosted AI gateway for models and
tools"), and its `options` in `data/clouds/onprem.yaml` list the products that realistically play
it, open source and commercial, each with its own page, a one-line note, its `watch` notes
(limits, editions, preview status) and the **packs** it is part of. A pack (`packs:` in the same
file) is a set of products its vendor or project documents as working together: the upstream
open-source stack on Kubernetes, Red Hat OpenShift AI, NVIDIA AI Enterprise, VMware Private AI
Foundation, Canonical Charmed Kubeflow and HPE Private Cloud AI fill most boxes; Kong, Gravitee
and GitLab Ultimate are add-ons that replace the product on some boxes. A pack's product for a
box is the box's option that lists it; choosing a pack (`?stack=`) or add-ons (`?addons=`) on
Enable puts those products in the boxes and narrows the settings to the ones that apply. The
model provider on the agent patterns is a choice between open-weight models you serve and a
hosted model API, drawn where the pattern draws it. Each settings row that belongs to one
product carries `product:` and reads "If you use …"; a row without one applies whatever you
choose. The build checks that pack ids are unique, every pack fills a box, a component box has
one product per pack, and every row's product is one of the options. Record what you run in
`data/org/products.yaml`.

**One pattern, drawn as each platform really runs it.** The trust boundaries and the controls do
not change with the vendor, so every platform starts from the pattern's drawing. Where a platform
really has a different shape, its mapping says so as data (`shape:`, on the mapping or on one
hosting option) and the drawing shows it when that platform is chosen: a box inserted on an arrow
(Knative's activator in front of the agent), a box moved across a boundary (a managed code sandbox
in the provider's account), an arrow added, dropped, rerouted or renamed. Each change carries the
reason and the vendor page, listed under How it works in **How it differs on …**, and the drawing
audit checks every changed drawing against the same layout rules. Everything else a platform note
used to say lives where a reader acts on it: a default that leaves a gap is a setting on Enable
with the gap in its default; a limit, edition or preview status is a `watch` note on that product;
a design choice is an option, not a rule. No mark on the drawing stands for "careful here". How it
works also lists the supporting services you need (identity, network, keys, registries, logging)
that are not boxes, and the vendor's own quickstart. Every named service links to the vendor page it was checked against, with the date.
[`docs/CLOUD-VERIFICATION.md`](docs/CLOUD-VERIFICATION.md) records what was checked, what was
corrected and what is still open.

**How far the detail goes.** A pattern tells you what to build, which setting delivers each
control and what value to set. It does not carry commands that create or change anything: how
an organisation deploys (its landing zone, its modules, its pipelines) is its own, and a
snippet copied from here would be stale or wrong for it. Two things close the gap. A setting
may carry a **check**: one read-only command from the vendor's reference that shows the
setting's current value, with what a pass looks like (piloted on the single agent workflow on
AWS; the build refuses a check that is not read-only, and no check here has been run by this
project). And an organisation records, in `data/org/products.yaml`, what it runs for a component in
place of the reference and a link to its own module or runbook for a component or a setting;
the drawing and the tables then show the organisation's choice beside the reference.

Under **Flows**, a
**boundary crossings** table lists every flow that crosses a trust boundary: what crosses, what
it passes through on our side (a control point we run, the vendor, the person, or nothing of
ours), and the controls held there.

What is drawn: **typed data paths** (data / external content & actions), **numbered control
chips** seated where each of the pattern's controls must be deployed, **coded risk tags**
(`R01`–`R36`, stable across every pattern) pinned where each CoSAI risk surfaces, and
**sequence flows** that replay a use case over the same drawing with everything else faded —
*a stranger messages the agent*, *a step replays after a crash*, *a skill is installed*.

A box's accent answers "what is this thing" in three layers plus grey: **Application** (running
code), **Model** (the model and its serving infrastructure, one green), **Data** (anything at
rest — records, memory files, indexes, registries), and a quiet grey for what CoSAI still has
no component for, chiefly the governance plane. Since CoSAI's October 2026 release, AI gateways
anchor to its network policy enforcement points, sandboxes to its Isolation Runtime, peer agents
and local MCP servers to its Tool Server and identity services to its Identity Provider, so they
take their layer's colour. A harness's built-in tools (files, shell, computer use) anchor to
Reasoning Core: CoSAI's tool components are what "a third-party provider exposes", and it has no
component for an agent's own built-in tools. The **boundaries**
say who runs each block: dashed grey for what you operate, violet for a vendor's platform,
red-tinted for the outside world. Paths are dark grey and differ by dash alone (solid data
path, dashed external content & actions), and control chips are violet — so each colour on the
drawing means one thing.

The drawing shows **one kind of marker at a time**: numbered control chips on Enable, How it
works and Incidents; a risk's tags while one is open under How it works, and every risk's while
**Show risks** is pressed; a flow's step numbers on Data flows; on Threat model, the places an
open threat happens, outlined, with the chips of the controls that break it. Every pin stays authored and
placed; only what is visible changes.

The discipline matches the rest of the repository — architectures are authored as graphs, never
as pictures:

- Blocks sit on a coarse authored grid (`col`, `row`); `src/components/drawing/layout.ts`
  turns it into the drawing, routing every arrow, and no pattern carries coordinates.
- **Every risk and mitigation on a page is pinned to a specific block or flow.** The
  architecture-level lists are derived from the pins, so the side rail can never claim
  something the drawing does not show.
- A pinned mitigation must apply on the architecture's surface per `mitigations.yaml` — the
  two taxonomy layers cannot drift into contradiction.
- The tests **run the drawing's own layout** for every pattern and fail if an arrow passes
  through a box or a boundary it does not belong to, a label is cut or lands on something, or
  the drawing outgrows a laptop screen. Legibility is checked, not hoped for.
- Named products appear only in each architecture's dated `exemplars`; the drawings themselves
  are vendor-neutral.

`docs/AUDIT.md` section 4 tables the coverage (which risks and mitigations no architecture
pins yet) and every block's CoSAI anchor, so the colour claims stay reviewable. Under the
drawing sits a one-line key; everything else is on hover.

## Where things live

Taxonomy data is YAML under `data/`, compiled by `npm run data` into a typed dataset that the
app reads synchronously. The feed and the security tools are compiled apart, because the feed
grows every day and the dataset rides in the JavaScript every page loads: the pages that show a
few feed items are given them when they are built, `/feed/` fetches its older months
(`/data/feed/<YYYY-MM>.json`) and search its titles (`/data/feed/titles.json`) in the browser, and
`/feed.xml` is written at build time. Everything `npm run data` writes is generated and never
committed; `dev`, `build` and `test` all run it first.

```
data/
├── cosai/                        VENDORED, pinned commit, Apache-2.0 © Google LLC → CoSAI
│   ├── risks.yaml                36 risks in 5 categories
│   ├── controls.yaml             37 controls in 6 categories
│   ├── components.yaml           42 components in 4 categories
│   ├── personas.yaml             8 active personas (+ deprecated)
│   ├── frameworks.yaml           the 6 frameworks CoSAI maps onto
│   └── …                         actor-access, impact-type, lifecycle-stage vocabularies
├── overlay/                      AUTHORED HERE — everything CoSAI does not publish
│   ├── mitigations.yaml         ★ MITRE selection, CoSAI mappings + 3 surfaces,
│   │                               each mapped to CoSAI controls/risks/components,
│   │                               with per-surface applicability and sources
│   ├── specializations.yaml     ★ 17 authored specialisations (cap-*), one MITRE parent each,
│   │                               with the retired ids they restore, an implementation scope
│   │                               and optional control, surface, risk and process overrides
│   ├── enablement.yaml          ★ control families: each control's NIST CSF category, and the baseline for all AI
│   ├── patterns.yaml            ★ the pattern finder: a use-when line and search words per pattern
│   ├── risk-components.yaml      which components light up per risk × phase
│   ├── saif-tour-seed.json       45 steps extracted from the public SAIF bundle
│   └── frameworks-authored.yaml  OWASP Agentic, LLM Top 10 2026 and MCP Top 10 mappings
├── frameworks/
│   ├── entries.yaml              framework entry titles and descriptions
│   └── nist-csf.yaml             NIST CSF 2.0 categories + CoSAI control crosswalk
├── incident-patterns/          ★ how AI systems are attacked: <NN>-<slug>.yaml, one per incident pattern; the source of
│                                   truth for every deep dive's and feed item's `category`
├── incidents/                    the deep dives: authored incidents, one YAML each, replayed on their pattern
├── feed/                         the feed: <YYYY-MM>.yaml, every item of six kinds in two or three lines, weighed;
│                                   stories.yaml, the stories items are grouped under; overviews.yaml, each day's and
│                                   week's major events; decisions.yaml, the owner's answers to proposed site updates,
│                                   which no page shows (README.md has the format)
├── security-tools/               security tools, <id>.yaml each, under the controls they help deliver (optional)
├── reference/
│   ├── architectures/            ★ 21 flow-style reference architectures, one YAML each
│   ├── guidance/                 controls guidance, one document per architecture
│   └── threat-models/            ★ a short threat model per pattern, named after its file: threats on its boxes
│                                   and arrows, ATLAS and OWASP ids, the controls that break each (checked by the build)
├── tooling/                      ★ the AI tooling registry: named products, one entity per
│   ├── BASELINE.md                 product × architecture, with per-control operator steps,
│   ├── vendors.yaml                each security setting and its recommended baseline value
│   └── <vendor>/<family>.yaml      (BASELINE.md is the rubric), dated and verified
├── clouds/                       ★ AWS, Azure, Google Cloud and on-premises: each platform's security
│   └── <cloud>.yaml                settings, and every hosted pattern as built on it (onprem.yaml is your own data centre)
├── org/                          ★ YOUR organisation's inputs (see "Adopt this" below)
│   ├── controls.yaml               your own controls: name, status and the catalogue controls each delivers
│   └── products.yaml               the tools and platforms you use, their settings, components and hosting
└── PROVENANCE.md                 pinned SHA, extraction record, what is original work

scripts/
├── build-data.ts                 data/** → dataset.json, feed.json and the feed's public files, with every integrity check
├── audit.ts                      regenerates docs/AUDIT.md from the data
├── fetch-cosai.ts                refreshes the vendored CoSAI snapshot
├── extract-saif-tour.ts          re-extracts the SAIF tour seed
├── review-queue.mjs              `npm run queue`: the proposed and watched site updates, by action, with approve lines
├── lib/enablement.ts             loads and checks the control families and your controls (data/org/controls.yaml)
├── lib/incident-patterns.ts      loads and checks the incident patterns (data/incident-patterns/), naming the file and field
├── lib/feed.ts                   loads and checks the feed, its stories, overviews and decisions (data/feed/), naming the
│                                   file and item of every problem, and strips the review material before anything is served
├── lib/security-tools.ts         loads and checks the security tools (data/security-tools/), naming the file and tool
├── lib/products.ts               checks settings rows, cloud implementations and your products (data/org/products.yaml)
└── lib/client-data.ts            writes the browser's light copy (client.json) and the patches pages fetch on demand
                                    (public/data/pattern/, cloud/ and control/), cut by src/lib/data-split.ts

src/
├── data/generated/               written by `npm run data`, never committed: dataset.json (every page, as the
│                                   build, the tests and the scripts read it), client.json (the light copy the
│                                   browser bundles in its place, by next.config.ts's alias), feed.json and
│                                   security-tools.json (read only by files under app/)
├── lib/
│   ├── types.ts                  every shape, including Mitigation and Surface
│   ├── data.ts                   the typed accessors the whole app reads
│   ├── data-split.ts             what the light copy leaves out, and the pattern, platform and control patches
│   │                               that bring it back
│   ├── data-loader.ts            useData(): fetches a patch in the browser and merges it into the dataset
│   ├── map-layout.ts             hand-authored SVG geometry for the map
│   ├── icon-names.ts             the icons a component's items may use
│   ├── bands.ts                  component → stack band
│   ├── deviations.ts             declared divergences from CoSAI
│   ├── frameworks.ts             framework lens logic
│   ├── incident-patterns.ts      what an incident pattern derives: its deep dives, feed items and landings
│   ├── incident-categories.ts    the incident patterns as chips and filters, and the colour of each
│   ├── feed-vocabulary.ts        kind, weight, evidence, perspective, fit: the fixed words a feed item carries
│   ├── feed.ts                   what the build and the pages work out from a list of feed items (months, weeks, index, sections)
│   ├── feed-server.ts            the feed and the security tools, for files under app/ only; never a client component
│   ├── rss.ts                    the feed as RSS 2.0
│   └── routes.ts                 ★ every internal address, and the helpers that build them
├── app/                          one route per tab (App Router, static export)
│   ├── page.tsx                  home: the briefing (site search, twelve feed items, the latest feed's first, four cards, Reference links)
│   ├── patterns/                 how to read a pattern, and the pattern finder
│   ├── patterns/[slug]/          one static page per pattern
│   ├── controls/                 the control catalogue
│   ├── incidents/                the incident patterns and every deep dive
│   ├── incidents/[id]/           one static page per incident pattern (by slug) and per deep dive (by id)
│   ├── incidents/feed/           retired: forwards to /feed/ (the build refuses a slug or deep dive id of "feed")
│   ├── feed/                     the feed, the daily review, built with its newest days
│   ├── feed.xml/route.ts         /feed.xml: the newest 100 items as RSS 2.0, written at build time
│   ├── reference/                the index, and risk-map|risks|cosai-controls|components|personas|frameworks|clouds/
│   └── map|risks|components|personas|frameworks|capabilities|enable|examples/
│                                   retired paths: each only forwards to its new address
└── components/
    ├── shell/SiteHeader.tsx      nav: Patterns · Controls · Incidents · Daily feed · Reference ▾
    ├── home/                     the home page's parts: the search box, the newest items' list, the section cards, the Reference row
    ├── shell/LegacyRedirect.tsx  forwards every address the site used before patterns led
    ├── patterns/                 ★ the finder (browse with a preview), the pattern page, its risk and incident panels
    ├── map/RiskMap.tsx           the SVG map
    ├── tour/TourExplorer.tsx     the three-phase walkthrough
    ├── browse/                   components, risks, CoSAI controls, personas, frameworks;
    │                               CataloguePage.tsx is the shared master-detail shell
    ├── controls/                 the control catalogue (CSF category × surface) and a control's detail
    ├── OrgControls.tsx           an organisation's own controls, shown by name beside the control they map to
    ├── drawing/                  ★ the boundary drawing: automatic layout, crossings, the crossings table
    ├── cloud/                    ★ a pattern as built on a cloud: the switch, the component table, options per control, the Clouds page
    ├── reference/                ★ the pattern view (drawing, tabs, panels), sequence flows, switcher, per-block styling
    ├── enable/                   ★ a pattern's Enable tab: the controls by CSF category, the choices of a hosted pattern, product pills and recommended-settings tables
    └── incidents/                the incident patterns index and page, the feed (with the last-visit memory) and the deep dive walk-through

docs/AUDIT.md                     generated: every deviation and authored mapping, with reasons
```

## The incidents and the feed

The site has two kinds of pattern. **Patterns** (`/patterns/`) are reference architectures for
kinds of AI system. **Incident patterns** are how AI systems are being attacked: a clustering of
real incidents, each with an overview, the controls that stop it and its exemplars. The
interface always says "incident pattern" for the second kind, never bare "pattern". There are
three layers:

1. **The daily feed** (`/feed/`, its own nav item, **Daily feed**; the AI security daily): daily headlines to review,
   from `data/feed/<YYYY-MM>.yaml` (one file per month; the format is in
   [`data/feed/README.md`](data/feed/README.md)). One item per real incident, tagged with its
   incident pattern and the patterns it would replay on, and one per product update, security
   tool, launch, guidance or research that changes how AI is secured, each weighed (headline,
   notable or brief) and saying why it matters; stories (`stories.yaml`) group follow-ups, and
   overviews (`overviews.yaml`) say what each day and week came to. The change to this site an
   item implies stays in the repository: `npm run queue` lists what waits for the owner.
2. **Incident patterns** (`/incidents/`, the Incidents nav item): the catalogue, one file each in
   `data/incident-patterns/`, each with a page at `/incidents/<slug>/` laid out like a pattern page.
3. **Deep dives** (`/incidents/<id>/`): the step-by-step incident files in `data/incidents/`,
   the exemplars of each incident pattern, walked across one pattern's drawing. Every deep dive
   has a feed item (`incident:` on the item); many feed items have no deep dive.

| Route | What it is |
| --- | --- |
| `/feed/` | The feed: Latest (what the run filed on its newest day), this week and the weeks before it. `?kind=` filters every section by kind; `#<item id>` lands on an item, opening its week and loading older months until it is there. An old `?category=`, `?pattern=`, `?evidence=` or `?incident=` goes to the Incidents page's report list with the same filters. |
| `/feed.xml` | The newest 100 items as RSS 2.0, each linking to `/feed/#<id>`; every page names it for feed readers. |
| `/incidents/` | The incident patterns as cards, the recent incident reports, then every deep dive. `?category=<incident pattern id>`, `?pattern=<pattern id>`, `?evidence=` and `?incident=<deep dive id>` narrow the reports (`#reports`). |
| `/incidents/<slug>/` | An incident pattern. |
| `/incidents/<id>/` | A deep dive. Slugs and deep dive ids share the segment, and the build refuses a slug that is a deep dive's id. |
| `/incidents/feed/` | Retired: forwards to `/feed/`, keeping the query and anchor. |
| `/incidents/?type=<id>` | Retired: forwards to that incident pattern's page (`?arch=` goes to that pattern's Incidents tab). |

They meet in five places: a pattern's **Incidents** tab lists its **Deep dives**, each labelled
with its incident pattern, then the five newest feed incidents that name it ("In the feed") and a
link to all of them in the report list; a deep dive's page says "In the feed: N reports" when feed items point to it;
an incident pattern's page lists its deep dives and its eight newest feed incidents; the Incidents
page lists the recent incident reports with their filters; and site
search finds incident patterns, deep dives and feed items. Each of those pages is given only the
items it shows, worked out when it is built.

**Security tools** (`data/security-tools/<id>.yaml`, optional) are open-source and commercial
tools that protect AI systems, each listed under the one to four catalogue controls it helps
deliver: a control's page in `/controls/` shows them as **Tools that deliver it** (name, who makes
it, open source or commercial, how far it has shipped, what it does and its page), and the feed
item that announced one shows it. `npm run data` checks that every control exists and that the
`feed` item, if given, is in the feed.

**The incident patterns are the source of truth for `category`.** Every deep dive's and feed
item's `category` must be an incident pattern's `id`; the chip labels and the feed's filter chips
come from their names, and `src/lib/incident-categories.ts` gives each a colour (a new one is
grey until it is given its own). The classification rule: the incident pattern names how the
chain *started*. A feed item that fits its incident pattern only loosely says so with
`fit: loose` and a `fitNote` (at most 160 characters); three or more loose items within 60 days
that share a mechanism whose controls differ from the nearest incident pattern's are the trigger
for a new one.

### The incident pattern file

`data/incident-patterns/<NN>-<slug>.yaml`, one per incident pattern:

```yaml
id: promptInjection        # the key feed items and deep dives carry in `category` (camelCase)
slug: prompt-injection     # its address, /incidents/<slug>/ (kebab-case; never a deep dive's id)
order: 1
name: "Prompt injection and agent hijack"     # <= 60
short: "One line: what happens."              # <= 140
since: 2026-11-25                             # when the incident pattern was added
overview: >                                   # <= 700: what it is, why it happens to AI systems, what is at stake
howItWorks:                                   # 3 to 5 steps, each <= 160: the chain in general terms
  - ...
signs:                                        # optional, 2 to 4, each <= 140: what it looks like when it happens
  - ...
stops:                                        # 2 to 6 controls from the catalogue (data/mitre, cap-*, D3-*)
  - control: cap-input-guardrails
    how: "<= 160: where it bites for this incident pattern"
risks: [riskPromptInjection]                  # risk ids (CoSAI and authored)
owasp: [LLM01:2026, ASI01]                    # optional: ids as the threat models write them (LLM01 reads as LLM01:2026)
atlas: [AML.T0051.001]                        # optional: ATLAS technique ids from the vendored release
notSameAs:                                    # 1 to 3: the nearest incident patterns and the line between them
  - pattern: exposed
    why: "<= 160"
```

`id`, `slug`, `order`, `name`, `short` and `since` are required; the rest are checked when
present and simply not shown when absent. `npm run data` (`scripts/lib/incident-patterns.ts`)
checks that ids, slugs and orders are unique, that no slug is a deep dive's id (or `feed`), that
the file is named `<NN>-<slug>.yaml`, that every control, risk, OWASP and ATLAS id exists, that
every `notSameAs` names an incident pattern, every length and count, and that no other field is
written. Each problem names the file and the field. Its deep dives, its feed items and the
patterns it lands on (counted from both, each incident once) are derived by the build, never
written.

**Adding a feed item.** Add it to the month's file under `data/feed/`; `npm run data` checks
that ids are unique, the `kind` is one of the six (an item without one is an incident), it has a
`weight` (headline, notable or brief; at most three headlines a day), the date is a real day
inside the file's month and `added` (the day the run filed it) is a real day, an incident's
category is an incident pattern and its evidence and perspective are on their lists (and that no
other kind carries them), `fit` is `loose` with a `fitNote` when present, every other kind has a
`why` (160), every pattern, product (a tooling id) and control (a catalogue id), the `incident`
and the `story` exist (a settings roll-up holding only that product's updates of that ISO week),
an `update` has a known action and status (applied, proposed, declined or watch), a target and a
note, and an applied one names a file or id that exists, there are one to three sources with
`https` addresses, the title (90) and summary (280) fit, and no prose says "archetype".
`stories.yaml` (unique ids, titles of 90, a deep dive that exists), `overviews.yaml` (real days,
weeks by their Monday, 400 and 600 characters) and `decisions.yaml` (each line names an item that
proposes an update, once) are checked too. Each problem names the file and the item, story, day
or week.

The site shows no review material (no proposed updates, no "site update" lines, no approve
lines); the build strips each item's `update` before it writes anything served.
`npm run queue` (`scripts/review-queue.mjs`) prints what waits: every proposed and watched update,
grouped by action, with its id, date, target, note and the line that approves it.

```bash
npm run data      # compile and check data/incident-patterns/, data/feed/, data/security-tools/ and data/incidents/ with everything else
npm run queue     # the site updates that wait for the owner, and those being watched
npm test          # incident-patterns, feed and daily tests: the loaders' rules, the pages, feed.xml, the bundle split and that no review material is served
npm run dev       # then open /feed/, /incidents/ and an incident pattern
```

**Adding a deep dive.** The build checks every field:

- `date` (`YYYY-MM`, when it came to light) sorts the list; `dateRange` is the human version.
- `category` (an incident pattern id), `perspective` (`target`: the AI system was attacked;
  `weapon`: an agent ran the attack) and `archetype` (the pattern it is replayed on).
- `subtitle` (what happened, in a sentence or two) leads both the list row and the page.
- `caveat` when the account rests on one report or on figures nobody has confirmed.
- `steps`, each with a `path` of real edges and blocks on the pattern; the last step is the
  `mitigated` one.
- `breaks`: three to five controls pinned on that pattern, each naming one as `control:`
  with one line on where it bites. The last step lights them on the drawing.
- `sources` on the incident and on each step; smaller related events go in `alsoSeen`.

`components` and `controls` (the CoSAI component map and controls) are optional and no longer
shown; older deep dives keep them.

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
```

| Script | Purpose |
| --- | --- |
| `npm run data` | Compile `data/**` → the typed dataset and the feed's files, with every integrity check. Its output is generated and never committed |
| `npm test` | Compile the data, then run the control, matrix, Enable, deep dive, incident pattern, feed, daily (security tools, RSS, bundle split), route, vocabulary, drawing, platform, stack, shape and threat model tests |
| `npm run audit` | Regenerate `docs/AUDIT.md` |
| `npm run queue` | Print the feed's site updates that wait for the owner (proposed) or are watched, grouped by action, each with its approve line; none of it is on the site |
| `npm run drawing:audit` | Score every pattern against the pattern standard; add `-- <slug>` for one pattern's findings |
| `npm run fetch:cosai` | Refresh the vendored CoSAI snapshot from its pinned commit |
| `npm run extract:saif` | Re-extract the SAIF tour seed from the public SAIF bundle |

`dev`, `build` and `test` all compile the dataset first and fail on any dangling identifier — a risk
pointing at a control that does not exist, an incident step naming an unknown component, an
overlay phase with no components, a map that has drifted from CoSAI.

## Adopt this in your organisation

Everything is text. Clone the repository, and:

1. **Record your own controls, and their status.** List your organisation's controls in
   [`data/org/controls.yaml`](data/org/controls.yaml), one row each: an `id` of your own (never
   shown on a page), the `name` people see, a `status` (`enabled`, `inProgress`, `gap`) where
   you have assessed it, and `maps`, the catalogue controls it delivers: each a MITRE mitigation
   (`D3-MFA`, `AML.M0020`) or a `cap-*` specialisation (`cap-sensitive-data-redaction`). One of
   yours can map to several, and several of yours can map to one. A catalogue control with none
   of yours mapped reads **Not set**. Catalogue control status, MITRE parents and CoSAI controls
   roll up automatically. The `org-taxonomy-customize` skill walks through the mapping. In
   [`data/org/products.yaml`](data/org/products.yaml), record the tools and platforms you use,
   which of their settings you have switched on, what you run in place of a reference
   component, and links to your own modules and runbooks.
   [`data/org/README.md`](data/org/README.md) describes both files.
2. **Adjust the control families if you disagree with a fit.** `data/overlay/enablement.yaml`
   decides which NIST CSF category each control sits under and which controls are the baseline
   for every AI deployment; `data/overlay/patterns.yaml` holds each pattern's use-when line and
   search words.
3. **Add or refresh products.** `data/tooling/<vendor>/<family>.yaml` is the registry; the
   `tooling-onboard` skill under `.claude/skills/` carries the research protocol. `npm run data`
   fails on any dangling id and `npm run audit` lists what each product entry has not yet
   addressed.

## Keeping it current

Six skills under `.claude/skills/` carry the procedures for maintaining the catalogue. Each is
run by asking Claude Code for the thing in plain words.

| Skill | What it does | It leaves |
| --- | --- | --- |
| `ai-security-daily` | The one scheduled daily run. Sweeps the last seven days' primary sources for the feed's six kinds (incidents through `incident-research`), on a budget of about 40 searches, and files one item per event that clears the bar; applies a product's new settings row and up to three security tools by itself, proposes the rest (onboarding, new controls and patterns, control guidance), and carries out at most one change the owner approved in `data/feed/decisions.yaml`; the proposals stay off the site (`npm run queue` lists them). Builds, tests, commits and pushes to `main`, and reports what it applied and what it proposed. | Feed items, security tools, settings rows, at most one approved change, and its section in `docs/research/daily/<Monday>.md`, one file per week. |
| `pattern-research` | Sweeps the web, as of the day it runs, for kinds of AI tool or application the catalogue has no pattern for, and sorts each finding into new pattern, change to an existing pattern, product of an existing pattern, or watch. | A dated report in `docs/research/patterns/`. It changes no data. |
| `pattern-author` | Adds a pattern, or restructures one, to the [pattern standard](docs/PATTERN-STANDARD.md): the drawing, one-liners, crossings, pins, sequence flows, guidance and finder entry, looped against the build, the drawing audit and the tests. | The pattern's files, and its row in the sign-off table. |
| `incident-research` | Sweeps the web for AI security incidents since the newest one in the feed, verifies each against its sources, files every one that qualifies as a feed item under its incident pattern, writes a deep dive (at most two a run) only when the deep-dive criteria hold, and adds a new incident pattern (at most one a run) only when loose items show one is missing. Its **daily run** section is the incident lane of `ai-security-daily`. | Feed incidents in `data/feed/`, deep dives in `data/incidents/`, now and then an incident pattern in `data/incident-patterns/`, and a log in `docs/research/daily/`, one file per week (the folder was `docs/research/incidents/` until the daily covered five kinds). |
| `tooling-onboard` | Adds or re-verifies a product's security settings under the pattern it belongs to. | A file in `data/tooling/`. |
| `org-taxonomy-customize` | Records your organisation's own controls, their status and the catalogue controls each delivers, and the products you use. | `data/org/controls.yaml` and `data/org/products.yaml`. |

The three research and authoring skills hand off to each other: a scan that finds a new kind of
system recommends a pattern, `pattern-author` draws it, and an incident that fits no pattern is
sent back to the scan as evidence for one. Both research skills read the current date from the
machine and record every query they ran, so a gap in the catalogue can be told from a lane
nobody searched.

## Deployment

Static export, published to GitHub Pages by
[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) on every push to `main`. The
workflow compiles the data (the compiled dataset is not committed), lints, runs the tests and
the full build, so a broken cross-reference fails the deploy rather than shipping. The export
includes `/feed.xml` and the feed's month files under `/data/feed/`.

## Data and attribution

CoSAI-RM is vendored at a pinned commit under `data/cosai/`, Apache-2.0, © Google LLC,
contributed to CoSAI. See [`data/PROVENANCE.md`](data/PROVENANCE.md) for the pinned SHA, the SAIF
extraction record, and what here is original work.

Built with Next.js 16 (App Router), TypeScript and Tailwind v4. All diagrams are inline SVG —
the risk map's geometry is hand-authored, the architectures' is computed at build time from
authored graphs. No chart library, no runtime layout, no database, no runtime data fetching.
