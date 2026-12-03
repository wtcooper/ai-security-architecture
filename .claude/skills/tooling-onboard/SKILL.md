---
name: tooling-onboard
description: Add, refresh or re-verify a named AI product (an agent, coding assistant, IDE extension, cloud agent, chat SaaS, browser or Office add-in, SDK or managed runtime) in this repository's AI tooling registry under data/tooling/, mapped to a reference architecture with per-control operator steps and vendor doc links. Use this whenever someone mentions adding a tool, vendor or product to the registry or to a reference architecture's Tools tab, updating a stale entry, "onboard <product>", "what controls does <product> support", "add Gemini CLI / Windsurf / Devin / Jules", "re-verify Claude Code", or asks how a vendor's admin settings map to the reference controls — even if they do not say "registry" or "data/tooling".
---

# Onboard a named product into the AI tooling registry

The registry (`data/tooling/<vendor>/<family>.yaml`) is the one place this repository names
products. Each entity is one product on one reference architecture, and the architecture fixes
the **reference control set**: the mitigations pinned on that drawing. A pinned mitigation is a
MITRE entry (`D3-OTF`) or an authored `cap-*` specialisation of one
(`cap-agent-egress-control`); the app calls that layer Controls, the data still says
`mitigation`. The entry's job is to say, for each of those, whether the vendor lets an
administrator switch it on and exactly where.

The registry renders in two places. On the pattern the product instantiates, the **Enable**
tab's step 1 shows one pill per product; once one is picked, each control in steps 2 and 3 lists
that product's `settings[]` rows that deliver it, and opening a row shows where it is, the value
to set, why, a read-only check, and how to set it (from `data/implement/<product>.yaml`). The
**By control** layout keeps the older table: a product with no `settings[]` yet falls back to
its `controls[]` record, one row per control the pattern pins, grouped by NIST CSF category,
each reading Built-in (`native`), Partial (`partial`) or Not in tool (`external` or `none`).
Search (⌘K) finds every product by name and opens those settings on its pattern.
Nothing in the taxonomy links back to a product, so an entry earns its place by being right
about that drawing's pinned mitigations, not by being cross-referenced elsewhere.

Read `references/schema.md` first. Then run
`node .claude/skills/tooling-onboard/scripts/reference-set.mjs <architecture id>` to print the
pinned mitigations and risks you are allowed to write rows for (no argument lists the
architectures with their surface).

## Why the rules are strict

- **Product-specific settings say so.** A setting that belongs to one product names it
  (`product`).

- **Dated and sourced.** Product configuration ages in weeks. Every entity carries `asOf`, every
  control row `verified`, and every step a URL you fetched today. `npm run audit` flags entries
  older than six months. A fact recalled from memory is a fact that will be wrong soon; fetch
  the page.
- **Only pinned mitigations.** A tool cannot claim, or disclaim, a control its drawing does not
  show. The build fails otherwise. If a real vendor control has no pin, the fix is a pin on the
  architecture (a separate change), not a row here.
- **Honest coverage.** `none` and `external` are findings leadership needs; `notApplicable`
  is for a control the product has no surface for (not a gap — say whose objective it is);
  `unknown` is the honest answer when a page would not resolve. Never upgrade a guess to
  `native`.
- **One rule per mitigation, every vendor.** Before rating a row, read how the same mitigation
  is rated on the other products of that architecture and apply the same rule; write the rule
  into the `note` when it decides the word ("rated partial on the same rule as X because …").
  The 2026-09-15 control audit found the same mechanism rated differently across vendors.
- **A related setting is not the control.** Retention is not DSPM; a settings readback API is
  not SSPM; a server allowlist admits servers but does not verify what they serve; a file deny
  keeps a path out but inspects nothing; an SDK hook is an attach point until something is
  attached; a merge gate approves the output, not the actions that produced it; revoking
  future access does not stop a running process. Credit the contribution, name what is
  missing.
