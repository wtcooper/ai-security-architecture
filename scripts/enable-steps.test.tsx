/**
 * Enable in three steps, by component, in three variants for the owner to compare (Variant 1 ·
 * choice lines, Variant 2 · stack cards, Variant 3 · choose in place), beside "By control", on
 * three patterns only: the hosted chat agent, the third-party coding agents and the enterprise AI
 * chat. One model and one control line under all three: (1) choose, (2) the components in
 * data-flow order, (3) one expander per shared service, then Processes; each control its chip,
 * name, risks and the rows that deliver it. The variants differ only in step 1 (and in Variant 3,
 * the components' headers), and every choice is the state the address carries.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { PathnameContext, SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";

import { PatternPage } from "../src/components/patterns/PatternPage";
import { EnablePanel } from "../src/components/enable/EnablePanel";
import { EnableSteps } from "../src/components/enable/EnableSteps";
import { FillMenu } from "../src/components/enable/ChooseQuiet";
import { ControlLine, shortPath, type EnableLight, type Lighter } from "../src/components/enable/ControlLine";
import {
  CONTROL_POINTS,
  LAYOUT_PATTERNS,
  LAYOUTS,
  PROCESSES,
  PROCESS_CONTROLS,
  boughtBoxes,
  componentChoices,
  componentModel,
  coverageLine,
  enforcedAt,
  fillFor,
  flowOrder,
  hostingChoices,
  layoutFrom,
  offersLayouts,
  recommendedRows,
  risksHere,
  stackChoices,
  type EnableLayout,
  type Section,
} from "../src/components/enable/component-model";
import { cloudProductsFor, hostedAs, optionsFor, packsFor, stackedAs, NO_STACK, type CloudProduct, type Stack } from "../src/components/cloud/model";
import { dataset, productsForArchetype, riskTitle, type Product } from "../src/lib/data";
import type { Archetype } from "../src/lib/types";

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
/** Every control line in some markup, each as its own markup. */
const linesIn = (html: string) => [...html.matchAll(/data-control-line="/g)].map((m) => element(html.slice(html.lastIndexOf("<li", m.index)), "data-control-line=", "li"));
const text = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

const chat = dataset.archetypes.find((a) => a.id === "archChatAgent")!;
const coding = dataset.archetypes.find((a) => a.id === "archCodingAgentThirdParty")!;
const saas = dataset.archetypes.find((a) => a.id === "archEnterpriseAiChat")!;
const THREE = [chat, coding, saas];
const aws = cloudProductsFor(chat.id).find((p) => p.id === "cloudAws")!;
const onprem = cloudProductsFor(chat.id).find((p) => p.cloud.selfManaged)!;
const UP: Stack = { pack: "upstreamOpenSource", addons: [] };
const VARIANTS = ["1", "2", "3"] as const;
type Variant = (typeof VARIANTS)[number];

/** The platform as a page hands it to Enable: hosted on the option chosen, narrowed to the stack. */
const asShown = (p: CloudProduct, stack: Stack = NO_STACK, host: string | null = null) => stackedAs(chat, hostedAs(p, host), stack).product;

/** Enable as a page renders it for one choice: the platform (hosted) or the product (bought). */
function steps(arch: Archetype, variant: Variant, opts: { cloud?: CloudProduct | null; tool?: string | null; stack?: Stack; host?: string | null; open?: string | null; section?: string } = {}) {
  return renderToStaticMarkup(
    <EnableSteps
      variant={variant}
      archetype={arch}
      products={productsForArchetype(arch.id)}
      tool={opts.tool ?? opts.cloud?.id ?? null}
      onPickTool={noop}
      cloud={opts.cloud ?? null}
      host={opts.host ?? null}
      stack={opts.stack ?? NO_STACK}
      open={opts.open ?? null}
      onOpen={noop}
      onLight={noop}
      section={opts.section}
    />,
  );
}

/** One step's body, as rendered. */
const stepBody = (html: string, step: "choose" | "components" | "enterprise") => element(html, `data-step-body="${step}"`, "div");

/** The model a page renders for the same choice, as EnableSteps builds it. */
function modelFor(arch: Archetype, opts: { cloud?: CloudProduct | null; tool?: string | null; stack?: Stack }): Section[] {
  const products = productsForArchetype(arch.id);
  if (products.some((p) => p.kind === "cloud")) {
    const platform = opts.cloud ?? null;
    const framework = products.find((p) => p.kind === "tool" && p.id === opts.tool) ?? null;
    const stack = opts.stack ?? NO_STACK;
    const sources = [platform ? { ...platform, settings: recommendedRows(arch, platform, stack) } : null, framework].filter((p): p is Product => Boolean(p));
    return componentModel(arch, sources, (id) => (platform ? fillFor(arch, platform, id, stack) : undefined));
  }
  const product = products.find((p) => p.id === opts.tool) ?? products[0];
  const boxes = new Set(boughtBoxes(arch, product));
  return componentModel(arch, [product], () => undefined, (id) => boxes.has(id));
}

/** Every choice of platform or product the three patterns offer, with a stack on-premises. */
const CASES: { arch: Archetype; label: string; cloud?: CloudProduct; tool?: string; stack?: Stack }[] = [
  { arch: chat, label: "no platform" },
  ...cloudProductsFor(chat.id).map((p) => ({ arch: chat, label: p.id, cloud: p })),
  { arch: chat, label: "onprem + upstream", cloud: asShown(onprem, UP), stack: UP },
  { arch: chat, label: "aws + a framework", cloud: aws, tool: productsForArchetype(chat.id).find((p) => p.kind === "tool" && p.settings.length)!.id },
  ...[coding, saas].flatMap((arch) => productsForArchetype(arch.id).map((p) => ({ arch, label: p.id, tool: p.id }))),
];

/** What a line lists: its control, the risks by id, and each row by product and setting. */
const contentOf = (line: string) => ({ control: attrs(line, "data-control-line")[0], risks: attrs(line, "data-risk-chip"), rows: attrs(line, "data-setting-line") });

/** One section's lines as a variant shows them, the section opened. */
function sectionLines(arch: Archetype, variant: Variant, c: (typeof CASES)[number], section: string) {
  const html = steps(arch, variant, { ...c, section });
  assert.ok(html.includes(`data-section-lines="${section}"`), `${arch.id} ${c.label} ${variant}: ${section} is shown`);
  return linesIn(element(html, `data-section-lines="${section}"`, "ul"));
}

/** The shared services of a pattern that carry a control placed there, in the pattern's order. */
const servicesOf = (arch: Archetype) =>
  arch.blocks.filter((b) => b.kind === "governance" && arch.pins.mitigations.some((p) => !PROCESS_CONTROLS.has(p.mitigation) && enforcedAt(p) === b.id)).map((b) => b.id);

// --- The selector ------------------------------------------------------------------------

test("the selector shows only on the three patterns, Variant 1 by default, and By control is today's tab unchanged", () => {
  assert.deepEqual([...LAYOUT_PATTERNS], ["archChatAgent", "archCodingAgentThirdParty", "archEnterpriseAiChat"]);
  assert.deepEqual(THREE.map((a) => a.slug), ["cloud-chat-agent", "endpoint-coding-agent-third-party", "saas-enterprise-ai-chat"]);
  assert.deepEqual(LAYOUTS.map((l) => l.label), ["Variant 1", "Variant 2", "Variant 3", "By control"]);
  for (const arch of dataset.archetypes) {
    const html = page(arch.id, "tab=enable");
    if (offersLayouts(arch.id)) {
      assert.match(html, /data-layout-selector/, `${arch.id}: the selector leads Enable`);
      assert.deepEqual(attrs(html, "data-layout"), ["1", "2", "3", "controls"], `${arch.id}: Variant 1 · 2 · 3 · By control`);
      assert.match(html, /aria-pressed="true"[^>]*data-layout="1"/, `${arch.id}: Variant 1 is pressed`);
      assert.match(html, /data-enable-steps="1"/, `${arch.id}: Variant 1 is shown`);
      assert.ok(html.indexOf("data-layout-selector") < html.indexOf("data-enable-steps"), `${arch.id}: the selector is at the top`);
      assert.doesNotMatch(html, /id="controls"|data-control-table/, `${arch.id}: By control waits behind the selector`);
      for (const l of ["2", "3"] as const) assert.match(page(arch.id, `tab=enable&layout=${l}`), new RegExp(`aria-pressed="true"[^>]*data-layout="${l}"[\\s\\S]*data-enable-steps="${l}"`), `${arch.id}: layout=${l}`);
      assert.equal(page(arch.id, "tab=enable&layout=1"), html, `${arch.id}: layout=1 is the default`);
      // The retired layouts A, B and C land on Variant 1.
      for (const old of ["a", "b", "c", "A"]) assert.equal(page(arch.id, `tab=enable&layout=${old}`), html, `${arch.id}: layout=${old} lands on Variant 1`);
      // By control is EnablePanel, as every other pattern shows it; an old ?view=controls lands there too.
      const byControl = page(arch.id, "tab=enable&layout=controls");
      const panel = renderToStaticMarkup(<EnablePanel archetype={arch} open={null} onOpen={noop} onShowDrawing={noop} tool={null} onPickTool={noop} cloud={null} />);
      assert.ok(byControl.includes(panel), `${arch.id}: By control is EnablePanel, unchanged`);
      assert.doesNotMatch(byControl, /data-enable-steps/, `${arch.id}: no steps by component`);
      assert.equal(page(arch.id, "tab=enable&view=controls"), byControl, `${arch.id}: view=controls is an alias of layout=controls`);
      assert.equal(page(arch.id, "tab=enable&view=checklist"), html, `${arch.id}: the checklist's own link lands on Variant 1`);
    } else {
      assert.doesNotMatch(html, /data-layout-selector|data-enable-steps/, `${arch.id}: no selector`);
      assert.match(html, /id="controls"/, `${arch.id}: Enable as it was`);
      for (const q of ["layout=1", "layout=3", "layout=a", "view=controls", "view=checklist"]) assert.equal(page(arch.id, `tab=enable&${q}`), html, `${arch.id}: ${q} changes nothing`);
    }
  }
  assert.equal(layoutFrom(chat.id, null), "1");
  assert.equal(layoutFrom(chat.id, "a"), "1");
  assert.equal(layoutFrom(chat.id, "B"), "1");
  assert.equal(layoutFrom(chat.id, "c", "controls"), "1", "layout= wins over the older view=");
  assert.equal(layoutFrom(chat.id, "3"), "3");
  assert.equal(layoutFrom(chat.id, "nonsense"), "1");
  assert.equal(layoutFrom(chat.id, null, "controls"), "controls");
  assert.equal(layoutFrom("archSoftwareFactory", "2"), "controls");
});

// --- The steps -----------------------------------------------------------------------------------

test("three numbered steps in order, styled as By control's steps: choose, the components, the enterprise controls", () => {
  const panel = renderToStaticMarkup(<EnablePanel archetype={chat} open={null} onOpen={noop} onShowDrawing={noop} tool={null} onPickTool={noop} cloud={null} />);
  const stepClass = (html: string, id: string) => {
    const section = element(html, `id="${id}"`, "section");
    return { section: section.match(/^<section[^>]*class="([^"]*)"/)![1], button: section.match(/<button[^>]*class="([^"]*)"/)![1], circle: section.match(/<span class="(display flex h-7[^"]*)"/)![1] };
  };
  const old = stepClass(panel, "controls");
  for (const arch of THREE) {
    for (const v of VARIANTS) {
      const html = page(arch.id, `tab=enable&layout=${v}${arch === chat ? "&cloud=aws" : ""}`);
      const ids = [...html.matchAll(/<section id="([^"]+)"/g)].map((m) => m[1]);
      assert.deepEqual(ids, ["enable-choose", "enable-components", "enable-enterprise"], `${arch.id} ${v}: three steps, in order`);
      const numbers = ids.map((id) => text(element(html, `id="${id}"`, "section").match(/<span class="display flex h-7[^"]*">(\d)<\/span>/)![0]));
      assert.deepEqual(numbers, ["1", "2", "3"], `${arch.id} ${v}: numbered 1, 2, 3`);
      const titles = ids.map((id) => text(element(html, `id="${id}"`, "section").match(/<span class="display flex flex-wrap[^"]*">([\s\S]*?)<span class="text-\[12px\]/)![1]));
      assert.deepEqual(titles, ["Choose what you’re enabling", "Add and configure the components", "Set the enterprise controls"], `${arch.id} ${v}: the titles`);
      for (const id of ids) assert.deepEqual(stepClass(html, id), old, `${arch.id} ${v}: ${id} is styled as By control's steps`);
      // Every step open, the first component in step 2 open, the shared services folded.
      assert.match(html, /aria-expanded="true" aria-controls="enable-choose-body"/);
      assert.match(html, /aria-expanded="true" aria-controls="enable-components-body"/);
      assert.match(html, /aria-expanded="true" aria-controls="enable-enterprise-body"/);
      const sections = modelFor(arch, { cloud: arch === chat ? asShown(aws) : null });
      assert.deepEqual(attrs(html, "data-section-lines"), [sections[0].id], `${arch.id} ${v}: the first component open, nothing else`);
    }
  }
});

test("components follow the data flow; then one expander per shared service that carries a control, then Processes", () => {
  const ids = (arch: Archetype) => componentModel(arch).map((s) => s.id);
  assert.deepEqual(ids(chat), ["entry", "events", "agent", "localTools", "memory", "gateway", "orgData", "registry", "govSupplyChain", "govObservability", PROCESSES]);
  assert.deepEqual(ids(coding), ["harness", "vendorService", "toolPlane", "aiGateway", "memory", "registry", "govObservability", PROCESSES]);
  assert.deepEqual(ids(saas), ["browser", "vendor", "vendorTools", "aiGateway", "orgData", "govSupplyChain", "govObservability", PROCESSES]);
  for (const arch of THREE) {
    const sections = componentModel(arch);
    const order = flowOrder(arch);
    const components = sections.filter((s) => s.kind === "component").map((s) => s.id);
    assert.deepEqual(components, [...components].sort((a, b) => order.indexOf(a) - order.indexOf(b)), `${arch.id}: in flow order`);
    for (const id of components) assert.notEqual(arch.blocks.find((b) => b.id === id)?.kind, "governance", `${arch.id}: ${id} is a component`);
    // Step 3: the governance boxes with a control placed there, in the pattern's order, then Processes.
    const enterprise = sections.filter((s) => s.kind !== "component");
    assert.deepEqual(enterprise.map((s) => s.id), [...servicesOf(arch), PROCESSES], `${arch.id}: one per shared service, then Processes`);
    for (const s of enterprise.filter((x) => x.kind === "service")) {
      assert.equal(s.title, arch.blocks.find((b) => b.id === s.id)!.title);
      const placed = [...new Set(arch.pins.mitigations.filter((p) => enforcedAt(p) === s.id && !PROCESS_CONTROLS.has(p.mitigation)).map((p) => p.mitigation))];
      assert.deepEqual(s.controls.map((c) => c.id).sort(), placed.sort(), `${arch.id} ${s.id}: only the controls placed there`);
    }
    const processes = sections.at(-1)!;
    assert.equal(processes.title, "Processes");
    assert.deepEqual(processes.controls.map((c) => c.id).sort(), arch.mitigations.filter((id) => PROCESS_CONTROLS.has(id)).sort(), `${arch.id}: every process control, and nothing else`);
    // Every pinned control is listed, each once per place.
    assert.deepEqual([...new Set(sections.flatMap((s) => s.controls.map((c) => c.id)))].sort(), [...arch.mitigations].sort(), `${arch.id}: every pinned control, and nothing else`);
    for (const s of sections) {
      assert.deepEqual(s.controls.map((c) => c.n), [...s.controls.map((c) => c.n)].sort((a, b) => a - b), `${arch.id} ${s.id}: chip order`);
      assert.equal(new Set(s.controls.map((c) => c.id)).size, s.controls.length, `${arch.id} ${s.id}: each control once`);
    }
  }
  assert.equal(coverageLine(componentModel(chat).filter((s) => s.kind === "component")), "19 controls across 8 components");
  assert.equal(coverageLine(componentModel(chat).filter((s) => s.kind !== "component")), "4 controls across 2 shared services and Processes");
});

test("step 3 renders one expander per shared service, plus Processes, in every variant", () => {
  for (const arch of THREE) {
    for (const v of VARIANTS) {
      const html = steps(arch, v, arch === chat ? { cloud: asShown(aws) } : {});
      const enterprise = stepBody(html, "enterprise");
      assert.deepEqual(attrs(enterprise, "data-enable-section"), [...servicesOf(arch), PROCESSES], `${arch.id} ${v}: the shared services, then Processes`);
      assert.deepEqual(attrs(enterprise, "data-section-kind"), [...servicesOf(arch).map(() => "service"), "processes"]);
      const titles = [...enterprise.matchAll(/data-section-title="true">([^<]*)</g)].map((m) => m[1]);
      assert.deepEqual(titles, [...servicesOf(arch).map((id) => esc(arch.blocks.find((b) => b.id === id)!.title)), "Processes"]);
      assert.doesNotMatch(html, /Organisation-wide/, `${arch.id} ${v}: no single Organisation-wide box`);
      // Step 2 holds only components.
      assert.deepEqual([...new Set(attrs(stepBody(html, "components"), "data-section-kind"))], ["component"]);
    }
  }
});

// --- Where a control is put in place ------------------------------------------------------------

test("arrow pins sit under the box enforcedAt names, else the destination when it is a control point, else the source", () => {
  assert.equal(enforcedAt({ at: "memory" }), "memory");
  assert.equal(enforcedAt({ at: "agent->gateway" }), "gateway");
  assert.equal(enforcedAt({ at: "user->entry" }), "entry");
  assert.equal(enforcedAt({ at: "harness->aiGateway" }), "aiGateway");
  assert.equal(enforcedAt({ at: "sources->registry" }), "registry");
  assert.equal(enforcedAt({ at: "gateway->internalTools" }), "gateway");
  assert.equal(enforcedAt({ at: "browser->vendor" }), "browser");
  assert.equal(enforcedAt({ at: "internalTools->orgData", enforcedAt: "orgData" }), "orgData");
  assert.deepEqual([...CONTROL_POINTS].sort(), ["aiGateway", "entry", "gateway", "registry"]);
  for (const arch of THREE) {
    const sections = componentModel(arch);
    const under = (id: string) => sections.filter((s) => s.controls.some((c) => c.id === id)).map((s) => s.id);
    for (const pin of arch.pins.mitigations) {
      const box = enforcedAt(pin);
      const expected = PROCESS_CONTROLS.has(pin.mitigation) ? PROCESSES : box;
      if (pin.at.includes("->") && !pin.enforcedAt) {
        const [from, to] = pin.at.split("->");
        assert.equal(box, CONTROL_POINTS.has(to) ? to : from, `${arch.id} ${pin.mitigation} @ ${pin.at}: the rule`);
      }
      assert.ok(under(pin.mitigation).includes(expected), `${arch.id} ${pin.mitigation} @ ${pin.at} is under ${expected}`);
    }
  }
  const under = (arch: Archetype, id: string) => componentModel(arch).filter((s) => s.controls.some((c) => c.id === id)).map((s) => s.id);
  assert.deepEqual(under(chat, "AML.M0029"), ["agent"]);
  assert.deepEqual(under(chat, "cap-data-access-governance"), ["orgData"]);
  assert.deepEqual(under(chat, "D3-APA"), ["entry", "events"]);
  assert.deepEqual(under(chat, "cap-sensitive-data-redaction"), ["localTools"], "the source, where the destination is not a control point");
  assert.deepEqual(under(chat, "cap-agent-tracing"), ["govObservability"]);
  assert.deepEqual(under(chat, "cap-staged-rollout-gate"), [PROCESSES], "a process pinned on a shared service is a process");
  assert.deepEqual(under(coding, "cap-ai-vendor-assessment"), [PROCESSES]);
  // An enforcedAt the data adds moves the control, whatever the rule says.
  const pin = chat.pins.mitigations.find((p) => p.mitigation === "cap-sensitive-data-redaction")!;
  const moved: Archetype = { ...chat, pins: { ...chat.pins, mitigations: chat.pins.mitigations.map((p) => (p === pin ? { ...p, enforcedAt: "memory" } : p)) } };
  assert.deepEqual(under(moved, "cap-sensitive-data-redaction"), ["memory"]);
  // A control the data places on a shared service gets that service's expander.
  const onIdentity: Archetype = { ...chat, pins: { ...chat.pins, mitigations: chat.pins.mitigations.map((p) => (p === pin ? { ...p, enforcedAt: "govIdentity" } : p)) } };
  const ids = componentModel(onIdentity).map((s) => s.id);
  assert.deepEqual(ids.slice(ids.indexOf("govIdentity")), ["govIdentity", "govSupplyChain", "govObservability", PROCESSES]);
});

test("risks under a control are its risks this pattern pins, by name", () => {
  for (const arch of THREE) for (const s of componentModel(arch)) for (const c of s.controls) assert.deepEqual(c.risks, risksHere(arch, c.id));
  const html = steps(chat, "1", { cloud: asShown(aws), section: "gateway" });
  const line = element(html, 'data-control-line="AML.M0028"', "li");
  for (const r of risksHere(chat, "AML.M0028")) assert.match(line, new RegExp(`data-risk-chip="${r}"[^>]*>${re(riskTitle(r))}<`), `named: ${r}`);
  assert.doesNotMatch(html, /data-risk-chip="[^"]+"[^>]*>R\d\d</);
});

// --- The same control line everywhere -------------------------------------------------------------

test("every variant lists the same controls, settings and risks for the same choice", () => {
  for (const c of CASES) {
    for (const s of modelFor(c.arch, c)) {
      const [a, b, cc] = VARIANTS.map((v) => sectionLines(c.arch, v, c, s.id).map(contentOf));
      assert.deepEqual(
        a,
        s.controls.map((x) => ({ control: x.id, risks: x.risks, rows: x.settings.map((r) => `${r.product.id}:${r.setting.id}`) })),
        `${c.arch.id} ${c.label} ${s.id}: Variant 1 lists the model`,
      );
      assert.deepEqual(b, a, `${c.arch.id} ${c.label} ${s.id}: Variant 2 lists what Variant 1 does`);
      assert.deepEqual(cc, a, `${c.arch.id} ${c.label} ${s.id}: Variant 3 lists what Variant 1 does`);
    }
  }
});

test("the control line and the expander are identical in steps 2 and 3: chip, name, risks, then rows", () => {
  const MARKERS = ["data-control-line", "data-line-head", "data-line-chip", "data-control-name", "data-line-risks", "data-line-settings"];
  const shape = (line: string) => ({
    li: line.match(/^<li[^>]*class="([^"]*)"/)![1],
    head: element(line, "data-line-head", "p").match(/^<p class="([^"]*)"/)![1],
    risks: element(line, "data-line-risks", "p").match(/^<p class="([^"]*)"/)![1],
    rows: element(line, "data-line-settings", "ul").match(/^<ul class="([^"]*)"/)![1],
  });
  for (const c of CASES.filter((x) => ["cloudAws", "onprem + upstream", "toolClaudeCode", "toolClaudeWeb"].includes(x.label))) {
    for (const v of VARIANTS) {
      const sections = modelFor(c.arch, c);
      const lines = sections.flatMap((s) => sectionLines(c.arch, v, c, s.id).map((line) => ({ s, line })));
      assert.ok(lines.some((x) => x.s.kind === "component") && lines.some((x) => x.s.kind === "service") && lines.some((x) => x.s.kind === "processes"), `${c.label} ${v}: lines in both steps`);
      const first = shape(lines[0].line);
      for (const { s, line } of lines) {
        const order = MARKERS.map((m) => line.indexOf(m));
        assert.ok(order.every((i) => i >= 0), `${c.label} ${v} ${s.id}: every part`);
        assert.deepEqual(order, [...order].sort((a, b) => a - b), `${c.label} ${v} ${s.id}: chip, name, risks, rows, in that order`);
        assert.deepEqual(shape(line), first, `${c.label} ${v} ${s.id} (${s.kind}): the same line as in step 2`);
        assert.match(line, /title="[^"]+" data-control-name/, `${c.label} ${v} ${s.id}: the why on the name`);
        assert.doesNotMatch(line, /data-setting-default|aria-expanded|<details|type="checkbox"/, `${c.label} ${v} ${s.id}: nothing inline, nothing folded`);
      }
      // The expander's header and its list are the same markup in both steps.
      const head = (sectionId: string) => {
        const html = steps(c.arch, v, { ...c, section: sectionId });
        const li = element(html, `data-enable-section="${sectionId}"`, "li");
        return { head: li.match(/<div class="([^"]*)"[^>]*data-section-head/)![1], title: li.match(/<button[^>]*class="([^"]*)"[^>]*data-section-title/)![1], lines: li.match(/<ul class="([^"]*)" data-section-lines/)![1] };
      };
      const component = head(sections.find((s) => s.kind === "component")!.id);
      for (const s of sections.filter((x) => x.kind !== "component")) assert.deepEqual(head(s.id), component, `${c.label} ${v} ${s.id}: the same expander as a component's`);
    }
  }
  // A setting: name → value, the path muted beside it, the default in its tooltip, and the vendor's page.
  const s = aws.settings.find((x) => x.default && x.mitigations.includes("AML.M0028"))!;
  const line = element(steps(chat, "1", { cloud: asShown(aws), section: "gateway" }), `data-setting-line="${aws.id}:${s.id}"`, "li");
  assert.match(line, new RegExp(`data-setting-name="true">${re(s.name)}</span>`));
  assert.match(line, /→/);
  assert.match(line, new RegExp(`href="${re(s.url)}"`));
  assert.ok(element(line, "data-setting-where", "a").includes(esc(`Default: ${s.default}`)), "the default is in the tooltip");
  assert.ok(!text(line).includes(`Default: ${s.default}`), "and not inline");
  assert.equal(shortPath("AgentCore Gateway › (gateway) › Inbound Auth; SCP on bedrock-agentcore:GatewayAuthorizerType"), "AgentCore Gateway › Inbound Auth");
  assert.equal(shortPath("Runtime › Permissions (an aside left open"), "Runtime › Permissions");
});

