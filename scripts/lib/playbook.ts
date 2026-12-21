/**
 * Enable as a playbook (data/playbook/, rules in its README.md): the shared services of step 3
 * (enterprise.yaml), and per pattern how to deploy it, how each component is built on each path
 * and what it adds to step 3 (<pattern>.yaml). Read, checked against the patterns, platforms,
 * products and settings they name, and returned for dataset.json; a pattern page loads its own.
 */
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { parse } from "yaml";
import { IMPLEMENT_LANGS, type Archetype, type CloudPlatform, type PatternPlaybook, type PlaybookCode, type PlaybookService, type PlaybookStandard, type PlaybookStep, type Tool } from "../../src/lib/types";

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const STEP_MAX = 320;
const LINE_MAX = 200;
const LABEL_MAX = 60;
/** Words that make a step advice rather than an action. */
const ADVICE = /\b(consider|as appropriate|if needed|where possible|ensure)\b/i;
const SECRETS: [RegExp, string][] = [
  [/\bAKIA[0-9A-Z]{16}\b/, "an AWS access key id"],
  [/\bsk-(ant-)?[A-Za-z0-9_-]{20,}/, "an API key"],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "a private key"],
];
const KINDS = new Set(["people", "process", "technology"]);
const STEP_KEYS = new Set(["text", "sets", "kind", "use", "standard", "on"]);

type RawStep = Omit<PlaybookStep, "standard"> & { standard?: string };
interface RawEnterprise {
  standards: Record<string, PlaybookStandard>;
  services: (Omit<PlaybookService, "steps"> & { steps: RawStep[] })[];
}

export interface PlaybookContext {
  archetypes: Archetype[];
  clouds: CloudPlatform[];
  tools: Tool[];
  /** Whether a tool is on a pattern (src/lib/data-split.ts isOnPattern). */
  onPattern: (tool: Tool, archetypeId: string) => boolean;
  fail: (msg: string) => void;
}

/** The setting ids a pattern's products have: each platform's mapping and its hosting options, and every product on it. */
function settingsOn(ctx: PlaybookContext, archetypeId: string): Set<string> {
  const ids = new Set<string>();
  for (const c of ctx.clouds) {
    const impl = c.implementations.find((i) => i.architecture === archetypeId);
    if (!impl) continue;
    for (const id of impl.settings) ids.add(id);
    for (const o of impl.hosting ?? []) for (const id of o.addSettings ?? []) ids.add(id);
  }
  for (const t of ctx.tools) if (ctx.onPattern(t, archetypeId) || t.architecture === archetypeId) for (const s of t.settings ?? []) ids.add(s.id);
  return ids;
}

function checkStep(at: string, s: RawStep, ctx: PlaybookContext, opts: { settings?: Set<string>; devices?: Set<string>; standards: Record<string, PlaybookStandard> }): PlaybookStep {
  const { fail } = ctx;
  if (!s || typeof s !== "object" || typeof s.text !== "string" || !s.text.trim()) {
    fail(`${at}: a step has text`);
    return { text: "" };
  }
  const extra = Object.keys(s).filter((k) => !STEP_KEYS.has(k));
  if (extra.length) fail(`${at}: unknown field ${extra.join(", ")}`);
  if (s.text.length > STEP_MAX) fail(`${at}: ${s.text.length} characters; one action in at most ${STEP_MAX}`);
  if (ADVICE.test(s.text)) fail(`${at}: says "${s.text.match(ADVICE)![0]}": a step is an action, not advice`);
  if (s.kind !== undefined && !KINDS.has(s.kind)) fail(`${at}: kind is people, process or technology`);
  if (s.sets !== undefined) {
    if (!Array.isArray(s.sets) || !s.sets.length) fail(`${at}: sets is a list of setting ids`);
    else if (opts.settings) for (const id of s.sets) if (!opts.settings.has(id)) fail(`${at}: no product on this pattern has a setting ${id}`);
  }
  if (s.use !== undefined && (typeof s.use !== "object" || !Object.values(s.use).every((v) => typeof v === "string" && v.trim()))) fail(`${at}: use maps a platform or product id ("*" for any other) to what to use`);
  if (s.on !== undefined) {
    if (!opts.devices) fail(`${at}: on names devices, and this pattern has none`);
    else for (const d of s.on) if (!opts.devices.has(d)) fail(`${at}: on names ${d}, which is not one of the pattern's devices`);
  }
  let standard: PlaybookStandard | undefined;
  if (s.standard !== undefined) {
    standard = opts.standards[s.standard];
    if (!standard) fail(`${at}: standard ${s.standard} is not one of enterprise.yaml's standards`);
  }
  return { ...s, standard };
}

