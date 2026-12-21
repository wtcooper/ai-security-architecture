"use client";

/**
 * PROTOTYPE: the parts the three playbook layouts share. Step 1's chooser (where you deploy, one
 * best practice, fall-backs only if it is not available to you), the "whole build" download, the
 * numbered build steps, one setting line with the control it delivers, and step 3's list.
 */
import { useState, type ReactNode } from "react";

import { type CloudProduct } from "@/components/cloud/model";
import { controlName } from "@/lib/data";
import type { Implementation } from "@/lib/types";
import { CodeBlock, SettingLine } from "../ControlLine";
import { fetchImplementations, ownerOf } from "../implement";
import { Step, StepCount } from "../Step";
import type { BuildCode, BuildStep, EnterpriseStep, StepKind } from "./content";
import { allRows, wovenRows, type Playbook, type PlaybookComponent, type SetRow } from "./model";
import { Secures, SettingStatus, StatusDots, StepChips } from "./security";
import type { LineControl } from "../component-model";
import type { Archetype } from "@/lib/types";

// --- Step 1: where it is deployed ----------------------------------------------------------------

const CHIP = "inline-flex items-center rounded-full border px-3 py-1 text-[12.5px] font-semibold transition-colors";

export function DeployChooser({
  platforms,
  playbook,
  onPlatform,
  onTarget,
}: {
  platforms: CloudProduct[];
  playbook: Playbook | null;
  onPlatform: (id: string) => void;
  onTarget: (host: string | null) => void;
}) {
  const best = playbook?.targets[0];
  const onBest = playbook && best && playbook.target === best;
  const others = playbook?.targets.slice(1) ?? [];
  return (
    <div className="space-y-3" data-deploy-chooser>
      <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Where you deploy">
        {platforms.map((p) => {
          const on = playbook?.platform.id === p.id;
          return (
            <button key={p.id} type="button" role="tab" aria-selected={on} onClick={() => onPlatform(p.id)} className={`${CHIP} ${on ? "border-ink bg-ink text-white" : "border-line bg-paper text-ink-2 hover:border-ink-3 hover:text-ink"}`}>
              {p.cloud.short}
            </button>
          );
        })}
      </div>
      {!playbook ? (
        <p className="text-[12.5px] text-ink-3">Pick where you deploy. Each has one best-practice build.</p>
      ) : (
        <div className="rounded-lg border border-line bg-mist/30 px-3.5 py-2.5" data-deploy-target>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ink-3">{onBest ? "Best practice" : "Fall-back"}</p>
          <p className="mt-0.5 text-[14px] font-bold leading-snug text-ink">{playbook.target.label}</p>
          <p className="mt-0.5 text-[12.5px] leading-snug text-ink-2">{playbook.target.line}</p>
          {!onBest && playbook.target.ifNot && <p className="mt-1 text-[12px] leading-snug text-ink-3">For when you don’t have {playbook.target.ifNot}.</p>}
          <p className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[12px] text-ink-3" data-fallbacks>
            {onBest ? (
              <>
                <span>Not available to you?</span>
                {others.map((t, i) => (
                  <span key={t.label}>
                    <button type="button" onClick={() => onTarget(t.host)} title={t.ifNot ? `If you don’t have ${t.ifNot}` : undefined} className="font-semibold text-introduced hover:underline">
                      {t.label}
                    </button>
                    {i < others.length - 1 && <span aria-hidden> · </span>}
                  </span>
                ))}
              </>
            ) : (
              <button type="button" onClick={() => onTarget(best!.host)} className="font-semibold text-introduced hover:underline">
                ← Back to the best practice, {best!.label}
              </button>
            )}
          </p>
        </div>
      )}
    </div>
  );
}

// --- The whole build, as one file -----------------------------------------------------------------

const fence = (lang: string, text: string) => `\`\`\`${lang === "cli" ? "bash" : lang}\n${text.trimEnd()}\n\`\`\``;