test("the settings under a control are the chosen product's rows for it, listed once", () => {
  for (const c of CASES) {
    const sections = modelFor(c.arch, c);
    const products = productsForArchetype(c.arch.id);
    const bought = !products.some((p) => p.kind === "cloud");
    const sources: Product[] = bought
      ? [products.find((p) => p.id === c.tool)!]
      : [c.cloud ? { ...c.cloud, settings: recommendedRows(c.arch, c.cloud, c.stack ?? NO_STACK) } : null, products.find((p) => p.kind === "tool" && p.id === c.tool) ?? null].filter((p): p is Product => Boolean(p));
    const plays = bought ? new Set(boughtBoxes(c.arch, sources[0])) : new Set<string>();
    for (const id of c.arch.mitigations) {
      const expected = sources.flatMap((p) => optionsFor(p, id).map((x) => `${p.id}:${x.id}`));
      const at = sections.filter((s) => s.controls.some((x) => x.id === id && x.settings.length)).map((s) => s.id);
      const rows = sections.flatMap((s) => s.controls.filter((x) => x.id === id).flatMap((x) => x.settings.map((r) => `${r.product.id}:${r.setting.id}`)));
      assert.deepEqual(rows, expected, `${c.arch.id} ${c.label} ${id}: the product's rows, listed once`);
      if (!expected.length) continue;
      const listed = sections.filter((s) => s.controls.some((x) => x.id === id)).map((s) => s.id);
      const home = listed.find((x) => plays.has(x)) ?? listed[0];
      assert.deepEqual(at, [home], `${c.arch.id} ${c.label} ${id}: under ${home}`);
    }
  }
  // With no platform chosen, no row: each line says how, from the pin.
  for (const s of modelFor(chat, {})) for (const c of s.controls) assert.equal(c.settings.length, 0);
  assert.match(steps(chat, "1"), /data-practice="pin"/);
});

