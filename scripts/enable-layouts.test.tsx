/**
 * Enable by component, in three layouts for the owner to compare (A · Sections, B · Tables,
 * C · Side panel), beside "By control", on three patterns only: the hosted chat agent, the
 * third-party coding agents and the enterprise AI chat. One model and one control line under all
 * three: the components in data-flow order, then Organisation-wide; each control its chip, name,
 * risks and the rows that deliver it.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { PathnameContext, SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";

import { PatternPage } from "../src/components/patterns/PatternPage";
import { EnablePanel } from "../src/components/enable/EnablePanel";
import { EnableLayouts } from "../src/components/enable/EnableLayouts";
import { ControlLine, shortPath, type EnableLight, type Lighter } from "../src/components/enable/ControlLine";
import {
  CONTROL_POINTS,
  LAYOUT_PATTERNS,
  ORG_WIDE,
  PROCESS_CONTROLS,
  boughtBoxes,
  componentModel,
  coverageLine,
  enforcedAt,
  fillFor,
  flowOrder,
  layoutFrom,
  offersLayouts,
  recommendedRows,
  risksHere,
  type EnableLayout,
  type Section,
} from "../src/components/enable/component-model";
import { cloudProductsFor, optionsFor, packsFor, stackedAs, NO_STACK, type CloudProduct, type Stack } from "../src/components/cloud/model";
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
const noop = () => {};
const attrs = (html: string, name: string) => [...html.matchAll(new RegExp(`${name}="([^"]*)"`, "g"))].map((m) => m[1]);

/** The markup of one element, from the opening tag that carries `marker` to its own closing tag. */
function element(html: string, marker: string, tag: string) {
  const at = html.indexOf(marker);
  assert.ok(at >= 0, `found ${marker}`);
  const open = html.lastIndexOf(`<${tag}`, at);
  let depth = 0;
  const re = new RegExp(`<${tag}\\b|</${tag}>`, "g");
  re.lastIndex = open;
  for (let m = re.exec(html); m; m = re.exec(html)) {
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
const onprem = cloudProductsFor(chat.id).find((p) => p.cloud.selfManaged)!;
const UP: Stack = { pack: "upstreamOpenSource", addons: [] };
const LAYOUT_IDS = ["a", "b", "c"] as const;

/** Enable by component as a page renders it for one choice: the platform (hosted) or the product (bought). */
function layouts(arch: Archetype, layout: Exclude<EnableLayout, "controls">, opts: { cloud?: CloudProduct | null; tool?: string | null; stack?: Stack; open?: string | null; section?: string } = {}) {
  return renderToStaticMarkup(
    <EnableLayouts
      layout={layout}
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

/** The model a page renders for the same choice, as EnableLayouts builds it. */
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
  { arch: chat, label: "onprem + upstream", cloud: stackedAs(chat, onprem, UP).product, stack: UP },
  { arch: chat, label: "aws + a framework", cloud: cloudProductsFor(chat.id)[0], tool: productsForArchetype(chat.id).find((p) => p.kind === "tool" && p.settings.length)!.id },
  ...[coding, saas].flatMap((arch) => productsForArchetype(arch.id).map((p) => ({ arch, label: p.id, tool: p.id }))),
];

/** What a line lists: its control, the risks by id, and each row by product and setting, with its kind. */
const contentOf = (line: string) => ({
  control: attrs(line, "data-control-line")[0],
  risks: attrs(line, "data-risk-chip"),
  rows: attrs(line, "data-setting-line"),
  practices: [...line.matchAll(/data-practice(?:="([^"]*)")?/g)].map((m) => m[1] ?? "row"),
  text: text(line),
});

/** One section's lines as a layout shows them: B shows every section; A and C one at a time, here the one asked for. */
function sectionLines(arch: Archetype, layout: (typeof LAYOUT_IDS)[number], c: (typeof CASES)[number], section: string) {
  const html = layouts(arch, layout, { ...c, section });
  assert.ok(html.includes(`data-section-lines="${section}"`), `${arch.id} ${c.label} ${layout}: ${section} is shown`);
  return linesIn(element(html, `data-section-lines="${section}"`, "ul"));
}

// --- The selector ------------------------------------------------------------------------

test("the selector shows only on the three patterns, defaults to A, and By control is today's tab unchanged", () => {
  assert.deepEqual([...LAYOUT_PATTERNS], ["archChatAgent", "archCodingAgentThirdParty", "archEnterpriseAiChat"]);
  assert.deepEqual(THREE.map((a) => a.slug), ["cloud-chat-agent", "endpoint-coding-agent-third-party", "saas-enterprise-ai-chat"]);
  for (const arch of dataset.archetypes) {
    const html = page(arch.id, "tab=enable");
    if (offersLayouts(arch.id)) {
      assert.match(html, /data-layout-selector/, `${arch.id}: the selector leads Enable`);
      assert.deepEqual(attrs(html, "data-layout"), ["a", "b", "c", "controls"], `${arch.id}: A · B · C · By control`);
      assert.match(html, /aria-pressed="true"[^>]*data-layout="a"/, `${arch.id}: A is pressed`);
      assert.match(html, /data-enable-layouts="a"/, `${arch.id}: A is shown`);
      assert.ok(html.indexOf("data-layout-selector") < html.indexOf("data-enable-layouts"), `${arch.id}: the selector is at the top`);
      assert.doesNotMatch(html, /id="controls"|data-control-table/, `${arch.id}: By control waits behind the selector`);
      for (const l of ["b", "c"] as const) assert.match(page(arch.id, `tab=enable&layout=${l}`), new RegExp(`aria-pressed="true"[^>]*data-layout="${l}"[\\s\\S]*data-enable-layouts="${l}"`), `${arch.id}: layout=${l}`);
      // By control is EnablePanel, as every other pattern shows it; an old ?view=controls lands there too.
      const byControl = page(arch.id, "tab=enable&layout=controls");
      const panel = renderToStaticMarkup(<EnablePanel archetype={arch} open={null} onOpen={noop} onShowDrawing={noop} tool={null} onPickTool={noop} cloud={null} />);
      assert.ok(byControl.includes(panel), `${arch.id}: By control is EnablePanel, unchanged`);
      assert.doesNotMatch(byControl, /data-enable-layouts/, `${arch.id}: no layout by component`);
      assert.equal(page(arch.id, "tab=enable&view=controls"), byControl, `${arch.id}: view=controls is an alias of layout=controls`);
      assert.equal(page(arch.id, "tab=enable&view=checklist"), html, `${arch.id}: the checklist's own link lands on A`);
    } else {
      assert.doesNotMatch(html, /data-layout-selector|data-enable-layouts/, `${arch.id}: no selector`);
      assert.match(html, /id="controls"/, `${arch.id}: Enable as it was`);
      for (const q of ["layout=b", "layout=c", "view=controls", "view=checklist"]) assert.equal(page(arch.id, `tab=enable&${q}`), html, `${arch.id}: ${q} changes nothing`);
    }
  }
  assert.equal(layoutFrom(chat.id, null), "a");
  assert.equal(layoutFrom(chat.id, "B"), "b");
  assert.equal(layoutFrom(chat.id, "nonsense"), "a");
  assert.equal(layoutFrom(chat.id, null, "controls"), "controls");
  assert.equal(layoutFrom(chat.id, "c", "controls"), "c", "layout= wins over the older view=");
  assert.equal(layoutFrom("archSoftwareFactory", "b"), "controls");
});

// --- The model -------------------------------------------------------------------------------

test("components follow the data flow, then Organisation-wide, and every pinned control is listed", () => {
  const ids = (arch: Archetype) => componentModel(arch).map((s) => s.id);
  assert.deepEqual(ids(chat), ["entry", "events", "agent", "localTools", "memory", "gateway", "orgData", "registry", ORG_WIDE]);
  assert.deepEqual(ids(coding), ["harness", "vendorService", "toolPlane", "aiGateway", "memory", "registry", ORG_WIDE]);
  assert.deepEqual(ids(saas), ["browser", "vendor", "vendorTools", "aiGateway", "orgData", ORG_WIDE]);
  for (const arch of THREE) {
    const sections = componentModel(arch);
    const order = flowOrder(arch);
    const components = sections.filter((s) => s.id !== ORG_WIDE).map((s) => s.id);
    assert.deepEqual(components, [...components].sort((a, b) => order.indexOf(a) - order.indexOf(b)), `${arch.id}: in flow order`);
    assert.equal(sections.at(-1)!.id, ORG_WIDE, `${arch.id}: Organisation-wide last`);
    assert.equal(sections.at(-1)!.title, "Organisation-wide");
    for (const s of sections.slice(0, -1)) assert.notEqual(arch.blocks.find((b) => b.id === s.id)?.kind, "governance", `${arch.id}: ${s.id} is a component`);
    assert.deepEqual([...new Set(sections.flatMap((s) => s.controls.map((c) => c.id)))].sort(), [...arch.mitigations].sort(), `${arch.id}: every pinned control, and nothing else`);
    for (const s of sections) {
      assert.deepEqual(s.controls.map((c) => c.n), [...s.controls.map((c) => c.n)].sort((a, b) => a - b), `${arch.id} ${s.id}: chip order`);
      assert.equal(new Set(s.controls.map((c) => c.id)).size, s.controls.length, `${arch.id} ${s.id}: each control once`);
    }
    // Process controls, and those the governance boxes put in place, are Organisation-wide.
    const org = sections.at(-1)!;
    for (const pin of arch.pins.mitigations) {
      const gov = arch.blocks.find((b) => b.id === enforcedAt(pin))?.kind === "governance";
      if (PROCESS_CONTROLS.has(pin.mitigation) || gov) assert.ok(org.controls.some((c) => c.id === pin.mitigation), `${arch.id}: ${pin.mitigation} is Organisation-wide`);
    }
    assert.match(coverageLine(sections), new RegExp(`^${arch.mitigations.length} controls across ${sections.length - 1} components and Organisation-wide$`));
  }
  assert.equal(coverageLine(componentModel(chat)), "23 controls across 8 components and Organisation-wide");
  assert.match(page(chat.id, "tab=enable"), /data-coverage[^>]*>23 controls across 8 components and Organisation-wide</);
});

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
      const expected = PROCESS_CONTROLS.has(pin.mitigation) || arch.blocks.find((b) => b.id === box)?.kind === "governance" ? ORG_WIDE : box;
      if (pin.at.includes("->") && !pin.enforcedAt) {
        const [from, to] = pin.at.split("->");
        assert.equal(box, CONTROL_POINTS.has(to) ? to : from, `${arch.id} ${pin.mitigation} @ ${pin.at}: the rule`);
      }
      assert.ok(under(pin.mitigation).includes(expected), `${arch.id} ${pin.mitigation} @ ${pin.at} is under ${expected}`);
    }
    // A control pinned in two places is under each, and says nothing of the other.
    const twice = arch.pins.mitigations.filter((p, i, all) => all.findIndex((q) => q.mitigation === p.mitigation) !== i);
    for (const p of twice) assert.ok(under(p.mitigation).length >= 1, `${arch.id}: ${p.mitigation}`);
  }
  // The chat agent's overrides: the approval is the agent's pause, and the store decides what a read returns.
  const under = (arch: Archetype, id: string) => componentModel(arch).filter((s) => s.controls.some((c) => c.id === id)).map((s) => s.id);
  assert.deepEqual(under(chat, "AML.M0029"), ["agent"]);
  assert.deepEqual(under(chat, "cap-data-access-governance"), ["orgData"]);
  assert.deepEqual(under(chat, "D3-APA"), ["entry", "events"]);
  assert.deepEqual(under(chat, "cap-sensitive-data-redaction"), ["localTools"], "the source, where the destination is not a control point");
  assert.deepEqual(under(chat, "D3-FA"), ["registry"]);
  // An enforcedAt the data adds moves the control, whatever the rule says; a box pin ignores it.
  const pin = chat.pins.mitigations.find((p) => p.mitigation === "cap-sensitive-data-redaction")!;
  const moved: Archetype = { ...chat, pins: { ...chat.pins, mitigations: chat.pins.mitigations.map((p) => (p === pin ? { ...p, enforcedAt: "memory" } : p)) } };
  assert.deepEqual(under(moved, "cap-sensitive-data-redaction"), ["memory"]);
  // Each place says what to do there: the front end's pin, and the scheduler's.
  const sections = componentModel(chat);
  const at = (s: string) => sections.find((x) => x.id === s)!.controls.find((c) => c.id === "D3-APA")!;
  assert.notEqual(at("entry").do, at("events").do);
});

