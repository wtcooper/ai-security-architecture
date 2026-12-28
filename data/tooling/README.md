# AI tooling registry

Named products, one entity per **product × reference architecture**, under
`<vendor>/<family>.yaml`. The registry answers the question the taxonomy cannot: *for the tool we
actually run, which of the reference controls does the vendor let us switch on, and where?*

Detailed product controls live here; architecture `exemplars` provide the short product
introductions shown above each diagram. The exemplar rule applies to every entry: dated
(`asOf`), sourced from the vendor's own documentation, and every operator step
linking to the page that documents it. Nothing is recalled from memory. `npm run audit` flags
entries older than six months and lists the pinned mitigations each tool does not yet address.

## Inclusion rule

An entity is a product surface that runs an agent, hosts one, serves or trains a model for one, or
feeds one with organisation data: the products of the original vendors in scope (Anthropic,
OpenAI, Cursor, GitHub, Google) plus every named product in a reference architecture's
`exemplars` block. Generic classes and protocols in that block (a specification, "homegrown
harnesses") are not entities; a class exemplar is represented by one named product. A product's UI shells (CLI, IDE
extension, desktop app) are `variants` of one entity; a shell becomes its own entity only when
its reference architecture or its admin mechanism differs (a cloud-hosted variant of a local
agent is the usual case).

## Schema

```yaml
vendor: anthropic                       # file-level default; ids from vendors.yaml
family: Claude Code
tools:
  - id: toolClaudeCode                  # ^tool[A-Z]
    name: Claude Code
    surfaceClasses: [endpointCli, ideExtension, desktopApp]
    #  endpointCli | ideExtension | desktopApp | browserExtension | cloudAgent |
    #  managedRuntime | chatIntegration | saasChat | officeAddin | ciIntegration |
    #  sdkFramework | selfHostedServer | remoteMcpServer | saasAgentPlatform | agenticBrowser
    variants:                           # named shells, each with a class from surfaceClasses
      - { name: Claude Code CLI, class: endpointCli, url: ... }
    architecture: archCodingAgentThirdParty   # the ONE architecture it instantiates; its pins are the reference control set
    fills: [harness]                    # hosted patterns only: the box or boxes it builds
    builder:                            # hosted patterns only: what it is, for someone choosing
      kind: framework                   #   framework | providerSdk | codingAgent | server
      what: "One line, at most 150 characters"
      languages: [Python, TypeScript]
      usage: { downloads: 45000000, registry: PyPI, package: langgraph, asOf: "2026-11", url: https://pypistats.org/packages/langgraph }
      also:                             #   the OTHER hosted patterns it builds; offered on each with the
        - { architecture: archChatAgent, fills: [agent], url: https://... }   # settings that deliver its pins (five at least)
    status: ga                          # ga | beta | preview | announced
    asOf: "2026-09"
    summary: [...]
    facts:                              # canonical labels, in order: Plans · Inference & routing ·
      - { label: Plans, value: "...", url: ... }   # Data leaving the device · Retention & training · Docs index
      - { label: Inference & routing, value: "...", url: ... }
    items:                              # admin-configuration detail (also on the Controls-guidance panel)
      - { title: ..., body: [...], links: [{ title, url }] }
    riskNotes:                          # tool-specific emphasis; risk must be pinned on the architecture
      - { risk: riskPromptInjection, note: ... }
    settings:                           # every security-relevant setting, with the baseline value
      - id: requireSso                  #   (rubric: data/tooling/BASELINE.md)
        name: Require SSO for Claude    # exactly as the vendor page names it
        where: Organization settings › Organization and access › Authentication
        setVia: [adminConsole, identityProvider]   # mdm | adminConsole | configFile | apiCli | identityProvider | cloudPolicy | code
        area: identity                  # identity | data | tools | network | audit | sharing
        default: "Off"
        recommended: "On, with MFA enforced in your IdP"
        why: one line — the path the recommended value closes
        mitigations: [D3-MFA]           # chips it delivers; each pinned on the architecture
        requires: Team or Enterprise
        url: https://...
        verified: "2026-10-30"
        # practice: true                 # only when the row is a process, arrangement, design choice or
                                        #   code, not a setting: no value or check, recommended is one "how"
                                        #   sentence (BASELINE.md rule 7)
    controls:                           # one row per pinned mitigation the vendor addresses
      - mitigation: capabilityToolPermissionScoping
        coverage: native                # native | partial | none | external | notApplicable | unknown
        mechanism: managed-settings.json (MDM/GPO) or server-managed settings
        steps:
          - { title: Pin permission rules, body: [...], url: https://... }
        verified: "2026-09-10"
    advisories:
      - { title: "CVE-2025-59536 ...", url: ..., date: "2025-10" }
    sources: [{ title, url }]
```