async function implementationsFor(p: Playbook): Promise<(r: SetRow) => Implementation | undefined> {
  const rows = allRows(p);
  const owners = [...new Set(rows.map((r) => ownerOf(r.row.product, r.row.setting)))];
  const docs = new Map(await Promise.all(owners.map(async (id) => [id, await fetchImplementations(id)] as const)));
  return (r) => docs.get(ownerOf(r.row.product, r.row.setting))?.[r.row.setting.id];
}

function settingMarkdown(r: SetRow, impl: Implementation | undefined): string {
  const s = r.row.setting;
  const out = [`- **${s.name}**: ${s.value ?? s.recommended} _(${r.controls.map((c) => controlName(c.id)).join(", ")})_`];
  for (const step of impl?.steps ?? []) out.push(`  - ${step}`);
  for (const c of impl?.code ?? []) out.push("", `  ${c.label}:`, "", fence(c.lang, c.text).replace(/^/gm, "  "));
  return out.join("\n");
}

function runbookMarkdown(pattern: string, p: Playbook, impl: (r: SetRow) => Implementation | undefined): string {
  const lines = [`# ${pattern}: ${p.platform.cloud.short}, ${p.target.label}`, "", p.target.line, "", "Nothing in this file has been run by the project. Apply it in your own account, through your own change process.", ""];
  lines.push("## Build the components", "");
  p.components.forEach((c, i) => {
    lines.push(`### ${i + 1}. ${c.title}`, "");
    c.steps.forEach((s, j) => lines.push(`${j + 1}. ${s.text}`));
    for (const code of c.code) lines.push("", `${code.label}:`, "", fence(code.lang, code.text));
    if (c.rows.length) lines.push("", "Set while you build it:", "", ...c.rows.map((r) => settingMarkdown(r, impl(r))));
    for (const pr of c.practices) lines.push(`- Do: ${pr.do}`);
    lines.push("");
  });
  lines.push("## Set the enterprise controls", "");
  for (const e of p.enterprise) {
    lines.push(`### ${e.title}`, "");
    e.steps.forEach((st, j) => {
      const use = recommendedUse(st, p.platform.id);
      lines.push(`${j + 1}. ${st.text}${use ? ` Use: ${use}.` : ""}${st.standard ? ` Follows: [${st.standard.name}](${st.standard.url}).` : ""}`);
    });
    if (e.rows.length) lines.push("", "Settings:", "", ...e.rows.map((r) => settingMarkdown(r, impl(r))));
    lines.push(...e.practices.map((pr) => `- Do: ${pr.do}`), "");
  }
  return lines.join("\n");
}

/** The resources a block declares, as `type.name`. */
const declared = (text: string) => [...text.matchAll(/^\s*resource\s+"([^"]+)"\s+"([^"]+)"/gm)].map((m) => `${m[1]}.${m[2]}`);

function terraformOf(p: Playbook, impl: (r: SetRow) => Implementation | undefined): string {
  const blocks: { head: string; text: string }[] = [];
  for (const c of p.components) for (const code of c.code) if (code.lang === "terraform") blocks.push({ head: `${c.title}: ${code.label}`, text: code.text });
  for (const r of allRows(p)) for (const code of impl(r)?.code ?? []) if (code.lang === "terraform") blocks.push({ head: `${r.row.setting.name}: ${code.label}`, text: code.text });
  // A resource two snippets both declare is kept once, from the first: the file must not declare it twice.
  const seen = new Set<string>();
  const kept = blocks.filter((b) => {
    const names = declared(b.text);
    if (names.some((n) => seen.has(n))) return false;
    names.forEach((n) => seen.add(n));
    return true;
  });
  if (!kept.length) return "";
  const head = "# Gathered from every step and setting of this build. Not run by this project: review,\n# merge into your own module and variables, and apply through your own change process.";
  return `${head}\n\n${kept.map((b) => `# ${b.head}\n${b.text.trimEnd()}`).join("\n\n")}\n`;
}

