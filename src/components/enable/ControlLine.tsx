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
import { recommendedOf, ValueChip } from "./SettingParts";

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
 * One row: folded, "Set <name> to <value>" (or "Do:" for a practice), where, and its docs; pressed,
 * the row opens to everything it takes to put it in place (SettingDetail), its implementation
 * fetched then. A row set out under an earlier control says so and does not open again.
 */
export function SettingLine({ row, sameAs, defaultOpen = false }: { row: ShownSetting; sameAs?: string; defaultOpen?: boolean }) {
  const { setting: s } = row;
  const [open, setOpen] = useState(defaultOpen);
  const { loading, byOwner } = useImplementations([ownerOf(row.product, s)], open);
  const impl = byOwner.get(ownerOf(row.product, s))?.[s.id];
  const { value } = recommendedOf(s);
  const opens = !sameAs;
  const what = s.practice ? (
    <>
      <span className="font-semibold text-ink">Do: </span>
      <span className="text-ink-2" data-how>
        {s.recommended}
      </span>
    </>
  ) : (
    <>
      <span className="text-ink-3">Set </span>
      <span className="font-semibold text-ink" data-setting-name>
        {s.name}
      </span>
      <span className="text-ink-3"> to </span>
      <span className="font-semibold text-[#06644a]" data-setting-value title={value ? s.recommended : undefined}>
        {value ?? s.recommended}
      </span>
    </>
  );
  return (
    <li className="text-[12.5px] leading-snug" data-setting-line={`${row.product.id}:${s.id}`} data-practice={s.practice || undefined} data-open={open || undefined}>
      <div className="relative flex flex-wrap items-baseline gap-x-2 gap-y-0">
        <span className="min-w-0 flex-[1_1_16rem] [overflow-wrap:anywhere]">
          {opens ? (
            <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="group/set text-left after:absolute after:inset-0" title={open ? "Fold" : "How to set it: where, the steps, the code"} data-setting-toggle>
              <svg width="9" height="9" viewBox="0 0 12 12" className={`mr-1.5 inline-block align-[0px] text-ink-3 transition-transform ${open ? "rotate-90" : ""}`} aria-hidden>
                <path d="M 4 2 L 8 6 L 4 10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
              <span className="group-hover/set:underline group-hover/set:decoration-ink-3 group-hover/set:underline-offset-2">{what}</span>
            </button>
          ) : (
            <span className="pl-[15px]">
              {what}
              <span className="text-ink-3"> · {sameAs}</span>
            </span>
          )}
        </span>
        <span className="relative z-10 flex min-w-0 max-w-full items-baseline gap-2 pl-[15px] sm:ml-auto sm:max-w-[48%] sm:pl-0">
          {!s.practice && (
            <span className="min-w-0 truncate text-[11.5px] text-ink-3" title={s.where} data-setting-where>
              {shortPath(s.where)}
            </span>
          )}
          <DocsLink href={s.url} />
        </span>
      </div>
      {open && (
        <div className="mt-1.5 sm:pl-[15px]">
          <SettingDetail row={row} impl={impl} loading={loading} />
        </div>
      )}
    </li>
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
function CodeBlock({ label, url, text, lang }: { label: string; url: string; text: string; lang: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="min-w-0 overflow-hidden rounded-md border border-line" data-code={lang}>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 border-b border-line bg-mist/60 px-2.5 py-1 text-[11.5px]">
        <span className="font-semibold text-ink-2">{label}</span>
        <DocsLink href={url} label="Reference" />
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
export function controlMarkdown({ control: c, section, pattern, places, rows, impls }: { control: LineControl; section: string; pattern: string; places: { where: string[]; do: string; why: string }[]; rows: ShownSetting[]; impls: (row: ShownSetting) => Implementation | undefined }): string {
  const out: string[] = [`# ${controlName(c.id)} (${c.id})`, "", `Pattern: ${pattern}. Put in place at: ${section}.`];
  if (c.risks.length) out.push(`Risks it addresses: ${c.risks.map(riskTitle).join("; ")}.`);
  out.push("", "## What to do", ...places.map((p) => `- ${p.where.length ? `At ${p.where.join(" -> ")}: ` : ""}${p.do} ${p.why}`.trim()));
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

/** What the open control holds besides its rows: what to do where it is pinned, your own controls, and the copy for an agent. */
function ControlDetail({ control: c, section, pattern, places, rows }: { control: LineControl; section: string; pattern: string; places: { where: string[]; do: string; why: string }[]; rows: ShownSetting[] }) {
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
  places: { where: string[]; do: string; why: string }[];
}) {
  const rows = c.settings;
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
          <ControlDetail control={c} section={section} pattern={pattern} places={places} rows={rows} />
        </div>
      )}
      <ul className="mt-1.5 min-w-0 space-y-1.5 pl-1 sm:pl-[35px]" data-line-settings>
        {rows.length ? (
          rows.map((row) => <SettingLine key={`${row.product.id}:${row.setting.id}`} row={row} sameAs={sameWords(row)} />)
        ) : (
          <li className="pl-[15px] text-[12.5px] leading-snug text-ink-2" data-practice="pin">
            <span className="font-semibold text-ink">Do: </span>
            <span data-how>{c.do}</span>
          </li>
        )}
      </ul>
    </li>
  );
}
