"use client";

/**
 * PROTOTYPE: three ways to make Enable a playbook, shown as test tabs on Self-hosted model
 * inference. All three keep Enable's three steps and share step 1 (where you deploy, one best
 * practice and its fall-backs), the "whole build" download and step 3. They differ in step 2:
 *
 *   A. Build, then secure: each component opens to its build steps, then the settings to turn on.
 *   B. Settings in the steps: each setting sits under the step that puts it in place.
 *   C. One component at a time: B's steps, one component per screen, with Back, Next and a tick.
 */
import { useEffect, useMemo, useState } from "react";

import { cloudProductsFor, type CloudProduct } from "@/components/cloud/model";
import type { Archetype } from "@/lib/types";
import { Step, StepCount } from "../Step";
import { BuildSteps, CodeFold, countWords, DeployChooser, DownloadBuild, EnterpriseStep, Fold, Practices, PrototypeNote, Quickstarts, SetRows, StepNum, useToggleSet } from "./parts";
import { playbookFor, wovenRows, type Playbook, type PlaybookComponent } from "./model";

export type PlaybookOption = "a" | "b" | "c";

interface Props {
  archetype: Archetype;
  option: PlaybookOption;
  /** The page's platform and hosting, so the drawing follows the choice. */
  cloud: string | null;
  host: string | null;
  onCloud: (id: string | null) => void;
  onHost: (id: string | null) => void;
}

const WHAT: Record<PlaybookOption, string> = {
  a: "build steps, then the settings to turn on.",
  b: "each setting under the step that sets it.",
  c: "one component at a time, ticked off as built.",
};

export function PlaybookTab({ archetype, option, cloud, host, onCloud, onHost }: Props) {
  const platforms = cloudProductsFor(archetype.id) as CloudProduct[];
  // The path chosen here; until one is, the platform's best practice. (Remounted per platform.)
  const [picked, setPicked] = useState<string | null | undefined>(host ?? undefined);
  const targets = useMemo(() => playbookFor(archetype, cloud, null)?.targets ?? [], [archetype, cloud]);
  const chosen = picked === undefined ? (targets[0]?.host ?? null) : picked;
  const playbook = useMemo(() => playbookFor(archetype, cloud, chosen), [archetype, cloud, chosen]);
  // The drawing follows the path, except a managed service the mapping lists but does not draw.
  const isManaged = (h: string | null) => playbook?.platform.implementation.hosting?.find((o) => o.id === h)?.kind === "managed";
  const drawnHost = isManaged(chosen) ? null : chosen;
  useEffect(() => {
    if (cloud && drawnHost !== host) onHost(drawnHost);
  }, [cloud, drawnHost, host, onHost]);

  const pickTarget = (h: string | null) => setPicked(h);
  const pickPlatform = (id: string) => onCloud(id);

  const [steps, toggleStep] = useToggleSet(["choose", "build"]);

  return (
    <div className="space-y-2.5" data-playbook={option}>
      <PrototypeNote option={option.toUpperCase()} what={WHAT[option]} />
      <DownloadBuild pattern={archetype.title} playbook={playbook} />
      <Step
        n={1}
        id="playbook-choose"
        title="Choose where you deploy"
        aside={<StepCount>{playbook ? `${playbook.platform.cloud.short} · ${playbook.target.label}` : "nothing chosen yet"}</StepCount>}
        lead="One best-practice build per platform. Pick another only if it isn’t available to you."
        expanded={steps.has("choose")}
        onToggle={() => toggleStep("choose")}
      >
        <DeployChooser platforms={platforms} playbook={playbook} onPlatform={pickPlatform} onTarget={pickTarget} />
      </Step>
      {playbook && (
        <>
          <Step
            n={2}
            id="playbook-build"
            title="Build the components"
            aside={<StepCount>{playbook.components.length} components, in build order</StepCount>}
            lead={option === "c" ? "One at a time, in the order you build them. Tick each when it’s done." : "In the order you build them. Open one for its steps and the settings to turn on as you go."}
            expanded={steps.has("build")}
            onToggle={() => toggleStep("build")}
          >
            <Quickstarts playbook={playbook} />
            {!playbook.mapped && <p className="mb-2 text-[12.5px] leading-snug text-ink-3">The catalogue lists this managed service but doesn’t map its settings yet, so only the build is shown.</p>}
            {option === "a" && <OptionA playbook={playbook} />}
            {option === "b" && <OptionB playbook={playbook} />}
            {option === "c" && <OptionC key={`${playbook.platform.id}:${playbook.target.host}`} playbook={playbook} />}
          </Step>
          <EnterpriseStep playbook={playbook} open={steps.has("enterprise")} onToggle={() => toggleStep("enterprise")} />
        </>
      )}
    </div>
  );
}

// --- A: build, then secure ------------------------------------------------------------------------