test("risks under a control are its risks this pattern pins, by name", () => {
  for (const arch of THREE) {
    for (const s of componentModel(arch)) {
      for (const c of s.controls) {
        assert.deepEqual(c.risks, risksHere(arch, c.id));
        for (const r of c.risks) assert.ok(arch.risks.includes(r), `${arch.id} ${c.id}: ${r} is pinned here`);
      }
    }
  }
  const html = layouts(chat, "b", { cloud: cloudProductsFor(chat.id)[0] });
  const line = element(html, 'data-control-line="AML.M0028"', "li");
  for (const r of risksHere(chat, "AML.M0028")) assert.match(line, new RegExp(`data-risk-chip="${r}"[^>]*>${esc(riskTitle(r))}<`), `named: ${r}`);
  // Never a bare risk code.
  assert.doesNotMatch(html, /data-risk-chip="[^"]+"[^>]*>R\d\d</);
});

// --- Every layout, the same content -------------------------------------------------------------

test("each layout renders the same controls, settings and risks for the same platform or product", () => {
  for (const c of CASES) {
    const sections = modelFor(c.arch, c);
    for (const s of sections) {
      const [a, b, cc] = LAYOUT_IDS.map((l) => sectionLines(c.arch, l, c, s.id).map(contentOf));
      // The model, as the lines list it.
      assert.deepEqual(
        a.map((x) => ({ control: x.control, risks: x.risks, rows: x.rows })),
        s.controls.map((x) => ({ control: x.id, risks: x.risks, rows: x.settings.map((r) => `${r.product.id}:${r.setting.id}`) })),
        `${c.arch.id} ${c.label} ${s.id}: A lists the model`,
      );
      assert.deepEqual(b, a, `${c.arch.id} ${c.label} ${s.id}: B lists what A does`);
      assert.deepEqual(cc, a, `${c.arch.id} ${c.label} ${s.id}: C lists what A does`);
    }
  }
});