A framework is catalogued once, on its primary architecture, and offered on every pattern in
`builder.also` too: there its settings are those that deliver a control pinned on that pattern,
naming only those, and the build refuses an `also` pattern fewer than five settings serve. Its
`controls[]` record stays the primary architecture's.

Build rules: the vendor exists; the architecture exists; every setting row is complete, dated,
links over https and names only controls pinned on its architecture; once a tool has
settings, every control it rates `native` or `partial` is delivered by at least one row; every `controls[].mitigation` and
`riskNotes[].risk` is pinned on the primary architecture; every step, advisory and source has a
title and a url; `asOf` is present; every control row has either a step with a url or an
`evidence` entry saying where the claim was checked. A tool cannot claim, or disclaim, a control
its drawing does not show — the fix is a pin on the architecture.

## Coverage: what each word claims

One rule per mitigation, applied to every vendor the same way; the rule is written in the
`note` of the rows it decided, so a reader can see why two products with the same mechanism
carry the same word.

- `native` — an administrator (on a personal agent, the user) can switch it on in the product
  and the product enforces it. Says nothing about completeness: the row names what is inside
  the boundary and what is not.
- `partial` — part of the outcome is settable in the product; the rest is process, another
  product, or the deployer's own code (an SDK hook is an attach point, not a control).
- `external` — the product offers nothing itself and a named class of product placed around it
  (EDR, SSE, TPRM platform, SSPM, a governance platform) provides the outcome; the row names
  the integration point the product exposes to it.
- `none` — the vendor offers nothing in the product and no product class fills it; the
  organisation covers it by process or its own tooling. Rare, and the row says what stands in.
- `notApplicable` — the product has no surface for the control (a hosted-inference client and
  model-artifact scanning; an SDK with no vector store and retrieval security). The objective
  belongs to another component or party, named in the row. Not a gap: the grid records no
  organisation status for it, and it never drags a composite cell down.
- `unknown` — could not be confirmed; the note says why.

Three distinctions every row keeps, because the 2026-09-15 control audit found them collapsed:
a related setting is not the control (retention is not DSPM; a settings API is not SSPM; an
allowlist admits servers but does not verify what they serve; a file deny keeps a path out
but inspects nothing); a merge gate approves the output, not the actions taken to produce it;
revoking future access does not stop a running process, so kill-switch rows state the delay.

## Research protocol

Applied by the `tooling-onboard` skill under `.claude/skills/`:

1. Enumerate the vendor's surfaces from its own docs index; decide entity vs variant.
2. Fetch each page; record only settings whose names appear on a page that resolved. A step
   that cannot be verified is `coverage: unknown`, never a guess.
3. Choose the architecture by surface class (coding shells → third-party coding agent;
   vendor-hosted coding sessions started from the vendor's web or chat surfaces, a repository
   event or a schedule → coding & desktop session managed agent runtime;
   programmatic API/SDK runtimes → API/SDK managed agent runtime; chat and add-ins → enterprise AI chat;
   persistent vendor-hosted agents with continuing authority → persistent managed agents;
   self-operated personal agents → personal agent). Classify by execution and authority,
   not the launcher's UI; write `controls[]` only for that reference's pins. A SaaS record is the
   browser-based product: the vendor's desktop and mobile apps show the same synced chats and are
   noted, not modelled, there; what a desktop app runs or reaches locally (local MCP servers,
   extensions, computer use, local agent modes, device policy) is its own entity on an endpoint
   architecture — `toolClaudeWeb` / `toolClaudeDesktop` and `toolChatgptWeb` / `toolChatgptDesktop`
   are the pattern. The build fails an endpoint surface class on a SaaS architecture.
