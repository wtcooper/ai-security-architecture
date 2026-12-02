import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { parse } from "yaml";
import {
  ADOPTION_STATUSES,
  CLOUD_ROLES,
  HOSTING_COMPARE,
  HOSTING_KINDS,
  PACK_COMPARE,
  SETTING_AREAS,
  SETTING_VIAS,
  checkCommandProblem,
  namesProduct,
  type Archetype,
  type CloudBinding,
  type CloudImplementation,
  type CloudPlatform,
  type ProductSetting,
  type ProductStatusEntry,
  type ShapeChange,
  type TechPack,
  type Tool,
  type WatchNote,
} from "../../src/lib/types";
import { applyShape } from "../../src/lib/shape";

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const HTTPS = /^https:\/\//;

/** A platform's packs: ids unique, every field there, the comparison on the same rows for each. Returns the ids. */
export function checkPacks(where: string, packs: TechPack[] | undefined, fail: (msg: string) => void): Set<string> {
  const ids = new Set<string>();
  for (const p of packs ?? []) {
    const at = `${where} pack ${p.id}`;
    if (!/^[a-z][A-Za-z0-9]*$/.test(p.id ?? "")) fail(`${at}: id must be camelCase`);
    if (ids.has(p.id)) fail(`${at}: pack ids are unique on a platform`);
    ids.add(p.id);
    if (!p.name?.trim()) fail(`${at}: needs a name`);
    if (!["open", "commercial", "mixed"].includes(p.kind)) fail(`${at}: kind is open, commercial or mixed`);
    if (!["platform", "addon"].includes(p.scope)) fail(`${at}: scope is platform (fills most roles) or addon (replaces some roles of any platform pack)`);
    if (!["ga", "preview", "mixed"].includes(p.status)) fail(`${at}: status is ga, preview or mixed`);
    if (!String(p.asOf ?? "").trim()) fail(`${at}: needs asOf`);
    if (p.url !== undefined && !HTTPS.test(p.url)) fail(`${at}: url must be https`);
    const summary = String(p.summary ?? "").trim();
    if (!summary || summary.length > 600) fail(`${at}: summary is two sentences, at most 600 characters`);
    const fits = String(p.fits ?? "").trim();
    if (!fits || fits.length > 240) fail(`${at}: fits is one sentence, at most 240 characters`);
    for (const [key, label] of PACK_COMPARE) {
      const text = String(p.compare?.[key] ?? "").trim();
      if (!text) fail(`${at}: compare needs "${key}" (${label}); every pack answers the same rows`);
      else if (text.length > 420) fail(`${at}: compare.${key} is ${text.length} characters; keep it to 420`);
    }
    const unknown = Object.keys(p.compare ?? {}).filter((k) => !PACK_COMPARE.some(([key]) => key === k));
    if (unknown.length) fail(`${at}: unknown compare row ${unknown.join(", ")}`);
    for (const i of p.integrations ?? []) {
      if (!Array.isArray(i.between) || i.between.length < 2 || !i.what?.trim()) fail(`${at}: an integration names two products and what is integrated`);
      if (!HTTPS.test(i.url ?? "")) fail(`${at}: an integration needs the https page that documents it`);
    }
    if (!p.sources?.length) fail(`${at}: needs the pages it rests on`);
    for (const u of p.sources ?? []) if (!HTTPS.test(u)) fail(`${at}: a source must be an https address`);
    // The recommended pack (the owner's decision of 2026-12-02): one platform pack at most, with its reason.
    const rec: unknown = (p as { recommended?: unknown }).recommended;
    if (rec !== undefined && rec !== true) fail(`${at}: recommended is true or left out`);
    if (rec === true && p.scope !== "platform") fail(`${at}: only a platform pack is recommended; an add-on replaces some boxes of one`);
    if (rec === true) {
      const why = typeof p.why === "string" ? p.why.trim() : "";
      if (!why) fail(`${at}: a recommended pack needs why: the security reason, in at most 140 characters`);
      else if (why.length > 140) fail(`${at}: why is ${why.length} characters; keep it to 140`);
    } else if (p.why !== undefined) fail(`${at}: why is the reason a pack is recommended; this one is not`);
  }
  const recommended = (packs ?? []).filter((p) => p.recommended === true);
  if (recommended.length > 1) fail(`${where}: ${recommended.length} packs are recommended (${recommended.map((p) => p.id).join(", ")}); one at most`);
  return ids;
}

function checkWatch(at: string, watch: WatchNote[] | undefined, fail: (msg: string) => void) {
  for (const w of watch ?? []) {
    if (!String(w.text ?? "").trim()) fail(`${at}: a watch note needs text`);
    if (w.url !== undefined && !HTTPS.test(w.url)) fail(`${at}: a watch note's url must be https`);
  }
}

/**
 * A box's options: names unique, each open or commercial with its own page and a one-line note,
 * each pack it names one of the platform's. On a component box a pack has one product, so it is
 * named by one option at most; a control-plane box is several products at once.
 */
