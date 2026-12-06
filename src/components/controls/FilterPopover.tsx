"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

const FOCUSABLE = 'button:not([disabled]), select:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';
const focusables = (root: HTMLElement | null) =>
  root ? [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.getClientRects().length > 0) : [];

/**
 * A "Filters" button and the panel it opens: a popover under the button from `sm` up, a bottom
 * sheet on a phone. Opening moves focus to the first filter and Tab stays inside the panel;
 * Escape, ✕, the done button, the backdrop or a click outside close it, and focus returns to the
 * button (except after a click elsewhere, where the click decides).
 */
export function FilterPopover({
  count,
  done,
  onClear,
  children,
}: {
  /** How many filters in the panel are set, shown on the button. */
  count: number;
  /** The done button's words, e.g. "Show 12 controls". */
  done: string;
  /** Clears the filters in the panel. */
  onClear: () => void;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  // The popover's height: the room under the button when it opened, so its footer is on screen.
  const [room, setRoom] = useState(640);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const id = useId();
  const toggle = () => {
    const below = window.innerHeight - (buttonRef.current?.getBoundingClientRect().bottom ?? 0) - 24;
    setRoom(Math.max(320, Math.min(640, Math.round(below))));
    setOpen(!open);
  };
  const close = () => {
    setOpen(false);
    buttonRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    (panel?.querySelector<HTMLElement>("[data-filter-body]")?.querySelector<HTMLElement>(FOCUSABLE) ?? panel)?.focus();
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Element;
      if (panel?.contains(target) || buttonRef.current?.contains(target) || target.closest?.("[data-filter-backdrop]")) return;
      setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    // A sheet holds the page still beneath it.
    const root = document.documentElement;
    const overflow = root.style.overflow;
    if (window.matchMedia("(max-width: 639.98px)").matches) root.style.overflow = "hidden";
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      root.style.overflow = overflow;
    };
  }, [open]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      close();
    } else if (e.key === "Tab") {
      const items = focusables(panelRef.current);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={open ? `${id}-panel` : undefined}
        className={`inline-flex h-10 items-center gap-2 rounded-lg border px-3.5 text-[13.5px] font-semibold transition-colors ${
          open || count ? "border-ink bg-paper text-ink" : "border-line bg-paper text-ink hover:border-line-strong"
        }`}
      >
        <SlidersGlyph />
        Filters
        {count > 0 && (
          <span className="min-w-[18px] rounded-full bg-ink px-1.5 text-center text-[11px] font-semibold leading-[18px] text-white">
            {count}
          </span>
        )}
      </button>
      {open && (
        <>
          <div
            data-filter-backdrop
            aria-hidden
            onMouseDown={(e) => e.preventDefault()}
            onClick={close}
            className="fixed inset-0 z-40 bg-ink/30 sm:hidden"
          />
          <div
            ref={panelRef}
            id={`${id}-panel`}
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${id}-title`}
            tabIndex={-1}
            onKeyDown={onKeyDown}
            style={{ "--filters-room": `${room}px` } as React.CSSProperties}
            className="fixed inset-x-0 bottom-0 z-50 flex max-h-[85svh] flex-col rounded-t-2xl border-t border-line bg-paper shadow-2xl outline-none sm:absolute sm:inset-x-auto sm:bottom-auto sm:right-0 sm:top-full sm:mt-2 sm:max-h-[var(--filters-room)] sm:w-[min(520px,calc(100vw-3rem))] sm:rounded-xl sm:border"
          >
            <div className="flex items-center justify-between border-b border-line py-2 pl-4 pr-2">
              <h2 id={`${id}-title`} className="text-[15px] font-semibold text-ink">
                Filters
              </h2>
              <button
                type="button"
                onClick={close}
                aria-label="Close filters"
                className="flex h-9 w-9 items-center justify-center rounded-md text-[18px] leading-none text-ink-2 hover:bg-mist hover:text-ink"
              >
                ×
              </button>
            </div>
            <div data-filter-body className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-4">
              {children}
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-line px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
              <button
                type="button"
                onClick={onClear}
                disabled={!count}
                className="text-[13px] font-semibold text-introduced hover:underline disabled:text-ink-3 disabled:no-underline"
              >
                Clear filters
              </button>
              <button type="button" onClick={close} className="rounded-lg bg-ink px-4 py-2 text-[13.5px] font-semibold text-white">
                {done}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/** One set of choices in the panel, under its name. */
export function FilterGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-[12.5px] font-semibold text-ink">{label}</legend>
      {children}
    </fieldset>
  );
}

/** An active filter, removed by selecting it. */
export function FilterChip({ prefix, value, onRemove }: { prefix?: string; value: string; onRemove: () => void }) {
  return (
    <button
      type="button"
      onClick={onRemove}
      aria-label={`Remove filter: ${prefix ? `${prefix} ` : ""}${value}`}
      className="inline-flex max-w-full items-baseline gap-1.5 rounded-full border border-line bg-paper py-1 pl-3 pr-2 text-left text-[12.5px] font-medium text-ink hover:border-line-strong"
    >
      {prefix && <span className="shrink-0 font-normal text-ink-3">{prefix}</span>}
      <span className="min-w-0 truncate">{value}</span>
      <span aria-hidden className="shrink-0 text-[14px] leading-none text-ink-3">
        ×
      </span>
    </button>
  );
}

function SlidersGlyph() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden>
      <path d="M2 4.5h7.5M13.5 4.5H14M2 11.5h.5M6.5 11.5H14" />
      <circle cx="11.5" cy="4.5" r="1.75" />
      <circle cx="4.5" cy="11.5" r="1.75" />
    </svg>
  );
}
