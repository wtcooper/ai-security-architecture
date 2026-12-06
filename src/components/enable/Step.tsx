"use client";

/**
 * One numbered step of Enable, folded to its title and one line until opened: the numbered
 * circle, the title with a few words beside it, the line that says what the step is for, and the
 * chevron. "By control" and the three-step variants are built of the same steps.
 */
import type { ReactNode } from "react";

export function Step({
  n,
  id,
  title,
  lead,
  aside,
  expanded,
  onToggle,
  children,
}: {
  n: number;
  /** The step's anchor on the page; its body is `<id>-body`. */
  id: string;
  title: string;
  /** One line: what the step is for. */
  lead: string;
  aside?: ReactNode;
  expanded: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-28 rounded-xl border border-line bg-paper">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        aria-controls={`${id}-body`}
        className="flex w-full items-center gap-3 rounded-xl px-4 py-3.5 text-left transition-colors hover:bg-mist/50"
      >
        <span className="display flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink text-[13px] font-bold text-white">{n}</span>
        <span className="min-w-0 flex-1">
          <span className="display flex flex-wrap items-baseline gap-x-3 text-[16.5px] font-bold leading-tight text-ink">
            {title}
            {aside}
          </span>
          <span className="mt-0.5 block text-[13px] leading-snug text-ink-2">{lead}</span>
        </span>
        <svg width="14" height="14" viewBox="0 0 12 12" className={`shrink-0 text-ink-3 transition-transform ${expanded ? "rotate-180" : ""}`} aria-hidden>
          <path d="M 2 4 L 6 8 L 10 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
      {expanded && (
        <div id={`${id}-body`} className="border-t border-line px-4 pb-5 pt-4 md:pl-[56px]">
          {children}
        </div>
      )}
    </section>
  );
}

/** A step's few words beside its title: a count, or what was chosen. */
export const StepCount = ({ children }: { children: ReactNode }) => <span className="text-[12px] font-normal text-ink-3">{children}</span>;
