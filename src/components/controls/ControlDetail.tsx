"use client";

import { OrgControlList } from "@/components/OrgControls";
import Link from "next/link";
import { Chip } from "@/components/Chips";
import { Prose } from "@/components/Prose";
import { bandFor } from "@/lib/bands";
import { BAND_TOKENS } from "@/lib/map-layout";
import {
  archetypesForMitigation,
  controlName,
  componentsForMitigation,
  mitigationById,
  specializationsOf,
  componentTitle,
  controlCategories,
  controlsForMitigation,
  risksForMitigation,
  status as statusFile,
  statusFor,
  surfaces, enableGroupFor } from "@/lib/data";
import type { Mitigation, SecurityTool } from "@/lib/types";
import { securityToolsFor } from "@/lib/feed";
import { SECURITY_TOOL_KINDS, SECURITY_TOOL_STATUSES } from "@/lib/feed-vocabulary";
import { ArchetypeLinks } from "@/components/reference/ArchetypeLinks";
import { StatusHeading, StatusPill } from "@/components/StatusPill";
import { cloudOptionsForControl } from "@/components/cloud/model";
import { DataPending } from "@/components/shell/DataPending";
import { useData } from "@/lib/data-loader";
import { controlPatchName } from "@/lib/data-split";
import { cloudHref, controlHref, cosaiControlHref, feedHref, riskHref, componentHref } from "@/lib/routes";

const toolKind = new Map<string, string>(SECURITY_TOOL_KINDS.map((k) => [k.id, k.label]));
const toolStatus = new Map<string, string>(SECURITY_TOOL_STATUSES.map((s) => [s.id, s.label]));

/**
 * The open-source and commercial tools that help deliver this control (data/security-tools/):
 * each with who makes it, whether it is open or bought, how far it has shipped, what it does, and
 * its own page. A tool is one option among many, never the control itself.
 */
