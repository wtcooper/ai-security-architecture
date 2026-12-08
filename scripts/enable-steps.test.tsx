/**
 * Enable by component, on every pattern, beside "By control": (1) choose what you are enabling, one
 * line per choice with "Compare options" folded under them; (2) the components in data-flow order;
 * (3) one expander per shared service, then Processes. Every step, component and control starts
 * folded. A control folds to what to set or do, with its docs, and opens to how to put it in place:
 * what to do where it is pinned, each setting in full with its implementation, and a copy for an AI
 * agent. Identity, secrets, observability and supply-chain controls sit under their shared service;
 * a setting that delivers several controls is set out once.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { PathnameContext, SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";

import { PatternPage } from "../src/components/patterns/PatternPage";
import { EnableSteps } from "../src/components/enable/EnableSteps";
import { ChoiceLines, CompareOptions, firstSentence } from "../src/components/enable/ChooseLines";
import { ControlLine, controlMarkdown, SettingLine, shortPath, type Lighter } from "../src/components/enable/ControlLine";
import { asFile, copyable, locationOf, placeName, viaWords } from "../src/components/enable/setting-location";
import { placementsFor } from "../src/components/enable/model";
import {
  CONTROL_POINTS,
  LAYOUTS,
  PROCESSES,
  PROCESS_CONTROLS,
  SHARED_SERVICE,
  boughtBoxes,
  componentModel,
  componentSections,
  enforcedAt,
  enterpriseSections,
  fillFor,
  flowOrder,
  layoutFrom,
  recommendedRows,
  risksHere,
  stackChoices,
  type Section,
} from "../src/components/enable/component-model";
import { cloudProductsFor, hostedAs, stackedAs, NO_STACK, type CloudProduct, type Stack } from "../src/components/cloud/model";
import { dataset, productsForArchetype, riskTitle, type Product } from "../src/lib/data";
import type { Archetype, Implementation, ProductSetting } from "../src/lib/types";
import { loadImplementations } from "./lib/implement";

const router = { bfcacheId: "test", back() {}, forward() {}, refresh() {}, hmrRefresh() {}, push() {}, replace() {}, async prefetch() {} };
const page = (archetypeId: string, query = "") =>
  renderToStaticMarkup(
    <AppRouterContext.Provider value={router}>
      <PathnameContext.Provider value="/patterns/x">
        <SearchParamsContext.Provider value={new URLSearchParams(query)}>
          <PatternPage archetypeId={archetypeId} />
        </SearchParamsContext.Provider>
      </PathnameContext.Provider>
    </AppRouterContext.Provider>,
  );
const esc = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#x27;");
const re = (text: string) => esc(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const noop = () => {};
const attrs = (html: string, name: string) => [...html.matchAll(new RegExp(`${name}="([^"]*)"`, "g"))].map((m) => m[1]);
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

/** The markup of one element, from the opening tag that carries `marker` to its own closing tag. */
function element(html: string, marker: string, tag: string) {
  const at = html.indexOf(marker);
  assert.ok(at >= 0, `found ${marker}`);
  const open = html.lastIndexOf(`<${tag}`, at);
  let depth = 0;
  const tags = new RegExp(`<${tag}\\b|</${tag}>`, "g");
  tags.lastIndex = open;
  for (let m = tags.exec(html); m; m = tags.exec(html)) {
    depth += m[0] === `<${tag}` ? 1 : -1;
    if (!depth) return html.slice(open, m.index + tag.length + 3);
  }
  return html.slice(open);
}

const chat = dataset.archetypes.find((a) => a.id === "archChatAgent")!;
const coding = dataset.archetypes.find((a) => a.id === "archCodingAgentThirdParty")!;
const saas = dataset.archetypes.find((a) => a.id === "archEnterpriseAiChat")!;
const aws = cloudProductsFor(chat.id).find((p) => p.id === "cloudAws")!;
const onprem = cloudProductsFor(chat.id).find((p) => p.cloud.selfManaged)!;
const asShown = (p: CloudProduct, stack: Stack = NO_STACK, host: string | null = null) => stackedAs(chat, hostedAs(p, host), stack).product;
const light: Lighter = () => ({ onMouseEnter: noop, onMouseLeave: noop, onFocus: noop, onBlur: noop });