test("the settings under a control are the chosen product's rows for it, once; on hosted, the platform's rows for the stack", () => {
  /** Control id -> where its rows are listed, and what they are. */
  const rowsOf = (sections: Section[]) => {
    const out = new Map<string, { at: string[]; rows: string[] }>();
    for (const s of sections)
      for (const c of s.controls) {
        const it = out.get(c.id) ?? { at: [], rows: [] };
        if (c.settings.length) it.at.push(s.id);
        it.rows.push(...c.settings.map((r) => `${r.product.id}:${r.setting.id}`));
        out.set(c.id, it);
      }
    return out;
  };
  const products = productsForArchetype(chat.id);
  const framework = products.find((p) => p.kind === "tool" && p.settings.length)!;
  const aws = cloudProductsFor(chat.id)[0];
  for (const c of CASES) {
    const sections = modelFor(c.arch, c);
    const all = rowsOf(sections);
    const bought = !productsForArchetype(c.arch.id).some((p) => p.kind === "cloud");
    const sources: Product[] = bought
      ? [productsForArchetype(c.arch.id).find((p) => p.id === c.tool)!]
      : [c.cloud ? { ...c.cloud, settings: recommendedRows(c.arch, c.cloud, c.stack ?? NO_STACK) } : null, products.find((p) => p.kind === "tool" && p.id === c.tool) ?? null].filter((p): p is Product => Boolean(p));
    const plays = bought ? new Set(boughtBoxes(c.arch, sources[0])) : new Set<string>();
    for (const id of c.arch.mitigations) {
      const expected = sources.flatMap((p) => optionsFor(p, id).map((x) => `${p.id}:${x.id}`));
      const { at, rows } = all.get(id)!;
      assert.deepEqual(rows, expected, `${c.arch.id} ${c.label} ${id}: the product's rows, listed once`);
      if (!expected.length) continue;
      // Under the first place the control is listed: the first the product plays, where it plays one.
      const listed = sections.filter((s) => s.controls.some((x) => x.id === id)).map((s) => s.id);
      const home = listed.find((x) => x !== ORG_WIDE && plays.has(x)) ?? listed[0];
      assert.deepEqual(at, [home], `${c.arch.id} ${c.label} ${id}: under ${home}`);
    }
  }
  // A framework chosen adds its own rows after the platform's.
  const both = rowsOf(modelFor(chat, { cloud: aws, tool: framework.id }));
  for (const id of chat.mitigations) assert.deepEqual(both.get(id)!.rows, [...optionsFor(aws, id).map((x) => `${aws.id}:${x.id}`), ...optionsFor(framework, id).map((x) => `${framework.id}:${x.id}`)]);
  // Elsewhere the line says what to do at that place, from the pin there.
  const sections = modelFor(chat, { cloud: aws });
  const events = sections.find((s) => s.id === "events")!.controls.find((c) => c.id === "D3-APA")!;
  assert.equal(events.settings.length, 0);
  assert.equal(events.do, chat.pins.mitigations.find((p) => p.mitigation === "D3-APA" && p.at === "events->agent")!.do);
  assert.match(element(layouts(chat, "a", { cloud: aws, section: "events" }), 'data-section-lines="events"', "ul"), /data-practice="pin"[^>]*><span[^>]*>How: <\/span>/);
  // The coding agents' policy enforcement is the product's on its vendor service, and your gateway's own on the AI gateway.
  const claude = modelFor(coding, { tool: "toolClaudeCode" });
  const policy = (s: string) => claude.find((x) => x.id === s)!.controls.find((c) => c.id === "cap-agent-action-policy-enforcement")!;
  assert.ok(policy("vendorService").settings.length);
  assert.equal(policy("aiGateway").settings.length, 0);
  // With no platform chosen, no row: each line says how, from the pin.
  for (const s of modelFor(chat, {})) for (const c of s.controls) assert.equal(c.settings.length, 0);
  const none = layouts(chat, "a", {});
  assert.match(none, /data-stack-line="none"/);
  assert.match(none, /data-practice="pin"/);
});