4. Record `asOf`, a `verified` date per control, advisories from 2025–26, and the docs index.

## Coverage status

The October 2026 architecture exemplar refresh updates the short, sourced product examples
shown above diagrams. It does not reverify every historical control row in this registry.
New or changed control evidence carries its own `verified` date. Products may illustrate more
than one architecture; a control assessment applies only to its recorded product × architecture.

Verified 2026-09-10 for Anthropic, OpenAI, Cursor and GitHub: every entity addresses every
mitigation pinned on its architecture. A second pass the same day re-opened every URL against the
vendor pages and corrected about 90 links, keys and claims; the findings and the unverifiable
remainder are in `docs/VALIDATION-2026-09-10-TOOLING.md`. `toolOpenclaw` and `toolHermes` (personal agents) gained their control rows the same day; for a
personal agent the "admin" is the user who runs it, so `native` means the user can set it in the
product's own config, and the grid's band says so.

Re-verified 2026-09-25 against the MITRE control definitions, for the thirteen entities on the
third-party coding & desktop agent and coding & desktop session runtime drawings: the 65 rows left
`unknown` by the migration to MITRE control ids were rewritten, the 10 missing rows (Credential Hardening on
every hosted entity, four more on `toolClaudeCoworkCloud`) added, and every other row re-checked
against the vendor page it cites. 40 `native` ratings came down, mostly by five rules now written into
the rows: an MCP allowlist admits servers but pins nothing they serve; an AI reviewer is not human
approval and a merge gate approves only the output; a sandbox a user can step out of (an approved
escalation, an unlockable exclusion list) is not a required boundary; a kill switch that only blocks
new sessions is partial unless the stop of a running one is documented; a path exclusion is
minimisation, not detection.

The same pass then ran across every other drawing the same day: the remaining 14 registry entities
were re-verified under the same rules, and one or two mainstream exemplars were onboarded where a
drawing had none or named one — Microsoft 365 Copilot, Bedrock AgentCore, Vertex AI Agent Engine,
Copilot Studio, Agentforce, opencode, Cline, Ollama, LM Studio, the OpenAI Agents SDK, the Vercel AI
SDK, the GitHub MCP server, vLLM and MLflow. Every entity on every drawing now addresses every
pinned control. Agent-to-agent federation has no registry entity: its exemplars are a protocol,
a draft grant type and a class of platforms, not products.

Onboarded 2026-10-22 on the persistent managed agents drawing: `toolClaudeDuet` (then a
research preview) and `toolMetaMuse`, each addressing all 14 pins. Both were then consumer products with no
organisation plan, so a control the person sets is rated partial at most and the organisation's
levers (OAuth app approval at the connected services, OAuth-grant discovery, vendor assessment)
are `external`. Since 2026-12-17 that rule covers Duet on personal Pro, Max and Ultra accounts
only: Duet left research preview on 2026-12-10 and is on Team, where an owner turns it on or off
and chooses whether it works with members' other Claude apps (Enterprise is a private beta).

Agent frameworks, 2026-11-21. "What you build it with" on the hosted agent patterns listed only
the model providers' SDKs, so the frameworks most teams build agents with were onboarded, kept to
a few: LangChain and LangGraph (Python and JavaScript; LangChain's create_agent and middleware run on
LangGraph, so they are one entry), CrewAI, and the two frameworks AWS's and Azure's own guides
build these patterns with, Strands Agents and Microsoft Agent Framework. Each was researched
against its current docs and checked claim by claim by a second, independent reader (about 95
per cent of claims right; every correction applied). Pydantic AI and Mastra were researched and
checked too, then left out to keep the choice short; their entries are in the history of this
file's folder. Every framework now carries `builder`: its kind, one line on what it is, its
languages, its downloads, and the other patterns it builds, where it is offered with the
settings that deliver what that pattern pins. The Claude Agent SDK, Codex SDK and Copilot SDK
also build the software factory's coding agent. Not yet recorded: CVE-2026-37009 (CrewAI
NL2SQLTool), found by the checker after the entry was written.

