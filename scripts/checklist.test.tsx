/**
 * Enable as a checklist: offered on two patterns only, behind a toggle, with "By control" (today's
 * Enable tab) one press away. The checklist regroups the same controls and settings: by component
 * on the hosted chat agent, by where each setting is set on the third-party coding agents.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { PathnameContext, SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";

import { PatternPage } from "../src/components/patterns/PatternPage";
import { EnablePanel } from "../src/components/enable/EnablePanel";
import { ControlTable } from "../src/components/enable/ControlTable";
import { EnableChecklist } from "../src/components/enable/Checklist";
import {
  CHECKLIST_PATTERNS,
  CONTROL_POINTS,
  PROCESS_CONTROLS,
  PROCESS_ROW,
  SET_VIA_ORDER,
  checklistKind,
  componentCoverage,
  componentMarkdown,
  componentRows,
  controlItem,
  enforcedAt,
  parseTicks,
  readTicks,
  setViaGroups,
  settingItem,
  viaCoverage,
  viaMarkdown,
  viewFrom,
  writeTicks,
} from "../src/components/enable/checklist-model";
import { cloudProductsFor, optionsFor, packsFor, stackedAs, type Stack } from "../src/components/cloud/model";
import { controlGroups, controlsDelivered } from "../src/components/enable/model";
import { controlName, dataset, productsForArchetype } from "../src/lib/data";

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
const noop = () => {};
/** The markup of one list item, from its opening tag to its own closing tag. */
function item(html: string, start: string) {
  const at = html.indexOf(start);
  assert.ok(at >= 0, `found ${start}`);
  const open = html.lastIndexOf("<li", at);
  let depth = 0;
  const re = /<li\b|<\/li>/g;
  re.lastIndex = open;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    depth += m[0] === "<li" ? 1 : -1;
    if (!depth) return html.slice(open, m.index + 5);
  }
  return html.slice(open);
}
const attrs = (html: string, name: string) => [...html.matchAll(new RegExp(`${name}="([^"]+)"`, "g"))].map((m) => m[1]);

const chat = dataset.archetypes.find((a) => a.id === "archChatAgent")!;
const coding = dataset.archetypes.find((a) => a.id === "archCodingAgentThirdParty")!;
const onprem = cloudProductsFor(chat.id).find((p) => p.cloud.selfManaged)!;
const UP: Stack = { pack: "upstreamOpenSource", addons: [] };

test("the toggle is offered on the two patterns only, and the checklist is the default there", () => {
  assert.deepEqual(CHECKLIST_PATTERNS, { archChatAgent: "component", archCodingAgentThirdParty: "setVia" });
  assert.deepEqual([chat.slug, coding.slug], ["cloud-chat-agent", "endpoint-coding-agent-third-party"]);
  for (const arch of dataset.archetypes) {
    const html = page(arch.id, "tab=enable");
    const kind = checklistKind(arch.id);
    if (kind) {
      assert.match(html, /data-view-toggle/, `${arch.id}: the toggle leads Enable`);
      assert.match(html, /aria-pressed="true"[^>]*data-view="checklist"/, `${arch.id}: Checklist is pressed`);
      assert.ok(html.indexOf("data-view-toggle") < html.indexOf(`data-checklist="${kind}"`), `${arch.id}: the toggle is at the top`);
      assert.doesNotMatch(html, /id="controls"|data-control-table/, `${arch.id}: the table waits behind the toggle`);
      assert.equal(viewFrom(arch.id, null), "checklist");
      assert.equal(viewFrom(arch.id, "checklist"), "checklist");
    } else {
      assert.doesNotMatch(html, /data-view-toggle|data-checklist=/, `${arch.id}: no toggle, no checklist`);
      assert.match(html, /id="controls"/, `${arch.id}: Enable as it was`);
      // Neither view= value changes a pattern the checklist is not offered on.
      assert.equal(page(arch.id, "tab=enable&view=checklist"), html, `${arch.id}: view=checklist does nothing here`);
      assert.equal(viewFrom(arch.id, "checklist"), "controls");
    }
  }
});

