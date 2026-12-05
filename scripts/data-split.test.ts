/**
 * The browser's copy of the dataset (src/lib/data-split.ts): the light copy every page bundles and
 * the patches a page loads. Every patch must bring back exactly what its page reads, patches must
 * come to the whole dataset in any order, and the built bundle must carry none of the detail.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { dataset } from "../src/lib/data";
import {
  ARCHETYPE_DETAIL,
  ARCHETYPE_UNREAD,
  TOOL_DETAIL,
  allPatches,
  applyPatch,
  cloudPatch,
  controlPatch,
  isOnPattern,
  lightDataset,
  patchPath,
  patternPatch,
  type DataPatch,
} from "../src/lib/data-split";
import type { Dataset, ProductSetting } from "../src/lib/types";

/** As the browser has it: written to JSON and read back, sharing nothing with the dataset. */
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const full = clone(dataset);
const light = () => clone(lightDataset(full));
const patched = (...patches: DataPatch[]) => {
  const ds = light();
  for (const p of patches) applyPatch(ds, clone(p));
  return ds;
};
const without = <T extends object>(o: T, keys: readonly string[]) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));
const delivers = (controlId: string) => (s: ProductSetting) => s.mitigations.includes(controlId);

test("the light copy leaves out the detail and keeps what lists, search, links and drawings read", () => {
  const ds = light();
  assert.equal(ds.partial, true);
  assert.equal(full.partial, undefined, "dataset.json is never marked partial");
  for (const [i, tool] of ds.tools.entries()) {
    const whole = full.tools[i];
    for (const key of TOOL_DETAIL) assert.ok(!(key in tool), `${tool.id}: ${key} is detail`);
    for (const key of ["id", "name", "vendor", "family", "architecture", "platform", "fills", "builder", "asOf"] as const) assert.deepEqual(tool[key], whole[key], `${tool.id}: ${key}`);
    assert.deepEqual(tool.variants?.map((v) => v.name), whole.variants?.map((v) => v.name), `${tool.id}: variants by name`);
  }
  for (const [i, a] of ds.archetypes.entries()) assert.deepEqual(a, without(full.archetypes[i], [...ARCHETYPE_DETAIL, ...ARCHETYPE_UNREAD]), a.id);
  for (const [i, cloud] of ds.clouds.entries()) {
    const whole = full.clouds[i];
    assert.deepEqual(cloud.settings, [], cloud.id);
    for (const [j, impl] of cloud.implementations.entries()) {
      const mapped = whole.implementations[j];
      const at = `${cloud.id} ${impl.architecture}`;
      assert.equal(impl.architecture, mapped.architecture, at);
      assert.deepEqual(impl.settings, mapped.settings, at);
      // Every drawing sizes its boxes for every platform's words, so these are the drawing's.
      assert.deepEqual(impl.bindings.map((b) => [b.block, b.service, b.build]), mapped.bindings.map((b) => [b.block, b.service, b.build]), `${at}: bindings`);
      assert.deepEqual(impl.hosting?.map((o) => [o.id, o.kind, o.pattern, o.mapped]), mapped.hosting?.map((o) => [o.id, o.kind, o.pattern, o.mapped]), `${at}: hosting`);
    }
  }
  for (const [i, m] of ds.threatModels.entries()) assert.deepEqual(m.threats.map((t) => [t.id, t.title, t.rating]), full.threatModels[i].threats.map((t) => [t.id, t.title, t.rating]), m.pattern);
  // What every page loads: a small part of the whole.
  const size = (x: unknown) => JSON.stringify(x).length;
  assert.ok(size(ds) < size(full) / 3, `the light copy is ${size(ds)} bytes of ${size(full)}`);
});

test("a pattern's patch brings back everything its page reads", () => {
  for (const archetype of full.archetypes) {
    const ds = patched(patternPatch(full, archetype.id));
    const at = archetype.id;
    assert.deepEqual(ds.archetypes.find((a) => a.id === at), without(archetype, ARCHETYPE_UNREAD), at);
    const tools = full.tools.filter((t) => isOnPattern(t, at));
    for (const tool of tools) assert.deepEqual(ds.tools.find((t) => t.id === tool.id), tool, `${at}: ${tool.id}`);
    assert.deepEqual(ds.threatModels.find((m) => m.pattern === at), full.threatModels.find((m) => m.pattern === at), `${at}: threat model`);
    for (const cloud of full.clouds) {
      const impl = cloud.implementations.find((i) => i.architecture === at);
      if (!impl) continue;
      const own = ds.clouds.find((c) => c.id === cloud.id)!;
      assert.deepEqual(own.implementations.find((i) => i.architecture === at), impl, `${at} on ${cloud.id}`);
      assert.deepEqual(own.packs, cloud.packs, `${at} on ${cloud.id}: packs`);
      for (const id of [...impl.settings, ...(impl.hosting ?? []).flatMap((o) => o.addSettings ?? [])]) {
        assert.deepEqual(own.settings.find((s) => s.id === id), cloud.settings.find((s) => s.id === id), `${at} on ${cloud.id}: setting ${id}`);
      }
    }
  }
});