export async function loadPlaybooks(root: string, ctx: PlaybookContext): Promise<{ playbooks: PatternPlaybook[]; enterprise: PlaybookService[] }> {
  const dir = join(root, "data", "playbook");
  let files: string[] = [];
  try {
    files = (await readdir(dir)).filter((f) => f.endsWith(".yaml")).sort();
  } catch {
    return { playbooks: [], enterprise: [] };
  }
  const { fail } = ctx;

  // The shared services, and the standards a step may name.
  const raw = (files.includes("enterprise.yaml") ? parse(await readFile(join(dir, "enterprise.yaml"), "utf8")) : { standards: {}, services: [] }) as RawEnterprise;
  const standards = raw.standards ?? {};
  for (const [k, v] of Object.entries(standards)) if (!v?.name || !/^https:\/\//.test(v.url ?? "")) fail(`playbook/enterprise.yaml standard ${k}: needs a name and an https url`);
  const anySetting = new Set([...ctx.clouds.flatMap((c) => c.settings.map((s) => s.id)), ...ctx.tools.flatMap((t) => (t.settings ?? []).map((s) => s.id))]);
  const enterprise: PlaybookService[] = (raw.services ?? []).map((svc, i) => {
    const at = `playbook/enterprise.yaml service ${svc.id ?? i + 1}`;
    if (!svc.id || !svc.title || !svc.line) fail(`${at}: needs an id, a title and a line`);
    if (svc.line && svc.line.length > LINE_MAX) fail(`${at}: line is at most ${LINE_MAX} characters`);
    return { ...svc, steps: (svc.steps ?? []).map((s, j) => checkStep(`${at} step ${j + 1}`, s, ctx, { settings: anySetting, standards })) };
  });
  const serviceIds = new Set(enterprise.map((s) => s.id));

  const playbooks: PatternPlaybook[] = [];
  for (const file of files.filter((f) => f !== "enterprise.yaml")) {
    const where = `playbook/${file}`;
    const doc = parse(await readFile(join(dir, file), "utf8")) as Omit<PatternPlaybook, "builds" | "enterprise"> & {
      builds?: Record<string, { block: string; title?: string; steps: RawStep[]; code?: PlaybookCode[] }[]>;
      enterprise?: Record<string, RawStep[]>;
    };
    if (!doc || typeof doc !== "object") {
      fail(`${where}: empty`);
      continue;
    }
    if (`${doc.pattern}.yaml` !== file) fail(`${where}: pattern is ${doc.pattern}; the file is named for its pattern`);
    const arch = ctx.archetypes.find((a) => a.id === doc.pattern);
    if (!arch) {
      fail(`${where}: ${doc.pattern} is not a pattern`);
      continue;
    }
    if (doc.verified !== undefined && !ISO_DAY.test(String(doc.verified))) fail(`${where}: verified is the day it was checked, YYYY-MM-DD in quotes`);
    const settings = settingsOn(ctx, arch.id);
    const blocks = new Set(arch.blocks.map((b) => b.id));
    const products = new Set(ctx.tools.filter((t) => ctx.onPattern(t, arch.id) || t.architecture === arch.id).map((t) => t.id));
    const devices = doc.devices ? new Set(doc.devices.map((d) => d.id)) : undefined;

    // Step 1.
    const hostsOf = (cloudId: string) => {
      const impl = ctx.clouds.find((c) => c.id === cloudId)?.implementations.find((i) => i.architecture === arch.id);
      return impl ? new Set((impl.hosting ?? []).map((o) => o.id)) : null;
    };
    for (const [cloudId, targets] of Object.entries(doc.targets ?? {})) {
      const hosts = hostsOf(cloudId);
      if (!hosts) {
        fail(`${where} targets: ${cloudId} has no mapping of ${arch.id}`);
        continue;
      }
      targets.forEach((t, i) => {
        const at = `${where} targets ${cloudId} ${i + 1}`;
        if (t.host !== null && !hosts.has(t.host)) fail(`${at}: host ${t.host} is not a hosting option of the mapping (null is the mapping itself)`);
        if (!t.label || t.label.length > LABEL_MAX) fail(`${at}: label is 1 to ${LABEL_MAX} characters`);
        if (!t.line || t.line.length > LINE_MAX) fail(`${at}: line is 1 to ${LINE_MAX} characters`);
        if (i > 0 && !t.ifNot) fail(`${at}: a fall-back says, in ifNot, what you would be missing to land here`);
      });
    }
    for (const d of doc.devices ?? []) if (!d.id || !d.label) fail(`${where} devices: each has an id and a label`);
    if (doc.recommended !== undefined && !products.has(doc.recommended)) fail(`${where}: recommended ${doc.recommended} is not a product on ${arch.id}`);

    // Step 2.
    const builds: PatternPlaybook["builds"] = {};
    for (const [key, comps] of Object.entries(doc.builds ?? {})) {
      const [platform, host] = key.split(":");
      if (host !== undefined) {
        const hosts = hostsOf(platform);
        if (!hosts) fail(`${where} builds ${key}: ${platform} has no mapping of ${arch.id}`);
        else if (host !== "mapped" && !hosts.has(host)) fail(`${where} builds ${key}: ${host} is not a hosting option (or "mapped")`);
      } else if (!products.has(key)) fail(`${where} builds ${key}: neither "<platform>:<host>" nor a product on ${arch.id}`);
      builds[key] = (comps ?? []).map((c, i) => {
        const at = `${where} builds ${key} ${c.block ?? i + 1}`;
        if (!blocks.has(c.block)) fail(`${at}: ${c.block} is not a block of ${arch.id}`);
        if (c.title !== undefined && (!c.title || c.title.length > LABEL_MAX)) fail(`${at}: title is 1 to ${LABEL_MAX} characters`);
        if (!c.steps?.length) fail(`${at}: needs steps`);
        for (const [j, code] of (c.code ?? []).entries()) {
          const cat = `${at} code ${j + 1}`;
          if (!IMPLEMENT_LANGS.includes(code.lang)) fail(`${cat}: lang is one of ${IMPLEMENT_LANGS.join(", ")}`);
          if (!code.label || code.label.length > LABEL_MAX) fail(`${cat}: label is 1 to ${LABEL_MAX} characters`);
          if (!/^https:\/\//.test(code.url ?? "")) fail(`${cat}: url is the https reference page its names are spelled as on`);
          if (!code.text?.trim()) fail(`${cat}: text is the code`);
          for (const [re, what] of SECRETS) if (re.test(code.text ?? "")) fail(`${cat}: holds what looks like ${what}; use a <placeholder>`);
        }
        return { ...c, steps: (c.steps ?? []).map((s, j) => checkStep(`${at} step ${j + 1}`, s, ctx, { settings, devices, standards })) };
      });
    }

    // Step 3.
    const own: PatternPlaybook["enterprise"] = {};
    for (const [svc, steps] of Object.entries(doc.enterprise ?? {})) {
      if (!serviceIds.has(svc)) fail(`${where} enterprise: ${svc} is not a service of enterprise.yaml (${[...serviceIds].join(", ")})`);
      own[svc] = (steps ?? []).map((s, j) => checkStep(`${where} enterprise ${svc} step ${j + 1}`, s, ctx, { settings, devices, standards }));
    }

    playbooks.push({ ...doc, verified: doc.verified ? String(doc.verified) : undefined, builds, enterprise: own });
  }
  return { playbooks, enterprise };
}