function checkOptions(at: string, b: CloudBinding, packIds: Set<string>, control: boolean, fail: (msg: string) => void) {
  checkWatch(at, b.watch, fail);
  if (b.options === undefined) return;
  if (!Array.isArray(b.options) || !b.options.length) fail(`${at}: options is a list of the products that can fill the box`);
  if (!packIds.size) fail(`${at}: options are offered on a platform with packs`);
  const names = new Set<string>();
  const perPack = new Map<string, number>();
  for (const o of b.options ?? []) {
    const oat = `${at} option ${o.name}`;
    if (!o.name?.trim()) fail(`${at}: an option needs a name`);
    if (names.has(o.name)) fail(`${oat}: option names are unique within a box`);
    names.add(o.name);
    const extra = Object.keys(o).filter((k) => !["name", "kind", "url", "note", "packs", "watch"].includes(k));
    if (extra.length) fail(`${oat}: unknown field ${extra.join(", ")}`);
    if (!["open", "commercial"].includes(o.kind)) fail(`${oat}: kind is open or commercial`);
    if (!HTTPS.test(o.url ?? "")) fail(`${oat}: needs its own https page`);
    if (o.note !== undefined && (!o.note.trim() || o.note.length > 160)) fail(`${oat}: note is one line of at most 160 characters`);
    for (const p of o.packs ?? []) {
      if (!packIds.has(p)) fail(`${oat}: unknown pack ${p}`);
      perPack.set(p, (perPack.get(p) ?? 0) + 1);
    }
    checkWatch(oat, o.watch, fail);
  }
  if (!control) for (const [p, n] of perPack) if (n > 1) fail(`${at}: ${n} options name pack ${p}; a pack has one product for a box`);
}

/**
 * A box's recommended option (the owner's decision of 2026-12-02): one of its own options by exact
 * name, with the security reason in at most 140 characters; on a platform with a recommended pack,
 * that pack's product wherever the pack fills the box. A control-plane box (governance) is played by
 * several products at once, so it names none: the recommended pack's products fill it.
 */
