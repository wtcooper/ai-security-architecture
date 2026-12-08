"use client";

/**
 * Three candidate layouts for the settings rows of an open control (Enable by component), beside
 * the current one. Every option is laid out with container queries, so the "Phone" frame shows the
 * same layout a phone would without resizing the window.
 */
import { useState, type ReactNode } from "react";

import type { Product } from "@/lib/data";
import type { Implementation, ProductSetting } from "@/lib/types";
import { SettingLine, shortPath } from "@/components/enable/ControlLine";
import { SETTING_VIA_META } from "@/components/enable/labels";
import { recommendedOf } from "@/components/enable/SettingParts";

interface ControlInfo {
  id: string;
  n: number;
  name: string;
  risks: string[];
  component: string;
  doText: string;
  why: string;
}

type Impls = Record<string, Implementation | null>;
type OptionId = "current" | "a" | "b" | "c";

const OPTIONS: { id: OptionId; label: string; title: string; pitch: string }[] = [
  { id: "current", label: "Current", title: "Current: one sentence per setting", pitch: "What is live today: \"Set <name> to <value>\", then the file path and Docs link squeezed beside or under it." },
  { id: "a", label: "A · Table", title: "A. Settings table", pitch: "Two columns, Setting and Set to, with nothing else on the row. A row opens to the steps, the code to paste, the check and the docs. On a phone the value drops under the name." },
  { id: "b", label: "B · Config file", title: "B. Grouped by where you set it", pitch: "One block per place the settings live (here managed-settings.json, by MDM or the admin console), written like the file itself: key, then value. Copy the whole block as JSON with placeholders for the values you choose." },
  { id: "c", label: "C · Checklist", title: "C. Checklist of cards", pitch: "One numbered card per setting, with the value as its biggest element and one line of why. \"How to set it\" opens the steps and code; a tick box tracks what you have done." },
];

// --- Helpers ------------------------------------------------------------------------------------

/** The exact key to set: the path after "→" in `where` (extraKnownMarketplaces.<name>.autoUpdate), else the name. */
const keyOf = (s: ProductSetting) => (s.where.includes("→") ? shortPath(s.where.split("→").slice(1).join("→")) : s.name);
/** Where the key lives: the file or console before "→". */
const fileOf = (s: ProductSetting) => (s.where.includes("→") ? s.where.split("→")[0].trim() : shortPath(s.where));
const via = (s: ProductSetting) => s.setVia.map((v) => SETTING_VIA_META[v].label).join(" or ");

/** A value that is already JSON (true, 30, ["hooks", "mcp"]) is shown as code; anything else is a sentence you fill in. */
function literal(v: string | null): boolean {
  if (!v) return false;
  try {
    JSON.parse(v);
    return true;
  } catch {
    return false;
  }
}

function Docs({ href, label = "Docs" }: { href: string; label?: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="whitespace-nowrap text-[12px] font-semibold text-introduced hover:underline">
      {label} ↗
    </a>
  );
}

function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => void navigator.clipboard?.writeText(text).then(() => (setDone(true), setTimeout(() => setDone(false), 1500)))}
      className="rounded border border-line-strong bg-paper px-2 py-0.5 text-[11.5px] font-semibold text-ink-2 hover:border-ink hover:text-ink"
    >
      {done ? "Copied" : label}
    </button>
  );
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg width="10" height="10" viewBox="0 0 12 12" className={`shrink-0 text-ink-3 transition-transform ${open ? "rotate-90" : ""}`} aria-hidden>
      <path d="M 4 2 L 8 6 L 4 10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/** The value to set, as code when it is literal and as a bold sentence when you choose it. */
