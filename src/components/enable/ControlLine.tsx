"use client";

/**
 * One control as Enable by component shows it, in every component of step 2 and every shared
 * service of step 3, Processes included. It reads as what to do: its chip and name, the risks it
 * addresses here, then one line per row that delivers it ("Set <setting> to <value>", or "Do:"
 * and one sentence for a practice), each with its vendor's docs one click away. A line opens to
 * everything it takes to put that setting in place (SettingDetail): where it is, the value, why,
 * the steps and code that apply it, a read-only check and the vendor's page. The control's name
 * opens what to do at each place it is pinned and "Copy for an AI agent": all of it as Markdown.
 *
 * A setting that delivers several controls is set out in full under the first; later ones say it
 * is the same setting, and where. Hovering the chip lights the control on the drawing, and a risk
 * its tags.
 */
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { OrgControlList } from "@/components/OrgControls";
import { controlName, riskTitle } from "@/lib/data";
import { controlHref } from "@/lib/routes";
import type { Implementation, ProductSetting } from "@/lib/types";
import { productShort } from "@/components/cloud/model";
import { SETTING_VIA_META } from "./labels";
import type { LineControl, ShownSetting } from "./component-model";
import { ownerOf, useImplementations } from "./implement";
import type { Placement } from "./model";
import { recommendedOf, ValueChip } from "./SettingParts";
import { groupByLocation, KIND_WORDS, literalValue, locationOf, placeName, viaWords, type LocationGroup, type SettingLocation } from "./setting-location";

/** What hovering a part of Enable lights on the drawing: a component's boxes and chips, one chip, or one risk. */
export interface EnableLight {
  boxes: string[];
  controls: string[];
  risk?: string;
  /** True while the pointer is on it; false for a component the reader selected, which an open control outranks. */
  hover?: boolean;
}

/** Hover and focus handlers that light something on the drawing and let go of it. */
export type Lighter = (light: EnableLight | null) => { onMouseEnter: () => void; onMouseLeave: () => void; onFocus: () => void; onBlur: () => void };

/**
 * The path in a few words, as the open control gives the whole of it: up to its first ";", without
 * the asides in brackets ("AgentCore Gateway › (gateway) › Inbound Auth" reads "AgentCore Gateway ›
 * Inbound Auth"), and cut where an aside is left open.
 */
