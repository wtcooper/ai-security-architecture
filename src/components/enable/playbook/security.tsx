"use client";

/**
 * PROTOTYPE: the security overlay on the playbook. What each component and step secures: the
 * controls it puts in place (by their chip on the drawing), the risks they address, and how far
 * along the organisation is, for each control (data/org/controls.yaml) and each setting
 * (data/org/products.yaml). Both files ship empty, so a "Sample status" switch shows an invented
 * organisation's status instead; nothing outside the prototype reads it.
 */
import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";

import { StatusPill, STATUS_META, STATUS_STYLE } from "@/components/StatusPill";
import { controlName, riskTitle, settingAdoptionFor, statusFor } from "@/lib/data";
import type { AdoptionStatus, Archetype, DisplayStatus } from "@/lib/types";
import { ChipButton, type EnableLight, type Lighter } from "../ControlLine";
import type { LineControl } from "../component-model";
import { risksHere } from "../component-model";
import { ADOPTION_META } from "../labels";
import { AdoptionPill } from "../ProductSettings";
import { SAMPLE_STATUS } from "./content";
import type { Playbook } from "./model";

// --- Where status comes from, and what lights the drawing ------------------------------------------

interface Overlay {
  sample: boolean;
  light: Lighter;
  open: string | null;
  onPick: (id: string) => void;
}

const OverlayContext = createContext<Overlay>({ sample: false, light: () => ({ onMouseEnter() {}, onMouseLeave() {}, onFocus() {}, onBlur() {} }), open: null, onPick: () => {} });

export function OverlayProvider({ sample, onLight, open, onOpen, children }: { sample: boolean; onLight: (l: EnableLight | null) => void; open: string | null; onOpen: (id: string | null) => void; children: ReactNode }) {
  const ref = useRef(onLight);
  useEffect(() => {
    ref.current = onLight;
  });
  // Leaving the tab leaves the drawing as it was.
  useEffect(() => () => ref.current(null), []);
  const light: Lighter = (l) => ({ onMouseEnter: () => onLight(l), onMouseLeave: () => onLight(null), onFocus: () => onLight(l), onBlur: () => onLight(null) });
  return <OverlayContext.Provider value={{ sample, light, open, onPick: (id) => onOpen(open === id ? null : id) }}>{children}</OverlayContext.Provider>;
}

export const useOverlay = () => useContext(OverlayContext);

/** A control's status: the organisation's, or the sample's. */
export function controlStatus(id: string, sample: boolean): DisplayStatus {
  return sample ? (SAMPLE_STATUS.controls[id] ?? "notSet") : statusFor(id);
}

/** A setting's status, where one is recorded (or the sample has one); otherwise nothing is said. */
export function settingStatus(productId: string, settingId: string, sample: boolean): AdoptionStatus | null {
  if (sample) return SAMPLE_STATUS.settings[settingId] ?? null;
  const a = settingAdoptionFor(productId, settingId);
  return a.set ? a.status : null;
}

// --- The coverage line at the top -------------------------------------------------------------------

const ORDER: DisplayStatus[] = ["enabled", "inProgress", "gap", "notSet"];

