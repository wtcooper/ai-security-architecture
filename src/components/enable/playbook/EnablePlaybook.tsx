"use client";

/**
 * Enable, as a playbook from start to finish, on every pattern. Three steps:
 *
 *   1. Choose: on a pattern the organisation builds, the platform, then its one best-practice way
 *      to deploy and the fall-backs for when that isn't available (with the stack and framework
 *      folded under it); on one it buys, the device where the steps differ by device, then the
 *      product.
 *   2. Build (or set up) the components, in the order you do it: each a numbered list of steps,
 *      with every setting under the step that puts it in place and what it secures before them.
 *   3. Set up the enterprise controls: the shared services and processes, as steps too.
 *
 * Over all three, the security overlay: the controls each part puts in place, the risks they
 * stop, and the organisation's status for each (or a sample's). A chip picked on the drawing
 * opens the part that puts that control in place.
 */
import { useEffect, useMemo, useState } from "react";

import { cloudProductFor, cloudProductsFor, NO_STACK, type CloudProduct, type Stack } from "@/components/cloud/model";
import { adoptionFor, type Product } from "@/lib/data";
import type { Archetype } from "@/lib/types";
import { ChoiceLines, CompareOptions } from "../ChooseLines";
import type { EnableLight } from "../ControlLine";
import { Step, StepCount } from "../Step";
import { devicesFor, homeOf, playbookFor, recommendedProduct, targetsFor, type Playbook } from "./model";
import { DeployChooser, DownloadBuild, EnterpriseStep, Fold, FoldAside, ProductChooser, Quickstarts, useToggleSet, Woven } from "./parts";
import { Coverage, OverlayProvider, Secures, useOverlay } from "./security";

interface Props {
  archetype: Archetype;
  products: Product[];
  /** The product open: a platform, a framework built with on it, or the product bought. */
  tool: string | null;
  onPickTool: (id: string | null) => void;
  onDropFramework?: () => void;
  /** The page's platform, hosting and stack, so the drawing follows the choice. */
  cloud: string | null;
  onCloud: (id: string | null) => void;
  host: string | null;
  onHost: (id: string | null) => void;
  stack?: Stack;
  onStack?: (stack: Stack) => void;
  /** The control open, which is also the one lit on the drawing. */
  open: string | null;
  onOpen: (id: string | null) => void;
  onLight: (light: EnableLight | null) => void;
}

export function EnablePlaybook(props: Props) {
  const [sample, setSample] = useState(false);
  return (
    <OverlayProvider sample={sample} onLight={props.onLight} open={props.open} onOpen={props.onOpen}>
      {/* Remounted per platform, so the path chosen on one is not carried to another. */}
      <Playbooks key={props.cloud ?? "none"} {...props} sample={sample} onSample={setSample} />
    </OverlayProvider>
  );
}

