/**
 * How to implement each setting row (data/implement/<product>.yaml, rules in its README.md): read,
 * checked against the rows they implement, and written to public/data/implement/<product>.json for
 * the browser. Never in dataset.json: code and steps for every row would ride in the bundle every
 * page loads, and Enable only needs them when a control is opened.
 */
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parse } from "yaml";
import { IMPLEMENT_LANGS, type Implementation, type ProductImplementations, type ProductSetting } from "../../src/lib/types";

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const STEP_MAX = 320;
const STEPS_MAX = 10;
const NOTE_MAX = 280;
const LABEL_MAX = 60;
/** Words that make a step advice rather than a click (README rule 3). */
const ADVICE = /\b(consider|as appropriate|if needed|where possible)\b/i;
/**
 * What must never be in a published block (README rule 4): an AWS key id, an API key, a twelve-digit
 * account id, a private key. Twelve digits that end a GUID (a built-in role or policy id such as
 * 00000000-0000-0000-0000-000000000002) are a published identifier, not an account.
 */
const SECRETS: [RegExp, string][] = [
  [/\bAKIA[0-9A-Z]{16}\b/, "an AWS access key id"],
  [/\bsk-(ant-)?[A-Za-z0-9_-]{20,}/, "an API key"],
  [/(?<![\d<])(?<![0-9a-fA-F]{4}-)\d{12}(?![\d>])/, "a twelve-digit account id"],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "a private key"],
];
const ENTRY_KEYS = new Set(["verified", "steps", "code", "note"]);
const CODE_KEYS = new Set(["lang", "label", "url", "text"]);

/**
 * Every file under data/implement/, checked: the product exists, every entry is one of its rows,
 * and every entry keeps the README's rules. `rows` gives a product's setting rows by its id (a tool,
 * or a platform with its services' rows).
 */
export async function loadImplementations(root: string, ctx: { rows: (productId: string) => ProductSetting[] | undefined; fail: (msg: string) => void }): Promise<ProductImplementations[]> {
  const dir = join(root, "data", "implement");
  let files: string[] = [];
  try {
    files = (await readdir(dir)).filter((f) => f.endsWith(".yaml")).sort();
  } catch {
    return [];
  }
  const out: ProductImplementations[] = [];
  for (const file of files) {
    const where = `implement/${file}`;
    const doc = parse(await readFile(join(dir, file), "utf8")) as ProductImplementations;
    if (!doc || typeof doc !== "object") {
      ctx.fail(`${where}: empty`);
      continue;
    }
    if (`${doc.product}.yaml` !== file) ctx.fail(`${where}: product is ${doc.product}; the file is named for its product`);
    const rows = ctx.rows(doc.product);
    if (!rows) {
      ctx.fail(`${where}: ${doc.product} is not a tool in data/tooling or a platform in data/clouds`);
      continue;
    }
    const byId = new Map(rows.map((r) => [r.id, r]));
    for (const [id, entry] of Object.entries(doc.settings ?? {})) {
      const at = `${where} ${id}`;
      if (!byId.has(id)) ctx.fail(`${at}: ${doc.product} has no setting ${id}`);
      checkEntry(at, entry, ctx.fail);
    }
    out.push({ product: doc.product, settings: doc.settings ?? {} });
  }
  return out;
}

function checkEntry(at: string, e: Implementation, fail: (msg: string) => void) {
  if (!e || typeof e !== "object") return fail(`${at}: an entry has verified and steps or code`);
  const extra = Object.keys(e).filter((k) => !ENTRY_KEYS.has(k));
  if (extra.length) fail(`${at}: unknown field ${extra.join(", ")}`);
  if (!ISO_DAY.test(String(e.verified ?? ""))) fail(`${at}: verified is the day it was checked, YYYY-MM-DD in quotes`);
  if (!e.steps?.length && !e.code?.length) fail(`${at}: needs steps, code or both`);
  if (e.steps !== undefined) {
    if (!Array.isArray(e.steps)) fail(`${at}: steps is a list`);
    else {
      if (e.steps.length > STEPS_MAX) fail(`${at}: ${e.steps.length} steps; at most ${STEPS_MAX}, one click or field each`);
      e.steps.forEach((step, i) => {
        if (typeof step !== "string" || !step.trim()) return fail(`${at}: step ${i + 1} is text`);
        if (step.length > STEP_MAX) fail(`${at}: step ${i + 1} is ${step.length} characters; one action in at most ${STEP_MAX}`);
        if (ADVICE.test(step)) fail(`${at}: step ${i + 1} says "${step.match(ADVICE)![0]}": a step is a click, not advice`);
      });
    }
  }
  if (e.note !== undefined && (typeof e.note !== "string" || !e.note.trim() || e.note.length > NOTE_MAX)) fail(`${at}: note is one sentence of at most ${NOTE_MAX} characters`);
  for (const [i, c] of (e.code ?? []).entries()) {
    const cat = `${at} code ${i + 1}`;
    const extraKeys = Object.keys(c ?? {}).filter((k) => !CODE_KEYS.has(k));
    if (extraKeys.length) fail(`${cat}: unknown field ${extraKeys.join(", ")}`);
    if (!IMPLEMENT_LANGS.includes(c.lang)) fail(`${cat}: lang is one of ${IMPLEMENT_LANGS.join(", ")}`);
    if (!String(c.label ?? "").trim() || String(c.label).length > LABEL_MAX) fail(`${cat}: label says what it is in 1 to ${LABEL_MAX} characters`);
    if (!/^https:\/\//.test(String(c.url ?? ""))) fail(`${cat}: url is the https reference page its names are spelled as on`);
    const text = String(c.text ?? "");
    if (!text.trim()) fail(`${cat}: text is the code`);
    for (const [re, what] of SECRETS) if (re.test(text)) fail(`${cat}: holds what looks like ${what}; use a <placeholder>`);
  }
}

/** public/data/implement/<product>.json, one per product, emptied first so a removed file leaves nothing behind. */
export async function writeImplementations(root: string, all: ProductImplementations[]) {
  const dir = join(root, "public", "data", "implement");
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  for (const p of all) await writeFile(join(dir, `${p.product}.json`), JSON.stringify(p) + "\n");
}