/** Every control the pattern pins, with its status: a bar and the counts, and the switch for the sample. */
export function Coverage({ archetype, playbook, sample, onSample }: { archetype: Archetype; playbook: Playbook | null; sample: boolean; onSample: (on: boolean) => void }) {
  const ids = archetype.mitigations;
  const risks = new Set(ids.flatMap((id) => risksHere(archetype, id)));
  const counts = ORDER.map((s) => [s, ids.filter((id) => controlStatus(id, sample) === s).length] as const);
  const recorded = counts.some(([s, n]) => s !== "notSet" && n > 0);
  return (
    <div className="rounded-xl border border-line bg-paper px-4 py-3" data-coverage>
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="text-[13px] font-semibold text-ink">Security in this build</span>
        <span className="text-[12px] text-ink-3">
          {ids.length} controls against {risks.size} risks{playbook ? `, set as you build` : ""}
        </span>
        <button
          type="button"
          onClick={() => onSample(!sample)}
          aria-pressed={sample}
          title="Your organisation's status comes from data/org/. This switch shows an invented one instead, for the preview."
          className={`ml-auto rounded-full border px-2.5 py-[2px] text-[11.5px] font-semibold transition-colors ${sample ? "border-ink bg-ink text-white" : "border-line text-ink-2 hover:border-ink-3"}`}
        >
          Sample status {sample ? "on" : "off"}
        </button>
      </div>
      {recorded ? (
        <>
          <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-mist" aria-hidden>
            {counts.map(([s, n]) => (n ? <span key={s} style={{ width: `${(n / ids.length) * 100}%`, background: s === "notSet" ? "var(--line)" : STATUS_STYLE[s].border }} /> : null))}
          </div>
          <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[12px] text-ink-2">
            {counts.map(([s, n]) =>
              n ? (
                <span key={s}>
                  <span className="font-semibold tabular-nums" style={{ color: s === "notSet" ? undefined : STATUS_STYLE[s].text }}>
                    {n}
                  </span>{" "}
                  {STATUS_META[s].label.toLowerCase()}
                </span>
              ) : null,
            )}
          </p>
        </>
      ) : (
        <p className="mt-1 text-[12px] text-ink-3">No status is recorded for your organisation yet (data/org/). Turn on the sample to see how it shows.</p>
      )}
    </div>
  );
}

// --- In a component --------------------------------------------------------------------------------

/** One dot per control, coloured by its status: for a folded component's header. */
export function StatusDots({ controls }: { controls: LineControl[] }) {
  const { sample } = useOverlay();
  if (!controls.length) return null;
  return (
    <span className="inline-flex items-center gap-[3px] align-middle" title={controls.map((c) => `${c.n} ${controlName(c.id)}: ${STATUS_META[controlStatus(c.id, sample)].label}`).join("\n")}>
      {controls.map((c) => {
        const s = controlStatus(c.id, sample);
        return <span key={c.id} className="h-[7px] w-[7px] rounded-full border" style={{ background: s === "notSet" ? "transparent" : STATUS_STYLE[s].border, borderColor: s === "notSet" ? "var(--ink-3)" : STATUS_STYLE[s].border }} />;
      })}
    </span>
  );
}

/** What a component secures, before its steps: each control by its chip, with its status and the risks it addresses. */
export function Secures({ archetype, controls }: { archetype: Archetype; controls: LineControl[] }) {
  const { sample, light, open, onPick } = useOverlay();
  if (!controls.length) return null;
  return (
    <div className="rounded-lg border border-chip/30 bg-chip-soft/30 px-3 py-2" data-secures>
      <p className="mb-1 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ink-3">Secures</p>
      <ul className="space-y-1.5">
        {controls.map((c) => {
          const risks = risksHere(archetype, c.id);
          return (
            <li key={c.id} className="flex items-start gap-2" data-secures-control={c.id}>
              <ChipButton id={c.id} n={c.n} lit={open === c.id} onPick={() => onPick(c.id)} light={light} />
              <span className="min-w-0 flex-1 text-[13px] leading-snug">
                <span className="font-semibold text-ink">{controlName(c.id)}</span> <StatusPill status={controlStatus(c.id, sample)} compact />
                {risks.length > 0 && <span className="block text-[12px] leading-snug text-ink-3">Stops {risks.map((r) => riskTitle(r)).join(" · ")}</span>}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** After a step, the chips of the controls it puts in place: so the step reads as securing them. */
export function StepChips({ controls }: { controls: LineControl[] }) {
  const { light } = useOverlay();
  if (!controls.length) return null;
  return (
    <span className="ml-1 inline-flex gap-0.5 align-[1px]">
      {controls.map((c) => (
        <span key={c.id} {...light({ boxes: [], controls: [c.id], hover: true })} title={controlName(c.id)} className="inline-flex h-[17px] min-w-[17px] items-center justify-center rounded-full border border-chip bg-chip-soft px-1 text-[10px] font-bold text-chip">
          {c.n}
        </span>
      ))}
    </span>
  );
}

/** A setting's status pill, where there is one. */
export function SettingStatus({ productId, settingId }: { productId: string; settingId: string }) {
  const { sample } = useOverlay();
  const s = settingStatus(productId, settingId, sample);
  return s ? <AdoptionPill status={s} title={`Your organisation: ${ADOPTION_META[s].label}`} /> : null;
}