function save(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** One line above the steps: the whole build, as a runbook or as Terraform. */
export function DownloadBuild({ pattern, playbook }: { pattern: string; playbook: Playbook | null }) {
  const [busy, setBusy] = useState(false);
  if (!playbook) return null;
  const slug = `${playbook.platform.cloud.short}-${playbook.target.label}`.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const run = async (kind: "md" | "tf") => {
    setBusy(true);
    const impl = await implementationsFor(playbook);
    if (kind === "md") save(`self-hosted-inference-${slug}.md`, runbookMarkdown(pattern, playbook, impl), "text/markdown");
    else save(`self-hosted-inference-${slug}.tf`, terraformOf(playbook, impl) || "# No Terraform is written for this path yet.\n", "text/plain");
    setBusy(false);
  };
  const btn = "rounded-md border border-line bg-paper px-2.5 py-1 text-[12px] font-semibold text-ink hover:border-ink-3 disabled:opacity-50";
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-line bg-paper px-4 py-2.5" data-download-build>
      <span className="text-[13px] font-semibold text-ink">The whole build</span>
      <span className="text-[12px] text-ink-3">every step, setting and snippet below, as one file</span>
      <span className="ml-auto flex gap-1.5">
        <button type="button" disabled={busy} onClick={() => void run("md")} className={btn}>
          Runbook .md
        </button>
        <button type="button" disabled={busy} onClick={() => void run("tf")} className={btn}>
          Terraform .tf
        </button>
      </span>
    </div>
  );
}

// --- Small parts of a component ---------------------------------------------------------------------

/** The control numbers a setting delivers, as the drawing's chips; the names in the tooltip. */
export function ControlNums({ controls }: { controls: { id: string; n: number }[] }) {
  return (
    <span className="inline-flex shrink-0 gap-0.5" title={controls.map((c) => controlName(c.id)).join(" · ")}>
      {controls.map((c) => (
        <span key={c.id} className="inline-flex h-[17px] min-w-[17px] items-center justify-center rounded-full border border-ink-3 px-1 text-[10px] font-semibold tabular-nums text-ink-2">
          {c.n}
        </span>
      ))}
    </span>
  );
}

/** Settings as Enable's own lines, each opening to how to set it. */
export function SetRows({ rows }: { rows: SetRow[] }) {
  if (!rows.length) return null;
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-paper" data-set-rows>
      {rows.map((r) => (
        <SettingLine key={`${r.row.product.id}:${r.row.setting.id}`} row={r.row} aside={<SettingStatus productId={r.row.product.id} settingId={r.row.setting.id} />} />
      ))}
    </ul>
  );
}

export function Practices({ items }: { items: { id: string; do: string }[] }) {
  if (!items.length) return null;
  return (
    <ul className="space-y-1 text-[12.5px] leading-snug text-ink-2">
      {items.map((p) => (
        <li key={p.id}>
          <span className="font-semibold text-ink">Do: </span>
          {p.do}
        </li>
      ))}
    </ul>
  );
}

/** The commands or Terraform that create a component: folded, one line. */
export function CodeFold({ code }: { code: BuildCode[] }) {
  const [open, setOpen] = useState(false);
  if (!code.length) return null;
  return (
    <div data-code-fold>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="text-[12px] font-semibold text-introduced hover:underline">
        {open ? "Hide" : "Show"} {code.map((c) => (c.lang === "terraform" ? "Terraform" : c.lang === "yaml" ? "manifest" : "command")).filter((v, i, a) => a.indexOf(v) === i).join(" and ")}
      </button>
      {open && (
        <div className="mt-1.5 space-y-2">
          {code.map((c) => (
            <CodeBlock key={c.label} label={c.label} url={c.url} text={c.text} lang={c.lang} />
          ))}
        </div>
      )}
    </div>
  );
}

export function StepNum({ n }: { n: number }) {
  return <span className="mt-px inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-mist text-[11px] font-semibold tabular-nums text-ink-2">{n}</span>;
}

/** Numbered build steps, plain. */
export function BuildSteps({ steps }: { steps: BuildStep[] }) {
  if (!steps.length) return null;
  return (
    <ol className="space-y-1.5" data-build-steps>
      {steps.map((s, i) => (
        <li key={i} className="flex gap-2.5 text-[13px] leading-snug text-ink">
          <StepNum n={i + 1} />
          <span className="min-w-0">{s.text}</span>
        </li>
      ))}
    </ol>
  );
}