/** Enable by component as a page renders it for one choice. */
function steps(arch: Archetype, opts: { cloud?: CloudProduct | null; tool?: string | null; stack?: Stack; open?: string | null; section?: string } = {}) {
  return renderToStaticMarkup(
    <EnableSteps
      archetype={arch}
      products={productsForArchetype(arch.id)}
      tool={opts.tool ?? opts.cloud?.id ?? null}
      onPickTool={noop}
      cloud={opts.cloud ?? null}
      stack={opts.stack ?? NO_STACK}
      open={opts.open ?? null}
      onOpen={noop}
      onLight={noop}
      section={opts.section}
    />,
  );
}

/** The model a page renders for one choice, as EnableSteps builds it. */
function modelFor(arch: Archetype, opts: { cloud?: CloudProduct | null; tool?: string | null; stack?: Stack } = {}): Section[] {
  const products = productsForArchetype(arch.id);
  if (products.some((p) => p.kind === "cloud")) {
    const platform = opts.cloud ?? null;
    const stack = opts.stack ?? NO_STACK;
    const sources: Product[] = platform ? [{ ...platform, settings: recommendedRows(arch, platform, stack) }] : [];
    return componentModel(arch, sources, (id) => (platform ? fillFor(arch, platform, id, stack) : undefined));
  }
  const product = products.find((p) => p.id === opts.tool) ?? products[0];
  const boxes = new Set(product ? boughtBoxes(arch, product) : []);
  return componentModel(arch, product ? [product] : [], () => undefined, (id) => boxes.has(id));
}

// --- On every pattern, folded ----------------------------------------------------------------------

test("every pattern's Enable is By component by default, with By control beside it", () => {
  assert.deepEqual(LAYOUTS.map((l) => l.label), ["By component", "By control"]);
  assert.equal(layoutFrom(null), "components");
  assert.equal(layoutFrom("controls"), "controls");
  assert.equal(layoutFrom(null, "controls"), "controls", "an older ?view=controls");
  for (const old of ["1", "2", "3", "a", "b", "c", "components"]) assert.equal(layoutFrom(old), "components", `?layout=${old} lands on By component`);
  assert.equal(dataset.archetypes.length, 21);
  for (const arch of dataset.archetypes) {
    const html = page(arch.id, "tab=enable");
    assert.match(html, /data-layout-selector/, `${arch.id}: the selector`);
    assert.match(html, /data-layout="components"[^>]*>By component</);
    assert.match(html, /data-enable-steps/, `${arch.id}: By component by default`);
    assert.doesNotMatch(html, /<section id="controls"/, `${arch.id}: not By control`);
    const controls = page(arch.id, "tab=enable&layout=controls");
    assert.match(controls, /<section id="controls"/, `${arch.id}: By control is the controls step`);
    assert.doesNotMatch(controls, /data-enable-steps/);
  }
});

test("every step, component and control starts folded, so the steps lead", () => {
  for (const arch of dataset.archetypes) {
    const cloud = cloudProductsFor(arch.id)[0];
    for (const html of [steps(arch), ...(cloud ? [steps(arch, { cloud: asShown(cloud) })] : [])]) {
      const titles = [...html.matchAll(/<section id="(enable-[a-z]+)"/g)].map((m) => m[1]);
      assert.deepEqual(titles.slice(0, 2), ["enable-choose", "enable-components"], `${arch.id}: steps 1 and 2`);
      assert.doesNotMatch(html, /data-step-body=/, `${arch.id}: every step folded`);
      assert.doesNotMatch(html, /data-section-lines=|data-control-detail=|data-setting-detail=|data-compare-body/, `${arch.id}: nothing open inside`);
      assert.deepEqual(attrs(html, "aria-expanded"), titles.map(() => "false"), `${arch.id}: every fold says it is closed`);
    }
  }
});

test("a chip picked on the drawing opens its step, the place it is first listed, and the control", () => {
  for (const arch of [chat, coding, saas]) {
    const sections = modelFor(arch, arch === chat ? { cloud: asShown(aws) } : {});
    for (const s of sections) {
      const c = s.controls[0];
      if (sections.find((x) => x.controls.some((y) => y.id === c.id))!.id !== s.id) continue;
      const html = steps(arch, { open: c.id, ...(arch === chat ? { cloud: asShown(aws) } : {}) });
      const body = s.kind === "component" ? "components" : "enterprise";
      assert.match(html, new RegExp(`data-step-body="${body}"`), `${arch.id} ${c.id}: its step is open`);
      assert.match(html, new RegExp(`data-section-lines="${s.id}"`), `${arch.id} ${c.id}: ${s.id} is open`);
      assert.match(html, new RegExp(`data-control-detail="${re(c.id)}"`), `${arch.id} ${c.id}: the control is open`);
      assert.equal([...html.matchAll(/data-control-detail=/g)].length, 1, "only that control");
    }
  }
});

