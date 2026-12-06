"use client";

import { useEffect, useRef, useState } from "react";
import { PageHeader } from "@/components/Panel";
import { DefenseMatrix } from "@/components/defenses/DefenseMatrix";
import { ControlFilters, useDefenseSelection, useMatrixFilters, useUpdateMatrixFilters } from "@/components/defenses/DefenseNavigation";
import { GROUPING_META, mitigationMatrixItem, matchesMatrixFilters } from "@/components/defenses/model";
import { StatusHeading, StatusPill } from "@/components/StatusPill";
import { FilterPill, RISK_CATEGORY_ACCENT } from "@/components/browse/RisksBrowser";
import { useRouter } from "next/navigation";
import { StackFilter } from "@/components/controls/StackFilter";
import { FilterChip, FilterGroup, FilterPopover } from "@/components/controls/FilterPopover";
import { BANDS } from "@/lib/map-layout";
import { cosaiControlHref, isCosaiControlId } from "@/lib/routes";
import type { BandId } from "@/lib/bands";
import type { SecurityTool } from "@/lib/types";
import { ControlDetail } from "@/components/controls/ControlDetail";
import { archetypeById, archetypesInOrder, bandsForMitigation, controlName, mitigations, mitigationById, mitigationAliases, riskById, riskCategories, status, statusFor, surfaces } from "@/lib/data";

const SOURCES = [
  { id: "", label: "All" },
  { id: "MITRE D3FEND", label: "D3FEND" },
  { id: "MITRE ATLAS", label: "ATLAS" },
  { id: "specialisation", label: "Specialisations" },
];

const BAND_IDS: BandId[] = ["application", "externalTools", "model", "modelInfrastructure", "dataInfrastructure"];

/**
 * The matrix shows the most granular control only: a MITRE parent with specialisations is
 * represented by them, so the same control never appears twice. A parent stays reachable by
 * link and search, and its detail lists the specialisations.
 */
const specialised = new Set(mitigations.flatMap((m) => (m.parent ? [m.parent] : [])));
const catalogue = mitigations.filter((m) => !specialised.has(m.id));