function ToolsThatDeliverIt({ tools }: { tools: SecurityTool[] }) {
  return (
    <div className="mt-5" data-security-tools>
      <p className="eyebrow">Tools that deliver it</p>
      <p className="mt-1 text-xs text-ink-3">Open-source and commercial tools that help put this control in place, found by the daily feed. Options, not endorsements.</p>
      <ul className="mt-2 divide-y divide-line overflow-hidden rounded-lg border border-line">
        {tools.map((t) => (
          <li key={t.id} className="px-3.5 py-2.5" data-security-tool={t.id}>
            <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
              <a href={t.url} target="_blank" rel="noreferrer" className="text-[13px] font-semibold text-ink hover:text-introduced hover:underline">
                {t.name}
                <span className="ml-0.5 text-introduced">↗</span>
              </a>
              <span className="text-[12px] text-ink-3">by {t.by}</span>
              <span className="rounded-full border border-line px-2 py-[1px] text-[11px] font-medium text-ink-2">{toolKind.get(t.kind) ?? t.kind}</span>
              <span className="rounded-full border border-line px-2 py-[1px] text-[11px] font-medium text-ink-3">{toolStatus.get(t.status) ?? t.status}</span>
            </p>
            <p className="mt-0.5 text-[12.5px] leading-snug text-ink-2">{t.what}</p>
            {t.feed && (
              <Link href={feedHref({}, t.feed)} className="mt-0.5 inline-block text-[11.5px] font-semibold text-introduced hover:underline">
                In the feed →
              </Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ControlDetail({
  mitigation,
  onClose,
  framed = true,
  securityTools = [],
}: {
  mitigation: Mitigation;
  onClose?: () => void;
  framed?: boolean;
  /** The security tools (data/security-tools/), as the page was built with them; those that deliver this control are listed. */
  securityTools?: SecurityTool[];
}) {
  const delivering = securityToolsFor(mitigation.id, securityTools);
  const controls = controlsForMitigation(mitigation.id);
  const risks = risksForMitigation(mitigation.id);
  const components = componentsForMitigation(mitigation.id);
  const categoryTitle = controlCategories.find((c) => c.id === mitigation.category)?.title;
  const family = enableGroupFor(mitigation.id);
  // Each platform's settings for this control are loaded when it is opened (src/lib/data-split.ts).
  const cloudData = useData([controlPatchName(mitigation.id)]);
  const cloudOptions = cloudData.status === "ready" ? cloudOptionsForControl(mitigation.id) : [];
  const own = statusFile[mitigation.id];

  return (
    <div className={framed ? "rounded-xl border border-line bg-paper p-7" : undefined}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="display text-[24px] font-bold leading-tight text-ink">
            {controlName(mitigation.id)}
          </h2>
          <p className="mt-2 flex items-center gap-2 text-xs text-ink-3">
            <StatusHeading className="font-semibold text-ink-2" />
            <StatusPill status={statusFor(mitigation.id)} title={own?.note} compact />
            {own?.note && <span>{own.note}</span>}
          </p>
          <p className="mt-2 text-xs text-ink-3">
            {mitigation.parent ? `Authored here, as a more specific form of ${controlName(mitigation.parent)}` : `From ${mitigation.origin.framework} ${mitigation.origin.version}`}
          </p>
          <div className="mt-3">
            <OrgControlList controlId={mitigation.id} />
          </div>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            aria-label="Close detail"
            className="rounded-md p-1.5 text-ink-3 transition-colors hover:bg-mist hover:text-ink"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
              <path
                d="M4 4 L12 12 M12 4 L4 12"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </button>
        )}
      </div>

      <p className="mt-2 text-xs text-ink-3">{categoryTitle} · {mitigation.kind === "support" ? "Governance support" : "Defensive function"} · {mitigation.origin.entityType}</p>
      {mitigation.origin.url && <a href={mitigation.origin.url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm text-introduced hover:underline">Read the official {mitigation.title} definition ↗</a>}
      <div className="mt-4">
        <p className="eyebrow">{mitigation.parent ? `Upstream definition of ${controlName(mitigation.parent)} · unmodified` : "Upstream definition · unmodified"}</p>
        <Prose blocks={mitigation.description} className="mt-2 whitespace-pre-line" />
      </div>
      <div className="mt-4 rounded-lg bg-mist p-4">
        <p className="eyebrow">Implementation scope · authored here</p>
        <p className="mt-2 text-sm leading-relaxed text-ink-2">{mitigation.implementation}</p>
        {mitigation.features && <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-ink-2">{mitigation.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>}
      </div>

      {(mitigation.parent || specializationsOf(mitigation.id).length > 0) && (
        <div className="mt-5 rounded-lg border border-line p-4">
          <p className="eyebrow">{mitigation.parent ? "Specialises" : "Specialised as"}</p>
          <p className="mt-1 text-xs text-ink-3">{mitigation.parent
            ? "An authored narrowing of one MITRE entry, kept where the parent is too coarse to pin or report on. The parent is the entry to cite."
            : "Authored narrowings of this entry, each one actionable control; their records roll up here."}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {mitigation.parent && <Link href={controlHref(mitigation.parent)}><Chip tone="introduced">{mitigationById.get(mitigation.parent)?.title}</Chip></Link>}
            {specializationsOf(mitigation.id).map((s) => <Link key={s.id} href={controlHref(s.id)}><Chip tone="introduced">{s.title}</Chip></Link>)}
          </div>
        </div>
      )}
      <div className="mt-5">
        <p className="eyebrow">What delivers it · example technologies</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {mitigation.examples.map((e) => (
            <Chip key={e}>{e}</Chip>
          ))}
        </div>
      </div>
      {delivering.length > 0 && <ToolsThatDeliverIt tools={delivering} />}
      {mitigation.process?.length ? (
        <div className="mt-5">
          <p className="eyebrow">Run as a process</p>
          <ul className="mt-2 space-y-1.5">
            {mitigation.process.map((item) => <li key={item.title} className="text-[12.5px] leading-snug"><span className="font-medium text-ink">{item.title}</span><span className="block text-[11.5px] text-ink-3">{item.note}</span></li>)}
          </ul>
        </div>
      ) : null}

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {surfaces.map((s) => {
          const info = mitigation.surfaces[s.id];
          return (
            <div
              key={s.id}
              className={`rounded-lg border border-line p-3.5 ${info?.applies ? "" : "bg-mist"}`}
            >
              <p className="flex items-center justify-between gap-2 text-[13px] font-semibold text-ink">
                {s.title}
                {!info?.applies && <span className="text-[11px] font-medium text-ink-3">does not apply</span>}
              </p>
              <p className="mt-1.5 text-xs font-medium text-ink-2">{info?.responsibility.replaceAll("-", " ")}</p>
              {info?.note && <p className="mt-1.5 text-[12.5px] leading-snug text-ink-3">{info.note}</p>}
            </div>
          );
        })}
      </div>

      {family && (
        <div className="mt-6">
          <p className="eyebrow">NIST CSF category</p>
          <p className="mt-1.5 text-[13px] text-ink">
            {family.title} <span className="text-ink-3">· {family.function}</span>
          </p>
          <p className="mt-1 text-xs text-ink-3">The category this control is grouped under on every pattern. Authored here: NIST publishes no mapping to MITRE.</p>
        </div>
      )}

      {cloudData.status !== "ready" && (
        <div className="mt-6">
          <p className="eyebrow">On each cloud</p>
          <DataPending status={cloudData.status} onRetry={cloudData.retry} what="each cloud's setting" className="mt-1" />
        </div>
      )}

      {cloudOptions.length > 0 && (
        <div className="mt-6" data-control-clouds>
          <p className="eyebrow">On each cloud</p>
          <p className="mt-1 text-xs text-ink-3">
            The cloud&rsquo;s own setting that delivers this control on the patterns built there, with the value to set. Each opens the cloud&rsquo;s page.
          </p>
          <div className="mt-2 space-y-3">
            {cloudOptions.map(({ cloud, options }) => (
              <div key={cloud.id}>
                <Link href={cloudHref(cloud.id)} className="text-[12.5px] font-semibold text-ink hover:text-introduced hover:underline">
                  {cloud.name} →
                </Link>
                <ul className="mt-1 space-y-1.5 border-l border-line pl-3">
                  {options.map(({ setting: s, key, patterns }) => (
                    <li key={key} className="text-[12.5px] leading-snug">
                      <a href={s.url} target="_blank" rel="noreferrer" className="font-semibold text-ink hover:text-introduced hover:underline">
                        {s.name}
                        <span className="ml-0.5 text-introduced">↗</span>
                      </a>
                      <span className="block text-ink-2">
                        <span className="font-semibold text-ink">Set to: </span>
                        {s.recommended}
                      </span>
                      <span className="block text-[11.5px] text-ink-3">Used on {patterns.map((a) => a.abbrev ?? a.title).join(" · ")}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="mt-6">
        <p className="eyebrow">Contributes to CoSAI controls</p>
        <p className="mt-1 text-xs text-ink-3">Authored supporting relationships, scoped above. These do not establish control fulfillment.</p>
        <div className="mt-2 space-y-2">
          {controlCategories
            .filter((cat) => controls.some((c) => c.category === cat.id))
            .map((cat) => (
              <div key={cat.id} className="flex flex-wrap items-baseline gap-x-2 gap-y-1.5">
                <span className="ident shrink-0">{cat.title}</span>
                {controls
                  .filter((c) => c.category === cat.id)
                  .map((c) => (
                    <Link key={c.id} href={cosaiControlHref(c.id)}>
                      <Chip tone="mitigated">{c.title}</Chip>
                    </Link>
                  ))}
              </div>
            ))}
        </div>
      </div>

      <div className="mt-6 grid gap-6 sm:grid-cols-2">
        <div>
          <p className="eyebrow">Related risks · authored mapping</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {risks.map((r) => (
              <Link key={r.id} href={riskHref(r.id)}>
                <Chip tone="exposed">{r.title}</Chip>
              </Link>
            ))}
          </div>
        </div>
        <div>
          <p className="eyebrow">Anchored components</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {components.map((c) => (
              <Link key={c.id} href={componentHref(c.id)}>
                <Chip>
                  <span
                    className="mr-1.5 inline-block h-2 w-2 rounded-full"
                    style={{ background: BAND_TOKENS[bandFor(c.id, c.category, c.subcategory)].rail }}
                  />
                  {componentTitle(c.id)}
                </Chip>
              </Link>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-6">
        <ArchetypeLinks
          archetypes={archetypesForMitigation(mitigation.id)}
          empty="No pattern pins this control yet. Either the pattern it belongs to is not drawn, or nothing in the catalogue needs it."
        />
      </div>

      {mitigation.sources?.length ? (
        <div className="mt-6 border-t border-line pt-4">
          <p className="eyebrow">Sources</p>
          <ul className="mt-1.5 space-y-1">
            {mitigation.sources.map((s) => (
              <li key={s.url}>
                <a
                  href={s.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[13px] text-introduced hover:underline"
                >
                  {/* A source is cited by its name; the catalogue's own identifiers are not for a reader. */}
                  {s.title.replace(/\b(AML\.M\d{4}|D3-[A-Z0-9]+)\s+/g, "")}
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
