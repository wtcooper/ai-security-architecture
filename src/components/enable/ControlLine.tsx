"use client";

/**
 * One control as every layout of Enable by component shows it, in every section, Organisation-wide
 * included: its chip and name, the risks it addresses here, then one line per row that delivers it.
 * A setting reads "name → value", with the path muted and cut short (the whole path, the default
 * and what it requires in its tooltip) and the vendor's page one click away; a practice reads
 * "How:" and one sentence. Where nothing chosen delivers it, the line says how, from the pin.
 *
 * The same markup in every layout: only the grid it sits in changes, a line under a section or a
 * row of a table (Control | Risks addressed | Configure). The why is the tooltip on the name.
 * Hovering the chip lights the control on the drawing, and a risk its tags.
 */
import { controlName, riskTitle } from "@/lib/data";
import { SETTING_VIA_META } from "./labels";
import type { LineControl, ShownSetting } from "./component-model";
import { recommendedOf } from "./SettingParts";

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
 * The path in a few words, as the tooltip gives the whole of it: up to its first ";", without the
 * asides in brackets ("AgentCore Gateway › (gateway) › Inbound Auth" reads "AgentCore Gateway ›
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

/** Everything a setting line leaves out, for its tooltip: the whole path, how it is set, the default, what it requires. */
export function settingTip({ product, setting: s }: ShownSetting): string {
  return [
    s.where,
    `Set via ${s.setVia.map((v) => SETTING_VIA_META[v].label).join(", ")}${product.kind === "cloud" ? ` on ${product.cloud.short}` : ` in ${product.name}`}`,
    s.default ? `Default: ${s.default}` : null,
    s.requires ? `Requires ${s.requires}` : null,
    s.why,
  ]
    .filter(Boolean)
    .join("\n");
}

export function SettingLine({ row }: { row: ShownSetting }) {
  const { setting: s, product } = row;
  const tip = settingTip(row);
  if (s.practice) {
    return (
      <li className="flex items-baseline gap-x-2 text-[12.5px] leading-snug" data-setting-line={`${product.id}:${s.id}`} data-practice>
        <span className="min-w-0 flex-1 text-ink-2">
          <span className="font-semibold text-ink-3">How: </span>
          <span data-how>{s.recommended}</span>
        </span>
        <a href={s.url} target="_blank" rel="noreferrer" title={tip} className="shrink-0 text-[11.5px] text-introduced hover:underline" data-setting-where>
          ↗
        </a>
      </li>
    );
  }
  const { value } = recommendedOf(s);
  return (
    <li className="flex flex-wrap items-baseline gap-x-3 gap-y-0 text-[12.5px] leading-snug" data-setting-line={`${product.id}:${s.id}`}>
      <span className="min-w-0 flex-[1_1_15rem]">
        <span className="font-semibold text-ink" data-setting-name>
          {s.name}
        </span>
        <span className="text-ink-3" aria-label="set to">
          {" "}
          →{" "}
        </span>
        <span className="font-semibold text-[#06644a]" data-setting-value title={value ? s.recommended : undefined}>
          {value ?? s.recommended}
        </span>
      </span>
      <a
        href={s.url}
        target="_blank"
        rel="noreferrer"
        title={tip}
        className="inline-flex min-w-0 max-w-full shrink items-baseline gap-1 text-[11.5px] text-ink-3 hover:text-introduced sm:ml-auto sm:max-w-[46%]"
        data-setting-where
      >
        <span className="truncate">{shortPath(s.where)}</span>
        <span className="shrink-0 text-introduced">↗</span>
      </a>
    </li>
  );
}

/** A control's chip on the drawing: hovering lights it there, pressing keeps it lit. */
export function ChipButton({ id, n, lit, onPick, light }: { id: string; n: number; lit: boolean; onPick: () => void; light: Lighter }) {
  return (
    <button
      type="button"
      onClick={onPick}
      aria-pressed={lit}
      aria-label={`Control ${n}: light it on the drawing`}
      title="Its chip on the drawing: hover to light it, press to keep it lit"
      className={`mt-px flex h-[21px] w-[21px] shrink-0 items-center justify-center rounded-full border text-[10.5px] font-bold transition-colors ${lit ? "border-chip bg-chip text-white" : "border-chip bg-chip-soft text-chip hover:bg-chip hover:text-white"}`}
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
      className="inline-block cursor-default rounded border border-line bg-mist px-1.5 py-px text-[11px] leading-snug text-ink-2 transition-colors hover:border-exposed hover:bg-exposed-soft hover:text-exposed-ink focus:border-exposed focus:outline-none"
      title="Where it is pinned on the drawing: hover to light it"
      data-risk-chip={id}
      {...light({ boxes: [], controls: [], risk: id, hover: true })}
    >
      {riskTitle(id)}
    </span>
  );
}

/** How the line sits: under a section's heading, or as a row of a table with its column headings above. */
export type LineVariant = "line" | "row";

/** A table's columns, Control | Risks addressed | Configure: its heading row and its lines share them. */
export const ROW_COLUMNS = "md:grid-cols-[minmax(0,1.05fr)_minmax(0,0.8fr)_minmax(0,2fr)]";

const GRID: Record<LineVariant, { li: string; risks: string; settings: string; label: string }> = {
  line: {
    li: "grid grid-cols-1 gap-x-6 gap-y-1 py-2.5 sm:grid-cols-[minmax(0,1fr)_auto]",
    risks: "pl-[31px] sm:max-w-[30rem] sm:justify-end sm:pl-0",
    settings: "pl-[31px] sm:col-span-2",
    label: "",
  },
  row: {
    li: `grid grid-cols-1 gap-x-5 gap-y-1 px-4 py-2.5 ${ROW_COLUMNS}`,
    risks: "pl-[31px] md:pl-0",
    settings: "pl-[31px] md:pl-0",
    label: "md:sr-only",
  },
};

/**
 * One control: the chip and the name (the why in its tooltip), the risks, then the rows. `anchor`
 * marks the first line of the control on the page, where a chip picked on the drawing lands.
 */
export function ControlLine({
  control: c,
  variant = "line",
  anchor = false,
  lit = false,
  onPick,
  light,
}: {
  control: LineControl;
  variant?: LineVariant;
  anchor?: boolean;
  /** True while the control is open, and lit on the drawing. */
  lit?: boolean;
  onPick: (id: string) => void;
  light: Lighter;
}) {
  const g = GRID[variant];
  return (
    <li id={anchor ? `control-${c.id}` : undefined} className={`scroll-mt-28 ${g.li} ${lit ? "bg-chip-soft/40" : ""}`} data-control-line={c.id}>
      <p className="flex min-w-0 items-start gap-2.5" data-line-head>
        <ChipButton id={c.id} n={c.n} lit={lit} onPick={() => onPick(c.id)} light={light} />
        <span className="min-w-0 cursor-help text-[13px] font-semibold leading-snug text-ink decoration-ink-3 decoration-dotted underline-offset-2 hover:underline" title={c.why} data-control-name>
          {controlName(c.id)}
        </span>
      </p>
      <p className={`flex min-w-0 flex-wrap content-start items-baseline gap-1 self-start ${g.risks}`} data-line-risks>
        {c.risks.length > 0 && <span className={`mr-0.5 text-[11px] text-ink-3 ${g.label}`}>Risks:</span>}
        {c.risks.map((id) => (
          <RiskChip key={id} id={id} light={light} />
        ))}
      </p>
      <ul className={`min-w-0 space-y-1 ${g.settings}`} data-line-settings>
        {c.settings.length ? (
          c.settings.map((row) => <SettingLine key={`${row.product.id}:${row.setting.id}`} row={row} />)
        ) : (
          <li className="text-[12.5px] leading-snug text-ink-2" data-practice="pin">
            <span className="font-semibold text-ink-3">How: </span>
            <span data-how>{c.do}</span>
          </li>
        )}
      </ul>
    </li>
  );
}