test("the recommended stack fills the boxes and narrows the rows, where the data names one", () => {
  // As the data stands, AWS boxes name their bound service and every row shows.
  const aws = cloudProductsFor(chat.id)[0];
  assert.equal(fillFor(chat, aws, "gateway", NO_STACK)?.text, aws.implementation.bindings.find((b) => b.block === "gateway")!.service);
  // With no recommendation, every row; a recommended pack puts its products in the boxes and hides the rows of products it leaves out.
  // The data now recommends a pack and an option per box on-premises: take them off to test the plain case.
  const plain: CloudProduct = {
    ...onprem,
    cloud: { ...onprem.cloud, packs: onprem.cloud.packs!.map((p) => ({ ...p, recommended: undefined, why: undefined })) },
    implementation: { ...onprem.implementation, bindings: onprem.implementation.bindings.map((b) => ({ ...b, recommended: undefined, recommendedWhy: undefined })) },
  };
  assert.equal(recommendedRows(chat, plain, NO_STACK), plain.settings);
  const recommend = (packId: string, why: string): CloudProduct => ({
    ...plain,
    cloud: { ...plain.cloud, packs: plain.cloud.packs!.map((p) => (p.id === packId ? { ...p, recommended: true, why } : p)) },
  });
  const upstream = recommend(UP.pack!, "Upstream projects, no subscription");
  const gateway = fillFor(chat, upstream, "gateway", NO_STACK)!;
  assert.equal(gateway.text, "LiteLLM Proxy");
  assert.equal(gateway.why, "Upstream projects, no subscription");
  assert.ok(gateway.recommended);
  const RH = "redHatOpenShiftAi";
  const rows = recommendedRows(chat, recommend(RH, "One vendor's support"), NO_STACK);
  for (const s of onprem.settings) if (!s.product) assert.ok(rows.includes(s), `${s.id}: applies whatever is chosen`);
  const hidden = onprem.settings.filter((s) => !rows.includes(s));
  assert.ok(hidden.some((s) => s.product === "LiteLLM"), "the rows of a gateway the pack puts something else in place of are hidden");
  const out = new Set(stackedAs(chat, onprem, { pack: RH, addons: [] }).hidden);
  for (const s of hidden) assert.ok(out.has(s), `${s.id}: hidden as choosing the pack hides it`);
  assert.ok(packsFor(onprem).platform.some((p) => p.id === RH));
  // A box's own recommendation outranks the pack's, and says why.
  const box: CloudProduct = { ...upstream, implementation: { ...upstream.implementation, bindings: upstream.implementation.bindings.map((b) => (b.block === "gateway" ? { ...b, recommended: "agentgateway", recommendedWhy: "Speaks MCP and A2A natively" } : b)) } };
  assert.deepEqual(fillFor(chat, box, "gateway", NO_STACK), { text: "agentgateway", names: ["agentgateway"], why: "Speaks MCP and A2A natively", recommended: true });
  // The header names it, with the why in its tooltip, and the alternatives one click away.
  const html = layouts(chat, "a", { cloud: box });
  assert.match(html, /data-stack-line="recommended"[^>]*><p[^>]*><span[^>]*title="Upstream projects, no subscription"[^>]*>Recommended on-premises \(Upstream open source\):/);
  assert.match(html, /title="Speaks MCP and A2A natively" data-stack-item="true">agentgateway</);
  assert.match(html, /data-other-options[^>]*>Other options</);
  assert.doesNotMatch(html, /data-other-options-panel/, "the other options start folded");
  // A stack chosen is the reader's, with the way back.
  const chosen = layouts(chat, "a", { cloud: stackedAs(chat, onprem, UP).product, stack: UP });
  assert.match(chosen, /data-stack-line="yours"[\s\S]*data-use-recommended/);
});

