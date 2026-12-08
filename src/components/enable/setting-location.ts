/**
 * Where a setting is set, read from its `where`, so an open control can group its rows by the
 * place a person goes to set them: a configuration file (managed-settings.json, config.yaml), an
 * admin console (claude.ai Organization settings, Power Platform admin center), a device policy,
 * the environment, an API or CLI call, your own code, or a practice.
 *
 * `where` is written the same way across the registry: "<file or policy> → <key>" for a key in a
 * file or policy, "<console> › <page> › <setting>" for a console path, anything else free text.
 * The group is the part before the first → or ›; the row is labelled with what follows.
 */
import type { ProductSetting, SettingVia } from "@/lib/types";
import { SETTING_VIA_META } from "./labels";

export type LocationKind = "file" | "console" | "policy" | "environment" | "api" | "code" | "cloud" | "cluster" | "identity" | "practice" | "other";

export interface SettingLocation {
  kind: LocationKind;
  /** The group's name: the file, the console, the policy; or the way of setting it. */
  label: string;
  /** The whole location as the row gives it, where it says more than the label. */
  full?: string;
  /** What to set within it: the key in a file, the rest of the path in a console. */
  key: string;
  /** True when the key is the exact key to write (a file, a policy, the environment). */
  literalKey: boolean;
  /** True when the row names no place, so the group is named by how it is set alone. */
  fallback?: boolean;
  /** For a file: the format a copy is given in. */
  format?: "json" | "toml" | "yaml";
}

/** The group a row with no → or › falls in, by how it is set. */
const BY_VIA: Record<SettingVia, { kind: LocationKind; label: string }> = {
  code: { kind: "code", label: "In your code" },
  apiCli: { kind: "api", label: "API or CLI" },
  configFile: { kind: "other", label: "Configuration" },
  mdm: { kind: "policy", label: "Device policy (MDM)" },
  adminConsole: { kind: "console", label: "Admin console" },
  identityProvider: { kind: "identity", label: "Identity provider" },
  cloudPolicy: { kind: "cloud", label: "Cloud policy" },
  clusterPolicy: { kind: "cluster", label: "Cluster policy" },
};

/** What a group of each kind is called above its name. */
export const KIND_WORDS: Record<LocationKind, string> = {
  file: "Config file",
  console: "Admin console",
  policy: "Device policy",
  environment: "Environment",
  api: "API or CLI",
  code: "Your code",
  cloud: "Cloud setting",
  cluster: "Cluster setting",
  identity: "Identity provider",
  practice: "Practice",
  other: "Setting",
};

const FILE = /(?:^|[\s(])(~?\/?(?:[\w.-]+\/)*[\w.-]*\.(json|jsonc|toml|ya?ml|ini|env|plist))\b/i;
const ENV = /\benvironment\b|^env\b|\.env\b/i;
const POLICY = /\bpolic(y|ies)\b|\bADMX\b|\bHKLM\\|\bplist\b|\bprofile\b/i;

/** A file named in words, not by name: "Self-hosted server settings file". */
const SETTINGS_FILE = /\b(settings|config(uration)?) file\b/i;
/** A console page that edits the file's keys: Managed settings, Edit as TOML. */
const EDITOR = /\bmanaged settings\b|\bedit as (json|toml)\b/i;

const formatOf = (ext: string): SettingLocation["format"] => {
  const e = ext.toLowerCase();
  return e === "json" || e === "jsonc" ? "json" : e === "toml" ? "toml" : e === "yaml" || e === "yml" ? "yaml" : undefined;
};

const clean = (t: string) =>
  t
    .replace(/\s*\([^()]*\)/g, "")
    .split(";")[0]
    .replace(/\s+/g, " ")
    .replace(/^[\s›,:-]+|[\s›,:-]+$/g, "")
    .trim();

/** The kind of a console-style path, from how the row is set. */
function consoleKind(via: SettingVia[]): LocationKind {
  if (via.includes("adminConsole")) return "console";
  if (via.includes("cloudPolicy")) return "cloud";
  if (via.includes("identityProvider")) return "identity";
  if (via.includes("clusterPolicy")) return "cluster";
  if (via.includes("mdm")) return "policy";
  if (via.includes("apiCli")) return "api";
  if (via.includes("code")) return "code";
  return "console";
}

export function locationOf(s: ProductSetting): SettingLocation {
  if (s.practice) return { kind: "practice", label: "Practices", key: s.name, literalKey: false };
  const where = s.where.trim();
  const arrow = where.indexOf("→");
  const chevron = where.indexOf("›");
  if (arrow > 0) {
    const before = where.slice(0, arrow).trim();
    const key = clean(where.slice(arrow + 1)) || s.name;
    const file = before.match(FILE);
    if (file) return { kind: "file", label: file[1], full: before !== file[1] ? before : undefined, key, literalKey: true, format: formatOf(file[2]) };
    const label = clean(before) || before;
    const kind: LocationKind = SETTINGS_FILE.test(before) ? "file" : ENV.test(before) ? "environment" : POLICY.test(before) ? "policy" : consoleKind(s.setVia);
    // A settings editor in a console (claude.ai › Claude Code › Managed settings, Edit as TOML) takes the same keys as the file.
    const format = EDITOR.test(before) ? (/toml/i.test(before) ? "toml" : "json") : undefined;
    return { kind, label, full: before !== label ? before : undefined, key, literalKey: kind !== "console" || Boolean(format), format };
  }
  if (chevron > 0) {
    const head = where.slice(0, chevron).trim();
    const label = clean(head) || head;
    const rest = clean(where.slice(chevron + 1).split(/\s+›\s+/).map((p) => p.trim()).filter((p) => p && !/^\([^)]*\)$/.test(p)).join(" › "));
    const file = head.match(FILE);
    if (file) return { kind: "file", label, key: rest || s.name, literalKey: true, format: formatOf(file[2]) };
    return { kind: SETTINGS_FILE.test(head) ? "file" : consoleKind(s.setVia), label, key: rest || s.name, literalKey: false };
  }
  const first = BY_VIA[s.setVia[0]] ?? BY_VIA.configFile;
  return { kind: first.kind, label: first.label, key: s.name, literalKey: false, fallback: true };
}