export const shortPath = (where: string) =>
  where
    .split(";")[0]
    .replace(/\s*\([^()]*\)/g, "")
    .split(/\s\(/)[0]
    .replace(/(\s*›\s*)+/g, " › ")
    .replace(/^[\s›]+|[\s›>,:→-]+$/g, "")
    .trim();

const via = (s: ProductSetting) => s.setVia.map((v) => SETTING_VIA_META[v].label).join(", ");

/** The vendor's page, said as such: never a bare arrow. */
function DocsLink({ href, label = "Docs" }: { href: string; label?: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="shrink-0 whitespace-nowrap text-[11.5px] font-semibold text-introduced hover:underline" data-docs-link>
      {label} ↗
    </a>
  );
}

/**
 * One row, under the place it is set (LocationBlock): folded, the key or setting and the value to
 * set (or "Do:" for a practice); pressed, it opens to everything it takes to put it in place
 * (SettingDetail), its implementation fetched then. A row set out under an earlier control says so
 * and does not open again.
 */
export function SettingLine({ row, sameAs, defaultOpen = false, location = locationOf(row.setting), aside }: { row: ShownSetting; sameAs?: string; defaultOpen?: boolean; location?: SettingLocation; /** Beside the value: the organisation's status for the row, say. */ aside?: ReactNode }) {
  const { setting: s } = row;
  const [open, setOpen] = useState(defaultOpen);
  const { loading, byOwner } = useImplementations([ownerOf(row.product, s)], open);
  const impl = byOwner.get(ownerOf(row.product, s))?.[s.id];
  const { value, how } = recommendedOf(s);
  const opens = !sameAs;
  const exact = location.literalKey && !s.practice;
  // A console row names the setting and, under it, the way to it; a key in a file is its own name.
  const sub = !exact && location.key !== s.name && location.kind !== "practice" ? location.key : undefined;
  const name = (
    <span className="min-w-0">
      <span className={`block text-ink [overflow-wrap:anywhere] ${exact ? "ident text-[12.5px] font-semibold" : "text-[13px] font-semibold"}`} data-setting-name>
        {exact ? location.key : s.name}
      </span>
      {sub && (
        <span className="block text-[11.5px] leading-snug text-ink-3 [overflow-wrap:anywhere]" data-setting-where>
          {sub}
        </span>
      )}
    </span>
  );
  const set = s.practice ? (
    <span className="text-[12.5px] leading-snug text-ink-2" data-how>
      <span className="font-semibold text-ink">Do: </span>
      {s.recommended}
    </span>
  ) : (
    <span data-setting-value title={value ? s.recommended : undefined}>
      <SetValue value={value} how={how} />
      {aside && <span className="ml-1.5 inline-block align-baseline">{aside}</span>}
    </span>
  );
  const grid = "grid w-full grid-cols-[12px_minmax(0,1fr)] items-baseline gap-x-2 gap-y-0.5 px-3 py-2 text-left sm:grid-cols-[12px_minmax(0,17rem)_minmax(0,1fr)] sm:gap-x-4";
  return (
    <li className="text-[12.5px] leading-snug" data-setting-line={`${row.product.id}:${s.id}`} data-practice={s.practice || undefined} data-open={open || undefined}>
      {opens ? (
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className={`${grid} group/set hover:bg-mist/50 ${open ? "bg-mist/50" : ""}`} title={open ? "Fold" : "How to set it: where, the steps, the code"} data-setting-toggle>
          <svg width="9" height="9" viewBox="0 0 12 12" className={`self-start translate-y-[4px] text-ink-3 transition-transform ${open ? "rotate-90" : ""}`} aria-hidden>
            <path d="M 4 2 L 8 6 L 4 10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
          {name}
          <span className="col-start-2 min-w-0 sm:col-start-3">{set}</span>
        </button>
      ) : (
        <div className={grid}>
          <span aria-hidden />
          {name}
          <span className="col-start-2 min-w-0 sm:col-start-3">
            {set}
            <span className="mt-0.5 block text-[11.5px] text-ink-3">Same setting as above: {sameAs}</span>
          </span>
        </div>
      )}
      {open && (
        <div className="border-t border-dashed border-line bg-mist/25 px-3 py-2.5 sm:pl-[32px]">
          <SettingDetail row={row} impl={impl} loading={loading} />
        </div>
      )}
    </li>
  );
}

/** The value to set: code when it is a literal (true, 30, ["hooks", "mcp"]), a sentence when you choose it. */
function SetValue({ value, how }: { value: string | null; how: string | null }) {
  if (value && literalValue(value) !== undefined)
    return <code className="ident inline-block rounded border border-[#a7dcc4] bg-[#e8f6ef] px-1.5 py-px text-[12px] font-semibold text-[#06644a] [overflow-wrap:anywhere]">{value}</code>;
  return <span className="font-semibold text-[#06644a] [overflow-wrap:anywhere]">{value ?? how}</span>;
}

/**
 * The settings of a control, one block per place they are set: the file and its keys, the admin console, the policy, the API, your
 * code. Each row opens to how to apply it, snippets included. A control whose rows come from more than one product names the product on each block.
 */
export function SettingBlocks({ rows, sameAs }: { rows: ShownSetting[]; sameAs: (row: ShownSetting) => string | undefined }) {
  const groups = groupByLocation(rows);
  const products = new Set(rows.map((r) => r.product.id));
  return (
    <div className="space-y-2" data-line-settings>
      {groups.map((g) => (
        <LocationBlock key={g.id} group={g} product={products.size > 1 ? (g.rows[0].setting.product ?? productShort(g.rows[0].product)) : undefined} sameAs={sameAs} />
      ))}
    </div>
  );
}

function LocationBlock({ group: g, product, sameAs }: { group: LocationGroup<ShownSetting>; product?: string; sameAs: (row: ShownSetting) => string | undefined }) {
  const loc = g.location;
  const isFile = loc.kind === "file";
  const label = placeName(loc, g.rows[0].setting.product ?? productShort(g.rows[0].product));
  const via = loc.kind === "practice" ? "" : viaWords(loc.kind, g.rows.map((r) => r.setting));
  return (
    <section className="overflow-hidden rounded-lg border border-line bg-paper" data-setting-place={loc.kind}>
      <header className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-b border-line bg-mist/50 px-3 py-1.5">
        <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ink-3">{KIND_WORDS[loc.kind]}</span>
        {label && (
          <span className={`min-w-0 text-ink [overflow-wrap:anywhere] ${isFile ? "ident text-[12.5px] font-semibold" : "text-[13px] font-semibold"}`} data-place-label>
            {label}
          </span>
        )}
        {product && <span className="rounded border border-line bg-paper px-1.5 py-px text-[10.5px] font-semibold text-ink-2">{product}</span>}
        {via && <span className="text-[11.5px] text-ink-3">{via}</span>}
      </header>
      {loc.full && <p className="border-b border-line px-3 py-1 text-[11.5px] leading-snug text-ink-3 [overflow-wrap:anywhere]">{loc.full}</p>}
      <ul className="divide-y divide-line">
        {g.rows.map((row) => (
          <SettingLine key={`${row.product.id}:${row.setting.id}`} row={row} sameAs={sameAs(row)} location={locationOf(row.setting)} />
        ))}
      </ul>
    </section>
  );
}

/** A control's chip on the drawing: hovering lights it there, pressing keeps it lit. */
export function ChipButton({ id, n, lit, onPick, light }: { id: string; n: number; lit: boolean; onPick: () => void; light: Lighter }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onPick();
      }}
      aria-pressed={lit}
      aria-label={`Control ${n}: light it on the drawing`}
      title="Its chip on the drawing: hover to light it, press to keep it lit"
      className={`relative z-10 mt-px flex h-[21px] w-[21px] shrink-0 items-center justify-center rounded-full border text-[10.5px] font-bold transition-colors ${lit ? "border-chip bg-chip text-white" : "border-chip bg-chip-soft text-chip hover:bg-chip hover:text-white"}`}
      data-line-chip={id}
      {...light({ boxes: [], controls: [id], hover: true })}
    >
      {n}
    </button>
  );
}