Settings pass, 2026-10-30. Every registry entity gained a `settings:` table — 1,170-odd rows
across 52 products, each name checked on the vendor's live page that day, each Built-in or
Partial rating backed by a row (the build enforces it) — and the pass corrected the record text
it found out of date (renamed settings, moved consoles, retired toggles, changed defaults). Six
exemplars were onboarded with full records: Microsoft Copilot in Edge and Gemini in Chrome
(browser AI), the Gemini Enterprise app (enterprise chat), Gemini Enterprise Workflow Builder and
Amazon Quick Automate (low-code runtime), and the llama.cpp server (local runtime). The Gemini
Enterprise Agent Platform Managed Agents API is the same product as `toolVertexAgentEngine` and is
recorded as its variant. The consumer rule changed with it: a vendor safeguard nobody can configure
is described in the note and rated `none`, because a partial rating needs a settings row behind it.
Pages that refuse automated reads (help.openai.com, help.salesforce.com, github.com from this
environment) were not worked around; what is documented only there is left out or rated `unknown`.

Onboarded 2026-11-15, one product on each of the two drawings that had none: `toolGoogleAdk` (ADK's
A2A integration) on agent-to-agent federation and `toolInspect` (Inspect with its Docker sandbox and
the Kubernetes sandbox provider) on the agent sandbox for RL & evaluation. Both are short on
purpose: a row exists only where a vendor page read that day supports it, so `toolGoogleAdk` has
rows for 8 of its drawing's 13 pins and `toolInspect` for 7 of 11, every one rated partial, and the
pins left without a row are listed with the reason in each file's header. They show as Unverified
in the grid and under "Unaddressed" in `docs/AUDIT.md` section 5b; that is the finding, not an
omission to fill from memory.