test("a platform's patch brings the platform back in full, with its own services", () => {
  for (const cloud of full.clouds) {
    const ds = patched(cloudPatch(full, cloud.id));
    assert.deepEqual(ds.clouds.find((c) => c.id === cloud.id), cloud, cloud.id);
    for (const tool of full.tools.filter((t) => t.platform === cloud.id)) assert.deepEqual(ds.tools.find((t) => t.id === tool.id), tool, `${cloud.id}: ${tool.id}`);
  }
});

test("a control's patch brings back every platform's setting that delivers it, and every platform service's", () => {
  for (const { id } of full.mitigations) {
    const ds = patched(controlPatch(full, id));
    for (const cloud of full.clouds) assert.deepEqual(ds.clouds.find((c) => c.id === cloud.id)!.settings.filter(delivers(id)), cloud.settings.filter(delivers(id)), `${id} on ${cloud.id}`);
    for (const tool of full.tools.filter((t) => t.platform)) {
      assert.deepEqual(ds.tools.find((t) => t.id === tool.id)!.settings?.filter(delivers(id)) ?? [], (tool.settings ?? []).filter(delivers(id)), `${id}: ${tool.id}`);
    }
  }
});

test("patches in any order, and twice over, come to the whole dataset, and keep the rows a page already holds", () => {
  const patches = allPatches(full).map(([, p]) => p);
  // Controls first, then patterns, then platforms; then all of it again, the other way round.
  const order = [...patches].reverse();
  const ds: Dataset = patched(...order, ...patches);
  assert.deepEqual(ds.tools, full.tools);
  assert.deepEqual(ds.clouds, full.clouds);
  assert.deepEqual(ds.threatModels, full.threatModels);
  assert.deepEqual(ds.archetypes, full.archetypes.map((a) => without(a, ARCHETYPE_UNREAD)));

  // A setting a control's patch brought in is the same row once its platform is loaded in full.
  const cloud = full.clouds.find((c) => c.settings.some((s) => s.mitigations.length))!;
  const control = cloud.settings.find((s) => s.mitigations.length)!.mitigations[0];
  const one = light();
  applyPatch(one, clone(controlPatch(full, control)));
  const held = one.clouds.find((c) => c.id === cloud.id)!.settings.find(delivers(control))!;
  applyPatch(one, clone(cloudPatch(full, cloud.id)));
  const after = one.clouds.find((c) => c.id === cloud.id)!;
  assert.ok(after.settings.includes(held), "the row held is the row in the list");
  assert.deepEqual(after.settings.map((s) => s.id), cloud.settings.map((s) => s.id), "in the platform's order");
});

// --- The built site ---------------------------------------------------------------------------

const OUT = join(process.cwd(), "out");
const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]));
/** Long plain strings anywhere in a value: text that would show in a chunk as it is, whatever the quoting. */
const plainStrings = (value: unknown, out: string[] = []): string[] => {
  if (typeof value === "string") {
    if (/^[A-Za-z0-9 ,.;:()-]{50,}$/.test(value)) out.push(value);
  } else if (Array.isArray(value)) value.forEach((v) => plainStrings(v, out));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => plainStrings(v, out));
  return out;
};

test("in the built site no JavaScript chunk carries the detail, and every patch is served", { skip: !existsSync(join(OUT, "_next")) && "no out/: npm run build first" }, () => {
  const chunks = walk(join(OUT, "_next")).filter((f) => f.endsWith(".js")).map((f) => [f, readFileSync(f, "utf8")] as const);
  const lightText = JSON.stringify(lightDataset(full));
  // The needle finds what is in the bundle: a pattern's own words are.
  const kept = plainStrings(lightDataset(full).archetypes)[0];
  assert.ok(kept && chunks.some(([, js]) => js.includes(kept)), `"${kept}" is in the bundle`);
  const detail = plainStrings([full.tools.map((t) => [t.controls, t.settings, t.facts]), full.clouds.map((c) => [c.settings, c.implementations.map((i) => i.alsoNeeded)])]).filter((s) => !lightText.includes(s));
  assert.ok(detail.length > 100, "enough needles");
  for (const needle of detail.filter((_, i) => i % 25 === 0)) {
    const hit = chunks.find(([, js]) => js.includes(needle));
    assert.ok(!hit, `"${needle.slice(0, 60)}…" is in ${hit && relative(OUT, hit[0])}: the detail has crept back into the bundle (rebuild if out/ is stale)`);
  }
  for (const [name] of allPatches(full)) assert.ok(existsSync(join(OUT, decodeURIComponent(patchPath(name)))), `out${patchPath(name)}`);
});