/** A risk the control addresses, by name: hovering lights its tags on the drawing. */
export function RiskChip({ id, light }: { id: string; light: Lighter }) {
  return (
    <span
      tabIndex={0}
      className="relative z-10 inline-block cursor-default rounded border border-line bg-mist px-1.5 py-px text-[11px] leading-snug text-ink-2 transition-colors hover:border-exposed hover:bg-exposed-soft hover:text-exposed-ink focus:border-exposed focus:outline-none"
      title="Where it is pinned on the drawing: hover to light it"
      data-risk-chip={id}
      {...light({ boxes: [], controls: [], risk: id, hover: true })}
    >
      {riskTitle(id)}
    </span>
  );
}

/** "Same setting as <control> in <section>": the later controls a setting delivers. */
const sameWords = (row: ShownSetting) => (row.same ? `same setting as ${controlName(row.same.control)}, in ${row.same.section}` : undefined);

// --- Open: the implementation -------------------------------------------------------------------

/** A field of a setting card: a small label, then its value. */
function Field({ label, children, data }: { label: string; children: ReactNode; data?: string }) {
  return (
    <div className="grid gap-x-3 gap-y-0.5 sm:grid-cols-[76px_minmax(0,1fr)]" data-field={data ?? label.toLowerCase()}>
      <p className="pt-px text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ink-3">{label}</p>
      <div className="min-w-0 text-[12.5px] leading-snug text-ink-2 [overflow-wrap:anywhere]">{children}</div>
    </div>
  );
}

/** A block of code with what it is, its reference page and a copy button. */
export function CodeBlock({ label, url, text, lang }: { label: string; url?: string; text: string; lang: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="min-w-0 overflow-hidden rounded-md border border-line" data-code={lang}>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 border-b border-line bg-mist/60 px-2.5 py-1 text-[11.5px]">
        <span className="font-semibold text-ink-2">{label}</span>
        {url && <DocsLink href={url} label="Reference" />}
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(text.trimEnd()).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            });
          }}
          className="ml-auto text-[11.5px] font-semibold text-ink-3 hover:text-ink"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="max-h-80 overflow-auto bg-paper px-2.5 py-2 text-[11.5px] leading-[1.45] text-ink">
        <code>{text.trimEnd()}</code>
      </pre>
    </div>
  );
}