// --- The control line ------------------------------------------------------------------------------

test("the control line is the same in every section and layout, Organisation-wide included: chip, name, risks, then rows", () => {
  const MARKERS = ["data-control-line", "data-line-head", "data-line-chip", "data-control-name", "data-line-risks", "data-line-settings"];
  for (const c of CASES.filter((x) => ["cloudAws", "toolClaudeCode", "toolClaudeWeb"].includes(x.label))) {
    for (const l of LAYOUT_IDS) {
      const lines = modelFor(c.arch, c).flatMap((s) => sectionLines(c.arch, l, c, s.id).map((line) => ({ s: s.id, line })));
      assert.ok(lines.some((x) => x.s === ORG_WIDE), `${c.label} ${l}: Organisation-wide has lines`);
      const shape = (line: string) => ({
        order: MARKERS.map((m) => line.indexOf(m)),
        head: element(line, "data-line-head", "p").match(/^<p class="([^"]*)"/)![1],
        risks: element(line, "data-line-risks", "p").match(/^<p class="([^"]*)"/)![1],
        rows: element(line, "data-line-settings", "ul").match(/^<ul class="([^"]*)"/)![1],
      });
      const first = shape(lines[0].line);
      for (const { s, line } of lines) {
        const it = shape(line);
        assert.deepEqual(it.order, [...it.order].sort((a, b) => a - b), `${c.label} ${l} ${s}: chip, name, risks, rows, in that order`);
        assert.ok(it.order.every((i) => i >= 0), `${c.label} ${l} ${s}: every part`);
        assert.deepEqual({ head: it.head, risks: it.risks, rows: it.rows }, { head: first.head, risks: first.risks, rows: first.rows }, `${c.label} ${l} ${s}: the same indentation`);
        // The why is the name's tooltip; no default, requirement or nested fold inline.
        assert.match(line, /title="[^"]+" data-control-name/, `${c.label} ${l} ${s}: the why on the name`);
        assert.doesNotMatch(line, /data-setting-default|Why, check and links|aria-expanded|<details/, `${c.label} ${l} ${s}: nothing inline, nothing folded`);
        assert.doesNotMatch(text(line), /\bDefault: /, `${c.label} ${l} ${s}: no default inline`);
      }
    }
  }
  // A setting: name → value, the path muted beside it with the whole of it, the default and what it requires in its tooltip, and the vendor's page.
  const aws = cloudProductsFor(chat.id)[0];
  const s = aws.settings.find((x) => x.default && x.mitigations.includes("AML.M0028"))!;
  const line = element(layouts(chat, "b", { cloud: aws }), `data-setting-line="${aws.id}:${s.id}"`, "li");
  assert.match(line, new RegExp(`data-setting-name="true">${esc(s.name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}</span>`));
  assert.match(line, /→/);
  assert.match(line, new RegExp(`href="${esc(s.url).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`));
  assert.ok(element(line, "data-setting-where", "a").includes(esc(`Default: ${s.default}`)), "the default is in the tooltip");
  assert.ok(!text(line).includes(`Default: ${s.default}`), "and not inline");
  // The path is cut to a few words, its asides left to the tooltip.
  assert.equal(shortPath("AgentCore Gateway › (gateway) › Inbound Auth; SCP on bedrock-agentcore:GatewayAuthorizerType"), "AgentCore Gateway › Inbound Auth");
  assert.equal(shortPath("IAM Identity Center › Applications › (the application your pool feeds) › Assigned users"), "IAM Identity Center › Applications › Assigned users");
  assert.equal(shortPath("Runtime › Permissions (an aside left open"), "Runtime › Permissions");
});

