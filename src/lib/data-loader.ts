"use client";

/**
 * The detail a page loads when it needs it (src/lib/data-split.ts): a pattern's products and
 * platform mappings, a platform's page, a control's settings on each cloud. Each is fetched once
 * from public/data/<name>.json and applied to the dataset in place, so data.ts's accessors then
 * read it like everything else. On the server, in the build and in the tests the dataset is
 * whole and everything is ready at once.
 *
 * A component that reads the detail renders only once `useData` says it is ready. It must be
 * rendered in the browser only (under a Suspense boundary the page leaves to the browser, as every
 * page that reads its address is): the server has the whole dataset, so a server-rendered tree
 * would not match the browser's first render.
 */
import { useEffect, useState } from "react";

import { dataset } from "./data";
import { applyPatch, patchPath, type DataPatch } from "./data-split";
import { fileHref } from "./site";

const complete = !dataset.partial;
const loaded = new Set<string>();
const pending = new Map<string, Promise<boolean>>();

/** Whether a patch is in: always where the dataset is whole. */
export const isLoaded = (name: string) => complete || loaded.has(name);

/** Fetch and apply one patch, once; true when it is in. A failure is forgotten, so a later call tries again. */
export function loadData(name: string): Promise<boolean> {
  if (isLoaded(name)) return Promise.resolve(true);
  let p = pending.get(name);
  if (!p) {
    p = fetch(fileHref(patchPath(name)))
      .then((res) => {
        if (!res.ok) throw new Error(`${res.status} ${res.url}`);
        return res.json() as Promise<DataPatch>;
      })
      .then((patch) => {
        applyPatch(dataset, patch);
        loaded.add(name);
        return true;
      })
      .catch(() => {
        pending.delete(name);
        return false;
      });
    pending.set(name, p);
  }
  return p;
}

export type DataStatus = "ready" | "loading" | "failed";

/** Whether the patches named are in, loading them if not; `retry` after a failure. */
export function useData(names: string[]): { status: DataStatus; retry: () => void } {
  const key = names.join(" ");
  const ready = names.every(isLoaded);
  const [attempt, setAttempt] = useState(0);
  const [settled, setSettled] = useState<{ of: string; ok: boolean } | null>(null);
  const of = `${key}#${attempt}`;
  useEffect(() => {
    if (ready) return;
    let live = true;
    Promise.all(key.split(" ").map(loadData)).then((oks) => {
      // A new object every time, so a render always follows: one that finds the patches in, or one that says they failed.
      if (live) setSettled({ of: `${key}#${attempt}`, ok: oks.every(Boolean) });
    });
    return () => {
      live = false;
    };
  }, [key, ready, attempt]);
  const status: DataStatus = ready ? "ready" : settled?.of === of && !settled.ok ? "failed" : "loading";
  return { status, retry: () => setAttempt((n) => n + 1) };
}