- **Every row states its boundary.** Controlled asset or action; enforcing actor (vendor
  server-side, product policy on the device, the deployer's code, a product around it);
  product variant or platform it holds on; bypass and uncovered paths (remote MCP servers,
  browser tools, unsandboxed commands, the host process); and, for a compound mitigation,
  which sub-objective is claimed (storage versus ephemeral issuance; versioning versus
  progressive rollout; encryption versus key custody; emission versus non-repudiation). For a
  kill switch, the cessation delay and whether active work stops. For human approval, whether
  a person, an AI reviewer or a merge gate decides, and at what point.

## Workflow

1. **Enumerate the surfaces** from the vendor's own docs index. Decide entity vs variant: one
   entity per product × architecture; UI shells (CLI, IDE extension, desktop app) are
   `variants`. A shell becomes its own entity when its architecture differs (a cloud-hosted
   variant) or its admin mechanism differs materially. A companion extension that only bridges
   the product into an IDE (no engine of its own) is a variant, or a `facts` line if it adds
   no admin surface.
2. **Choose the architecture** by what runs where:
   - coding shell driven by a present developer with a vendor control plane (managed settings,
     vendor identity, an admin console) → `archCodingAgentThirdParty`. Being open source does
     not change that: Codex CLI and Gemini CLI are third-party here. `archCodingAgentFirstParty`
     is only for harnesses with no vendor control plane at all — the developer supplies the
     model key and nothing an administrator can switch on ships with the tool.
   - the vendor's coding or desktop agent run on the vendor's compute — cloud sessions started
     from the local harness, the vendor's web, mobile or chat surfaces, a repository event or a
     schedule, CI reviewers and PR bots, finishing in a branch and a draft pull request →
     `archHostedAgentSessions` (Claude Code on the web, Cowork in the cloud, Cursor Cloud
     Agents, Codex cloud, Copilot cloud agent)
   - a programmatic managed runtime driven from the customer's own application over an API or
     SDK — agent, environment, session, vault objects; custom tools executed by customer code →
     `archManagedAgentRuntime` (Claude Managed Agents, the OpenAI Agents API, AgentCore harness)
   - SDK / runtime the customer hosts → `archAgentWorkflow`, or the hosted pattern it is used to
     build (`archChatAgent`, `archActionAgent`, `archAgentFederation`, `archAgentSandbox`,
     `archSelfHostedInference`, `archTrainingPipeline`, `archRemoteMcpServer`). On a hosted
     pattern the tool is what a box is **built with**, not where the pattern runs: add
     `fills: [<block id>]` naming the box or boxes of that pattern it is used to build (an agent
     SDK fills the agent harness, an inference server fills the runtime). The build requires it.
     Add `builder` too: its kind (`framework` for an open, model-agnostic project,
     `providerSdk` for a model or cloud provider's SDK, `codingAgent` for a coding agent's runtime
     embedded in a service, `server`), one line on what it is, its languages, last month's
     downloads from PyPI or npm (`usage`, which orders the choices), and under `also` every other
     hosted pattern it builds with the boxes it fills there and the page that shows it. An agent
     framework is one entity offered on every agent pattern it builds, not one entity per pattern.
     Where it runs (AWS, Azure, Google Cloud, on-premises) is a platform under `data/clouds/`
     and is chosen separately on the page, so do not record cloud settings on the tool or the
     tool's own settings in a cloud file
   - vendor chat, Office add-in, chat/connector integration → `archEnterpriseAiChat`
   - browser extension or agentic browser acting in the user's logged-in sessions →
     `archAgenticBrowser`
   - autonomous personal agent the user self-hosts and reaches over a chat channel (the
     OpenClaw class) → `archPersonalAgent`

   Placements already settled, so do not relitigate them: Claude Code and Claude Cowork are
   third-party coding & desktop agents; Claude in Chrome is browser AI; OpenClaw and Hermes are
   personal agents.

   **On a personal agent the admin is the user.** Nobody pushes policy to it, so `native` means
   the person running it can set it in the product's own config (a settings key, a policy file,
   a CLI flag) and `external` means the docs tell them to rely on the OS sandbox, a firewall or
   a password manager instead. Write the steps in those terms.
3. **Fetch the admin documentation**: managed-settings / policy files, MDM keys, admin console
   pages, org/enterprise policies, network/proxy pages, audit-log and data-retention pages, the
   security or trust page, and 2025–26 advisories. Keep a list of every URL that redirected or
   failed; it goes in the file's header comment as a short fetch log, so the next re-verification
   knows which pages moved. When two vendor pages disagree (a default stated both ways), record
   both in the row's `note`, prefer the settings reference, and tell the operator to set the key
   explicitly. A vendor without a product trust portal gets its corporate compliance page as
   `trust`. The rules in **Verifying a link** below apply to every URL you are about to write.