test("a practice row shows How: and never a value, and hovering a part lights the drawing", () => {
  const target = aws.settings.find((s) => s.mitigations.includes("AML.M0029") && !/set to/i.test(s.recommended))!;
  const marked: CloudProduct = { ...aws, settings: aws.settings.map((s) => (s === target ? { ...s, practice: true } : s)) };
  for (const v of VARIANTS) {
    const html = steps(chat, v, { cloud: marked, open: "AML.M0029" });
    const row = element(html, `data-setting-line="${aws.id}:${target.id}"`, "li");
    assert.match(row, /data-practice/, `${v}: a practice`);
    assert.match(text(row), /^How: /, `${v}: How:`);
    assert.doesNotMatch(row, /data-setting-value|→/, `${v}: no value to set`);
    assert.doesNotMatch(html, />Set to</i, `${v}: "Set to" nowhere`);
  }
  const lit: EnableLight[] = [];
  const light: Lighter = (x) => {
    if (x) lit.push(x);
    return { onMouseEnter: noop, onMouseLeave: noop, onFocus: noop, onBlur: noop };
  };
  const control = componentModel(chat, [aws]).find((s) => s.id === "gateway")!.controls.find((c) => c.id === "AML.M0028")!;
  renderToStaticMarkup(<ul><ControlLine control={control} onPick={noop} light={light} /></ul>);
  assert.deepEqual(lit[0], { boxes: [], controls: ["AML.M0028"], hover: true });
  assert.deepEqual(lit.slice(1).map((x) => x.risk), control.risks);
});