test("a practice row shows How: and never Set to, and pressing or hovering a part lights the drawing", () => {
  // Mark one platform row as a practice, as the data will.
  const aws = cloudProductsFor(chat.id)[0];
  const target = aws.settings.find((s) => s.mitigations.includes("AML.M0029") && !/set to/i.test(s.recommended))!;
  const marked: CloudProduct = { ...aws, settings: aws.settings.map((s) => (s === target ? { ...s, practice: true } : s)) };
  for (const l of LAYOUT_IDS) {
    const html = layouts(chat, l, { cloud: marked, open: "AML.M0029" });
    const row = element(html, `data-setting-line="${aws.id}:${target.id}"`, "li");
    assert.match(row, /data-practice/, `${l}: a practice`);
    assert.match(text(row), new RegExp(`^How: ${esc(target.recommended).slice(0, 30).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`), `${l}: How: and its recommended text`);
    assert.doesNotMatch(row, /data-setting-value|→/, `${l}: no value to set`);
    // "Set to" is never a label here: not on a practice, nor on a setting.
    assert.doesNotMatch(html, />Set to</i, `${l}: "Set to" nowhere`);
    assert.doesNotMatch(text(row), /Set to/i, `${l}: not on the practice`);
  }
  // What each part lights: the chip its control, a risk chip that risk.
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

test("no tick boxes, done counts, exports or banners anywhere on Enable", () => {
  for (const arch of dataset.archetypes) {
    for (const q of offersLayouts(arch.id) ? ["layout=a", "layout=b", "layout=c", "layout=controls"] : [""]) {
      const html = page(arch.id, `tab=enable&${q}`);
      assert.doesNotMatch(html, /type="checkbox"|data-tick|data-done|data-export|data-reset|Export Markdown|\d+ \/ \d+ done/, `${arch.id} ${q}: no checklist`);
    }
  }
  for (const c of CASES) {
    for (const l of LAYOUT_IDS) {
      for (const s of modelFor(c.arch, c)) assert.doesNotMatch(layouts(c.arch, l, { ...c, section: s.id }), /also at|also via|If you use/i, `${c.arch.id} ${c.label} ${l} ${s.id}: no banners`);
    }
  }
});

test("phone width: the rail becomes a select, the table's headings fold away, and nothing is wider than a phone", () => {
  for (const arch of THREE) {
    const c = layouts(arch, "c", arch === chat ? { cloud: cloudProductsFor(chat.id)[0] } : {});
    assert.match(c, /<nav[^>]*class="hidden md:block"[^>]*data-rail/, `${arch.id}: the rail, from tablet width`);
    assert.match(c, /<label class="block md:hidden"><span class="sr-only">Component<\/span><select/, `${arch.id}: a select on a phone`);
    const options = attrs(element(c, "data-rail-select", "select"), "value");
    assert.deepEqual(options, componentModel(arch).map((s) => s.id), `${arch.id}: every component, then Organisation-wide`);
    const b = layouts(arch, "b", arch === chat ? { cloud: cloudProductsFor(chat.id)[0] } : {});
    assert.match(b, /class="hidden gap-x-5[^"]*md:grid[^"]*" aria-hidden="true"><span class="pl-\[31px\]">Control<\/span><span>Risks addressed<\/span><span>Configure<\/span>/, `${arch.id}: the table's headings`);
    for (const html of [c, b, layouts(arch, "a")]) {
      // No fixed width wider than a phone's 390px, less the page's gutters.
      for (const m of html.matchAll(/(?:min-w|w)-\[(\d+)px\]/g)) assert.ok(Number(m[1]) <= 342, `${arch.id}: ${m[0]} fits a phone`);
      assert.doesNotMatch(html, /min-w-\[\d+rem\]|table-fixed|whitespace-nowrap[^"]*truncate/, `${arch.id}: nothing forces the width`);
    }
  }
});
