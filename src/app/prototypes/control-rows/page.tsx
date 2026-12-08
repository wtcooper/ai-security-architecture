import { readFileSync } from "node:fs";
import path from "node:path";

import { controlName, riskTitle, toolById, type Product } from "@/lib/data";
import type { Implementation } from "@/lib/types";
import { ControlRowsPrototype } from "./ControlRowsPrototype";

export const metadata = { title: "Prototype: control setting rows · AI Security Architecture", robots: { index: false } };

const CONTROL = "cap-mcp-tool-integrity";
const TOOL = "toolClaudeCode";

/**
 * A preview, not part of the site's navigation: three ways to set out the settings rows of an
 * open control in Enable by component, beside the current one, on real data (Claude Code's rows for
 * Tool and MCP Server Integrity). Delete once a layout is chosen and built into ControlLine.
 */
export default function Page() {
  const tool = toolById.get(TOOL)!;
  const settings = (tool.settings ?? []).filter((s) => s.mitigations.includes(CONTROL));
  const product: Product = { kind: "tool", id: tool.id, name: tool.name, tool, settings: tool.settings ?? [] };
  const file = JSON.parse(readFileSync(path.join(process.cwd(), "public/data/implement", `${TOOL}.json`), "utf8")) as { settings: Record<string, Implementation> };
  const impls = Object.fromEntries(settings.map((s) => [s.id, file.settings[s.id] ?? null]));
  return (
    <ControlRowsPrototype
      product={product}
      settings={settings}
      impls={impls}
      control={{
        id: CONTROL,
        n: 10,
        name: controlName(CONTROL),
        risks: ["riskToolRegistryTampering", "riskToolSourceProvenance", "riskInsecureIntegratedComponent", "riskZombieShadowMCPServers"].map(riskTitle),
        component: "Agent harness",
        doText: "Check where each tool server comes from and how it behaves before you approve it, and pin the version you approved.",
        why: "An update then needs a decision instead of arriving silently.",
      }}
    />
  );
}
