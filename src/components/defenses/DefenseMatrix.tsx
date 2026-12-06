import type { ReactNode } from "react";
import { controlCategories, surfaces } from "@/lib/data";

/** A row of the matrix: a NIST CSF category or a CoSAI control group. */
export interface MatrixRow {
  id: string;
  title: string;
  /** A short identifier shown beside the title, e.g. the CSF category id. */
  code?: string;
}
import { STATUS_META, STATUS_STYLE, type DisplayStatus } from "@/components/StatusPill";

/** The site's table header (opaque mist, so chips do not show through it while it is stuck). */
const HEAD = "z-10 bg-mist px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-3 md:sticky md:top-14";

/** A chip with no status set: unanswered, neutral. */
const NEUTRAL = { bg: "#f7f8fa", border: "#dfe4ec", text: "#5b6675" };

export interface MatrixItem {
  id: string;
  title: string;
  placements: { category: string; surface: string }[];
}

export function DefenseMatrix({ items, selectedId, onSelect, category, surface, statusFor, label, cellExtra, rows = controlCategories, rowHeader = "CoSAI control group" }: {
  items: MatrixItem[];
  selectedId?: string | null;
  onSelect: (id: string) => void;
  category: string;
  surface: string;
  statusFor?: (id: string) => DisplayStatus;
  label: string;
  /** What the rows are; CoSAI control groups unless told otherwise. */
  rows?: MatrixRow[];
  rowHeader?: string;
  /** Rendered under the chips of a non-empty cell, e.g. the mitigations those items implement. */
  cellExtra?: (category: string, surface: string, items: MatrixItem[]) => ReactNode;
}) {
  const columns = surfaces.filter((s) => !surface || s.id === surface);
  // From md up the table fits, so its frame clips instead of scrolling and the header can stick
  // under the site header (a scroll container would hold it). Lines are drawn as inset shadows,
  // which travel with a stuck cell where collapsed borders do not. Below md it scrolls, and its
  // edges fade while there is more beyond them (no scroller, no fade).
  return <div className="edge-fade overflow-x-auto rounded-xl border border-line bg-paper md:overflow-clip">
    <table aria-label={label} className="w-full min-w-[700px] table-fixed border-collapse text-left">
      <thead><tr>
        <th scope="col" className={`${HEAD} w-[200px] shadow-[inset_0_-1px_0_var(--color-line)]`}>{rowHeader}</th>
        {columns.map((s) => <th scope="col" key={s.id} className={`${HEAD} shadow-[inset_1px_0_0_var(--color-line),inset_0_-1px_0_var(--color-line)]`}>{s.title}</th>)}
      </tr></thead>
      <tbody>{rows.filter((c) => !category || c.id === category).map((cat) => <tr key={cat.id} className="border-t border-line">
        <th scope="row" className="bg-[#fbfcfe] px-4 py-3.5 align-top text-xs font-bold">{cat.title}</th>
        {columns.map((s) => {
          const cell = items.filter((item) => item.placements.some((p) => p.category === cat.id && p.surface === s.id));
          return <td key={s.id} className="border-l border-line px-3 py-3 align-top">
            {cell.length ? <div className="flex flex-wrap gap-1.5">{cell.map((item) => {
              const active = item.id === selectedId;
              const status = statusFor?.(item.id);
              const tint = status && status !== "notSet" ? STATUS_STYLE[status] : NEUTRAL;
              return <button key={item.id} onClick={() => onSelect(item.id)} aria-pressed={active}
                title={`${item.title}${status && status !== "notSet" ? ` — ${STATUS_META[status].label}` : ""}`}
                className="inline-flex rounded-full border px-2.5 py-[5px] text-left text-xs font-medium"
                style={{ background: tint.bg, color: tint.text, borderColor: active ? "var(--ink)" : tint.border, boxShadow: active ? "0 0 0 1px var(--ink)" : undefined }}>
                {item.title}
              </button>;
            })}</div> : <span className="text-sm text-ink-3">—</span>}
            {cell.length > 0 && cellExtra?.(cat.id, s.id, cell)}
          </td>;
        })}
      </tr>)}</tbody>
    </table>
  </div>;
}