test("?view=controls shows today's Enable tab, unchanged, under the toggle", () => {
  for (const arch of [chat, coding]) {
    const html = page(arch.id, "tab=enable&view=controls");
    assert.match(html, /aria-pressed="true"[^>]*data-view="controls"/, `${arch.id}: By control is pressed`);
    assert.doesNotMatch(html, /data-checklist=/, `${arch.id}: no checklist`);
    // The panel itself is the one every other pattern shows, as it renders on its own.
    const panel = renderToStaticMarkup(<EnablePanel archetype={arch} open={null} onOpen={noop} onShowDrawing={noop} tool={null} onPickTool={noop} cloud={null} />);
    assert.ok(html.includes(panel), `${arch.id}: the By control view is EnablePanel, unchanged`);
    for (const id of ["controls", "tools"]) assert.match(html, new RegExp(`id="${id}"`), `${arch.id}: step ${id}`);
  }
  // A product named in the address opens its settings there, as it always has.
  assert.match(page(chat.id, "view=controls&tool=cloudAws"), /data-settings="cloudAws"/);
  assert.match(page(coding.id, "view=controls&tool=toolClaudeCode"), /data-settings="toolClaudeCode"/);
});

test("the component checklist reads along the request path, then the shared services, then the process group", () => {
  const rows = componentRows(chat);
  assert.deepEqual(
    rows.map((r) => r.id),
    ["entry", "events", "agent", "localTools", "memory", "gateway", "orgData", "registry", "govIdentity", "govSecrets", "govPolicy", "govSupplyChain", "govObservability", PROCESS_ROW],
  );
  const groups = rows.map((r) => r.group);
  assert.deepEqual(groups, [...groups].sort((a, b) => ["path", "shared", "process"].indexOf(a) - ["path", "shared", "process"].indexOf(b)), "path, shared, process");
  for (const r of rows.filter((x) => x.group === "shared")) assert.equal(chat.blocks.find((b) => b.id === r.id)?.kind, "governance", `${r.id} is a governance box`);
  for (const r of rows.filter((x) => x.group === "path")) assert.notEqual(chat.blocks.find((b) => b.id === r.id)?.kind, "governance", `${r.id} is on the path`);
  // Every box that carries a control has a row, and none that does not.
  for (const r of rows) assert.ok(r.controls.length, `${r.id} carries controls`);
  assert.ok(!rows.some((r) => r.id === "internalTools"), "the tool services carry nothing once their arrows are attributed");
  // A process control leaves its box for the process group, and is listed nowhere else.
  const process = rows.at(-1)!;
  assert.deepEqual(process.controls.map((c) => c.id), chat.mitigations.filter((id) => PROCESS_CONTROLS.has(id)));
  assert.deepEqual(process.controls.map((c) => c.id), ["cap-staged-rollout-gate"]);
  for (const r of rows.slice(0, -1)) assert.ok(!r.controls.some((c) => PROCESS_CONTROLS.has(c.id)), `${r.id}: no process control`);
  // Within a row, controls count up with their chips.
  for (const r of rows) assert.deepEqual(r.controls.map((c) => c.n), [...r.controls.map((c) => c.n)].sort((a, b) => a - b), `${r.id}: chip order`);
  // The page lists the rows in the same order, under their headings.
  const html = page(chat.id, "tab=enable");
  assert.deepEqual(attrs(html, "data-checklist-row"), rows.map((r) => r.id));
  assert.deepEqual(attrs(html, "data-row-section"), ["path", "shared", "process"]);
  assert.ok(html.indexOf("Along the request path") < html.indexOf("Shared services") && html.indexOf("Shared services") < html.indexOf("Process, not a setting"));
  // Rows start folded: a closed row is a line of reference.
  assert.doesNotMatch(html, /data-checklist-control=/, "rows start folded");
});