const RECOMMENDED_WHY_MAX = 140;
function checkRecommendedOption(at: string, b: CloudBinding, pack: TechPack | undefined, control: boolean, fail: (msg: string) => void) {
  const why = typeof b.recommendedWhy === "string" ? b.recommendedWhy.trim() : "";
  if (b.recommended === undefined) {
    if (b.recommendedWhy !== undefined) fail(`${at}: recommendedWhy is the reason for recommended, which is not set`);
    return;
  }
  if (control) {
    fail(`${at}: a control-plane box is played by several products at once, so it names no single recommended option; ${pack ? `the recommended pack ${pack.id}'s products fill it` : "recommend a pack to fill it"}`);
    return;
  }
  if (typeof b.recommended !== "string" || !b.recommended.trim()) {
    fail(`${at}: recommended is the exact name of one of the box's options`);
    return;
  }
  const option = (b.options ?? []).find((o) => o.name === b.recommended);
  if (!b.options?.length) fail(`${at}: recommended "${b.recommended}" on a box with no options; the bound service is already what the box shows`);
  else if (!option) fail(`${at}: recommended "${b.recommended}" is not the exact name of one of its options (${b.options.map((o) => o.name).join(" | ")})`);
  if (!why) fail(`${at}: recommended needs recommendedWhy: the security reason, in at most ${RECOMMENDED_WHY_MAX} characters`);
  else if (why.length > RECOMMENDED_WHY_MAX) fail(`${at}: recommendedWhy is ${why.length} characters; keep it to ${RECOMMENDED_WHY_MAX}`);
  // The recommended pack's product for the box, wherever that pack fills it.
  if (pack && option && b.options?.some((o) => o.packs?.includes(pack.id)) && !option.packs?.includes(pack.id))
    fail(`${at}: recommended "${b.recommended}" is not from the recommended pack ${pack.id}; choose the box's option that lists it (${b.options.filter((o) => o.packs?.includes(pack.id)).map((o) => o.name).join(" | ")})`);
}

/**
 * The settings rows that apply with the recommended stack: the recommended option on each component
 * box, and the recommended pack's products on each control-plane box. The same reading the Enable
 * tab gives a stack (src/components/cloud/model.ts settingApplies): a row with no product always
 * applies; a product row applies when a product in effect names it, or when no component box puts
 * something else in its place.
 */
function rowsUnderRecommended(arch: Archetype, impl: CloudImplementation, pack: TechPack | undefined, rows: ProductSetting[]): ProductSetting[] {
  const control = (block: string) => arch.blocks.find((x) => x.id === block)?.kind === "governance";
  const withOptions = impl.bindings.filter((b) => b.options?.length);
  const inEffect = (b: CloudBinding) =>
    control(b.block) ? b.options!.filter((o) => pack && o.packs?.includes(pack.id)) : b.options!.filter((o) => o.name === b.recommended);
  return rows.filter((s) => {
    const name = s.product;
    if (!name) return true;
    if (withOptions.some((b) => inEffect(b).some((o) => namesProduct(o.name, name)))) return true;
    const offering = withOptions.filter((b) => !control(b.block) && b.options!.some((o) => namesProduct(o.name, name)));
    return !offering.length || offering.some((b) => !b.recommended);
  });
}

/**
 * A practice row: not a setting an admin sets to a value but a process, an arrangement, an
 * architecture choice or code (types.ts ProductSetting.practice). It is read as "How:" and its
 * recommended text, so that text is one plain sentence, and it has no value to set and nothing to
 * check. On a platform, a row set only in the organisation's own code is a practice by definition
 * (loadClouds holds a mapping with a recommended stack to that).
 */
const PRACTICE_MAX = 200;
function checkPractice(at: string, s: ProductSetting, fail: (msg: string) => void) {
  const practice: unknown = s.practice;
  if (practice !== undefined && practice !== true) fail(`${at}: practice is true or left out`);
  if (practice !== true) return;
  if (s.value !== undefined) fail(`${at}: a practice has no value to set ("Set to" is for a setting); put the how in recommended and drop value`);
  if (s.check !== undefined) fail(`${at}: a practice has no setting to read back, so no check`);
  const how = typeof s.recommended === "string" ? s.recommended.trim() : "";
  if (!how) return;
  if (how.length > PRACTICE_MAX) fail(`${at}: a practice's recommended is ${how.length} characters; it is one plain "how" sentence of at most ${PRACTICE_MAX}`);
  if (/;/.test(how) || /[.?!]\s+[A-Z]/.test(how)) fail(`${at}: a practice's recommended is one plain "how" sentence; this one has ${/;/.test(how) ? "a semicolon" : "more than one sentence"}`);
  if (!/^[A-Z]/.test(how)) fail(`${at}: a practice's recommended starts with a capital: it reads after "How:"`);
}

/**
 * One product's (or one cloud's) settings, checked to the rubric in data/tooling/BASELINE.md:
 * every row names where it lives, how it is set, its baseline value and why, and the page that
 * documents it; every control it claims must exist, and — when `pinned` is given — be pinned
 * on the drawing the row is shown on, so the Control column never names a chip that is not there.
 */
export function checkSettings(
  where: string,
  settings: ProductSetting[] | undefined,
  ctx: { mitigationIds: Set<string>; pinned?: Set<string>; fail: (msg: string) => void },
) {
  const seen = new Set<string>();
  for (const s of settings ?? []) {
    const at = `${where} setting ${s.id}`;
    if (!/^[a-z][A-Za-z0-9]*$/.test(s.id ?? "")) ctx.fail(`${at}: id must be camelCase`);
    if (seen.has(s.id)) ctx.fail(`${at}: duplicate id`);
    seen.add(s.id);
    for (const key of ["name", "where", "recommended", "why", "url", "verified"] as const) {
      if (!String(s[key] ?? "").trim()) ctx.fail(`${at}: needs ${key}`);
    }
    // A bare `true` or `1` in YAML is not text, and a page shows a non-text value as nothing: quote it.
    for (const key of ["name", "where", "recommended", "why", "default", "requires", "value"] as const) {
      const value = (s as unknown as Record<string, unknown>)[key];
      if (value !== undefined && typeof value !== "string") ctx.fail(`${at}: ${key} must be text; write "${String(value)}" in quotes`);
    }
    if (s.verified && !ISO_DAY.test(s.verified)) ctx.fail(`${at}: verified must be YYYY-MM-DD`);
    // The value to set, in a few words: it is shown as a value, so a sentence does not belong here.
    if (s.value !== undefined && (!s.value.trim() || s.value.trim().length > 60)) ctx.fail(`${at}: value is the recommended value in 1 to 60 characters; the sentence belongs in recommended`);
    if (s.url && !/^https:\/\//.test(s.url)) ctx.fail(`${at}: url must be https`);
    if (!SETTING_AREAS.includes(s.area)) ctx.fail(`${at}: area must be one of ${SETTING_AREAS.join(", ")}`);
    if (s.builtWith !== undefined && (typeof s.builtWith !== "string" || !s.builtWith.trim() || s.builtWith.length > 40)) ctx.fail(`${at}: builtWith names a framework or server in 1 to 40 characters`);
    if (s.product !== undefined && (typeof s.product !== "string" || !s.product.trim() || s.product.length > 60)) ctx.fail(`${at}: product names the product the row belongs to in 1 to 60 characters`);
    if (s.check) {
      // A check reads and never changes: this catalogue does not tell an organisation how to deploy.
      const problem = checkCommandProblem(String(s.check.command ?? ""));
      if (problem) ctx.fail(`${at}: check.command ${problem}`);
      if (!String(s.check.expect ?? "").trim()) ctx.fail(`${at}: check needs expect: what a passing result looks like`);
      if (!/^https:\/\//.test(s.check.url ?? "")) ctx.fail(`${at}: check needs the https address of the command's reference page`);
      if (s.setVia?.length === 1 && s.setVia[0] === "code") ctx.fail(`${at}: a control built in your own code has no vendor command to check it`);
    }
    if (!s.setVia?.length) ctx.fail(`${at}: needs setVia`);
    for (const v of s.setVia ?? []) if (!SETTING_VIAS.includes(v)) ctx.fail(`${at}: setVia ${v} is not one of ${SETTING_VIAS.join(", ")}`);
    checkPractice(at, s, ctx.fail);
    if (!Array.isArray(s.mitigations)) ctx.fail(`${at}: mitigations must be a list (empty when it serves an area, not a pinned control)`);
    for (const id of s.mitigations ?? []) {
      if (!ctx.mitigationIds.has(id)) ctx.fail(`${at}: unknown control ${id}`);
      else if (ctx.pinned && !ctx.pinned.has(id)) ctx.fail(`${at}: ${id} is not pinned on the drawing this setting is shown on`);
    }
  }
}

/** The platforms under data/clouds/ (three clouds and the organisation's own data centre), each with its settings and its implementations. */
export async function loadClouds(
  root: string,
  ctx: {
    archetypes: Archetype[];
    mitigationIds: Set<string>;
    fail: (msg: string) => void;
    toolIds?: Set<string>;
    /** Products that are a service of one platform: their settings count towards that platform's coverage. */
    services?: { id: string; platform: string; architecture: string; mitigations: string[] }[];
  },
): Promise<CloudPlatform[]> {
  const dir = join(root, "data", "clouds");
  let files: string[] = [];
  try {
    files = (await readdir(dir)).filter((f) => f.endsWith(".yaml")).sort();
  } catch {
    return [];
  }
  const archById = new Map(ctx.archetypes.map((a) => [a.id, a]));
  const clouds: CloudPlatform[] = [];
  for (const file of files) {
    const cloud = parse(await readFile(join(dir, file), "utf8")) as CloudPlatform;
    const where = `clouds/${file}`;
    if (!/^cloud[A-Z]/.test(cloud.id ?? "")) ctx.fail(`${where}: id must match ^cloud[A-Z]`);
    if (!cloud.name?.trim() || !cloud.short?.trim()) ctx.fail(`${where}: needs a name and a short name`);
    if (cloud.selfManaged !== undefined && typeof cloud.selfManaged !== "boolean") ctx.fail(`${where}: selfManaged must be true or false`);
    if (cloud.boundary !== undefined && (!cloud.boundary.trim() || cloud.boundary.length > 26)) ctx.fail(`${where}: boundary is the title drawn on the organisation's own boundary: 1 to 26 characters`);
    cloud.settings ??= [];
    cloud.implementations ??= [];
    checkSettings(where, cloud.settings, { mitigationIds: ctx.mitigationIds, fail: ctx.fail });
    const packIds = checkPacks(where, cloud.packs, ctx.fail);
    const recommendedPack = (cloud.packs ?? []).find((p) => p.recommended === true);
    const filled = new Set<string>();
    const optionNames = new Set<string>();
    const settingById = new Map(cloud.settings.map((s) => [s.id, s]));
    const used = new Set<string>();
    const implemented = new Set<string>();
    for (const impl of cloud.implementations) {
      const at = `${where} ${impl.architecture}`;
      const arch = archById.get(impl.architecture);
      if (!arch) {
        ctx.fail(`${at}: unknown architecture`);
        continue;
      }
      if (arch.surface !== "surfaceCloud") ctx.fail(`${at}: cloud implementations are for first-party cloud architectures`);
      if (implemented.has(arch.id)) ctx.fail(`${at}: implemented twice`);
      implemented.add(arch.id);
      if (!impl.asOf?.trim()) ctx.fail(`${at}: needs asOf`);
      if (!impl.reference?.length) ctx.fail(`${at}: needs the cloud's own reference architecture`);
      for (const r of impl.reference ?? []) if (!r.title?.trim() || !r.url?.trim()) ctx.fail(`${at}: a reference needs a title and a url`);
      // Every component drawn is bound to a service or marked as built; governance call-outs and
      // actors are not components.
      const blocks = arch.blocks.filter((b) => b.kind !== "governance" && b.kind !== "actor" && b.kind !== "origin");
      const bound = new Set<string>();
      for (const b of impl.bindings ?? []) {
        if (!arch.blocks.some((x) => x.id === b.block)) ctx.fail(`${at}: binding for unknown block ${b.block}`);
        if (bound.has(b.block)) ctx.fail(`${at}: block ${b.block} bound twice`);
        bound.add(b.block);
        if (!b.service?.trim()) ctx.fail(`${at} ${b.block}: needs a service`);
        const extra = Object.keys(b).filter((k) => !["block", "service", "note", "build", "builtWith", "url", "verified", "options", "watch", "recommended", "recommendedWhy"].includes(k));
        // A comma inside an unquoted service splits it into a stray key: quote the value.
        if (extra.length) ctx.fail(`${at} ${b.block}: unknown field "${extra.join('", "')}" — quote a service or note that contains a comma`);
        if (b.builtWith !== undefined && (typeof b.builtWith !== "string" || !b.builtWith.trim() || b.builtWith.length > 40)) ctx.fail(`${at} ${b.block}: builtWith names a framework or server in 1 to 40 characters`);
        // In its own data centre the organisation chooses every product, so what a box is built with is
        // one of its options. On a provider's cloud, builtWith stays where that cloud's own guide builds
        // the box with the framework.
        if (cloud.selfManaged && packIds.size && b.builtWith !== undefined) ctx.fail(`${at} ${b.block}: a platform with packs lists what a box is built with as an option, not builtWith`);
        const control = arch.blocks.find((x) => x.id === b.block)?.kind === "governance";
        checkOptions(`${at} ${b.block}`, b, packIds, control, ctx.fail);
        checkRecommendedOption(`${at} ${b.block}`, b, recommendedPack, control, ctx.fail);
        for (const o of b.options ?? []) {
          optionNames.add(o.name);
          for (const p of o.packs ?? []) filled.add(p);
        }
        // The platform names where the box runs; the framework is recorded beside it, not inside the name.
        if (/\((Strands|ADK|Microsoft Agent Framework|LangGraph)\)\s*$/.test(b.service ?? "")) ctx.fail(`${at} ${b.block}: name the framework in builtWith, not in brackets after the service`);
      }
      for (const b of blocks) if (!bound.has(b.id)) ctx.fail(`${at}: block ${b.id} (${b.title}) has no binding — name the service or mark it build: true`);
      // What the mapping was checked against. `sources` is authored as block id -> vendor page, so a
      // re-verification rewrites one small map; it is folded onto the bindings here.
      const authored = impl as CloudImplementation & { sources?: Record<string, string> };
      if (impl.verified && !ISO_DAY.test(impl.verified)) ctx.fail(`${at}: verified must be YYYY-MM-DD`);
      for (const [block, url] of Object.entries(authored.sources ?? {})) {
        const binding = impl.bindings.find((b) => b.block === block);
        if (!binding) ctx.fail(`${at}: sources names ${block}, which has no binding`);
        else if (!/^https:\/\//.test(url ?? "")) ctx.fail(`${at}: source for ${block} must be an https address`);
        else binding.url ??= url;
      }
      delete authored.sources;
      if (impl.verified) for (const b of impl.bindings) if (b.url) b.verified = impl.verified;
      // A difference names a real flow or box of the pattern; the drawing marks it there.
      const edgeKeys = new Set(arch.edges.flatMap((e) => [`${e.from}->${e.to}`, `${e.to}->${e.from}`]));
      // A difference is prose: one the drawing can show is drawn with `shape` instead.
      const proseOnly = (where: string, d: object & { at?: string }) => {
        const extra = Object.keys(d).filter((k) => !["at", "text", "url"].includes(k));
        if (extra.length) ctx.fail(`${where}: difference at ${d.at}: unknown field ${extra.join(", ")}${extra.includes("change") ? "; a change of shape is drawn, under shape" : ""}`);
      };
      for (const d of impl.differences ?? []) {
        proseOnly(at, d);
        if (!arch.blocks.some((x) => x.id === d.at) && !edgeKeys.has(d.at)) ctx.fail(`${at}: difference at "${d.at}" is neither a block nor a flow of ${arch.id}`);
        const text = d.text?.trim() ?? "";
        if (!text) ctx.fail(`${at}: difference at ${d.at} needs text`);
        else if (text.length > 380) ctx.fail(`${at}: difference at ${d.at} is ${text.length} characters; keep it to 380`);
        if (d.url && !/^https:\/\//.test(d.url)) ctx.fail(`${at}: difference at ${d.at}: url must be https`);
      }
      for (const n of impl.alsoNeeded ?? []) {
        if (!n.service?.trim() || !n.why?.trim()) ctx.fail(`${at}: an also-needed service needs a name and a reason`);
        if (!CLOUD_ROLES.includes(n.role)) ctx.fail(`${at}: also-needed ${n.service}: role must be one of ${CLOUD_ROLES.join(", ")}`);
        if (n.url && !/^https:\/\//.test(n.url)) ctx.fail(`${at}: also-needed ${n.service}: url must be https`);
      }
      for (const q of impl.quickstart ?? []) if (!q.title?.trim() || !/^https:\/\//.test(q.url ?? "")) ctx.fail(`${at}: a quickstart needs a title and an https address`);
      // Where the platform's drawing has another shape: every change applies cleanly to the
      // pattern, in order, and a hosting variant's apply cleanly on top of the mapping's.
      const shaped = (where: string, field: unknown, before: ShapeChange[] = [], dropsSome = false) => {
        if (field === undefined) {
          // A variant that only drops some of the mapping's changes is drawn with the rest, which must still apply.
          if (dropsSome) for (const p of applyShape(arch, before, { key: where, on: where }).problems) ctx.fail(`${where}: once dropShape is applied, ${p}`);
          return;
        }
        if (!Array.isArray(field) || !field.length) {
          ctx.fail(`${where}: shape is a list of changes`);
          return;
        }
        for (const p of applyShape(arch, [...before, ...(field as ShapeChange[])], { key: where, on: where }).problems) ctx.fail(`${where}: ${p}`);
      };
      shaped(at, impl.shape);
      // Hosting options: the same rows for each, one of them the mapping itself.
      const options = impl.hosting ?? [];
      if (options.length) {
        if (options.filter((o) => o.mapped).length !== 1) ctx.fail(`${at}: exactly one hosting option is mapped: true, the one the components and settings describe`);
        const ids = new Set<string>();
        for (const o of options) {
          const oat = `${at} hosting ${o.id}`;
          if (!/^[a-z][A-Za-z0-9]*$/.test(o.id ?? "") || ids.has(o.id)) ctx.fail(`${oat}: id must be camelCase and unique`);
          ids.add(o.id);
          if (!HOSTING_KINDS.includes(o.kind)) ctx.fail(`${oat}: kind must be one of ${HOSTING_KINDS.join(", ")}`);
          if (!o.name?.trim()) ctx.fail(`${oat}: needs a name`);
          if (o.url && !/^https:\/\//.test(o.url)) ctx.fail(`${oat}: url must be https`);
          for (const [key, label] of HOSTING_COMPARE) {
            const text = String(o.compare?.[key] ?? "").trim();
            if (!text) ctx.fail(`${oat}: compare needs "${key}" (${label}); every option answers the same rows`);
            else if (text.length > 190) ctx.fail(`${oat}: compare.${key} is ${text.length} characters; keep it to 190`);
          }
          const unknownRows = Object.keys(o.compare ?? {}).filter((k) => !HOSTING_COMPARE.some(([key]) => key === k));
          if (unknownRows.length) ctx.fail(`${oat}: unknown compare row ${unknownRows.join(", ")}`);
          for (const u of o.sources ?? []) if (!/^https:\/\//.test(u)) ctx.fail(`${oat}: a source must be an https address`);
          // Only a variant of this pattern changes its shape; the mapped option's changes are the mapping's.
          // A variant may drop the mapping's changes that do not hold for it, by id, and is drawn with the rest.
          const dropShape: unknown = o.dropShape;
          const changeIds = new Set((impl.shape ?? []).map((c) => c.id).filter(Boolean));
          if (dropShape !== undefined && (o.mapped || o.kind === "managed")) ctx.fail(`${oat}: dropShape is for a variant: ${o.mapped ? "the mapped option is the mapping itself and drops none of its own changes" : "a managed option is not drawn on this pattern"}`);
          else if (dropShape !== undefined && (!Array.isArray(dropShape) || !dropShape.length)) ctx.fail(`${oat}: dropShape is a list of the ids of the mapping's changes of shape`);
          else if (dropShape !== undefined) {
            const seen = new Set<string>();
            for (const id of dropShape as unknown[]) {
              if (typeof id !== "string" || !changeIds.has(id)) ctx.fail(`${oat}: dropShape names ${String(id)}, which is not the id of a change in the mapping's shape${changeIds.size ? ` (${[...changeIds].join(", ")})` : ""}`);
              else if (seen.has(id)) ctx.fail(`${oat}: dropShape names ${id} twice`);
              seen.add(String(id));
            }
          }
          if (o.shape !== undefined && (o.mapped || o.kind === "managed")) ctx.fail(`${oat}: ${o.mapped ? "the mapped option is the mapping itself; put its shape there" : "a managed option is not drawn on this pattern, so it changes no shape here"}`);
          else if (!o.mapped && o.kind !== "managed") {
            const dropped = new Set(Array.isArray(dropShape) ? (dropShape as string[]) : []);
            shaped(oat, o.shape, (impl.shape ?? []).filter((c) => !c.id || !dropped.has(c.id)), dropped.size > 0);
          }
          if (o.kind === "managed") {
            // The vendor runs it there. A managed agent is drawn as another pattern, which the option names.
            if (o.pattern && !archById.has(o.pattern)) ctx.fail(`${oat}: unknown pattern ${o.pattern}`);
            if (o.mapped || o.bindings?.length || o.addSettings?.length) ctx.fail(`${oat}: on a managed option the vendor runs it, so it is not a variant of this pattern and has no components or settings here`);
            if (o.tool && ctx.toolIds && !ctx.toolIds.has(o.tool)) ctx.fail(`${oat}: unknown tool ${o.tool}`);
            for (const x of o.offers ?? []) if (!x.name?.trim() || !x.what?.trim()) ctx.fail(`${oat}: each offer needs a name and what it is`);
            continue;
          }
          if (o.mapped) {
            if (o.bindings?.length || o.addSettings?.length || o.dropSettings?.length) ctx.fail(`${oat}: the mapped option is the mapping itself; put its components and settings there`);
            continue;
          }
          // A variant states only what changes, and must still deliver every pinned control.
          const seenBlocks = new Set<string>();
          for (const b of o.bindings ?? []) {
            if (!impl.bindings.some((x) => x.block === b.block)) ctx.fail(`${oat}: binding for ${b.block}, which the mapping does not bind`);
            if (seenBlocks.has(b.block)) ctx.fail(`${oat}: block ${b.block} bound twice`);
            seenBlocks.add(b.block);
            if (!b.service?.trim()) ctx.fail(`${oat} ${b.block}: needs a service`);
            if (b.url && !/^https:\/\//.test(b.url)) ctx.fail(`${oat} ${b.block}: url must be https`);
            if (b.recommended !== undefined || b.recommendedWhy !== undefined) ctx.fail(`${oat} ${b.block}: a hosting variant names what it runs; the recommended option is authored on the mapping's own binding`);
            if (cloud.selfManaged && packIds.size && b.builtWith !== undefined) ctx.fail(`${oat} ${b.block}: a platform with packs lists what a box is built with as an option, not builtWith`);
          }
          for (const id of o.dropSettings ?? []) if (!(impl.settings ?? []).includes(id)) ctx.fail(`${oat}: drops ${id}, which the mapping does not list`);
          for (const id of o.addSettings ?? []) {
            if (!settingById.has(id)) ctx.fail(`${oat}: adds unknown setting ${id}`);
            used.add(id);
          }
          const dropped = new Set(o.dropSettings ?? []);
          const kept = [...(impl.settings ?? []).filter((id) => !dropped.has(id)), ...(o.addSettings ?? [])];
          const covered = new Set(kept.flatMap((id) => settingById.get(id)?.mitigations ?? []));
          for (const id of arch.mitigations) if (!covered.has(id)) ctx.fail(`${oat}: pinned control ${id} has no setting once the dropped ones are gone`);
          // A difference the variant drops is one of the mapping's, named by where it is.
          for (const at2 of o.dropDifferences ?? []) if (!(impl.differences ?? []).some((d) => d.at === at2)) ctx.fail(`${oat}: dropDifferences names ${at2}, which is not where one of the mapping's differences is`);
          for (const d of o.differences ?? []) {
            proseOnly(oat, d);
            if (!arch.blocks.some((x) => x.id === d.at) && !edgeKeys.has(d.at)) ctx.fail(`${oat}: difference at "${d.at}" is neither a block nor a flow of ${arch.id}`);
            if (!d.text?.trim() || d.text.length > 380) ctx.fail(`${oat}: difference at ${d.at} needs text of at most 380 characters`);
          }
          for (const n of o.alsoNeeded ?? []) {
            if (!n.service?.trim() || !n.why?.trim()) ctx.fail(`${oat}: an also-needed service needs a name and a reason`);
            if (!CLOUD_ROLES.includes(n.role)) ctx.fail(`${oat}: also-needed ${n.service}: role must be one of ${CLOUD_ROLES.join(", ")}`);
          }
        }
      }
      const pinned = new Set(arch.mitigations);
      for (const id of impl.settings ?? []) {
        const s = settingById.get(id);
        if (!s) {
          ctx.fail(`${at}: unknown setting ${id}`);
          continue;
        }
        used.add(id);
        const off = s.mitigations.filter((c) => !pinned.has(c));
        if (s.mitigations.length && off.length === s.mitigations.length)
          ctx.fail(`${at}: setting ${id} delivers nothing pinned here (${off.join(", ")})`);
      }
      // Every pinned control has at least one row: a cloud setting or a line of our own code.
      // Where the pattern is a service of this platform, the service's own settings count too.
      const delivered = new Set((impl.settings ?? []).flatMap((id) => settingById.get(id)?.mitigations ?? []));
      const serviceDelivered = new Set<string>();
      for (const sv of ctx.services ?? []) if (sv.platform === cloud.id && sv.architecture === arch.id) for (const id of sv.mitigations) serviceDelivered.add(id);
      for (const id of serviceDelivered) delivered.add(id);
      for (const id of arch.mitigations) if (!delivered.has(id)) ctx.fail(`${at}: pinned control ${id} has no setting or code row`);
      // A recommended stack is a whole stack: once one box recommends an option, every component box
      // with options does, and every pinned control keeps a row with those products in the boxes.
      const recommending = impl.bindings.filter((b) => b.recommended !== undefined);
      if (recommending.length) {
        const isControl = (block: string) => arch.blocks.find((x) => x.id === block)?.kind === "governance";
        for (const b of impl.bindings) if (b.options?.length && b.recommended === undefined && !isControl(b.block)) ctx.fail(`${at} ${b.block}: the mapping recommends options on other boxes, so this box with options needs recommended and recommendedWhy too`);
        const rows = (impl.settings ?? []).map((id) => settingById.get(id)).filter((s): s is ProductSetting => Boolean(s));
        // Read by component, a row is "Set to" only when it is a setting: on a platform, a row set
        // only in your own code is no platform setting, so it is a practice ("How:").
        const listed = new Set([...(impl.settings ?? []), ...(impl.hosting ?? []).flatMap((o) => o.addSettings ?? [])]);
        for (const id of listed) {
          const s = settingById.get(id);
          if (s && s.setVia?.length === 1 && s.setVia[0] === "code" && s.practice !== true)
            ctx.fail(`${where} setting ${id}: shown on ${arch.id}, whose stack is recommended, and set only in your own code, so it is a practice, not a setting: mark it practice: true and write recommended as one "how" sentence`);
        }
        const shown = rowsUnderRecommended(arch, impl, recommendedPack, rows);
        const covered = new Set([...shown.flatMap((s) => s.mitigations), ...serviceDelivered]);
        for (const id of arch.mitigations) {
          if (covered.has(id)) continue;
          const hidden = rows.filter((s) => s.mitigations.includes(id)).map((s) => `${s.id} (${s.product})`);
          ctx.fail(`${at}: with the recommended options pinned control ${id} has no row left; the rows that deliver it belong to products not recommended: ${hidden.join(", ")}`);
        }
      }
    }
    for (const s of cloud.settings) if (!used.has(s.id)) ctx.fail(`${where}: setting ${s.id} is used by no implementation`);
    // Every pack is the product of at least one box, and every row's product is one of the options.
    for (const id of packIds) if (!filled.has(id)) ctx.fail(`${where}: pack ${id} fills no box: no option lists it`);
    for (const s of cloud.settings) {
      if (s.product === undefined) continue;
      if (!packIds.size) ctx.fail(`${where} setting ${s.id}: product tags a row on a platform whose boxes carry options; this one has no packs`);
      else if (![...optionNames].some((n) => namesProduct(n, s.product!))) ctx.fail(`${where} setting ${s.id}: product "${s.product}" names no option on this platform`);
    }
    for (const n of cloud.notOffered ?? []) {
      const arch = archById.get(n.architecture);
      if (!arch || arch.surface !== "surfaceCloud") ctx.fail(`${where}: notOffered names ${n.architecture}, which is not a hosted pattern`);
      if (cloud.implementations.some((i) => i.architecture === n.architecture)) ctx.fail(`${where}: ${n.architecture} is both mapped and listed under notOffered`);
      if (!n.why?.trim()) ctx.fail(`${where}: notOffered ${n.architecture} needs a why`);
      if (n.instead && !archById.has(n.instead)) ctx.fail(`${where}: notOffered ${n.architecture}: unknown pattern ${n.instead}`);
    }
    clouds.push(cloud);
  }
  return clouds;
}

/** The organisation's products file (data/org/products.yaml): every key a tool or cloud, every setting one it lists. */
export async function loadProductStatus(root: string, tools: Tool[], clouds: CloudPlatform[]): Promise<Record<string, ProductStatusEntry>> {
  const doc = parse(await readFile(join(root, "data/org/products.yaml"), "utf8")) as { products?: Record<string, ProductStatusEntry> | null };
  return checkProductStatus(doc, tools, clouds);
}

/** The checks on the products section, apart from reading the file, so they can be run on any document. */
export function checkProductStatus(
  doc: { products?: Record<string, ProductStatusEntry> | null } | null,
  tools: Tool[],
  clouds: CloudPlatform[],
): Record<string, ProductStatusEntry> {
  const settingsOf = new Map<string, Set<string>>([
    ...tools.map((t) => [t.id, new Set((t.settings ?? []).map((s) => s.id))] as const),
    ...clouds.map((c) => [c.id, new Set(c.settings.map((s) => s.id))] as const),
  ]);
  const check = (ok: unknown, msg: string) => { if (!ok) throw new Error(`org/products.yaml: ${msg}`); };
  const out: Record<string, ProductStatusEntry> = {};
  for (const [id, entry] of Object.entries(doc?.products ?? {})) {
    const known = settingsOf.get(id);
    check(known, `unknown product ${id} — use a tool id from data/tooling/ or a cloud id from data/clouds/`);
    check(entry && typeof entry === "object", `${id} needs a status, a note or settings`);
    const extra = Object.keys(entry).filter((k) => !["status", "note", "settings", "components", "hosting"].includes(k));
    check(!extra.length, `${id} has unknown field ${extra.join(", ")}`);
    check(entry.status === undefined || ADOPTION_STATUSES.includes(entry.status), `${id} status must be one of ${ADOPTION_STATUSES.join(", ")}`);
    for (const [sid, s] of Object.entries(entry.settings ?? {})) {
      check(known!.has(sid), `${id} has no setting ${sid}`);
      check(s?.status === undefined || ADOPTION_STATUSES.includes(s.status), `${id}.${sid} status must be one of ${ADOPTION_STATUSES.join(", ")}`);
      check(s?.link === undefined || /^https:\/\//.test(s.link), `${id}.${sid} link must be an https address`);
    }
    // What the organisation runs for a component in place of the reference service.
    const cloud = clouds.find((c) => c.id === id);
    // Which ways of hosting it has approved.
    check(!entry.hosting || cloud, `${id} is a tool; hosting options are recorded on a cloud or on-premises entry`);
    for (const [optionId, h] of Object.entries(entry.hosting ?? {})) {
      check(cloud!.implementations.some((i) => i.hosting?.some((o) => o.id === optionId)), `${id}.hosting ${optionId}: no hosting option with that id on any pattern mapped onto ${id}`);
      check(h?.status === undefined || ADOPTION_STATUSES.includes(h.status), `${id}.hosting ${optionId} status must be one of ${ADOPTION_STATUSES.join(", ")}`);
    }
    check(!entry.components || cloud, `${id} is a tool; components are recorded on a cloud or on-premises entry`);
    for (const [key, choice] of Object.entries(entry.components ?? {})) {
      const [archId, blockId] = key.includes("/") ? key.split("/") : [null, key];
      const impls = cloud!.implementations.filter((i) => !archId || i.architecture === archId);
      check(impls.length, `${id}.components ${key}: ${archId} is not a pattern mapped onto ${id}`);
      check(impls.some((i) => i.bindings.some((b) => b.block === blockId)), `${id}.components ${key}: no component "${blockId}" ${archId ? `on ${archId}` : "on any pattern mapped onto it"}`);
      check(typeof choice?.uses === "string" && choice.uses.trim(), `${id}.components ${key} needs uses: what your organisation runs there`);
      check(choice.uses.length <= 60, `${id}.components ${key}: uses is ${choice.uses.length} characters; keep it to 60, it is printed inside the box`);
      check(choice.link === undefined || /^https:\/\//.test(choice.link), `${id}.components ${key} link must be an https address`);
      const unknown = Object.keys(choice).filter((k) => !["uses", "link", "note"].includes(k));
      check(!unknown.length, `${id}.components ${key} has unknown field ${unknown.join(", ")}`);
    }
    out[id] = entry;
  }
  return out;
}