// --- Where each control goes -------------------------------------------------------------------------

test("arrow pins sit under the box enforcedAt names, else the destination when it is a control point, else the source", () => {
  assert.equal(enforcedAt({ at: "memory" }), "memory");
  assert.equal(enforcedAt({ at: "agent->gateway" }), "gateway");
  assert.equal(enforcedAt({ at: "gateway->internalTools" }), "gateway");
  assert.equal(enforcedAt({ at: "browser->vendor" }), "browser");
  assert.equal(enforcedAt({ at: "internalTools->orgData", enforcedAt: "orgData" }), "orgData");
  assert.deepEqual([...CONTROL_POINTS].sort(), ["aiGateway", "entry", "gateway", "registry"]);
});

test("identity, secrets, observability and supply-chain controls sit under their shared service in step 3, wherever they are pinned", () => {
  for (const arch of dataset.archetypes) {
    const sections = componentModel(arch);
    const blocks = new Set(arch.blocks.map((b) => b.id));
    const under = (id: string) => sections.filter((s) => s.controls.some((c) => c.id === id)).map((s) => s.id);
    for (const id of arch.mitigations) {
      const at = under(id);
      assert.ok(at.length > 0, `${arch.id} ${id}: listed somewhere`);
      if (PROCESS_CONTROLS.has(id)) assert.deepEqual(at, [PROCESSES], `${arch.id} ${id}: a process`);
      else if (SHARED_SERVICE[id] && blocks.has(SHARED_SERVICE[id])) assert.deepEqual(at, [SHARED_SERVICE[id]], `${arch.id} ${id}: under ${SHARED_SERVICE[id]} only`);
      else for (const pin of arch.pins.mitigations.filter((p) => p.mitigation === id)) assert.ok(at.includes(blocks.has(enforcedAt(pin)) ? enforcedAt(pin) : PROCESSES), `${arch.id} ${id} @ ${pin.at}`);
    }
    // Components first, in data-flow order; then the services, then Processes.
    const comps = componentSections(sections).map((s) => s.id);
    const order = flowOrder(arch);
    assert.deepEqual(comps, [...comps].sort((a, b) => order.indexOf(a) - order.indexOf(b)), `${arch.id}: data-flow order`);
    assert.ok(enterpriseSections(sections).every((s) => s.kind !== "component"));
    assert.deepEqual(sections.map((s) => s.kind), [...componentSections(sections), ...enterpriseSections(sections)].map((s) => s.kind), `${arch.id}: components before services`);
  }
  // On the chat agent, the identity and credential controls drawn on the gateway's arrows are under the shared services.
  const ids = componentModel(chat).map((s) => s.id);
  for (const s of ["govIdentity", "govSecrets", "govObservability", "govSupplyChain"]) assert.ok(ids.includes(s), `chat: ${s} has controls`);
  const under = (id: string) => componentModel(chat).filter((s) => s.controls.some((c) => c.id === id)).map((s) => s.id);
  assert.deepEqual(under("D3-AA"), ["govIdentity"]);
  assert.deepEqual(under("D3-CH"), ["govSecrets"]);
  assert.deepEqual(under("cap-agent-tracing"), ["govObservability"]);
  assert.deepEqual(under("AML.M0029"), ["agent"], "a component's own control stays with it");
});

test("risks under a control are its risks this pattern pins, by name", () => {
  for (const arch of [chat, coding, saas]) for (const s of componentModel(arch)) for (const c of s.controls) assert.deepEqual(c.risks, risksHere(arch, c.id));
  const html = steps(chat, { cloud: asShown(aws), section: "gateway" });
  for (const line of attrs(html, "data-risk-chip")) assert.match(html, new RegExp(`data-risk-chip="${line}"[^>]*>${re(riskTitle(line))}<`));
  assert.doesNotMatch(html, /data-risk-chip="[^"]+"[^>]*>R\d\d</);
});