test("a row names what fills the box on the platform chosen: its service, the stack's product, or its role", () => {
  for (const product of cloudProductsFor(chat.id)) {
    for (const r of componentRows(chat, product).filter((x) => x.group === "path")) {
      const binding = product.implementation.bindings.find((b) => b.block === r.id);
      if (binding) assert.equal(r.service, binding.service, `${product.id} ${r.id}`);
    }
  }
  // On-premises with nothing chosen the boxes name their roles; with a pack, its products.
  const roles = componentRows(chat, onprem);
  assert.equal(roles.find((r) => r.id === "gateway")!.service, onprem.implementation.bindings.find((b) => b.block === "gateway")!.service);
  const stacked = componentRows(chat, stackedAs(chat, onprem, UP).product, UP);
  assert.equal(stacked.find((r) => r.id === "gateway")!.service, "LiteLLM Proxy");
  assert.match(stacked.find((r) => r.id === "govIdentity")!.service!, /Keycloak/);
  const html = page(chat.id, `tab=enable&cloud=onprem&stack=${UP.pack}`);
  assert.match(html, /data-row-service="[^"]*"|data-row-service>LiteLLM Proxy</);
  assert.match(html, /data-build-line[^>]*>[\s\S]*?On-premises[\s\S]*?stack: Upstream/);
});

test("a control on an arrow goes under the box that enforces it: the destination when it is a control point, else the source, or the pin's override", () => {
  // The rule on its own.
  assert.equal(enforcedAt({ at: "memory" }), "memory");
  assert.equal(enforcedAt({ at: "agent->gateway" }), "gateway");
  assert.equal(enforcedAt({ at: "user->entry" }), "entry");
  assert.equal(enforcedAt({ at: "sources->registry" }), "registry");
  assert.equal(enforcedAt({ at: "gateway->internalTools" }), "gateway");
  assert.equal(enforcedAt({ at: "internalTools->orgData", enforcedAt: "orgData" }), "orgData");
  assert.deepEqual([...CONTROL_POINTS].sort(), ["aiGateway", "entry", "gateway", "registry"]);
  // Every arrow pin of the chat agent sits in the row the rule, or its override, names.
  const rows = componentRows(chat);
  const arrows = chat.pins.mitigations.filter((p) => p.at.includes("->"));
  assert.ok(arrows.length >= 10, "the chat agent pins most of its controls on arrows");
  for (const pin of arrows) {
    const [from, to] = pin.at.split("->");
    const expected = pin.enforcedAt ?? (CONTROL_POINTS.has(to) ? to : from);
    const row = rows.find((r) => r.id === expected);
    assert.ok(row?.controls.some((c) => c.id === pin.mitigation && c.pins.includes(pin)), `${pin.mitigation} @ ${pin.at} is under ${expected}`);
  }
  // The overrides authored where the rule is wrong: the approval is the agent's pause, and the store decides what a read returns.
  const overrides = Object.fromEntries(arrows.filter((p) => p.enforcedAt).map((p) => [p.mitigation, p.enforcedAt]));
  assert.deepEqual(overrides, { "AML.M0029": "agent", "cap-data-access-governance": "orgData" });
  const under = (id: string) => rows.filter((r) => r.controls.some((c) => c.id === id && c.pins.length)).map((r) => r.id);
  assert.deepEqual(under("AML.M0029"), ["agent"]);
  assert.deepEqual(under("cap-data-access-governance"), ["orgData"]);
  assert.deepEqual(under("cap-sensitive-data-redaction"), ["localTools"], "the source, where the destination is not a control point");
  assert.deepEqual(under("AML.M0028"), ["gateway"]);
  assert.deepEqual(under("D3-FA"), ["registry"]);
  assert.deepEqual(under("D3-APA"), ["entry", "events"]);
  // An override is authored only on an arrow, and names a box of the pattern.
  for (const a of dataset.archetypes)
    for (const p of a.pins.mitigations.filter((x) => x.enforcedAt)) {
      assert.ok(p.at.includes("->"), `${a.id} ${p.mitigation}: on an arrow`);
      assert.ok(a.blocks.some((b) => b.id === p.enforcedAt), `${a.id} ${p.mitigation}: names a box`);
    }
  // The line says which arrow it is on.
  const html = renderToStaticMarkup(<EnableChecklist kind="component" archetype={chat} products={productsForArchetype(chat.id)} tool={null} onPickTool={noop} open="AML.M0029" onOpen={noop} onLight={noop} />);
  assert.match(item(html, 'data-checklist-control="AML.M0029"'), /data-where[^>]*>On the arrow Tool services → Enterprise data</);
});