/** How to put the setting in place: the steps, then the code, then a note. */
function Implement({ impl }: { impl: Implementation }) {
  return (
    <div className="space-y-2" data-implement>
      {impl.steps && impl.steps.length > 0 && (
        <ol className="list-decimal space-y-0.5 pl-5 text-[12.5px] leading-snug text-ink-2 [overflow-wrap:anywhere] marker:text-ink-3" data-implement-steps>
          {impl.steps.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>
      )}
      {impl.code?.map((c, i) => (
        <CodeBlock key={i} {...c} />
      ))}
      {impl.note && <p className="text-[12px] leading-snug text-ink-3">{impl.note}</p>}
    </div>
  );
}

/** One setting in full: what, where, the value, why, how to apply it, how to check it, and its page. */
function SettingDetail({ row, impl, loading }: { row: ShownSetting; impl?: Implementation; loading: boolean }) {
  const { setting: s, product } = row;
  const { value, how } = recommendedOf(s);
  return (
    <div className="space-y-1.5 rounded-lg border border-line bg-paper px-3 py-2.5 [overflow-wrap:anywhere]" data-setting-detail={`${product.id}:${s.id}`}>
      <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[13px] leading-snug">
        <span className="font-semibold text-ink">{s.name}</span>
        <span className="rounded border border-line bg-mist px-1.5 py-px text-[10.5px] font-semibold text-ink-2">{s.product ? `If you use ${s.product}` : productShort(product)}</span>
        <span className="ml-auto">
          <DocsLink href={s.url} label="Vendor docs" />
        </span>
      </p>
      <Field label="Where">
        <span className="ident break-words text-[11.5px] text-ink-2">{s.where}</span>
        <span className="text-[11.5px] text-ink-3"> · {via(s)}</span>
      </Field>
      {s.practice ? (
        <Field label="Do">
          <span className="font-semibold text-ink">{s.recommended}</span>
        </Field>
      ) : (
        <Field label="Set to">
          <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            {value ? <ValueChip text={value} /> : <span className="font-semibold text-ink">{how}</span>}
            {s.default && <span className="text-[11.5px] text-ink-3">default: {s.default}</span>}
          </span>
          {value && how && <span className="mt-0.5 block text-ink">{how}</span>}
        </Field>
      )}
      <Field label="Why">{s.why}</Field>
      {s.requires && <Field label="Requires">{s.requires}</Field>}
      <Field label="Implement" data="implement">
        {impl ? <Implement impl={impl} /> : <span className="text-ink-3">{loading ? "Loading…" : "Not written yet for this setting: the path above and the vendor docs say where it is."}</span>}
      </Field>
      {s.check && (
        <Field label="Check" data="check">
          <code className="ident block break-words rounded bg-mist px-1.5 py-1 text-[11.5px] text-ink">{s.check.command}</code>
          <span className="mt-0.5 block text-[12px] text-ink-3">
            Passes when: {s.check.expect} <DocsLink href={s.check.url} label="Reference" />
          </span>
        </Field>
      )}
    </div>
  );
}

/** The control as Markdown, for a person to paste into an AI agent: everything the open control shows. */
export function controlMarkdown({ control: c, section, pattern, places, rows, impls }: { control: LineControl; section: string; pattern: string; places: Placement[]; rows: ShownSetting[]; impls: (row: ShownSetting) => Implementation | undefined }): string {
  const out: string[] = [`# ${controlName(c.id)} (${c.id})`, "", `Pattern: ${pattern}. Put in place at: ${section}.`];
  if (c.risks.length) out.push(`Risks it addresses: ${c.risks.map(riskTitle).join("; ")}.`);
  out.push("", "## What to do", ...places.map((p) => `- ${p.where.length ? `At ${p.where.join(" -> ")}: ` : ""}${p.do} ${p.why}`.trim()));
  if (!rows.length)
    for (const p of places.filter((x) => x.how?.length))
      out.push("", `## How, on any product${places.length > 1 && p.where.length ? ` (at ${p.where.join(" -> ")})` : ""}`, ...p.how!.map((step, i) => `${i + 1}. ${step}`));
  for (const row of rows) {
    const s = row.setting;
    const { value, how } = recommendedOf(s);
    out.push("", `## ${s.practice ? "Practice" : "Setting"}: ${s.name} (${s.product ? s.product : productShort(row.product)})`);
    out.push(`- Where: ${s.where}`, `- Set via: ${via(s)}`);
    if (s.practice) out.push(`- Do: ${s.recommended}`);
    else {
      out.push(`- Set to: ${value ?? how}${s.default ? ` (default: ${s.default})` : ""}`);
      if (value && how) out.push(`- How: ${how}`);
    }
    out.push(`- Why: ${s.why}`);
    if (s.requires) out.push(`- Requires: ${s.requires}`);
    out.push(`- Vendor docs: ${s.url}`);
    const impl = impls(row);
    if (impl?.steps?.length) out.push("", "Steps:", ...impl.steps.map((step, i) => `${i + 1}. ${step}`));
    for (const code of impl?.code ?? []) out.push("", `${code.label} (reference: ${code.url}):`, "", "```" + (code.lang === "cli" ? "bash" : code.lang), code.text.trimEnd(), "```");
    if (impl?.note) out.push("", `Note: ${impl.note}`);
    if (s.check) out.push("", `Check (read-only): \`${s.check.command}\` passes when ${s.check.expect} (reference: ${s.check.url})`);
  }
  out.push("", "Nothing here has been run by the catalogue: apply it in your own account, through your own change process.");
  return out.join("\n");
}

/** How to put the control in place on any product: the pattern's numbered steps, at each place it is pinned. */
function HowSteps({ places }: { places: Placement[] }) {
  const withHow = places.filter((p) => p.how?.length);
  if (!withHow.length) return null;
  return (
    <div data-how-steps>
      <p className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ink-3">How, on any product</p>
      {withHow.map((p, i) => (
        <div key={i} className="mt-0.5">
          {withHow.length > 1 && p.where.length > 0 && <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-ink-3">At {p.where.join(" → ")}</p>}
          <ol className="list-decimal space-y-0.5 pl-5 text-[12.5px] leading-snug text-ink-2 marker:text-ink-3">
            {p.how!.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  );
}

/** What the open control holds besides its rows: what to do where it is pinned, your own controls, and the copy for an agent. */
export function ControlDetail({ control: c, section, pattern, places, rows, onChoose }: { control: LineControl; section: string; pattern: string; places: Placement[]; rows: ShownSetting[]; onChoose?: () => void }) {
  const own = rows.filter((r) => !r.same);
  const owners = own.map((r) => ownerOf(r.product, r.setting));
  const { byOwner } = useImplementations(owners, true);
  const impls = (row: ShownSetting) => byOwner.get(ownerOf(row.product, row.setting))?.[row.setting.id];
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-1.5 space-y-2 rounded-lg bg-mist/40 px-3 py-2.5" data-control-detail={c.id}>
      <div data-what-to-do>
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ink-3">What to do</p>
        <ul className="mt-0.5 space-y-1">
          {places.map((p, i) => (
            <li key={i} className="text-[12.5px] leading-snug text-ink-2">
              {places.length > 1 && p.where.length > 0 && <span className="mr-1 text-[11px] font-semibold uppercase tracking-[0.04em] text-ink-3">At {p.where.join(" → ")}:</span>}
              <span className="font-semibold text-ink">{p.do}</span> {p.why}
            </li>
          ))}
        </ul>
      </div>
      {!rows.length && <HowSteps places={places} />}
      {onChoose && (
        <p className="rounded-lg border border-[#c9c2e6] bg-[#f3f1fb] px-3 py-2 text-[12.5px] leading-snug text-[#4E427F]" data-choose-prompt>
          <span className="font-semibold">For the exact setting, steps and code:</span> choose where it runs in step 1.{" "}
          <button type="button" onClick={onChoose} className="font-semibold underline underline-offset-2 hover:text-ink" data-choose-jump>
            Choose a platform ↑
          </button>
        </p>
      )}
      <OrgControlList controlId={c.id} />
      <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <button
          type="button"
          onClick={() => {
            const md = controlMarkdown({ control: c, section, pattern, places, rows: own, impls });
            void navigator.clipboard?.writeText(md).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            });
          }}
          className="rounded-md border border-line-strong bg-paper px-2.5 py-1 text-[12px] font-semibold text-ink hover:border-ink"
          title="What to do and every setting below, with its steps and code, as Markdown to paste into an AI agent that will put it in place"
          data-copy-agent
        >
          {copied ? "Copied" : "Copy for an AI agent"}
        </button>
        <Link href={controlHref(c.id)} className="text-[12px] font-semibold text-introduced hover:underline">
          Full definition →
        </Link>
      </p>
      {own.length > 0 && <p className="text-[11.5px] leading-snug text-ink-3">Open a setting below for where it is, the steps and the code. Nothing here has been run by this project: apply it through your own change process.</p>}
    </div>
  );
}

/**
 * One control: folded, the chip, name and risks, then what to set or do; opened, its detail.
 * `anchor` marks the first line of the control on the page, where a chip picked on the drawing lands.
 */
export function ControlLine({
  control: c,
  anchor = false,
  lit = false,
  expanded = false,
  onToggle,
  onPick,
  light,
  section,
  pattern,
  places,
  onChoose,
}: {
  control: LineControl;
  anchor?: boolean;
  /** True while the control is lit on the drawing. */
  lit?: boolean;
  /** True while it is open to its detail. */
  expanded?: boolean;
  onToggle: () => void;
  onPick: (id: string) => void;
  light: Lighter;
  /** The component or service it is listed in, and the pattern: for the copy. */
  section: string;
  pattern: string;
  /** Every place it is pinned, with what to do there. */
  places: Placement[];
  /** Given while nothing is chosen in step 1: takes the reader there, for the exact settings. */
  onChoose?: () => void;
}) {
  const rows = c.settings;
  const steps = rows.length ? 0 : places.reduce((n, p) => n + (p.how?.length ?? 0), 0);
  return (
    <li id={anchor ? `control-${c.id}` : undefined} className={`scroll-mt-28 py-2.5 ${lit ? "bg-chip-soft/40" : ""}`} data-control-line={c.id} data-expanded={expanded || undefined}>
      <div className="relative grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-[minmax(0,1fr)_auto]">
        <p className="flex min-w-0 items-start gap-2" data-line-head>
          <svg width="11" height="11" viewBox="0 0 12 12" className={`mt-[5px] shrink-0 text-ink-3 transition-transform ${expanded ? "rotate-90" : ""}`} aria-hidden>
            <path d="M 4 2 L 8 6 L 4 10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
          <ChipButton id={c.id} n={c.n} lit={lit} onPick={() => onPick(c.id)} light={light} />
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={expanded}
            title={c.why}
            className="min-w-0 text-left text-[13px] font-semibold leading-snug text-ink after:absolute after:inset-0 hover:underline hover:decoration-ink-3 hover:underline-offset-2"
            data-control-name
          >
            {controlName(c.id)}
          </button>
        </p>
        <p className="flex min-w-0 flex-wrap content-start items-baseline gap-1 self-start pl-[19px] sm:max-w-[30rem] sm:justify-end sm:pl-0" data-line-risks>
          {c.risks.length > 0 && <span className="mr-0.5 text-[11px] text-ink-3">Risks:</span>}
          {c.risks.map((id) => (
            <RiskChip key={id} id={id} light={light} />
          ))}
        </p>
      </div>
      {expanded && (
        <div className="pl-0 sm:pl-[50px]">
          <ControlDetail control={c} section={section} pattern={pattern} places={places} rows={rows} onChoose={onChoose} />
        </div>
      )}
      <div className="mt-1.5 min-w-0 sm:pl-[35px]">
        {rows.length ? (
          <SettingBlocks rows={rows} sameAs={sameWords} />
        ) : expanded ? null : (
          <ul data-line-settings>
            <li className="pl-[15px] text-[12.5px] leading-snug text-ink-2" data-practice="pin">
              <span className="font-semibold text-ink">Do: </span>
              <span data-how>{c.do}</span>
              {steps > 0 && (
                <button type="button" onClick={onToggle} className="ml-1.5 whitespace-nowrap text-[11.5px] font-semibold text-introduced hover:underline" data-how-count>
                  {steps} steps →
                </button>
              )}
            </li>
          </ul>
        )}
      </div>
    </li>
  );
}
