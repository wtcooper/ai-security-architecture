"use client";

import { BAND_TOKENS, BANDS } from "@/lib/map-layout";
import type { BandId } from "@/lib/bands";

/**
 * The five stack layers as a filter — the same bands, colors, and order as the map, so the
 * "every surface runs this stack" framing and the component filter are one element. Pills the
 * size of the other filters, each with its band's wash and rail; the band's sublabel is its tooltip.
 */
export function StackFilter({
  value,
  counts,
  onChange,
}: {
  value: BandId | null;
  counts: Record<BandId, number>;
  onChange: (band: BandId | null) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {BANDS.map((band) => {
        const t = BAND_TOKENS[band.id];
        const active = value === band.id;
        return (
          <button
            key={band.id}
            type="button"
            aria-pressed={active}
            title={band.sublabel}
            onClick={() => onChange(active ? null : band.id)}
            className={`inline-flex items-center gap-2 rounded-full border py-1.5 pl-2.5 pr-3 text-[13px] font-medium text-ink transition-colors ${
              active ? "border-ink ring-1 ring-ink" : "border-transparent hover:border-line-strong"
            }`}
            style={{ background: t.fill }}
          >
            <span className="h-3.5 w-[3px] shrink-0 rounded-full" style={{ background: t.rail }} />
            {band.label}
            <span className="text-[11.5px] font-normal text-ink-2">{counts[band.id]}</span>
          </button>
        );
      })}
    </div>
  );
}