4. **Write the entity.** For every pinned mitigation, one `controls[]` row: `coverage`,
   `mechanism`, `verified`, and for `native`/`partial` rows 1–4 `steps` (title, one-sentence
   body naming the exact key or toggle, url). Rows rated `none`, `external`, `notApplicable`
   or `unknown` carry a `note` saying what the organisation should do instead and an
   `evidence` entry (title, url) naming the page the claim was checked against — usually the
   vendor's docs index plus any page the note cites; the build fails on a row with neither a
   step url nor evidence. Then `summary`
   (what it is, where inference runs, what leaves the device), `facts` with the canonical labels
   from `references/schema.md`, `variants` with urls, `riskNotes` for the pinned risks this
   product changes the shape of, `advisories`, `sources`. Add the vendor to `vendors.yaml` if new.
5. **Write how to set each row** in `data/implement/<product id>.yaml`, following
   `data/implement/README.md`: for each `settings[]` row, the console clicks (at most ten, one
   click or field each) and, where the vendor documents one, the IaC, CLI, policy or config text
   that sets the row's recommended value, every name spelled as on the cited reference page,
   identifiers as `<placeholders>`, never a secret or an account id. A practice row gets steps,
   and code only when the practice is code. Then hand the file to an **independent verifier**
   (a separate subagent given only the file, the rows and the README, not your notes) that
   re-fetches every url, checks every name and value against it, and edits the file; commit only
   what it passed, and fix any row it finds out of date in the registry file too, with its
   source. The build checks the shape (`scripts/lib/implement.ts`), not the truth.
6. **Validate.** `npx tsx scripts/build-data.ts` from the repo root (`npm run data` runs the same
   script); fix every error naming your file. Then `npm run audit` and read section 5b of
   `docs/AUDIT.md`: the "Unaddressed" column should be empty for your entity.
7. **Look at it.** `npm run dev` and open `/patterns/<slug>/?tab=enable&tool=<id>`: step 1 of
   Enable shows your product picked. Open a component in step 2 and a control in it: check
   that every setting sits under the control it delivers, that "Set <name> to <value>" reads as
   an instruction someone could follow, and open a few lines for the path, the default, the
   implementation and the vendor's page.
   Quote any value that is a bare number or true/false in the YAML: the build rejects one
   that is not text. Without a browser, confirm the compiled entry instead (the dataset is
   written by `npm run data` and never committed, so commit only the files under `data/`):
   `node -e 'const d=require("./src/data/generated/dataset.json");console.log(d.tools.find(t=>t.id==="<id>"))'`.
   Deliberate exclusions go in the file header comment and under "Exclusions" in
   `data/tooling/README.md`.

## Verifying a link

A registry entry is only as good as its URLs, and a whole-registry pass on 2026-09-10 found
about ninety wrong ones (`docs/VALIDATION-2026-09-10-TOOLING.md`). What it learned:

- **A 200 is not a good link.** docs.github.com and several vendors silently redirect renamed
  pages, so a stale URL still resolves. Follow redirects and write the URL you land on:
  `curl -sIL -o /dev/null -w '%{http_code} %{url_effective}\n' <url>`.
- **The step's URL must document the setting**, not the concept. If the page does not contain
  the key, file path or console path your step names, find the settings reference or admin
  how-to that does. The first step's URL is what the grid's coverage word links to, so it is the
  page an administrator lands on.
- **Anti-bot walls are not broken links.** help.openai.com, the vendor trust portals and some
  support sites refuse automated fetches; leave the URL and say in the report that the claim
  behind it is unverified. Do not silently keep a claim a page never made — soften it instead.
- **Advisories belong to the vendor that assigned them.** One writeup covering four products
  usually carries one vendor's CVE; the others have the same class of bug and no id. Say so in
  the title rather than implying every vendor has that CVE.
- To sweep the whole registry, run `npm run links` (`scripts/check-links.ts`): it fetches every
  URL under `data/tooling/` and in `data/overlay/mitigations.yaml` once and reports non-200s,
  hosts known to wall or client-render (listed in the script — atlas.mitre.org answers 404 for
  every route and renders client-side, so its deep links are fine), and redirects whose path
  changed. A 200 is reachability, not relevance: the page must still document the claim.

## Refreshing an existing entity

Re-fetch every URL in the entity under the rules above. Update facts that changed, bump `asOf`
and each row's `verified`, re-verify the product's `data/implement/` entries for every row you
changed, and record retired surfaces as exclusions rather than deleting history
silently. Keep the id — guidance documents reference it, and old
`/reference?tool=<id>` and `/enable?…&tool=<id>` links forward to it on its pattern's Enable tab.
