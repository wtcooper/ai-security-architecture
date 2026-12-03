"use client";

/**
 * How to implement a setting (data/implement/), fetched from public/data/implement/<product>.json
 * the first time a control that needs it is opened, once per product for the whole page.
 */
import { useEffect, useState } from "react";

import { implementedProducts, type Product } from "@/lib/data";
import { fileHref } from "@/lib/routes";
import type { Implementation, ProductImplementations, ProductSetting } from "@/lib/types";

const cache = new Map<string, Promise<Record<string, Implementation>>>();

export function fetchImplementations(productId: string): Promise<Record<string, Implementation>> {
  let p = cache.get(productId);
  if (!p) {
    p = fetch(fileHref(`/data/implement/${productId}.json`))
      .then((res) => (res.ok ? (res.json() as Promise<ProductImplementations>) : { product: productId, settings: {} }))
      .then((doc) => doc.settings ?? {})
      .catch(() => ({}));
    cache.set(productId, p);
  }
  return p;
}

/** The tool or platform a row is written in: a platform's own, or the service of it the pattern is about. */
export function ownerOf(product: Product, setting: ProductSetting): string {
  if (product.kind === "cloud" && product.service?.settings?.some((s) => s.id === setting.id)) return product.service.id;
  return product.id;
}

/** Owner id -> its implementations, for the owners given that have a file; empty until they load. */
export function useImplementations(owners: string[], enabled: boolean): { loading: boolean; byOwner: Map<string, Record<string, Implementation>> } {
  const wanted = [...new Set(owners.filter((id) => implementedProducts.has(id)))].sort();
  const key = wanted.join(",");
  const [state, setState] = useState<{ key: string; byOwner: Map<string, Record<string, Implementation>> }>({ key: "", byOwner: new Map() });
  useEffect(() => {
    if (!enabled || !key) return;
    let live = true;
    Promise.all(key.split(",").map(async (id) => [id, await fetchImplementations(id)] as const)).then((pairs) => {
      if (live) setState({ key, byOwner: new Map(pairs) });
    });
    return () => {
      live = false;
    };
  }, [enabled, key]);
  return { loading: enabled && Boolean(key) && state.key !== key, byOwner: state.key === key ? state.byOwner : new Map() };
}