// --- Step 1, quiet ------------------------------------------------------------------------------------

test("step 1 is quiet in every variant: no tables, comparisons, pack or framework cards; reasons in tooltips", () => {
  const LOUD = /<table|<details|data-hosting-comparison|data-pack-comparison|data-role-options|data-framework=|data-pack=|data-hosting-option=|data-choose-build/;
  for (const arch of THREE) {
    const choices = arch === chat ? [...cloudProductsFor(chat.id).map((p) => asShown(p)), asShown(onprem, UP), null] : [null];
    for (const cloud of choices) {
      for (const v of VARIANTS) {
        const html = steps(arch, v, { cloud, stack: cloud === choices[choices.length - 2] ? UP : NO_STACK });
        const choose = stepBody(html, "choose");
        assert.doesNotMatch(choose, LOUD, `${arch.id} ${cloud?.id ?? "-"} ${v}: nothing comparative in step 1`);
        assert.doesNotMatch(html, /<table/, `${arch.id} ${cloud?.id ?? "-"} ${v}: no table anywhere by default`);
      }
    }
  }
  const pills = (html: string) => attrs(element(html, 'role="tablist"', "div"), "aria-selected").length;
  // Bought: the product pills, and nothing else to choose.
  for (const arch of [coding, saas])
    for (const v of VARIANTS) {
      const choose = stepBody(steps(arch, v), "choose");
      assert.equal(pills(choose), productsForArchetype(arch.id).length, `${arch.id} ${v}: the product pills`);
      assert.doesNotMatch(choose, /data-choice-line|data-stack-card|data-stack-line|data-all-options/, `${arch.id} ${v}: no recommendation on a bought pattern`);
    }
  // Variant 1: one line per choice the pattern has, the recommended in bold with its why, the alternatives chips by name.
  const v1 = stepBody(steps(chat, "1", { cloud: asShown(aws) }), "choose");
  assert.deepEqual(attrs(v1, "data-choice-line"), ["platform", "hosting", "stack", "framework"]);
  const stacks = stackChoices(chat, aws, NO_STACK);
  assert.match(v1, new RegExp(`aria-pressed="true" title="Recommended · [^"]*" class="[^"]*font-bold[^"]*" data-choice-recommended="recommended">${re(stacks.recommended.name)}<`));
  for (const c of [...stacks.packs, ...stacks.addons]) assert.match(v1, new RegExp(`data-choice-alternative="${c.id}"><span[^>]*data-kind-dot="${c.kind}"></span><span[^>]*>${c.addon ? "\\+ " : ""}${re(c.name)}</span>`), `a chip: ${c.id}`);
  for (const h of hostingChoices(aws, null)) assert.match(v1, new RegExp(h.kind === "managed" ? `data-choice-managed="${h.id}"` : h.recommended ? `data-choice-recommended="${h.id}">${re(h.short)}<` : `data-choice-alternative="${h.id}"`), `hosting: ${h.id}`);
  assert.equal(attrs(v1, "data-choice-alternative").length + attrs(v1, "data-choice-recommended").length + attrs(v1, "data-choice-managed").length, hostingChoices(aws, null).length + 1 + stacks.packs.length + stacks.addons.length + productsForArchetype(chat.id).filter((p) => p.kind === "tool").length);
  assert.doesNotMatch(text(v1), /When the organisation|AWS guidance/, "no reasons inline");
  // On Google Cloud, its guides' framework is the recommended one.
  const gcp = cloudProductsFor(chat.id).find((p) => p.id === "cloudGcp")!;
  assert.match(stepBody(steps(chat, "1", { cloud: asShown(gcp) }), "choose"), /data-choice-recommended="toolGoogleAdk"/);
  // Variant 2: the platform pills, at most three cards (the recommended marked), and one link to every option, folded.
  for (const p of cloudProductsFor(chat.id)) {
    const v2 = stepBody(steps(chat, "2", { cloud: asShown(p) }), "choose");
    const cards = attrs(v2, "data-stack-card");
    assert.ok(cards.length >= 2 && cards.length <= 3, `${p.id}: two or three cards`);
    assert.equal(cards[0], "recommended");
    assert.match(element(v2, 'data-stack-card="recommended"', "button"), />Recommended</);
    assert.match(v2, /aria-expanded="false"[^>]*data-all-options[^>]*>All options</);
    assert.doesNotMatch(v2, /data-all-options-panel/);
    for (const products of [...v2.matchAll(/title="([^"]*)" data-stack-card-products/g)]) assert.ok(products[1].length > 0, "the full list in the tooltip");
  }
  // Variant 3: the platform pills and one line naming the recommended stack.
  const v3 = stepBody(steps(chat, "3", { cloud: asShown(aws) }), "choose");
  assert.match(v3, /data-stack-line="recommended"[^>]*><p[^>]*><span[^>]*>Recommended on AWS:/);
  assert.doesNotMatch(v3, /data-choice-line|data-stack-card|data-menu=/);
});

test("Variant 2's All options link opens today's full choose step, folded at the bottom of step 1", async () => {
  // The link toggles a panel holding ChooseBuild; rendered open, it is today's choices after the cards.
  const { StackCards } = await import("../src/components/enable/ChooseQuiet");
  const { ChooseBuild } = await import("../src/components/enable/ChooseBuild");
  const props = { archetype: chat, products: productsForArchetype(chat.id), platform: asShown(aws), framework: null, host: null, stack: NO_STACK, onStack: noop, onPlatform: noop, onHost: noop, onFramework: noop };
  const closed = renderToStaticMarkup(<StackCards {...props} />);
  assert.doesNotMatch(closed, /data-choose-build/);
  const full = renderToStaticMarkup(<ChooseBuild withPlatform={false} archetype={chat} products={props.products} platform={props.platform} framework={null} host={null} stack={NO_STACK} onPickPlatform={noop} onPickHost={noop} onPickFramework={noop} />);
  assert.match(full, /data-hosting-comparison|data-choose-stack/, "today's choose step has the comparisons");
});

// --- One source of truth ---------------------------------------------------------------------------------

test("choosing a stack, an option, a hosting or a framework changes steps 2 and 3 as the address does", () => {
  const gatewayOf = (html: string) => {
    const li = element(html, 'data-enable-section="gateway"', "li");
    return { fill: text(element(li, "data-section-fill", "span")), rows: attrs(li, "data-setting-line") };
  };
  for (const v of VARIANTS) {
    const base = page(chat.id, `tab=enable&cloud=aws&layout=${v}`);
    assert.match(gatewayOf(base).fill, /Amazon Bedrock AgentCore Gateway/);
    // A stack chosen in step 1 is ?stack=: the gateway is filled and set by what it puts there.
    const choice = stackChoices(chat, aws, NO_STACK).packs.find((c) => c.id === "awsEksOpenSource")!;
    assert.deepEqual(choice.next, { pack: "awsEksOpenSource", addons: [] });
    const open = page(chat.id, `tab=enable&cloud=aws&stack=${choice.next.pack}&layout=${v}`);
    assert.match(gatewayOf(open).fill, /LiteLLM/, `${v}: the stack's product fills the gateway`);
    // An add-on is ?addons=.
    const addon = stackChoices(chat, aws, NO_STACK).addons[0];
    assert.match(gatewayOf(page(chat.id, `tab=enable&cloud=aws&addons=${addon.next.addons.join(",")}&layout=${v}`)).fill, /Kong/);
    // Hosting is ?host=: the agent is hosted there.
    const eks = hostingChoices(aws, null).find((h) => h.id === "eks")!;
    const agent = (html: string) => text(element(element(html, 'data-enable-section="agent"', "li"), "data-section-fill", "span"));
    assert.notEqual(agent(page(chat.id, `tab=enable&cloud=aws&host=${eks.next}&layout=${v}`)), agent(base), `${v}: hosting changes the agent`);
    // A framework is ?tool=: it builds the agent, and its rows join the platform's.
    const framework = productsForArchetype(chat.id).find((p) => p.kind === "tool" && p.settings.length)!;
    assert.match(agent(page(chat.id, `tab=enable&cloud=aws&tool=${framework.id}&layout=${v}`)), new RegExp(`built with ${re(framework.name)}`), `${v}: the framework builds the agent`);
    const home = modelFor(chat, { cloud: aws, tool: framework.id }).find((s) => s.controls.some((c) => c.settings.some((r) => r.product.id === framework.id)))!;
    const rows = (tool: string | null) => attrs(steps(chat, v, { cloud: asShown(aws), tool, section: home.id }), "data-setting-line");
    assert.ok(rows(framework.id).some((r) => r.startsWith(`${framework.id}:`)), `${v}: the framework's rows`);
    assert.ok(!rows(null).some((r) => r.startsWith(`${framework.id}:`)));
  }
  // On-premises, choosing the other pack changes a component's settings.
  const rowsAt = (cloud: CloudProduct, stack: Stack, section: string) => attrs(element(steps(chat, "1", { cloud, stack, section }), `data-enable-section="${section}"`, "li"), "data-setting-line");
  const RH: Stack = { pack: "redHatOpenShiftAi", addons: [] };
  assert.notDeepEqual(rowsAt(asShown(onprem, RH), RH, "gateway"), rowsAt(asShown(onprem), NO_STACK, "gateway"), "the gateway's settings follow the pack");
});

test("Variant 3: each component's menu lists what else can fill it, and choosing one changes that component", () => {
  const html = steps(chat, "3", { cloud: asShown(aws) });
  // A menu in the header of each component with alternatives, none in step 3, and hosting and framework menus at the top of step 2.
  const menus = attrs(stepBody(html, "components"), "data-menu");
  assert.deepEqual(menus.slice(0, 2), ["hosting", "framework"]);
  for (const id of menus.slice(2)) assert.ok(componentChoices(chat, aws, id.replace("fill-", ""), NO_STACK).length > 1, `${id}: has alternatives`);
  assert.ok(menus.includes("fill-gateway"));
  assert.doesNotMatch(stepBody(html, "enterprise"), /data-menu=/);
  assert.doesNotMatch(stepBody(steps(chat, "1", { cloud: asShown(aws) }), "components"), /data-menu=/, "Variant 1 has no menus");
  // The gateway's menu, opened: the recommended first and marked, the choosable ones, then the rest by their own pages.
  const choices = componentChoices(chat, aws, "gateway", NO_STACK);
  const fill = fillFor(chat, aws, "gateway", NO_STACK)!;
  const menu = renderToStaticMarkup(<FillMenu archetype={chat} platform={aws} blockId="gateway" fill={fill} stack={NO_STACK} onStack={noop} defaultOpen />);
  const items = attrs(menu, "data-menu-item");
  assert.equal(items[0], fill.text, "the recommended first");
  assert.match(menu, /aria-checked="true"[^>]*data-menu-item="Amazon Bedrock AgentCore Gateway"[\s\S]*?recommended</);
  assert.deepEqual(items.sort(), choices.filter((c) => c.next).map((c) => c.name).sort());
  assert.deepEqual(attrs(menu, "data-menu-link").sort(), choices.filter((c) => !c.next).map((c) => c.name).sort());
  // Choosing LiteLLM sets the stack that puts it there; the gateway then names it and loses AgentCore Gateway's own rows.
  const before = element(steps(chat, "3", { cloud: asShown(aws), section: "gateway" }), 'data-enable-section="gateway"', "li");
  for (const name of ["LiteLLM Proxy on Amazon ECS or EKS", "Kong AI Gateway"]) {
    const pick = choices.find((c) => c.name === name)!;
    assert.ok(pick.next && !pick.on, `${name}: choosable`);
    const after = element(steps(chat, "3", { cloud: asShown(aws, pick.next), stack: pick.next, section: "gateway" }), 'data-enable-section="gateway"', "li");
    assert.match(element(after, "data-menu-trigger", "button"), new RegExp(re(name)), `${name}: the gateway names it`);
    assert.notDeepEqual(attrs(after, "data-setting-line"), attrs(before, "data-setting-line"), `${name}: the gateway's settings change`);
    assert.ok(!attrs(after, "data-setting-line").some((r) => aws.settings.find((s) => `${aws.id}:${s.id}` === r)?.product === "AgentCore Gateway"), `${name}: AgentCore Gateway's own rows go`);
    assert.ok(componentChoices(chat, aws, "gateway", pick.next!).find((c) => c.name === name)!.on, `${name}: ticked in its menu`);
  }
  // An add-on changes only the boxes it covers; going back to the recommended restores the component.
  const kong = choices.find((c) => c.name === "Kong AI Gateway")!.next!;
  assert.deepEqual(kong, { pack: null, addons: ["kongAiGateway"] });
  const back = componentChoices(chat, aws, "gateway", kong).find((c) => c.recommended)!;
  assert.equal(fillFor(chat, aws, "gateway", back.next!)?.text, fill.text);
  // A bought pattern has no menu: its product is chosen in step 1.
  for (const arch of [coding, saas]) assert.doesNotMatch(steps(arch, "3"), /data-menu=/);
});

test("the recommended stack fills the boxes and narrows the rows, where the data names one", () => {
  assert.equal(fillFor(chat, aws, "gateway", NO_STACK)?.text, aws.implementation.bindings.find((b) => b.block === "gateway")!.recommended);
  const plain: CloudProduct = {
    ...onprem,
    cloud: { ...onprem.cloud, packs: onprem.cloud.packs!.map((p) => ({ ...p, recommended: undefined, why: undefined })) },
    implementation: { ...onprem.implementation, bindings: onprem.implementation.bindings.map((b) => ({ ...b, recommended: undefined, recommendedWhy: undefined })) },
  };
  assert.equal(recommendedRows(chat, plain, NO_STACK), plain.settings);
  const RH = "redHatOpenShiftAi";
  const recommend = (packId: string, why: string): CloudProduct => ({ ...plain, cloud: { ...plain.cloud, packs: plain.cloud.packs!.map((p) => (p.id === packId ? { ...p, recommended: true, why } : p)) } });
  const upstream = recommend(UP.pack!, "Upstream projects, no subscription");
  const gateway = fillFor(chat, upstream, "gateway", NO_STACK)!;
  assert.equal(gateway.text, "LiteLLM Proxy");
  assert.ok(gateway.recommended);
  const rows = recommendedRows(chat, recommend(RH, "One vendor's support"), NO_STACK);
  const hidden = onprem.settings.filter((s) => !rows.includes(s));
  assert.ok(hidden.some((s) => s.product === "LiteLLM"), "the rows of a gateway the pack puts something else in place of are hidden");
  const out = new Set(stackedAs(chat, onprem, { pack: RH, addons: [] }).hidden);
  for (const s of hidden) assert.ok(out.has(s), `${s.id}: hidden as choosing the pack hides it`);
  assert.ok(packsFor(onprem).platform.some((p) => p.id === RH));
  // The recommended pack is Variant 1's bold choice, its why in the tooltip; Variant 3 names it in one line.
  const v1 = stepBody(steps(chat, "1", { cloud: asShown(onprem) }), "choose");
  const pack = onprem.cloud.packs!.find((p) => p.recommended)!;
  assert.match(v1, new RegExp(`title="Recommended · ${re(pack.why!)}"[^>]*data-choice-recommended="recommended">Upstream open source<`));
  assert.doesNotMatch(v1, /data-choice-alternative="upstreamOpenSource"/, "not also an alternative");
  const v3 = steps(chat, "3", { cloud: asShown(onprem) });
  assert.match(v3, /data-stack-line="recommended"[^>]*><p[^>]*><span[^>]*title="[^"]+"[^>]*>Recommended on-premises \(Upstream open source\):/);
  // A stack chosen is the reader's, with the way back.
  assert.match(steps(chat, "3", { cloud: asShown(onprem, { pack: RH, addons: [] }), stack: { pack: RH, addons: [] } }), /data-stack-line="yours"[\s\S]*data-use-recommended/);
});

// --- Nothing else ---------------------------------------------------------------------------------------

test("no tick boxes, done counts, exports or banners anywhere on Enable", () => {
  for (const arch of dataset.archetypes) {
    for (const q of offersLayouts(arch.id) ? ["layout=1", "layout=2", "layout=3", "layout=controls"] : [""]) {
      const html = page(arch.id, `tab=enable&${q}`);
      assert.doesNotMatch(html, /type="checkbox"|data-tick|data-done|data-export|data-reset|Export Markdown|\d+ \/ \d+ done/, `${arch.id} ${q}: no checklist`);
    }
  }
  for (const c of CASES) for (const v of VARIANTS) for (const s of modelFor(c.arch, c)) assert.doesNotMatch(steps(c.arch, v, { ...c, section: s.id }), /also at|also via|If you use/i, `${c.arch.id} ${c.label} ${v} ${s.id}: no banners`);
});

test("phone width: nothing in any variant is wider than a phone, and menus are a sheet on a phone", () => {
  for (const arch of THREE) {
    for (const v of VARIANTS) {
      for (const html of [steps(arch, v, arch === chat ? { cloud: asShown(aws) } : {}), steps(arch, v)]) {
        for (const m of html.matchAll(/(?:min-w|w)-\[(\d+)px\]/g)) assert.ok(Number(m[1]) <= 342, `${arch.id} ${v}: ${m[0]} fits a phone`);
        assert.doesNotMatch(html, /min-w-\[\d+rem\]|table-fixed|whitespace-nowrap[^"]*truncate/, `${arch.id} ${v}: nothing forces the width`);
      }
    }
  }
  const menu = renderToStaticMarkup(<FillMenu archetype={chat} platform={aws} blockId="gateway" fill={fillFor(chat, aws, "gateway", NO_STACK)!} stack={NO_STACK} onStack={noop} defaultOpen />);
  assert.match(menu, /role="menu" aria-label="What fills the AI gateway" class="fixed inset-x-4 bottom-4[^"]*sm:absolute/, "a sheet at the foot of a phone's screen, a dropdown from tablet width, saying what it chooses");
});

test("Enable's layout rides in the address", () => {
  const layouts: EnableLayout[] = ["1", "2", "3", "controls"];
  for (const l of layouts) assert.equal(layoutFrom(chat.id, l), l);
});
