"use client";

import type { DataStatus } from "@/lib/data-loader";

/**
 * What part of a page shows while the detail it reads is loading (src/lib/data-loader.ts), or if
 * it could not be. `className` gives it the room the content will take, so little moves when it comes.
 */
export function DataPending({ status, onRetry, what, className = "" }: { status: DataStatus; onRetry: () => void; what: string; className?: string }) {
  return (
    <div role="status" aria-live="polite" aria-busy={status === "loading"} data-pending={status} className={className}>
      {status === "failed" ? (
        <p className="text-[13px] text-ink-2">
          Could not load {what}.{" "}
          <button type="button" onClick={onRetry} className="font-semibold text-introduced hover:underline">
            Try again
          </button>
        </p>
      ) : (
        <p className="text-[13px] text-ink-3">Loading {what}…</p>
      )}
    </div>
  );
}
