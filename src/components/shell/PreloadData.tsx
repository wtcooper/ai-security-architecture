"use client";

import { preload } from "react-dom";

import { patchPath } from "@/lib/data-split";
import { fileHref } from "@/lib/site";

/**
 * Start fetching the detail a page loads (src/lib/data-split.ts) beside its scripts, not after
 * them: rendered on the server it is a preload link in the page's head. A client component, so it
 * runs only when the page renders: a preload in the server's payload would fire wherever a link
 * merely prefetches the page.
 */
export function PreloadData({ name }: { name: string }) {
  preload(fileHref(patchPath(name)), { as: "fetch", crossOrigin: "anonymous" });
  return null;
}