/** The control catalogue: every control is a MITRE mitigation or an authored specialisation of one. */
export function ControlsBrowser({ securityTools = [] }: { /** The security tools, as the page was built with them: each control lists those that deliver it. */ securityTools?: SecurityTool[] } = {}) {
  const [linked, setClicked] = useDefenseSelection();
  // This path used to hold the CoSAI controls; a link that names one is forwarded to Reference.
  const router = useRouter();
  useEffect(() => {
    if (linked && isCosaiControlId(linked)) router.replace(cosaiControlHref(linked));
  }, [linked, router]);
  const filters = useMatrixFilters();
  const updateMatrix = useUpdateMatrixFilters();
  // Any status set at all: until one is, there is nothing to filter gaps by and no key to show.
  const anyStatus = Object.values(status).some((s) => s.status);
  const detailRef = useRef<HTMLDivElement>(null);
  const [gapsOnly, setGapsOnly] = useState(false);
  const [source, setSource] = useState("");
  const [query, setQuery] = useState("");
  const [riskCategory, setRiskCategory] = useState<string | null>(null);
  const [band, setBand] = useState<BandId | null>(null);
  const [pattern, setPattern] = useState("");
  const pinnedOnPattern = pattern ? new Set(archetypeById.get(pattern)?.mitigations) : null;
  // A retired home-grown id still opens its replacement.
  const replacements = linked ? mitigationAliases[linked] : undefined;
  const selected = replacements?.[0] ?? (linked && mitigationById.has(linked) ? linked : null);
  const picked = selected ? mitigationById.get(selected) : undefined;
  const isGap = (id: string) => statusFor(id) !== "enabled";
  const matchesSource = (m: typeof mitigations[number]) => !source || (source === "specialisation" ? Boolean(m.parent) : !m.parent && m.origin.framework === source);
  const matchesRisk = (m: typeof mitigations[number]) => !riskCategory || m.risks.some((id) => riskById.get(id)?.category === riskCategory);
  const matchesBand = (m: typeof mitigations[number]) => !band || bandsForMitigation(m.id).has(band);
  const matchesOthers = (m: typeof mitigations[number]) => matchesMatrixFilters(mitigationMatrixItem(m, filters.by), filters)
    && matchesSource(m)
    && (!pinnedOnPattern || pinnedOnPattern.has(m.id))
    && (!gapsOnly || isGap(m.id))
    && `${controlName(m.id)} ${m.title} ${m.id} ${m.parent ?? ""} ${m.implementation}`.toLowerCase().includes(query.toLowerCase());
  const shown = catalogue.filter((m) => matchesOthers(m) && matchesRisk(m) && matchesBand(m));
  // Stack-layer counts respond to every other filter, so the selectors read as one system.
  const bandCounts = Object.fromEntries(BAND_IDS.map((b) => [b, 0])) as Record<BandId, number>;
  for (const m of catalogue) {
    if (!matchesOthers(m) || !matchesRisk(m)) continue;
    for (const b of bandsForMitigation(m.id)) bandCounts[b] += 1;
  }
  useEffect(() => {
    if (selected) detailRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selected]);
  const specialisations = catalogue.filter((m) => m.parent).length;

  const meta = GROUPING_META[filters.by];
  // Every filter that is set, as a chip that removes it. The search box shows its own.
  const chips: { key: string; prefix: string; value: string; remove: () => void }[] = [
    ...(pattern ? [{ key: "pattern", prefix: "On pattern", value: archetypeById.get(pattern)?.title ?? pattern, remove: () => setPattern("") }] : []),
    ...(riskCategory ? [{ key: "risk", prefix: "Risk", value: riskCategories.find((c) => c.id === riskCategory)?.title ?? riskCategory, remove: () => setRiskCategory(null) }] : []),
    ...(band ? [{ key: "band", prefix: "Layer", value: BANDS.find((b) => b.id === band)?.label ?? band, remove: () => setBand(null) }] : []),
    ...(source ? [{ key: "source", prefix: "Source", value: SOURCES.find((s) => s.id === source)?.label ?? source, remove: () => setSource("") }] : []),
    ...(filters.surface ? [{ key: "surface", prefix: "Surface", value: surfaces.find((s) => s.id === filters.surface)?.title ?? filters.surface, remove: () => updateMatrix({ surface: "" }) }] : []),
    ...(filters.category ? [{ key: "row", prefix: "Row", value: meta.rows.find((r) => r.id === filters.category)?.title ?? filters.category, remove: () => updateMatrix({ group: "" }) }] : []),
    ...(gapsOnly ? [{ key: "gaps", prefix: "Status", value: "Not yet enabled", remove: () => setGapsOnly(false) }] : []),
  ];
  // The Filters panel holds everything but the pattern; how rows are grouped is a view, not a filter.
  const inPanel = chips.filter((c) => c.key !== "pattern").length;
  const clearPanel = () => {
    setRiskCategory(null);
    setBand(null);
    setSource("");
    setGapsOnly(false);
    if (filters.surface || filters.category) updateMatrix({ surface: "", group: "" });
  };
  const clearAll = () => {
    clearPanel();
    setPattern("");
    setQuery("");
  };

  return (
    <>
      <PageHeader eyebrow={`${catalogue.length} controls · ${catalogue.length - specialisations} MITRE D3FEND + ATLAS · ${specialisations} authored specialisations`} title="Controls"
        lead="Every control the patterns draw on: a MITRE D3FEND or ATLAS mitigation, or a narrower specialisation of one. Rows are NIST CSF categories; columns are the surfaces where each control can be enforced. Pick one for its definition, what delivers it and the patterns that pin it.">
        <div className="mt-6 flex flex-wrap items-center gap-2">
          <input type="search" aria-label="Search controls" placeholder="Search by name, MITRE id or implementation" value={query} onChange={(e) => setQuery(e.target.value)}
            className="h-10 w-full min-w-0 rounded-lg border border-line bg-paper px-3 text-sm text-ink placeholder:text-ink-3 sm:w-auto sm:flex-1" />
          <label className="flex min-w-0 flex-1 items-center gap-2 text-[13px] text-ink-2 sm:flex-none">
            <span className="shrink-0">On pattern</span>
            <select value={pattern} onChange={(e) => setPattern(e.target.value)} className="h-10 min-w-0 flex-1 rounded-lg border border-line bg-paper px-2.5 text-sm text-ink sm:w-[240px] sm:flex-none">
              <option value="">All patterns</option>
              {archetypesInOrder.map((a) => <option key={a.id} value={a.id}>{a.title}</option>)}
            </select>
          </label>
          <FilterPopover count={inPanel} onClear={clearPanel} done={`Show ${shown.length} ${shown.length === 1 ? "control" : "controls"}`}>
            <FilterGroup label="Risk category">
              <div className="flex flex-wrap gap-1.5">
                <FilterPill active={!riskCategory} onClick={() => setRiskCategory(null)}>All</FilterPill>
                {riskCategories.map((c) => (
                  <FilterPill key={c.id} active={riskCategory === c.id} accent={RISK_CATEGORY_ACCENT[c.id]}
                    onClick={() => setRiskCategory(riskCategory === c.id ? null : c.id)}>
                    {c.title}
                  </FilterPill>
                ))}
              </div>
            </FilterGroup>
            <FilterGroup label="Stack layer"><StackFilter value={band} counts={bandCounts} onChange={setBand} /></FilterGroup>
            <FilterGroup label="Source">
              <div className="flex flex-wrap gap-1.5">{SOURCES.map((s) => <FilterPill key={s.id} active={source === s.id} onClick={() => setSource(s.id)}>{s.label}</FilterPill>)}</div>
            </FilterGroup>
            <ControlFilters />
            {anyStatus && (
              <FilterGroup label="Status">
                <label className="flex items-center gap-2 text-[13px] text-ink-2"><input type="checkbox" checked={gapsOnly} onChange={(e) => setGapsOnly(e.target.checked)} /> Not yet enabled only</label>
              </FilterGroup>
            )}
          </FilterPopover>
        </div>
        {chips.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Active filters">
            {chips.map((c) => <FilterChip key={c.key} prefix={c.prefix} value={c.value} onRemove={c.remove} />)}
            <button type="button" onClick={clearAll} className="ml-1 px-1 text-[13px] font-semibold text-introduced hover:underline">Clear all</button>
          </div>
        )}
        {replacements && <p className="mt-3 text-xs text-ink-3">This older link maps to {replacements.length ? replacements.map((id) => mitigationById.get(id)?.title).join(" · ") : "a retired entry; its requirements remain in CoSAI controls"}.</p>}
      </PageHeader>
      <div className="mx-auto w-full max-w-[1400px] px-6 py-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <p className="text-[13px] text-ink-2">{shown.length} of {catalogue.length} controls</p>
          {/* The status key, once there is a status to read: until then every chip is grey. */}
          {anyStatus && (
            <div data-status-legend className="flex flex-wrap items-center gap-2 text-xs text-ink-2">
              <StatusHeading className="font-semibold" />
              <StatusPill status="enabled" compact /><StatusPill status="inProgress" compact /><StatusPill status="gap" compact />
              <span className="text-ink-3">· grey chips have no status set</span>
            </div>
          )}
        </div>
        <DefenseMatrix items={shown.map((m) => mitigationMatrixItem(m, filters.by))} selectedId={selected}
          rows={GROUPING_META[filters.by].rows} rowHeader={GROUPING_META[filters.by].rowHeader}
          onSelect={(id) => setClicked(id === selected ? null : id)} {...filters}
          statusFor={statusFor} label={`Controls by ${GROUPING_META[filters.by].label} and deployment surface`} />
        {!shown.length && <p className="mt-3 text-sm text-ink-2">No controls match these filters.</p>}
        <p className="mt-2 text-xs text-ink-3">A control sits in one row, on the surfaces where it applies; a MITRE mitigation with specialisations is shown as those specialisations, never beside them. A blank cell means no control in that row applies on that surface. NIST publishes no mapping from CSF to MITRE: the CSF category of each control is this repository&rsquo;s judgement.</p>
        <div ref={detailRef} className="mt-6 scroll-mt-20">
          {picked && <ControlDetail mitigation={picked} onClose={() => setClicked(null)} securityTools={securityTools} />}
        </div>
      </div>
    </>
  );
}