test("a control placed in two places shows under each, marked also at the other", () => {
  const rows = componentRows(chat);
  const titles = (id: string) => rows.filter((r) => r.controls.some((c) => c.id === id)).map((r) => r.title);
  // Pinned on two arrows, and cited by the identity services.
  assert.deepEqual(titles("D3-APA"), ["Application front end", "Triggers & schedules", "Identity services"]);
  for (const r of rows) {
    for (const c of r.controls) {
      const all = titles(c.id);
      assert.deepEqual(c.alsoAt, all.filter((t) => t !== r.title), `${r.id} ${c.id}`);
    }
  }
  // Each place says what to do there: the front end's pin, and the scheduler's.
  const atEntry = rows.find((r) => r.id === "entry")!.controls.find((c) => c.id === "D3-APA")!;
  const atEvents = rows.find((r) => r.id === "events")!.controls.find((c) => c.id === "D3-APA")!;
  assert.notEqual(atEntry.do, atEvents.do);
  // Rendered: the line carries the mark.
  const html = renderToStaticMarkup(<EnableChecklist kind="component" archetype={chat} products={productsForArchetype(chat.id)} tool={null} onPickTool={noop} open="D3-APA" onOpen={noop} onLight={noop} />);
  const line = item(html, 'id="control-D3-APA"');
  assert.match(line, /data-also[^>]*>also at Triggers &amp; schedules, Identity services</);
  assert.ok(line.includes(esc(atEntry.do)), "the front end's instruction");
  // A control in one place carries no mark.
  const once = renderToStaticMarkup(<EnableChecklist kind="component" archetype={chat} products={productsForArchetype(chat.id)} tool={null} onPickTool={noop} open="cap-agent-tracing" onOpen={noop} onLight={noop} />);
  assert.doesNotMatch(item(once, 'id="control-cap-agent-tracing"'), /data-also/);
});

test("the settings under a control are the ones By control names, for the same platform, stack and framework", () => {
  const products = productsForArchetype(chat.id);
  const framework = products.find((p) => p.kind === "tool" && p.settings.length)!;
  const cases = [
    ...cloudProductsFor(chat.id).map((p) => ({ label: p.id, cloud: p, tool: null as string | null })),
    { label: "onprem + upstream", cloud: stackedAs(chat, onprem, UP).product, tool: null, stack: UP },
    { label: `aws + ${framework.id}`, cloud: cloudProductsFor(chat.id)[0], tool: framework.id },
  ];
  for (const { label, cloud, tool, stack } of cases as { label: string; cloud: (typeof cases)[number]["cloud"]; tool: string | null; stack?: Stack }[]) {
    const chosen = [cloud, ...(tool ? [products.find((p) => p.id === tool)!] : [])];
    for (const id of chat.mitigations) {
      const table = renderToStaticMarkup(<ControlTable groups={controlGroups(chat)} archetype={chat} open={id} onOpen={noop} products={chosen} />);
      const byControl = chosen.flatMap((p) => {
        const at = table.indexOf(`data-native-options="${p.id}"`);
        if (at < 0) return [];
        const block = table.slice(at, table.indexOf("</ul>", at));
        return attrs(block, "data-setting-card").map((s) => `${p.id}:${s}`);
      });
      const html = renderToStaticMarkup(
        <EnableChecklist kind="component" archetype={chat} products={products} tool={tool ?? cloud.id} onPickTool={noop} cloud={cloud} stack={stack} open={id} onOpen={noop} onLight={noop} />,
      );
      const line = item(html, `id="control-${id}"`);
      assert.deepEqual(attrs(line, "data-setting"), byControl, `${label} ${id}`);
      assert.deepEqual(byControl, chosen.flatMap((p) => optionsFor(p, id).map((s) => `${p.id}:${s.id}`)), `${label} ${id}: both are optionsFor`);
      // Each setting's value and place, as the By control view gives them.
      for (const s of chosen.flatMap((p) => optionsFor(p, id))) assert.ok(line.includes(esc(s.where)), `${label} ${id}: where ${s.id} is set`);
      if (!byControl.length) assert.match(line, /data-no-setting[^>]*>No setting on [^<]+: done in your own code or process/, `${label} ${id}: says there is none`);
      // Opened, the line gives the why, each setting's check, the vendor's page and the definition.
      assert.match(line, /data-checklist-details/, `${label} ${id}: open`);
      for (const s of chosen.flatMap((p) => optionsFor(p, id))) {
        assert.ok(line.includes(`data-setting-detail="${s.id}"`), `${label} ${id}: ${s.id} detail`);
        if (s.check) assert.ok(line.includes(esc(s.check.command)), `${label} ${id}: ${s.id} check`);
      }
    }
  }
  // With no platform chosen, a line names no setting and does not pretend there is none.
  const generic = renderToStaticMarkup(<EnableChecklist kind="component" archetype={chat} products={products} tool={null} onPickTool={noop} open={chat.mitigations[0]} onOpen={noop} onLight={noop} />);
  assert.doesNotMatch(generic, /data-setting=|data-no-setting/);
  assert.match(generic, /No platform chosen yet/);
});