test("a setting that delivers several controls is set out once; later controls say it is the same, and where", () => {
  let repeats = 0;
  for (const arch of [chat, coding, saas]) {
    for (const product of productsForArchetype(arch.id).slice(0, 3)) {
      const sections = modelFor(arch, product.kind === "cloud" ? { cloud: asShown(product as CloudProduct) } : { tool: product.id });
      const full = new Set<string>();
      for (const s of sections)
        for (const c of s.controls)
          for (const row of c.settings) {
            const key = `${row.product.id}:${row.setting.id}`;
            if (!row.same) {
              assert.ok(!full.has(key), `${arch.id} ${key}: set out once`);
              full.add(key);
            } else {
              repeats++;
              assert.ok(full.has(key), `${arch.id} ${key}: the first is earlier on the page`);
              assert.ok(sections.some((x) => x.title === row.same!.section && x.controls.some((y) => y.id === row.same!.control)), `${arch.id} ${key}: names where`);
            }
          }
    }
  }
  assert.ok(repeats > 0, "the case comes up");
});

// --- A control, folded and open --------------------------------------------------------------------------

/** A control with settings on the chat agent on AWS, rendered folded and open. */
function awsControl(expanded: boolean) {
  const sections = modelFor(chat, { cloud: asShown(aws) });
  const s = sections.find((x) => x.controls.some((c) => c.settings.some((r) => !r.setting.practice && !r.same)))!;
  const c = s.controls.find((x) => x.settings.some((r) => !r.setting.practice && !r.same))!;
  const html = renderToStaticMarkup(
    <ul>
      <ControlLine control={c} expanded={expanded} onToggle={noop} onPick={noop} light={light} section={s.title} pattern={chat.title} places={placementsFor(chat.id, c.id).steps} />
    </ul>,
  );
  return { s, c, html };
}