function OptionA({ playbook }: { playbook: Playbook }) {
  const [open, toggle] = useToggleSet();
  return (
    <ul className="divide-y divide-line rounded-xl border border-line bg-paper" data-option-a>
      {playbook.components.map((c, i) => (
        <Fold key={c.block} n={i + 1} title={c.title} sub={c.fill} aside={countWords(c)} open={open.has(c.block)} onToggle={() => toggle(c.block)}>
          {c.steps.length > 0 && (
            <div>
              <Label>Build it</Label>
              <BuildSteps steps={c.steps} />
            </div>
          )}
          <CodeFold code={c.code} />
          {(c.rows.length > 0 || c.practices.length > 0) && (
            <div>
              <Label>Turn on as you build it</Label>
              <SetRows rows={c.rows} />
              <Practices items={c.practices} />
            </div>
          )}
        </Fold>
      ))}
    </ul>
  );
}

const Label = ({ children }: { children: string }) => <p className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ink-3">{children}</p>;

// --- B: settings in the steps ---------------------------------------------------------------------

/** A component as one numbered list: each step, and under it the settings it puts in place. */
function WovenSteps({ c }: { c: PlaybookComponent }) {
  const { at, rest } = wovenRows(c);
  const extra = rest.length > 0 || c.practices.length > 0;
  return (
    <div className="space-y-3">
      <ol className="space-y-2.5" data-woven-steps>
        {c.steps.map((s, i) => (
          <li key={i} className="space-y-1.5">
            <p className="flex gap-2.5 text-[13px] leading-snug text-ink">
              <StepNum n={i + 1} />
              <span className="min-w-0">{s.text}</span>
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
              <StepNum n={c.steps.length + 1} />
              <span className="min-w-0">{c.steps.length ? "Then set:" : "Set:"}</span>
            </p>
            <div className="space-y-1.5 pl-[30px]">
              <SetRows rows={rest} />
              <Practices items={c.practices} />
            </div>
          </li>
        )}
      </ol>
      <CodeFold code={c.code} />
    </div>
  );
}

function OptionB({ playbook }: { playbook: Playbook }) {
  const [open, toggle] = useToggleSet();
  return (
    <ul className="divide-y divide-line rounded-xl border border-line bg-paper" data-option-b>
      {playbook.components.map((c, i) => (
        <Fold key={c.block} n={i + 1} title={c.title} sub={c.fill} aside={countWords(c)} open={open.has(c.block)} onToggle={() => toggle(c.block)}>
          <WovenSteps c={c} />
        </Fold>
      ))}
    </ul>
  );
}

// --- C: one component at a time -------------------------------------------------------------------

function OptionC({ playbook }: { playbook: Playbook }) {
  const key = `playbook-done:${playbook.platform.id}:${playbook.target.host ?? "mapped"}`;
  const [at, setAt] = useState(0);
  // What was ticked is kept in this browser, per path. (Remounted per path.)
  const [done, setDone] = useState<Set<string>>(() => {
    try {
      return new Set(typeof window === "undefined" ? [] : (JSON.parse(localStorage.getItem(key) ?? "[]") as string[]));
    } catch {
      return new Set();
    }
  });
  const tick = (block: string) => {
    const next = new Set(done);
    if (next.has(block)) next.delete(block);
    else next.add(block);
    setDone(next);
    localStorage.setItem(key, JSON.stringify([...next]));
  };
  const list = playbook.components;
  const c = list[Math.min(at, list.length - 1)];
  if (!c) return null;
  const btn = "rounded-md border border-line bg-paper px-3 py-1.5 text-[12.5px] font-semibold text-ink hover:border-ink-3 disabled:opacity-40";
  return (
    <div className="space-y-3" data-option-c>
      <ol className="flex flex-wrap gap-1.5" aria-label="Components">
        {list.map((x, i) => {
          const on = x === c;
          const ok = done.has(x.block);
          return (
            <li key={x.block}>
              <button
                type="button"
                onClick={() => setAt(i)}
                aria-current={on ? "step" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-[3px] text-[12px] transition-colors ${on ? "border-ink bg-ink text-white" : ok ? "border-[#a7dcc4] bg-[#e8f6ef] text-[#06644a]" : "border-line bg-paper text-ink-2 hover:border-ink-3"}`}
              >
                <span className="tabular-nums">{ok ? "✓" : i + 1}</span>
                <span className="max-w-[11rem] truncate">{x.title}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <div className="rounded-xl border border-line bg-paper px-4 py-3">
        <div className="mb-3 flex flex-wrap items-baseline gap-x-2">
          <span className="text-[12px] tabular-nums text-ink-3">
            {at + 1} of {list.length}
          </span>
          <h4 className="text-[15px] font-bold text-ink">{c.title}</h4>
          {c.fill && <span className="text-[12px] text-ink-3">{c.fill}</span>}
        </div>
        <WovenSteps c={c} />
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
          <button type="button" className={btn} disabled={at === 0} onClick={() => setAt(at - 1)}>
            ← Back
          </button>
          <label className="mx-auto inline-flex cursor-pointer items-center gap-2 text-[12.5px] font-semibold text-ink">
            <input type="checkbox" checked={done.has(c.block)} onChange={() => tick(c.block)} className="h-4 w-4 accent-[#06644a]" />
            Built
          </label>
          <button type="button" className={btn} disabled={at >= list.length - 1} onClick={() => setAt(at + 1)}>
            Next →
          </button>
        </div>
      </div>
    </div>
  );
}