/** Where no build is written for a path: the vendor's quickstarts lead. */
export function Quickstarts({ playbook }: { playbook: Playbook }) {
  if (playbook.authored || !playbook.quickstart.length) return null;
  return (
    <p className="mb-2 text-[12.5px] leading-snug text-ink-2">
      <span className="font-semibold text-ink">Build it with the vendor’s guide: </span>
      {playbook.quickstart.map((q, i) => (
        <span key={q.url}>
          <a href={q.url} target="_blank" rel="noreferrer" className="font-semibold text-introduced hover:underline">
            {q.title} ↗
          </a>
          {i < playbook.quickstart.length - 1 ? " · " : ""}
        </span>
      ))}
      <span className="text-ink-3"> Build steps for this path aren’t written in the prototype.</span>
    </p>
  );
}

/** The counts beside a component's title. */
export const countWords = (c: Pick<PlaybookComponent, "steps" | "rows">) =>
  [c.steps.length ? `${c.steps.length} steps` : null, c.rows.length ? `${c.rows.length} ${c.rows.length === 1 ? "setting" : "settings"}` : null].filter(Boolean).join(" · ");

/** A folded component's right-hand side: its controls' status as dots, then how many steps. */
export function FoldAside({ c }: { c: { steps: unknown[]; controls: LineControl[] } }) {
  return (
    <span className="inline-flex items-center gap-2">
      <StatusDots controls={c.controls} />
      {c.steps.length > 0 && <span>{c.steps.length} steps</span>}
    </span>
  );
}

