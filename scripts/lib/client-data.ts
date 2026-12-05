/**
 * What the browser is given of the dataset (src/lib/data-split.ts): the light copy every page
 * bundles, src/data/generated/client.json, and the patches a page loads when it needs their detail,
 * public/data/{pattern,cloud,control}/<id>.json. dataset.json itself is still written whole: the
 * server, the build scripts and the tests read it.
 */
import { mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

import { allPatches, lightDataset, patchPath } from "../../src/lib/data-split";
import type { Dataset } from "../../src/lib/types";

/** The folders under public/data/ the patches go in, emptied first so a removed pattern or control leaves nothing behind. */
const PATCH_DIRS = ["pattern", "cloud", "control"];

export async function writeClientData(root: string, outDir: string, dataset: Dataset) {
  await writeFile(join(outDir, "client.json"), JSON.stringify(lightDataset(dataset)) + "\n");
  const publicDir = join(root, "public");
  for (const dir of PATCH_DIRS) await rm(join(publicDir, "data", dir), { recursive: true, force: true });
  for (const [name, patch] of allPatches(dataset)) {
    const file = join(publicDir, decodeURIComponent(patchPath(name)));
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, JSON.stringify(patch) + "\n");
  }
}