test("the third-party coding agents' checklist groups each product's settings by how they are set", () => {
  const products = productsForArchetype(coding.id);
  assert.ok(products.length > 3 && products.every((p) => p.kind === "tool"));
  for (const product of products) {
    const groups = setViaGroups(coding, product);
    const ids = groups.map((g) => g.id);
    const vias = ids.filter((id) => id !== "none");
    assert.deepEqual(vias, SET_VIA_ORDER.filter((v) => vias.includes(v)), `${product.id}: in the order an administrator works through them`);
    // Every setting once, under the first way it lists; the others named.
    assert.deepEqual(groups.flatMap((g) => g.settings.map((s) => s.id)).sort(), product.settings.map((s) => s.id).sort(), `${product.id}: every setting once`);
    for (const g of groups) for (const s of g.settings) assert.equal(s.setVia[0], g.id, `${product.id} ${s.id}`);
    // Then the controls no setting of the product delivers, last.
    const covered = new Set(product.settings.flatMap((s) => controlsDelivered(coding, s)));
    const left = coding.mitigations.filter((id) => !covered.has(id));
    if (left.length) {
      assert.equal(ids.at(-1), "none", `${product.id}: Not a product setting comes last`);
      assert.deepEqual(groups.at(-1)!.controls, left);
      assert.equal(groups.at(-1)!.title, "Not a product setting");
    } else assert.ok(!ids.includes("none"));
    // The page: the product picked, its groups in order, its settings in the export.
    const html = page(coding.id, `tab=enable&tool=${product.id}`);
    const pills = html.slice(html.indexOf('data-checklist="setVia"'));
    const pill = pills.slice(pills.indexOf('role="tab" aria-selected="true"'), pills.indexOf("</button>", pills.indexOf('role="tab" aria-selected="true"')));
    assert.ok(pill.includes(esc(product.tool.name)), `${product.id}: its pill is picked`);
    assert.deepEqual(attrs(html, "data-checklist-row"), ids, `${product.id}: rows`);
    const md = viaMarkdown(coding, groups, new Set(), { context: product.name, done: 0, total: 0, covered: 0, controls: 0 });
    for (const g of groups) assert.ok(md.includes(`## ${g.title}`), `${product.id}: ${g.title} exported`);
    for (const s of product.settings) assert.ok(md.includes(s.name.replace(/\s+/g, " ").trim()), `${product.id}: ${s.id} exported`);
  }
  // A setting set several ways names the others, and its line names the controls it delivers.
  const claude = products.find((p) => p.id === "toolClaudeCode")!;
  const multi = claude.settings.find((s) => s.setVia.length > 1 && controlsDelivered(coding, s).length)!;
  const first = controlsDelivered(coding, multi)[0];
  const html = renderToStaticMarkup(<EnableChecklist kind="setVia" archetype={coding} products={products} tool={claude.id} onPickTool={noop} open={first} onOpen={noop} onLight={noop} />);
  assert.match(html, /data-checklist-row="mdm"/, "Claude Code is set mostly by MDM");
  const open = html.slice(html.indexOf(`data-checklist-row="${multi.setVia[0]}"`));
  assert.match(open, /data-also-via="/, "the other ways are named");
  // With nothing picked the first product is shown, as By control shows it.
  assert.match(page(coding.id, "tab=enable"), new RegExp(`data-build-line[^>]*><span[^>]*>${esc(products[0].name)}<`));
});

test("coverage counts every pinned control, and the tally counts the ticks", () => {
  const check = (label: string, cov: { covered: number; total: number }, total: number) => {
    assert.equal(cov.total, total, `${label}: out of every pinned control`);
    assert.equal(cov.covered, total, `${label}: every pinned control is listed`);
  };
  check("generic", componentCoverage(chat, componentRows(chat)), chat.mitigations.length);
  for (const p of cloudProductsFor(chat.id)) {
    check(p.id, componentCoverage(chat, componentRows(chat, p)), chat.mitigations.length);
    for (const pack of packsFor(p).platform) {
      const stack = { pack: pack.id, addons: [] };
      check(`${p.id} ${pack.id}`, componentCoverage(chat, componentRows(chat, stackedAs(chat, p, stack).product, stack)), chat.mitigations.length);
    }
  }
  for (const product of productsForArchetype(coding.id)) {
    const cov = viaCoverage(coding, setViaGroups(coding, product));
    check(product.id, cov, coding.mitigations.length);
    assert.equal(cov.bySetting, coding.mitigations.filter((id) => optionsFor(product, id).length).length, `${product.id}: by a setting`);
  }
  const html = page(chat.id, "tab=enable&cloud=aws");
  assert.match(html, new RegExp(`data-done="0/${chat.mitigations.length}"`), "nothing ticked yet");
  assert.match(html, new RegExp(`data-coverage="${chat.mitigations.length}/${chat.mitigations.length}"`), "covers every control");
  assert.match(html, /data-export[\s\S]*data-reset/, "export and reset");
  const via = page(coding.id, "tab=enable");
  assert.match(via, new RegExp(`data-coverage="${coding.mitigations.length}/${coding.mitigations.length}"`));
});

test("ticks are kept by pattern, platform and item, and the page works without the browser's storage", () => {
  // Under node there is no localStorage: a write is kept for the session instead.
  const key = `test:${Date.now()}`;
  assert.equal(readTicks(key), null);
  writeTicks(key, [controlItem("D3-APA"), settingItem("x")]);
  assert.deepEqual([...parseTicks(readTicks(key))], ["c:D3-APA", "s:x"]);
  writeTicks(key, []);
  assert.equal(parseTicks(readTicks(key)).size, 0);
  assert.equal(parseTicks("not json").size, 0);
  // The export marks ticked controls and gives every row, control and setting.
  const aws = cloudProductsFor(chat.id)[0];
  const rows = componentRows(chat, aws);
  const md = componentMarkdown(chat, rows, [aws], new Set([controlItem("D3-APA")]), { context: "AWS", done: 1, total: chat.mitigations.length, covered: 23, controls: 23 });
  assert.match(md, /^# Chat agent with tools: enable checklist/);
  assert.match(md, /## Along the request path[\s\S]*## Shared services[\s\S]*## Process, not a setting/);
  for (const r of rows.filter((x) => x.group !== "process")) assert.ok(md.includes(`### ${r.title}`), r.title);
  assert.match(md, /- \[x\] 4\. Access Policy Administration/);
  assert.match(md, /- \[ \] 3\. Human In-the-Loop/);
  for (const id of chat.mitigations) for (const s of optionsFor(aws, id)) assert.ok(md.includes(`**${s.name.replace(/\s+/g, " ").trim()}**`), `${id}: ${s.id}`);
  for (const id of chat.mitigations) assert.ok(md.includes(controlName(id)), id);
});
