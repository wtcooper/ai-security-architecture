"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { surfaces } from "@/lib/data";
import { FilterPill } from "@/components/browse/RisksBrowser";
import { FilterGroup } from "@/components/controls/FilterPopover";
import { GROUPING_META, type Grouping } from "./model";

export function matrixHref(path: string, category: string, surface: string) {
  const params = new URLSearchParams();
  if (category) params.set("group", category);
  if (surface) params.set("surface", surface);
  return path + (params.size ? `?${params}` : "");
}

export function useMatrixFilters() {
  const params = useSearchParams();
  const by: Grouping = params.get("by") === "cosai" ? "cosai" : "csf";
  return {
    by,
    category: GROUPING_META[by].rows.find((c) => c.id === params.get("group"))?.id ?? "",
    surface: surfaces.find((s) => s.id === params.get("surface"))?.id ?? "",
  };
}

/** Keep the selected control bookmarkable and responsive to browser back/forward navigation. */
export function useDefenseSelection() {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const select = (id: string | null) => {
    const next = new URLSearchParams(params.toString());
    next.delete("control");
    if (id) next.set("control", id);
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  };
  return [params.get("control"), select] as const;
}

/** Sets the matrix's filters in the address (`by`, `group`, `surface`); an empty value removes one. */
export function useUpdateMatrixFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (changes: Record<string, string>) => {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value); else next.delete(key);
    }
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  };
}

/** The matrix's own filters, as groups of the Filters panel: the deployment surface, how rows are grouped and which row shows. */
export function ControlFilters() {
  const { by, category, surface } = useMatrixFilters();
  const update = useUpdateMatrixFilters();
  const meta = GROUPING_META[by];
  return <>
    <FilterGroup label="Deployment surface">
      <div className="flex flex-wrap gap-1.5">
        <FilterPill active={!surface} onClick={() => update({ surface: "" })}>All surfaces</FilterPill>
        {surfaces.map((s) => <FilterPill key={s.id} active={surface === s.id} onClick={() => update({ surface: surface === s.id ? "" : s.id })}>{s.title}</FilterPill>)}
      </div>
    </FilterGroup>
    <FilterGroup label="Group rows by">
      <div className="flex flex-wrap gap-1.5">
        {(Object.keys(GROUPING_META) as Grouping[]).map((g) => (
          // A row filter belongs to its grouping, so switching the grouping clears it.
          <FilterPill key={g} active={by === g} onClick={() => update({ by: g === "csf" ? "" : g, group: "" })}>
            {GROUPING_META[g].label}
          </FilterPill>
        ))}
      </div>
      <label className="mt-3 block text-[12.5px] text-ink-2">Rows shown
        <select value={category} onChange={(e) => update({ group: e.target.value })} className="mt-1 block w-full rounded-lg border border-line bg-paper px-3 py-2 text-sm text-ink">
          <option value="">Every {meta.rowHeader}</option>{meta.rows.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
      </label>
    </FilterGroup>
  </>;
}