function Playbooks({ archetype, products, tool, onPickTool, onDropFramework, cloud, onCloud, host, onHost, stack = NO_STACK, onStack, open, sample, onSample }: Props & { sample: boolean; onSample: (on: boolean) => void }) {
  const built = products.some((p) => p.kind === "cloud");
  const picked = tool ? products.find((p) => p.id === tool) : undefined;

  // --- Built: the platform and the way it is deployed there ---
  const base = built ? cloudProductFor(archetype.id, cloud) : null;
  const platforms = useMemo(() => (built ? (cloudProductsFor(archetype.id) as CloudProduct[]) : []), [built, archetype.id]);
  const framework = built && picked?.kind === "tool" ? picked : null;
  // The path chosen here; until one is, the page's own if it names one, else the best practice.
  const [path, setPath] = useState<string | null | undefined>(host ?? undefined);
  const targets = useMemo(() => (base ? targetsFor(archetype.id, base) : []), [archetype.id, base]);
  const chosen = path === undefined ? (targets[0]?.host ?? null) : path;

  // --- Bought: the device, then the product ---
  const devices = devicesFor(archetype.id);
  const [device, setDevice] = useState<string | null>(devices[0]?.id ?? null);
  const recommended = recommendedProduct(archetype.id);
  const product = built ? undefined : (picked ?? products.find((p) => p.id === recommended) ?? products.find((p) => adoptionFor(p.id).status === "enabled") ?? products[0]);

  const playbook: Playbook | null = useMemo(() => {
    if (built) return base ? playbookFor(archetype, { kind: "cloud", platform: base, host: chosen, stack, framework }) : null;
    return product ? playbookFor(archetype, { kind: "product", product, device }) : null;
  }, [archetype, built, base, chosen, stack, framework, product, device]);

  // The drawing follows the path, except a managed service the mapping lists but does not draw.
  const managed = (h: string | null) => base?.implementation.hosting?.find((o) => o.id === h)?.kind === "managed";
  const drawnHost = managed(chosen) ? null : chosen;
  useEffect(() => {
    if (base && drawnHost !== host) onHost(drawnHost);
  }, [base, drawnHost, host, onHost]);

  // Steps 1 and 2 start open: the playbook reads top to bottom. A control picked on the drawing
  // opens the step and the part that puts it in place.
  const [steps, toggleStep] = useToggleSet(["choose", "build"]);
  const [unfolded, toggleUnfold] = useToggleSet();
  const home = useMemo(() => (playbook ? homeOf(playbook) : new Map<string, string>()), [playbook]);
  const [seen, setSeen] = useState<string | null>(null);
  if (open !== seen) {
    setSeen(open);
    const at = open ? home.get(open) : undefined;
    if (at) {
      const step = at.startsWith("svc:") ? "enterprise" : "build";
      if (!steps.has(step)) toggleStep(step);
      if (!unfolded.has(at)) toggleUnfold(at);
    }
  }
  const anchors = (key: string) => new Set([...home].filter(([, at]) => at === key).map(([id]) => id));

  const choose = {
    archetype,
    products,
    platform: playbook?.platform ?? base,
    framework,
    host,
    stack,
    onStack: (s: Stack) => onStack?.(s),
    onPlatform: (id: string) => onCloud(id),
    onHost: (id: string | null) => setPath(id),
    onFramework: (id: string | null) => {
      if (id === null && onDropFramework) onDropFramework();
      else onPickTool(id ?? base?.id ?? null);
    },
  };

  const buildWord = built ? "Build the components" : "Set up the components";
  const verified = playbook?.authored && playbook.verified ? `, steps checked ${playbook.verified}` : "";

  return (
    <div id="enable-steps" className="scroll-mt-28 space-y-2.5" data-enable-steps data-playbook>
      <Coverage archetype={archetype} playbook={playbook} sample={sample} onSample={onSample} />
      <DownloadBuild pattern={archetype.title} playbook={playbook} />
      <Step
        n={1}
        id="enable-choose"
        title={built ? "Choose where you deploy" : "Choose what you’re enabling"}
        aside={<StepCount>{playbook ? playbook.words : framework ? `built with ${framework.name}` : "nothing chosen yet"}</StepCount>}
        lead={built ? "One best-practice build per platform. Pick another only if it isn’t available to you." : devices.length ? "Your device, then the product your organisation uses." : "The product your organisation uses; its settings fill the steps below."}
        expanded={steps.has("choose")}
        onToggle={() => toggleStep("choose")}
      >
        <div data-step-body="choose">
          {built ? (
            <>
              <DeployChooser platforms={platforms} playbook={playbook} onPlatform={(id) => onCloud(id)} onTarget={(h) => setPath(h)} />
              {base && <MoreChoices choose={choose} />}
            </>
          ) : (
            <>
              <ProductChooser products={products} selected={product?.id ?? null} recommended={recommended} devices={devices} device={device} onProduct={(id) => onPickTool(id)} onDevice={setDevice} />
              {product && <CompareOptions products={products} selected={product.id} />}
            </>
          )}
        </div>
      </Step>
      {playbook && (
        <>
          <Step
            n={2}
            id="enable-components"
            title={buildWord}
            aside={<StepCount>{`${playbook.components.length} components, in order${verified}`}</StepCount>}
            lead="In the order you do it. Open one for its steps, with each setting under the step that puts it in place."
            expanded={steps.has("build")}
            onToggle={() => toggleStep("build")}
          >
            <div data-step-body="components">
              <Quickstarts playbook={playbook} />
              {!playbook.mapped && <p className="mb-2 text-[12.5px] leading-snug text-ink-3">The catalogue lists this managed service but doesn’t map its settings yet, so only the build is shown.</p>}
              <Components playbook={playbook} archetype={archetype} unfolded={unfolded} onUnfold={toggleUnfold} anchors={anchors} />
            </div>
          </Step>
          <EnterpriseStep archetype={archetype} playbook={playbook} open={steps.has("enterprise")} onToggle={() => toggleStep("enterprise")} unfolded={unfolded} onUnfold={toggleUnfold} anchors={anchors} />
        </>
      )}
    </div>
  );
}

/** Under the deploy chooser, folded: the stack and the framework it is built with, and the comparison. */
function MoreChoices({ choose }: { choose: Parameters<typeof ChoiceLines>[0] }) {
  const [shown, setShown] = useState(false);
  const words = [choose.framework ? `built with ${choose.framework.name}` : null].filter(Boolean).join(" · ");
  return (
    <div className="mt-3" data-more-choices>
      <button type="button" onClick={() => setShown((v) => !v)} aria-expanded={shown} className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-introduced hover:underline">
        <svg width="10" height="10" viewBox="0 0 12 12" className={`transition-transform ${shown ? "rotate-90" : ""}`} aria-hidden>
          <path d="M 4 2 L 8 6 L 4 10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        Stack and framework
        {words && <span className="font-normal text-ink-3">{words}</span>}
      </button>
      {shown && (
        <div className="mt-2.5">
          <ChoiceLines {...choose} only="extras" />
          <CompareOptions {...choose} />
        </div>
      )}
    </div>
  );
}

function Components({ playbook, archetype, unfolded, onUnfold, anchors }: { playbook: Playbook; archetype: Archetype; unfolded: Set<string>; onUnfold: (key: string) => void; anchors: (key: string) => Set<string> }) {
  const { light } = useOverlay();
  return (
    <ul className="divide-y divide-line rounded-xl border border-line bg-paper" data-section-list="components">
      {playbook.components.map((c, i) => (
        <Fold
          key={c.block}
          id={c.block}
          n={i + 1}
          title={c.title}
          sub={c.fill}
          aside={<FoldAside c={c} />}
          open={unfolded.has(c.block)}
          onToggle={() => onUnfold(c.block)}
          hover={light({ boxes: [c.block], controls: c.controls.map((x) => x.id), hover: true })}
        >
          <Secures archetype={archetype} controls={c.controls} anchors={anchors(c.block)} section={c.title} />
          <Woven steps={c.steps} rows={c.rows} practices={c.practices} code={c.code} platform={playbook.useKey} />
        </Fold>
      ))}
    </ul>
  );
}