// --- Groups -----------------------------------------------------------------------------------

export interface LocationGroup<R> {
  /** Unique within the control: the product and the place. */
  id: string;
  location: SettingLocation;
  rows: R[];
}

/** Rows grouped by where they are set, in the order each place first appears; one product's places stay together. */
export function groupByLocation<R extends { product: { id: string }; setting: ProductSetting }>(rows: R[]): LocationGroup<R>[] {
  const groups = new Map<string, LocationGroup<R>>();
  for (const row of rows) {
    const location = locationOf(row.setting);
    const id = `${row.product.id}:${location.label.toLowerCase()}`;
    const g = groups.get(id);
    if (g) g.rows.push(row);
    else groups.set(id, { id, location, rows: [row] });
  }
  const byProduct = new Map<string, LocationGroup<R>[]>();
  for (const g of groups.values()) {
    const p = g.rows[0].product.id;
    byProduct.set(p, [...(byProduct.get(p) ?? []), g]);
  }
  return [...byProduct.values()].flat();
}

/** The ways of setting a row that its kind already says, so the header does not say them twice. */
const KIND_VIA: Partial<Record<LocationKind, SettingVia[]>> = {
  console: ["adminConsole"],
  policy: ["mdm"],
  api: ["apiCli"],
  code: ["code"],
  cloud: ["cloudPolicy"],
  cluster: ["clusterPolicy"],
  identity: ["identityProvider"],
  file: ["configFile"],
  environment: ["configFile"],
  practice: ["code"],
};

/** How the rows of a group are set, beyond what its kind says: "via MDM or Admin console", "also via API / CLI", or nothing. */
export function viaWords(kind: LocationKind, settings: ProductSetting[]): string {
  const said = KIND_VIA[kind] ?? [];
  const vias = [...new Set(settings.flatMap((s) => s.setVia))];
  const rest = vias.filter((v) => !said.includes(v));
  if (!rest.length) return "";
  const words = rest.map((v) => SETTING_VIA_META[v].label).join(" or ");
  return vias.some((v) => said.includes(v)) ? `also via ${words}` : `via ${words}`;
}

/** A console's name that says nothing without the product's: "Enterprise", "Settings", "Workspace". */
const GENERIC = /^(enterprise|organi[sz]ation|organi[sz]ation settings|settings|workspace|workspace settings|dashboard|web dashboard|team settings|team dashboard|admin|admin console|project|project settings|repository|app|app settings|setup|developer|agent|automations|database|connectors|customize|sites|publishing|environment|security|data policy)$/i;

/** The group's name as its header gives it: the product's name before a generic console's, none for a fallback. */
export function placeName(loc: SettingLocation, product: string): string | null {
  if (loc.fallback) return null;
  return loc.kind !== "file" && GENERIC.test(loc.label) ? `${product} › ${loc.label}` : loc.label;
}

// --- The copy ---------------------------------------------------------------------------------

/** A value that is already JSON (true, 30, "deny", ["hooks", "mcp"]). */
export function literalValue(value: string | null | undefined): unknown {
  if (!value) return undefined;
  try {
    return JSON.parse(value.trim());
  } catch {
    return undefined;
  }
}

/** A key that can be written as it stands: dotted words, no placeholder, no prose. */
const CLEAN_KEY = /^[A-Za-z_$][\w$-]*(\.[A-Za-z_$][\w$-]*)*$/;

/** The rows of a file group that can go in a copy: an exact key and a literal value. */
export function copyable(s: ProductSetting, loc: SettingLocation): { key: string; value: unknown } | null {
  if (!loc.format || !loc.literalKey || s.practice) return null;
  if (!CLEAN_KEY.test(loc.key)) return null;
  const v = literalValue(s.value ?? (s.recommended.length <= 70 ? s.recommended : null));
  return v === undefined ? null : { key: loc.key, value: v };
}

/** The entries as the file's own format: nested JSON, dotted TOML, nested YAML. */
export function asFile(entries: { key: string; value: unknown }[], format: "json" | "toml" | "yaml"): string {
  if (format === "toml") return entries.map((e) => `${e.key} = ${tomlValue(e.value)}`).join("\n") + "\n";
  const tree: Record<string, unknown> = {};
  for (const e of entries) {
    const parts = e.key.split(".");
    let node = tree;
    for (const p of parts.slice(0, -1)) node = (node[p] = typeof node[p] === "object" && node[p] !== null ? node[p] : {}) as Record<string, unknown>;
    node[parts[parts.length - 1]] = e.value;
  }
  return format === "json" ? JSON.stringify(tree, null, 2) + "\n" : yaml(tree, 0);
}

const tomlValue = (v: unknown): string => (Array.isArray(v) ? `[${v.map(tomlValue).join(", ")}]` : typeof v === "string" ? JSON.stringify(v) : String(v));

function yaml(v: Record<string, unknown>, depth: number): string {
  const pad = "  ".repeat(depth);
  return Object.entries(v)
    .map(([k, x]) => (x && typeof x === "object" && !Array.isArray(x) ? `${pad}${k}:\n${yaml(x as Record<string, unknown>, depth + 1)}` : `${pad}${k}: ${JSON.stringify(x)}\n`))
    .join("");
}