test("folded, a control lists what to set under the place it is set, each row opening to how", () => {
  const { c, html } = awsControl(false);
  assert.doesNotMatch(html, /data-control-detail/);
  assert.match(html, /aria-expanded="false"/);
  const places = [...html.matchAll(/data-setting-place="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(places.length > 0, "the rows sit in blocks, one per place");
  for (const row of c.settings) {
    const line = element(html, `data-setting-line="${row.product.id}:${row.setting.id}"`, "li");
    const loc = locationOf(row.setting);
    if (row.setting.practice) assert.match(text(line), /Do: /, `${row.setting.id}: a practice says what to do`);
    else assert.ok(text(line).startsWith(loc.literalKey ? loc.key : row.setting.name), `${row.setting.id}: the key or setting leads`);
    if (!row.same) assert.match(line, /aria-expanded="false"[^>]*data-setting-toggle/, `${row.setting.id}: opens to how`);
  }
  // A control nothing chosen delivers says what to do, from the pin.
  const bare = renderToStaticMarkup(
    <ul>
      <ControlLine control={{ ...c, settings: [] }} onToggle={noop} onPick={noop} light={light} section="x" pattern="y" places={[]} />
    </ul>,
  );
  assert.match(text(bare), new RegExp(`Do: ${re(c.do).replace(/&#x27;/g, "'")}`.replace(/\\&amp;/g, "&")));
});

test("open, a control says what to do and offers the copy; each setting opens to where it is, the value, why, how to implement it and its docs", () => {
  const { c, html } = awsControl(true);
  const detail = element(html, `data-control-detail="${c.id}"`, "div");
  assert.match(detail, /data-what-to-do/);
  for (const p of placementsFor(chat.id, c.id).steps) assert.ok(text(detail).includes(text(esc(p.do))), `what to do: ${p.do}`);
  assert.match(detail, /data-copy-agent[^>]*>Copy for an AI agent</);
  assert.match(detail, /Nothing here has been run by this project/);
  assert.doesNotMatch(html, /data-setting-detail=/, "the settings stay folded until opened");
  for (const row of c.settings.filter((r) => !r.same)) {
    const line = renderToStaticMarkup(
      <ul>
        <SettingLine row={row} defaultOpen />
      </ul>,
    );
    assert.match(line, /data-setting-toggle[^>]*|aria-expanded="true"/);
    const card = element(line, `data-setting-detail="${row.product.id}:${row.setting.id}"`, "div");
    for (const field of ["where", "why", "implement", row.setting.practice ? "do" : "set to"]) assert.match(card, new RegExp(`data-field="${field}"`), `${row.setting.id}: ${field}`);
    assert.match(card, new RegExp(`href="${re(row.setting.url)}"[^>]*>Vendor docs ↗<`));
    assert.ok(text(card).includes(text(esc(row.setting.where))), `${row.setting.id}: the whole path`);
    if (row.setting.check) assert.match(card, /data-field="check"/);
  }
  assert.doesNotMatch(html, /<table/);
});

test("the copy for an AI agent carries the control, what to do, every setting, its steps, its code and its check", () => {
  const { s, c } = awsControl(true);
  const row = c.settings.find((r) => !r.setting.practice)!;
  const impl: Implementation = { verified: "2026-12-03", steps: ["Open the console.", "Choose the setting."], code: [{ lang: "terraform", label: "Terraform, hashicorp/aws", url: "https://example.com/ref", text: 'resource "x" "y" {}\n' }], note: "A note." };
  const md = controlMarkdown({ control: c, section: s.title, pattern: chat.title, places: placementsFor(chat.id, c.id).steps, rows: c.settings, impls: (r) => (r === row ? impl : undefined) });
  assert.ok(md.startsWith(`# `) && md.includes(`(${c.id})`));
  assert.ok(md.includes("## What to do"));
  for (const r of c.settings) assert.ok(md.includes(r.setting.name) && md.includes(r.setting.url), r.setting.id);
  assert.ok(md.includes("1. Open the console.") && md.includes("```terraform\nresource \"x\" \"y\" {}\n```") && md.includes("Note: A note."));
  if (row.setting.check) assert.ok(md.includes(row.setting.check.command));
});

test("a setting's place is read from its path: a file and its key, a console and the way to it, or how it is set", () => {
  const base = { id: "x", name: "x", setVia: ["mdm", "adminConsole"], area: "tools", recommended: "true", why: "", mitigations: [], url: "https://example.com", verified: "2026-12-08" } as unknown as ProductSetting;
  const file = locationOf({ ...base, name: "allowManagedMcpServersOnly", where: "managed-settings.json → allowManagedMcpServersOnly" });
  assert.deepEqual([file.kind, file.label, file.key, file.format], ["file", "managed-settings.json", "allowManagedMcpServersOnly", "json"]);
  const home = locationOf({ ...base, setVia: ["configFile"], where: "~/.hermes/config.yaml → approvals.mode" });
  assert.deepEqual([home.kind, home.label, home.format], ["file", "~/.hermes/config.yaml", "yaml"]);
  const editor = locationOf({ ...base, setVia: ["adminConsole"], where: "Organization settings › Claude Code › Managed settings → permissions.deny" });
  assert.deepEqual([editor.kind, editor.label, editor.key, editor.format], ["console", "Organization settings › Claude Code › Managed settings", "permissions.deny", "json"]);
  const console_ = locationOf({ ...base, name: "MCP servers in Copilot", setVia: ["adminConsole"], where: "Enterprise › AI controls › MCP" });
  assert.deepEqual([console_.kind, console_.label, console_.key], ["console", "Enterprise", "AI controls › MCP"]);
  assert.equal(placeName(console_, "GitHub Copilot"), "GitHub Copilot › Enterprise", "a generic console name carries the product's");
  const code = locationOf({ ...base, name: "max_turns", setVia: ["code"], where: "Runner.run(..., max_turns=...)" });
  assert.deepEqual([code.kind, code.fallback, placeName(code, "SDK")], ["code", true, null]);
  assert.equal(viaWords("file", [file as never].map(() => base)), "via MDM or Admin console");
  assert.equal(viaWords("console", [{ ...base, setVia: ["adminConsole"] }]), "");
});

test("the copy of a file's fixed values is written in the file's own format, and leaves out a value you choose", () => {
  const base = { id: "x", name: "x", setVia: ["mdm"], area: "tools", why: "", mitigations: [], url: "https://example.com", verified: "2026-12-08" } as unknown as ProductSetting;
  const rows = [
    { ...base, where: "managed-settings.json → allowManagedMcpServersOnly", recommended: "true" },
    { ...base, where: "managed-settings.json → strictPluginOnlyCustomization", recommended: '["hooks", "mcp"]' },
    { ...base, where: "managed-settings.json → sandbox.network.allowManagedDomainsOnly", recommended: "true" },
    { ...base, where: "managed-settings.json → allowedMcpServers", recommended: "The approved servers from your MCP registry" },
    { ...base, where: "managed-settings.json → extraKnownMarketplaces.<name>.autoUpdate", recommended: "false" },
  ];
  const entries = rows.flatMap((s) => copyable(s, locationOf(s)) ?? []);
  assert.deepEqual(entries.map((e) => e.key), ["allowManagedMcpServersOnly", "strictPluginOnlyCustomization", "sandbox.network.allowManagedDomainsOnly"]);
  assert.deepEqual(JSON.parse(asFile(entries, "json")), { allowManagedMcpServersOnly: true, strictPluginOnlyCustomization: ["hooks", "mcp"], sandbox: { network: { allowManagedDomainsOnly: true } } });
  assert.equal(asFile(entries.slice(0, 2), "toml"), 'allowManagedMcpServersOnly = true\nstrictPluginOnlyCustomization = ["hooks", "mcp"]\n');
  assert.equal(asFile(entries.slice(2), "yaml"), "sandbox:\n  network:\n    allowManagedDomainsOnly: true\n");
});

test("the path in a few words keeps its first part and drops asides", () => {
  assert.equal(shortPath("AgentCore Gateway › (gateway) › Inbound Auth; also the CLI"), "AgentCore Gateway › Inbound Auth");
});

// --- Step 1 -------------------------------------------------------------------------------------------

test("step 1 is the choice lines, recommended in bold, with Compare options folded under them", () => {
  const html = steps(chat, { cloud: asShown(onprem) }).replace(/^/, "");
  const lines = renderToStaticMarkup(
    <ChoiceLines archetype={chat} products={productsForArchetype(chat.id)} platform={asShown(onprem)} framework={null} host={null} stack={NO_STACK} onStack={noop} onPlatform={noop} onHost={noop} onFramework={noop} />,
  );
  const pack = onprem.cloud.packs!.find((p) => p.recommended)!;
  assert.match(lines, new RegExp(`title="Recommended · ${re(pack.why!)}"[^>]*data-choice-recommended="recommended">`));
  assert.doesNotMatch(lines, /<table|data-stack-card|data-menu/);
  assert.match(html, /enable-choose/);
});

test("Compare options: every choice with a line or two, no tables, and the products where the pattern is bought", () => {
  const props = { archetype: chat, products: productsForArchetype(chat.id), platform: asShown(onprem), framework: null, host: null, stack: NO_STACK, onStack: noop, onPlatform: noop, onHost: noop, onFramework: noop };
  assert.doesNotMatch(renderToStaticMarkup(<CompareOptions {...props} />), /data-compare-body/, "folded at first");
  const open = renderToStaticMarkup(<CompareOptions {...props} defaultOpen />);
  assert.doesNotMatch(open, /<table/);
  const groups = attrs(open, "data-compare-group");
  assert.equal(groups[0], "Where it runs");
  assert.ok(groups.includes("Stack"), "the stacks");
  for (const p of cloudProductsFor(chat.id)) assert.match(open, new RegExp(`data-compare-option="${re(p.cloud.short)}"`));
  const choices = stackChoices(chat, asShown(onprem), NO_STACK);
  for (const c of [choices.recommended, ...choices.packs]) assert.match(open, new RegExp(`data-compare-option="${re(c.name)}"`), `${c.id}: compared`);
  for (const c of choices.addons) assert.match(open, new RegExp(`data-compare-option="\\+ ${re(c.name)}"`), `${c.id}: compared`);
  assert.match(open, /Puts in place: /, "what a stack puts in the components");
  const bought = renderToStaticMarkup(<CompareOptions products={productsForArchetype(coding.id)} selected={null} defaultOpen />);
  for (const p of productsForArchetype(coding.id)) assert.match(bought, new RegExp(`data-compare-option="${re(p.name)}"`));
  assert.equal(firstSentence("One. Two."), "One.");
  assert.ok(firstSentence("x".repeat(400)).length <= 220);
});

// --- The implementation data -------------------------------------------------------------------

test("data/implement: every entry is a row of its product, and the README's rules are enforced", async () => {
  const rows = new Map<string, { id: string }[]>([...dataset.tools.map((t) => [t.id, t.settings ?? []] as const), ...dataset.clouds.map((c) => [c.id, c.settings] as const)]);
  const errors: string[] = [];
  const real = await loadImplementations(process.cwd(), { rows: (id) => rows.get(id) as never, fail: (m) => errors.push(m) });
  assert.deepEqual(errors, [], "the files in the repository pass");
  assert.deepEqual(real.map((p) => p.product).sort(), [...(dataset.implemented ?? [])].sort());

  const root = await mkdtemp(join(tmpdir(), "implement-"));
  await mkdir(join(root, "data", "implement"), { recursive: true });
  const aws1 = aws.cloud.settings[0].id;
  await writeFile(
    join(root, "data", "implement", "cloudAws.yaml"),
    [
      "product: cloudAws",
      "settings:",
      `  ${aws1}:`,
      '    verified: "2026-12-03"',
      "    steps:",
      "      - Consider turning it on.",
      "    code:",
      "      - lang: cobol",
      "        label: x",
      "        url: http://x",
      "        text: |",
      "          account = 123456789012",
      "  notARow:",
      '    verified: "2026-12-03"',
      "    steps: [Open it.]",
    ].join("\n"),
  );
  const bad: string[] = [];
  await loadImplementations(root, { rows: (id) => rows.get(id) as never, fail: (m) => bad.push(m) });
  const said = bad.join("\n");
  assert.match(said, /not a click|advice/);
  assert.match(said, /lang is one of/);
  assert.match(said, /url is the https/);
  assert.match(said, /twelve-digit account id/);
  assert.match(said, /has no setting notARow/);

  // A well-known GUID's last group (a built-in role id) is not an account id; one inside an ARN is.
  await writeFile(
    join(root, "data", "implement", "cloudAws.yaml"),
    [
      "product: cloudAws",
      "settings:",
      `  ${aws1}:`,
      '    verified: "2026-12-03"',
      "    code:",
      "      - lang: cli",
      "        label: Role",
      "        url: https://example.com/reference",
      "        text: |",
      '          --role-definition-id "00000000-0000-0000-0000-000000000002"',
    ].join("\n"),
  );
  const guid: string[] = [];
  await loadImplementations(root, { rows: (id) => rows.get(id) as never, fail: (m) => guid.push(m) });
  assert.deepEqual(guid, [], "a GUID passes");
  await writeFile(
    join(root, "data", "implement", "cloudAws.yaml"),
    [
      "product: cloudAws",
      "settings:",
      `  ${aws1}:`,
      '    verified: "2026-12-03"',
      "    code:",
      "      - lang: json",
      "        label: Policy",
      "        url: https://example.com/reference",
      "        text: |",
      '          { "Principal": { "AWS": "arn:aws:iam::123456789012:role/x" } }',
    ].join("\n"),
  );
  const arn: string[] = [];
  await loadImplementations(root, { rows: (id) => rows.get(id) as never, fail: (m) => arn.push(m) });
  assert.match(arn.join("\n"), /twelve-digit account id/, "an account id in an ARN fails");
});

// --- Nothing else -------------------------------------------------------------------------------------

test("no tick boxes, done counts or exports on Enable, and nothing wider than a phone", () => {
  for (const arch of dataset.archetypes) {
    for (const q of ["", "&layout=controls"]) {
      const html = page(arch.id, `tab=enable${q}`);
      assert.doesNotMatch(html, /type="checkbox"|data-tick|data-done|data-export|Export Markdown|\d+ \/ \d+ done/, `${arch.id}${q}: no checklist`);
    }
  }
  for (const arch of [chat, coding, saas]) {
    const sections = modelFor(arch, arch === chat ? { cloud: asShown(aws) } : {});
    const html = steps(arch, { ...(arch === chat ? { cloud: asShown(aws) } : {}), open: sections[0].controls[0].id });
    for (const m of html.matchAll(/(?:min-w|w)-\[(\d+)px\]/g)) assert.ok(Number(m[1]) <= 342, `${arch.id}: ${m[0]} fits a phone`);
    assert.doesNotMatch(html, /min-w-\[\d+rem\]|table-fixed/, `${arch.id}: nothing forces the width`);
    assert.match(html, /<pre class="[^"]*overflow-auto|data-control-detail/, `${arch.id}: code scrolls inside its own box`);
  }
});