New pins, 2026-11-21. The pattern verification pinned new controls, and every product on those
drawings gained a row read from its docs that day: human approval on the low-code runtime (four
platforms, partial: the maker sets it, no administrator can require it); spend limits on browser AI
and third-party coding agents (native where an administrator sets per-person or group limits the
service enforces; partial for OpenAI, whose limits cover only eligible activity; none for Gemini CLI
and Gemini in Chrome, whose quotas are fixed by edition); authority expansion and journal
encryption on the multi-agent workflow (partial, except LangGraph's EncryptedSerializer, native,
and Codex SDK's plaintext rollout files, external); and per-requester rate limits on the single
agent workflow (external: the AI gateway's). The same pass moved opencode's rows to its V2 config
names, rewrote Copilot in Edge for Cowork's browser use, and re-pointed the 20 citations of the
retired Cowork architecture article.

Hosted AI app builder, 2026-11-25: Lovable (`toolLovable`), Replit (`toolReplit`) and Base44
(`toolBase44`, vendor `wix`) onboarded with settings tables read from each vendor's docs that day, every
row addressing all 13 pins. Most of what the drawing pins is a workspace setting on Business or
Enterprise plans. The rules written into the rows: a scan block the maker can clear by ignoring or
dismissing a finding is partial, as is a scan that only warns (all three); an approval that covers later
versions of the app is partial (Lovable); a kill switch that leaves the database answering the page's
key, or does not say it does not, is partial (Lovable, Base44). Replit has no setting for per-visitor
data access (`none`): its database is reachable only from the app's server, and its connectors act on
the builder's connection. Base44 uses workspace data for training on every plan below Enterprise.

Microsoft Copilot app, 2026-12-15: Copilot Code (GA 10 December 2026, MC1587361) onboarded as two entities,
`toolCopilotCode` (local sessions in the desktop app's sandbox, third-party coding agent drawing) and
`toolCopilotCodeCloud` (hosted sessions), and Copilot Cowork split out of `toolM365Copilot` as `toolCopilotCowork`
on the hosted-session drawing, now that it has its own policy surface. Cowork runs only in Microsoft's cloud; its
browser use in the user's Edge stays on `toolCopilotEdge`. Both files were checked claim by claim by an
independent verifier against Microsoft's pages that day; no coverage word changed, and about 50 claims were
softened or corrected. Not documented by Microsoft, so rated unknown or noted: a Purview record type or DLP location
for Code, cloud Code egress, and whether revoking access stops a running session.

Vercel AI Gateway, 2026-12-27: `toolVercelAiGateway` is the first product here that fills the AI gateway box
(chat agent, also single agent and multi-agent workflow). It brokers model calls only, so the tool-side pins
are `external` or `notApplicable`; six controls are partial and none native. Its retention, training, provider, model and
region restrictions carry no chip, as on `toolVercelAiSdk`: no pin on these drawings covers a provider's data handling.
The pages not opened that day are listed in the file's header.

AWS Quick, 2026-12-27: `toolAwsQuick` onboarded on enterprise AI chat for chat, chat agents, spaces and connectors on the
web, desktop and mobile apps, addressing all 14 pins; `toolQuickAutomate` keeps the automations. The rules written into the
rows: a classifier in preview for select customers that reads only typed text is partial, as is a file check that reads the label and not
the content; a prompt forced per tool by the connector's owner is partial, since no account-wide setting requires it; and
AWS's own pages disagree on whether the web app pauses for it.

## Exclusions

Recorded here when a surface is deliberately left out, with the reason.

- October 2026 example-only additions — Atlassian Rovo A2A Gateway, NVIDIA NIM
  and Hugging Face Transformers, plus ChatGPT Work Cloud, have sourced architecture examples but
  no detailed control assessment yet (Gemini Enterprise app, Workflow Builder and Amazon Quick
  Automate were onboarded 2026-10-30; Google ADK on 2026-11-15). Their examples explain the implementation role; they do not claim product
  control coverage. Existing example-only exclusions below remain in effect. See
  `docs/refarch-review/2026-10-03/exemplar-refresh-notes.md` for selection and mode details.

- Architecture exemplars not onboarded (scope decision 2026-09-25: existing entities plus one or two mainstream products per drawing) — Perplexity Comet, Dia (browser AI — Microsoft Copilot in Edge, including Copilot Mode, and Gemini in Chrome were onboarded 2026-10-30); Goose (first-party coding); Zapier Agents (low-code); Sierra (single agent); Intercom Fin, Decagon (chat agent); Atlassian Remote MCP Server, Cloudflare remote MCP hosting (remote MCP); KServe, SGLang (self-hosted inference); Axolotl, Hugging Face PEFT (training); Temporal, LangGraph, Microsoft Agent Framework (multi-agent workflow); the A2A specification, A2A-enabled agent platforms and the identity-assertion grant (federation).
- Federation and sandbox exemplars not chosen on 2026-11-15 (one product per drawing) — Atlassian Rovo A2A Gateway: its pages document one administrator setting (Atlassian Administration › Rovo › Agent2Agent › Enable A2A connections, off by default) and fixed OAuth scopes, too few for an entry; Microsoft Agent Framework: its A2A pages document an `auth_interceptor`, `forwarded_kwargs` and server-side accepted-kwargs allowlists and a `timeout`, a narrower fit to the federation pins than ADK's registry client, interceptors and Model Armor plugin; Kata Containers and gVisor: each is one wall (the runtime) with settings for isolation and its own network, where Inspect's settings reach the sandbox choice, egress list, tool approval, the stop and the trace. gVisor is recorded on `toolInspect` as the default runtime class of its Kubernetes chart.
- Hosted AI app builder surfaces left out on 2026-11-25: Lovable's desktop, mobile, Telegram and ChatGPT shells (only the admin's Local desktop MCP servers switch is recorded), and projects on the customer's own Supabase; Replit Design, Code with Replit, Workspace Reps and Bring your own cloud; Base44 Superagents (a persistent-agent product), Base Code and in-app agents. Each file's header gives the reason.
- What AWS Quick's desktop app runs or reaches on the device (left out 2026-12-27) — system tools, granted folders, the code sandbox, browser automation, ACP coding agents and local MCP servers belong on an endpoint drawing. `toolAwsQuick` records only the account switches that turn them off.
- Legacy Cursor CLI (`cursor-agent`) — superseded on `toolCursor` by the Grok Build Terminal UI (`grok`) on 2026-12-05; the docs.grok.com pages now mention it only for self-hosted workers, the tenancy header, AppArmor and local plugins, and no longer document `~/.cursor/cli-config.json`, so the `cliPermissionsDeny` row now targets grok's `[permission]` deny.
- Cursor Origin (git forge, early beta 2026-08-17) — code hosting rather than an agent runtime; the admin disable switch and the code-egress concern are recorded as facts on `toolCursorCloudAgents`.
- OpenAI ChatGPT Atlas — winding down; browser features moved into the ChatGPT app's built-in browser (recorded as a variant of toolChatgptDesktop). The Help Center article "Evolving Atlas into ChatGPT" returned 403 to automated fetch on 2026-09-10.
- OpenAI Agent Builder — scheduled shutdown 2026-11-30 per developers.openai.com/api/docs/guides/agent-builder; ChatKit and the Agents SDK are the replacement.
- GitHub Copilot Extensions (GitHub Apps) — retired 2025-11-10; superseded by MCP servers.
- GitHub `gh copilot` CLI extension — retired 2025-10-25; Copilot CLI (toolCopilotCli) replaces it.
- GitHub Copilot Workspace — discontinued; no product page to verify.
- GitHub Spark — retired 2026-08-31; still listed as a column on the supported-surfaces table but no longer shipped.
- GitHub Models — retired 2026-07-30.
- Copilot knowledge bases — replaced by Copilot Spaces (variant of toolCopilotChatGithub).
- Jules, Devin and Cursor agents inside GitHub — announced partners, not shipped as of 2026-09-10; the third-party coding agents page lists only Anthropic Claude and OpenAI Codex.
- Anthropic — Claude Code in Slack (earlier per-user @Claude routing to Claude Code on the web) — being retired on Team and Enterprise in favour of Claude Tag; remains only as the Pro/Max path and is recorded as a variant note on `toolClaudeTag`, with its runtime on `toolClaudeCodeWeb`.
- Anthropic — Code Review, Routines, Ultrareview, Claude Security — features of the Claude Code cloud runtime, recorded on `toolClaudeCodeWeb`, not entities.
- Anthropic — Bedrock / Google Cloud's Agent Platform (Vertex) / Microsoft Foundry / Claude apps gateway / LLM gateway routing — deployment facts on `toolClaudeCode` and `toolClaudeDesktop`, not entities.
- Anthropic — Claude Desktop on 3P — a deployment mode of Claude Desktop (variant on `toolClaudeDesktop`), not a separate product.
- Anthropic — Computer use, Skills, the connector directory and the Developer Console — features and planes, recorded as facts and steps on the entities that expose them.
- Google Antigravity CLI — the consumer replacement for Gemini CLI since 2026-06-18 (unpaid tier and Google One users); not onboarded, its docs were not fetched on 2026-09-10. Gemini CLI remains the Code Assist Standard/Enterprise, API-key and Vertex AI product and is recorded as `toolGeminiCli`.
- Google run-gemini-cli GitHub Action — a CI runtime for the same engine; its advisory GHSA-wpqr-6v78-jr5g is recorded on `toolGeminiCli` because it patched the CLI itself.

## MITRE mitigation scope

`controls[].mitigation` uses a selected native `D3-*` or `AML.M*` identifier. Canonical
definitions come from `data/mitre`; the overlay supplies authored implementation scope.
A migrated row with `migration.reviewRequired: true` has `coverage: unknown`; its steps and
`migration.original` preserve prior evidence, not verified coverage of the new function.
Re-verify each required feature and boundary, set the appropriate coverage and verification
date, and clear the review flag. Do not mark all of `AML.M0020` native merely because a
product implements prompt-injection screening.