/** A folding row, as Enable's components fold. */
export function Fold({ title, aside, sub, open, onToggle, children, n }: { title: string; aside?: ReactNode; sub?: string; open: boolean; onToggle: () => void; children: ReactNode; n?: number }) {
  return (
    <li className="group" data-open={open || undefined}>
      <button type="button" onClick={onToggle} aria-expanded={open} className={`flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors hover:bg-mist/50 group-first:rounded-t-xl ${open ? "bg-mist/40" : "group-last:rounded-b-xl"}`}>
        {n !== undefined ? (
          <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-ink-3 text-[11px] font-semibold tabular-nums text-ink-2">{n}</span>
        ) : (
          <svg width="12" height="12" viewBox="0 0 12 12" className={`shrink-0 text-ink-3 transition-transform ${open ? "rotate-90" : ""}`} aria-hidden>
            <path d="M 4 2 L 8 6 L 4 10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        )}
        <span className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="text-[13.5px] font-semibold leading-snug text-ink">{title}</span>
          {sub && <span className="text-[12px] leading-snug text-ink-3">{sub}</span>}
        </span>
        {aside && <span className="shrink-0 text-[12px] tabular-nums text-ink-3">{aside}</span>}
      </button>
      {open && <div className="space-y-3 border-t border-line px-4 py-3 sm:pl-[44px]">{children}</div>}
    </li>
  );
}

export function useToggleSet(initial: string[] = []) {
  const [set, setSet] = useState(() => new Set(initial));
  const toggle = (id: string) =>
    setSet((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  return [set, toggle] as const;
}

export const KIND_WORD: Record<StepKind, string> = { people: "People", process: "Process", technology: "Technology" };

/** What a technology step recommends on the platform chosen. */
export const recommendedUse = (st: EnterpriseStep, platform: string) => st.use?.[platform] ?? st.use?.["*"];

/** A step's text, with its kind, what to use and the standard it follows, in one quiet line under it. */
function StepText({ step, platform }: { step: BuildStep | EnterpriseStep; platform: string }) {
  // People, process or technology is not labelled on every step: what to use and the standard a
  // step follows already say it where it matters, and a label on every line is noise.
  const e = "kind" in step ? (step as EnterpriseStep) : undefined;
  const use = e ? recommendedUse(e, platform) : undefined;
  return (
    <span className="min-w-0">
      {step.text}
      {(use || e?.standard) && (
        <span className="mt-0.5 block text-[12px] leading-snug text-ink-3">
          {use && (
            <>
              Use: <span className="font-semibold text-ink-2">{use}</span>
            </>
          )}
          {use && e?.standard && <span aria-hidden> · </span>}
          {e?.standard && (
            <>
              Follows{" "}
              <a href={e.standard.url} target="_blank" rel="noreferrer" className="font-semibold text-introduced hover:underline">
                {e.standard.name} ↗
              </a>
            </>
          )}
        </span>
      )}
    </span>
  );
}

/** The controls some settings deliver, once each, in chip order. */
const chipsOf = (rows: SetRow[]): LineControl[] => [...new Map(rows.flatMap((r) => r.controls).map((c) => [c.id, c])).values()].sort((a, b) => a.n - b.n);

/** Steps as one numbered list, each with the settings it puts in place under it, then any left. */
export function Woven({ steps, rows, practices, code = [], platform }: { steps: (BuildStep | EnterpriseStep)[]; rows: SetRow[]; practices: { id: string; do: string }[]; code?: BuildCode[]; platform: string }) {
  const { at, rest } = wovenRows({ steps, rows });
  const extra = rest.length > 0 || practices.length > 0;
  return (
    <div className="space-y-3">
      <ol className="space-y-2.5" data-woven-steps>
        {steps.map((s, i) => (
          <li key={i} className="space-y-1.5">
            <p className="flex gap-2.5 text-[13px] leading-snug text-ink">
              <StepNum n={i + 1} />
              <span className="min-w-0">
                <StepText step={s} platform={platform} />
                <StepChips controls={chipsOf(at.get(i) ?? [])} />
              </span>
            </p>
            {at.get(i) && (
              <div className="pl-[30px]">
                <SetRows rows={at.get(i)!} />
              </div>
            )}
          </li>
        ))}
        {extra && (
          <li className="space-y-1.5">
            <p className="flex gap-2.5 text-[13px] leading-snug text-ink">
              <StepNum n={steps.length + 1} />
              <span className="min-w-0">{steps.length ? "Then set:" : "Set:"}</span>
            </p>
            <div className="space-y-1.5 pl-[30px]">
              <SetRows rows={rest} />
              <Practices items={practices} />
            </div>
          </li>
        )}
      </ol>
      <CodeFold code={code} />
    </div>
  );
}

/** Step 3, the same in every layout: each shared service as steps (people, process, technology), with its settings in them. */
export function EnterpriseStep({ archetype, playbook, open, onToggle, n = 3 }: { archetype: Archetype; playbook: Playbook; open: boolean; onToggle: () => void; n?: number }) {
  const [unfolded, toggle] = useToggleSet();
  if (!playbook.enterprise.length) return null;
  const total = playbook.enterprise.reduce((t, e) => t + e.steps.length, 0);
  return (
    <Step n={n} id="playbook-enterprise" title="Set up the enterprise controls" aside={<StepCount>{total} steps across {playbook.enterprise.length} shared services</StepCount>} lead="What the organisation runs once, for every deployment: who owns it, the processes it follows and the services behind them." expanded={open} onToggle={onToggle}>
      <ul className="divide-y divide-line rounded-xl border border-line bg-paper" data-enterprise-steps>
        {playbook.enterprise.map((e, i) => (
          <Fold key={e.id} n={i + 1} title={e.title} sub={e.line ?? e.fill} aside={<FoldAside c={e} />} open={unfolded.has(e.id)} onToggle={() => toggle(e.id)}>
            <Secures archetype={archetype} controls={e.controls} />
            <Woven steps={e.steps} rows={e.rows} practices={e.practices} platform={playbook.platform.id} />
          </Fold>
        ))}
      </ul>
    </Step>
  );
}

/** Said once, at the top of each prototype tab. */
export function PrototypeNote({ option, what }: { option: string; what: string }) {
  return (
    <p className="rounded-lg border border-dashed border-[#d9b25c] bg-[#fdf7e8] px-3 py-2 text-[12px] leading-snug text-[#6b4f12]" data-prototype-note>
      <span className="font-semibold">Prototype {option}:</span> {what} Build steps are drafts; the settings are the catalogue’s own.
    </p>
  );
}