function Value({ s, size = "md" }: { s: ProductSetting; size?: "md" | "lg" }) {
  const { value, how } = recommendedOf(s);
  const text = value ?? how ?? s.recommended;
  const big = size === "lg";
  return literal(value) ? (
    <code className={`ident inline-block rounded border border-[#a7dcc4] bg-[#e8f6ef] px-1.5 py-px font-semibold text-[#06644a] [overflow-wrap:anywhere] ${big ? "text-[14px]" : "text-[12.5px]"}`}>{text}</code>
  ) : (
    <span className={`font-semibold leading-snug text-[#06644a] [overflow-wrap:anywhere] ${big ? "text-[14px]" : "text-[12.5px]"}`}>{text}</span>
  );
}

/** Everything it takes to put one setting in place: the same content for every option. */
function Detail({ s, impl, showWhere = true }: { s: ProductSetting; impl: Implementation | null; showWhere?: boolean }) {
  const { value, how } = recommendedOf(s);
  const row = (label: string, body: ReactNode) => (
    <div className="grid gap-x-3 gap-y-0.5 @md:grid-cols-[84px_minmax(0,1fr)]">
      <p className="pt-px text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ink-3">{label}</p>
      <div className="min-w-0 text-[12.5px] leading-snug text-ink-2 [overflow-wrap:anywhere]">{body}</div>
    </div>
  );
  return (
    <div className="space-y-2 text-left">
      {showWhere && row("Where", <span className="ident text-[11.5px]">{s.where}</span>)}
      {row("Set via", via(s))}
      {value && how && row("In full", <span className="text-ink">{how}</span>)}
      {s.default && row("Default", s.default)}
      {row("Why", s.why)}
      {s.requires && row("Requires", s.requires)}
      {impl?.steps?.length ? (
        row(
          "Steps",
          <ol className="list-decimal space-y-0.5 pl-4 marker:text-ink-3">
            {impl.steps.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ol>,
        )
      ) : null}
      {impl?.code?.map((c, i) => (
        <div key={i}>
          {row(
            i === 0 ? "Code" : "",
            <div className="overflow-hidden rounded-md border border-line">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line bg-mist/60 px-2.5 py-1 text-[11.5px]">
                <span className="font-semibold text-ink-2">{c.label}</span>
                <Docs href={c.url} label="Reference" />
                <span className="ml-auto">
                  <CopyButton text={c.text.trimEnd()} />
                </span>
              </div>
              <pre className="max-h-72 overflow-auto bg-paper px-2.5 py-2 text-[11.5px] leading-[1.45] text-ink">
                <code>{c.text.trimEnd()}</code>
              </pre>
            </div>,
          )}
        </div>
      ))}
      {impl?.note && row("Note", impl.note)}
      {!impl && row("Steps", <span className="text-ink-3">Not written yet for this setting: the path and the vendor docs say where it is.</span>)}
      {s.check &&
        row(
          "Check",
          <>
            <code className="ident block rounded bg-mist px-1.5 py-1 text-[11.5px] text-ink">{s.check.command}</code>
            <span className="mt-0.5 block text-ink-3">Passes when: {s.check.expect}</span>
          </>,
        )}
      {row("Docs", <Docs href={s.url} label="Vendor docs" />)}
    </div>
  );
}

// --- The control around the rows (the same for every option) -------------------------------------

function ControlFrame({ c, product, children, settingsHeading = true }: { c: ControlInfo; product: Product; children: ReactNode; settingsHeading?: boolean }) {
  return (
    <div className="@container rounded-xl border border-line bg-paper">
      <p className="flex items-center gap-2 border-b border-line px-3 py-2.5 text-[14px]">
        <Chevron open />
        <span className="font-semibold text-ink">{c.component}</span>
        <span className="text-ink-3">{product.name}</span>
      </p>
      <div className="px-3 py-3">
        <p className="flex items-start gap-2">
          <span className="mt-px flex h-[21px] w-[21px] shrink-0 items-center justify-center rounded-full border border-chip bg-chip text-[10.5px] font-bold text-white">{c.n}</span>
          <span className="text-[13.5px] font-semibold leading-snug text-ink">{c.name}</span>
        </p>
        <p className="mt-1.5 flex flex-wrap items-baseline gap-1 pl-[29px]">
          <span className="mr-0.5 text-[11px] text-ink-3">Risks:</span>
          {c.risks.map((r) => (
            <span key={r} className="rounded border border-line bg-mist px-1.5 py-px text-[11px] text-ink-2">
              {r}
            </span>
          ))}
        </p>
        <div className="mt-2.5 rounded-lg bg-mist/40 px-3 py-2.5">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ink-3">What to do</p>
          <p className="mt-0.5 text-[12.5px] leading-snug text-ink-2">
            <span className="font-semibold text-ink">{c.doText}</span> {c.why}
          </p>
          <p className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <span className="rounded-md border border-line-strong bg-paper px-2.5 py-1 text-[12px] font-semibold text-ink">Copy for an AI agent</span>
            <span className="text-[12px] font-semibold text-introduced">Full definition →</span>
          </p>
          {settingsHeading && (
            <p className="mt-3 flex flex-wrap items-baseline gap-x-2 text-[13px]">
              <span className="font-semibold text-ink">Settings for {product.name}</span>
              <span className="text-[11.5px] text-ink-3">Open one for the steps and code. Apply them through your own change process.</span>
            </p>
          )}
          <div className="mt-2">{children}</div>
        </div>
      </div>
    </div>
  );
}

// --- Current ----------------------------------------------------------------------------------

function Current({ product, settings }: { product: Product; settings: ProductSetting[] }) {
  return (
    <ul className="min-w-0 space-y-1.5" data-line-settings>
      {settings.map((s) => (
        <SettingLine key={s.id} row={{ product, setting: s }} />
      ))}
    </ul>
  );
}

// --- A. Table --------------------------------------------------------------------------------

function OptionTable({ settings, impls }: { settings: ProductSetting[]; impls: Impls }) {
  const [open, setOpen] = useState<string | null>(settings[0]?.id ?? null);
  const files = [...new Set(settings.map(fileOf))];
  const oneFile = files.length === 1 ? files[0] : null;
  return (
    <div className="overflow-hidden rounded-lg border border-line bg-paper">
      {oneFile && (
        <p className="border-b border-line bg-mist/50 px-3 py-1.5 text-[11.5px] text-ink-3">
          All in <code className="ident font-semibold text-ink-2">{oneFile}</code> · {via(settings[0])}
        </p>
      )}
      <table className="w-full table-fixed border-collapse text-left">
        <thead>
          <tr className="border-b border-line text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ink-3">
            <th className="w-[26px]" />
            <th className="py-1.5 pr-3 @md:w-[42%]">Setting</th>
            <th className="hidden py-1.5 pr-3 @md:table-cell">Set to</th>
          </tr>
        </thead>
        <tbody>
          {settings.map((s) => {
            const isOpen = open === s.id;
            return [
              <tr key={s.id} onClick={() => setOpen(isOpen ? null : s.id)} className={`cursor-pointer border-b border-line align-top hover:bg-mist/40 ${isOpen ? "bg-mist/40" : ""}`} aria-expanded={isOpen}>
                <td className="py-2 pl-2.5 pt-[11px]">
                  <Chevron open={isOpen} />
                </td>
                <td className="py-2 pr-3">
                  <code className="ident text-[12.5px] font-semibold text-ink [overflow-wrap:anywhere]">{keyOf(s)}</code>
                  {!oneFile && <span className="block text-[11px] text-ink-3">{fileOf(s)}</span>}
                  <div className="mt-1 @md:hidden">
                    <Value s={s} />
                  </div>
                </td>
                <td className="hidden py-2 pr-3 @md:table-cell">
                  <Value s={s} />
                </td>
              </tr>,
              isOpen && (
                <tr key={`${s.id}-open`} className="border-b border-line bg-mist/20">
                  <td />
                  <td colSpan={2} className="py-2.5 pr-3">
                    <Detail s={s} impl={impls[s.id]} showWhere={!oneFile} />
                  </td>
                </tr>
              ),
            ];
          })}
        </tbody>
      </table>
    </div>
  );
}

// --- B. Grouped by where you set it -----------------------------------------------------------

/** The group as JSON to start from: literal values as they are, a placeholder for a value you choose. */
function asJson(settings: ProductSetting[]): string {
  const lines = settings.map((s) => {
    const { value, how } = recommendedOf(s);
    const k = keyOf(s);
    const v = literal(value) ? value! : JSON.stringify(`<${value ?? how}>`);
    return `  ${JSON.stringify(k)}: ${v}`;
  });
  return `{\n${lines.join(",\n")}\n}`;
}

function OptionConfig({ settings, impls }: { settings: ProductSetting[]; impls: Impls }) {
  const [open, setOpen] = useState<string | null>(settings[0]?.id ?? null);
  const groups = [...new Set(settings.map(fileOf))].map((f) => ({ file: f, rows: settings.filter((s) => fileOf(s) === f) }));
  return (
    <div className="space-y-3">
      {groups.map((g) => (
        <section key={g.file} className="overflow-hidden rounded-lg border border-line bg-paper">
          <header className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line bg-mist/50 px-3 py-2">
            <code className="ident text-[13px] font-semibold text-ink">{g.file}</code>
            <span className="text-[11.5px] text-ink-3">Set via {via(g.rows[0])}</span>
            <span className="ml-auto">
              <CopyButton text={asJson(g.rows)} label="Copy as JSON" />
            </span>
          </header>
          <ul className="divide-y divide-line">
            {g.rows.map((s) => {
              const isOpen = open === s.id;
              return (
                <li key={s.id}>
                  <button type="button" onClick={() => setOpen(isOpen ? null : s.id)} aria-expanded={isOpen} className={`grid w-full grid-cols-[14px_minmax(0,1fr)] items-baseline gap-x-2 px-3 py-2 text-left hover:bg-mist/40 @md:grid-cols-[14px_minmax(0,20rem)_minmax(0,1fr)] ${isOpen ? "bg-mist/40" : ""}`}>
                    <Chevron open={isOpen} />
                    <code className="ident text-[12.5px] font-semibold text-ink [overflow-wrap:anywhere]">
                      {keyOf(s)}
                      <span className="text-ink-3">:</span>
                    </code>
                    <span className="col-start-2 mt-0.5 @md:col-start-3 @md:mt-0">
                      <Value s={s} />
                    </span>
                  </button>
                  {isOpen && (
                    <div className="border-t border-dashed border-line bg-mist/20 px-3 py-2.5 @md:pl-[34px]">
                      <Detail s={s} impl={impls[s.id]} showWhere={false} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

// --- C. Checklist of cards ------------------------------------------------------------------------

function OptionCards({ settings, impls }: { settings: ProductSetting[]; impls: Impls }) {
  const [open, setOpen] = useState<string | null>(settings[0]?.id ?? null);
  const [done, setDone] = useState<Set<string>>(new Set());
  return (
    <ol className="space-y-2">
      {settings.map((s, i) => {
        const isOpen = open === s.id;
        const isDone = done.has(s.id);
        return (
          <li key={s.id} className={`rounded-lg border bg-paper px-3 py-2.5 ${isDone ? "border-[#a7dcc4] bg-[#f3fbf7]" : "border-line"}`}>
            <div className="flex items-start gap-2.5">
              <span className={`mt-px flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${isDone ? "bg-[#06644a] text-white" : "bg-ink text-white"}`}>{isDone ? "✓" : i + 1}</span>
              <div className="min-w-0 flex-1">
                <code className="ident block text-[13px] font-semibold text-ink [overflow-wrap:anywhere]">{keyOf(s)}</code>
                <p className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ink-3">Set to</span>
                  <Value s={s} size="lg" />
                </p>
                <p className="mt-1 text-[12px] leading-snug text-ink-3">{s.why}</p>
                <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1">
                  <button type="button" onClick={() => setOpen(isOpen ? null : s.id)} aria-expanded={isOpen} className="flex items-center gap-1.5 text-[12px] font-semibold text-ink hover:underline">
                    <Chevron open={isOpen} />
                    How to set it
                  </button>
                  <Docs href={s.url} />
                  <label className="ml-auto flex cursor-pointer items-center gap-1.5 text-[11.5px] text-ink-3">
                    <input
                      type="checkbox"
                      checked={isDone}
                      onChange={() =>
                        setDone((d) => {
                          const n = new Set(d);
                          if (n.has(s.id)) n.delete(s.id);
                          else n.add(s.id);
                          return n;
                        })
                      }
                    />
                    Done
                  </label>
                </p>
                {isOpen && (
                  <div className="mt-2 border-t border-line pt-2.5">
                    <Detail s={s} impl={impls[s.id]} />
                  </div>
                )}
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

// --- The page ---------------------------------------------------------------------------------

export function ControlRowsPrototype({ product, settings, impls, control }: { product: Product; settings: ProductSetting[]; impls: Impls; control: ControlInfo }) {
  const [show, setShow] = useState<OptionId | "all">("all");
  const [phone, setPhone] = useState(false);
  const shown = OPTIONS.filter((o) => show === "all" || o.id === show);
  const body = (id: OptionId) =>
    id === "current" ? (
      <Current product={product} settings={settings} />
    ) : id === "a" ? (
      <OptionTable settings={settings} impls={impls} />
    ) : id === "b" ? (
      <OptionConfig settings={settings} impls={impls} />
    ) : (
      <OptionCards settings={settings} impls={impls} />
    );
  const pill = (on: boolean) => `rounded-md px-2.5 py-1 text-[12.5px] font-semibold ${on ? "bg-ink text-white" : "text-ink-2 hover:text-ink"}`;
  return (
    <main className="mx-auto max-w-[1400px] px-4 py-6">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">Prototype · not linked from the site</p>
      <h1 className="mt-1 text-[22px] font-semibold text-ink">Settings rows in an open control</h1>
      <p className="mt-1 max-w-3xl text-[13.5px] leading-snug text-ink-2">
        Three ways to show exactly what to set for the product chosen in step 1, on real data: {product.name}&apos;s {settings.length} settings for {control.name}. The first row of each option starts open. Everything around the rows is unchanged.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3 border-b border-line bg-background py-2">
        <div className="flex flex-wrap gap-1 rounded-lg border border-line bg-paper p-1">
          <button type="button" className={pill(show === "all")} onClick={() => setShow("all")}>
            All
          </button>
          {OPTIONS.map((o) => (
            <button key={o.id} type="button" className={pill(show === o.id)} onClick={() => setShow(o.id)}>
              {o.label}
            </button>
          ))}
        </div>
        <div className="flex gap-1 rounded-lg border border-line bg-paper p-1">
          <button type="button" className={pill(!phone)} onClick={() => setPhone(false)}>
            Desktop
          </button>
          <button type="button" className={pill(phone)} onClick={() => setPhone(true)}>
            Phone width
          </button>
        </div>
      </div>
      <div className={phone ? "mt-5 flex gap-5 overflow-x-auto pb-4" : "mt-5 space-y-10"}>
        {shown.map((o) => (
          <section key={o.id} id={`option-${o.id}`} className={phone ? "w-[390px] shrink-0" : ""} data-option={o.id}>
            <h2 className="text-[16px] font-semibold text-ink">{o.title}</h2>
            <p className={`mt-0.5 text-[12.5px] leading-snug text-ink-3 ${phone ? "min-h-[4.5em]" : "max-w-3xl"}`}>{o.pitch}</p>
            <div className="mt-2.5">
              <ControlFrame c={control} product={product} settingsHeading={o.id !== "current"}>
                {body(o.id)}
              </ControlFrame>
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
