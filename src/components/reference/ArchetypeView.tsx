"use client";

/**
 * One pattern on the page: the drawing at full width, then one tab strip beneath it (how it
 * works, threat model, enable, data flows, incidents) and the tab's panel under that. A tab
 * governs both what the drawing carries and which panel shows: control chips at rest, a risk's
 * coded tags while one is open under How it works (or every risk's, with Show risks pressed in
 * the drawing's toolbar), the places an open threat happens, a walk's step numbers on Data
 * flows. The strip sticks under the site header once the page has scrolled past it. On Enable
 * every row is one of the chips: opening a row lights its chip, and picking a chip opens its row.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { EnablePanel } from "@/components/enable/EnablePanel";
import { EnableLayouts, LayoutSelector } from "@/components/enable/EnableLayouts";
import type { EnableLight } from "@/components/enable/ControlLine";
import { offersLayouts, type EnableLayout } from "@/components/enable/component-model";
import { DrawingLegend, PatternDrawing } from "@/components/drawing/PatternDrawing";
import { CrossingsRegister } from "@/components/drawing/CrossingsRegister";
import { CloudSwitch } from "@/components/cloud/CloudSwitch";
import { boxProduct, cloudProductFor, cloudProductsFor, drawnOn, hostedAs, hostingInEffect, packsFor, platformWords, stackChosen, stackedAs, NO_STACK, type CloudProduct, type Stack } from "@/components/cloud/model";
import { cloudById, componentChoiceFor, fillsOn, incidents, productsForArchetype, threatModelFor, toolById } from "@/lib/data";
import { placesOn, walkOn } from "@/lib/shape";
import { PATTERN_TABS, type PatternTab } from "@/lib/routes";
import type { Archetype, Scenario } from "@/lib/types";
import { ArchetypeDetail } from "./ArchetypeDetail";
import type { BlockService, Highlight } from "@/components/drawing/types";
import { FlowSequence } from "./FlowSequence";
import { WalkList } from "./rail-lists";
import { PatternIncidents, PatternRisks, type PatternFeed } from "@/components/patterns/PatternPanels";
import { ThreatModelPanel } from "@/components/patterns/ThreatModel";

/**
 * Block id -> the cloud service drawn in it, cached per cloud, architecture, hosting and stack so
 * the drawing receives the same Map on every render and does not rebuild its nodes. Where the
 * platform has packs, a box names its role, or the product the chosen stack puts there, and its
 * options ride along for the hover help.
 */
const serviceMaps = new Map<string, Map<string, BlockService> | null>();
function servicesFor(archetype: Archetype, product: CloudProduct, hostId: string | null, stack: Stack) {
  const cloudId = product.id;
  const archetypeId = product.implementation.architecture;
  const key = `${cloudId}|${archetypeId}|${hostId ?? ""}|${stack.pack ?? ""}|${stack.addons.join(",")}`;
  if (!serviceMaps.has(key)) {
    const impl = product.implementation;
    serviceMaps.set(
      key,
      impl
        ? new Map(
            impl.bindings.map((b): [string, BlockService] => {
              // What the organisation recorded it runs there is drawn in place of the reference service.
              const ours = componentChoiceFor(cloudId, archetypeId, b.block);
              const { text, inEffect } = boxProduct(archetype, b, stack);
              const options = b.options?.map((o) => ({ name: o.name, kind: o.kind, on: inEffect.includes(o) }));
              return [
                b.block,
                ours
                  ? { service: ours.uses, ours: true, note: [ours.note, `Your organisation's choice. The reference here is ${text}.`].filter(Boolean).join(" "), role: b.options ? b.service : undefined, options }
                  : { service: text, build: b.build, note: b.note, role: b.options ? b.service : undefined, options },
              ];
            }),
          )
        : null,
    );
  }
  return serviceMaps.get(key)!;
}

export type Tab = PatternTab;
export const TABS: Tab[] = PATTERN_TABS;

interface ArchetypeViewProps {
  archetype: Archetype;
  tab: Tab;
  onTab: (tab: Tab) => void;
  /** Every walk on the drawing, walkthrough first. They behave identically. */
  walks: Scenario[];
  /** Index into `walks`, or null when the drawing carries no step numbers. */
  walkIndex: number | null;
  onWalk: (index: number | null) => void;
  highlight: Highlight | null;
  onHighlight: (h: Highlight | null) => void;
  /** The product open on the Enable tab's tools step, and the control it is opened on. */
  tool: string | null;
  focus: string | null;
  onPickTool: (toolId: string | null, controlId?: string) => void;
  /** The cloud the pattern is shown as built on, or null for the cloud-neutral pattern. */
  cloud: string | null;
  onCloud: (cloudId: string | null) => void;
  /** How it is hosted on that platform, or null for the option the mapping describes. */
  host?: string | null;
  onHost?: (optionId: string | null) => void;
  /** Where the platform has packs: the pack and add-ons chosen, as the address names them. */
  stack?: Stack;
  onStack?: (stack: Stack) => void;
  /** The threat open on the Threat model tab, whose places the drawing lights there. */
  threat?: string | null;
  onThreat?: (id: string | null) => void;
  /** Whether the drawing tags every pinned risk (the toolbar's Show risks toggle). */
  showRisks?: boolean;
  onShowRisks?: (on: boolean) => void;
  /** The Incidents tab's feed: the newest incidents that would replay here, and how many there are, as the page was built with them. */
  feed?: PatternFeed;
  /** On a pattern that offers the layouts by component: which one Enable shows, or "By control". */
  layout?: EnableLayout;
  onLayout?: (layout: EnableLayout) => void;
}

export function ArchetypeView({ archetype, tab, onTab, walks, walkIndex, onWalk, highlight, onHighlight, tool, focus, onPickTool, cloud, onCloud, host = null, onHost, stack: chosenStack = NO_STACK, onStack, threat: threatId = null, onThreat, showRisks = false, onShowRisks, feed, layout = "controls", onLayout }: ArchetypeViewProps) {
  const activeWalk = walkIndex === null ? null : walks[walkIndex] ?? null;
  const drawingRef = useRef<HTMLDivElement>(null);
  const open = highlight?.kind === "mitigation" ? highlight.id : null;

  // A pattern the organisation builds can be shown as built on one cloud: each box names the
  // service that plays it, and Enable lists that cloud's own options beside every control. One
  // state, held by the page, so the switch above the drawing and the pills on Enable agree.
  const cloudProducts = cloudProductsFor(archetype.id);
  // The platform as hosted on the chosen option: a variant changes some components and settings.
  const mappedProduct = cloudProductFor(archetype.id, cloud);
  const hostedProduct = mappedProduct ? hostedAs(mappedProduct, host) : null;
  const hosting = hostedProduct ? hostingInEffect(hostedProduct, host) : undefined;
  // The products chosen where the platform has packs: the box text, and the settings that apply.
  const stack = chosenStack;
  const stacked = hostedProduct ? stackedAs(archetype, hostedProduct, stack) : null;
  const cloudProduct = stacked?.product ?? null;
  const hasPacks = Boolean(hostedProduct && packsFor(hostedProduct).platform.length + packsFor(hostedProduct).addons.length);
  const services = hostedProduct ? servicesFor(archetype, hostedProduct, hosting && !hosting.mapped ? hosting.id : null, stack) : null;
  // The drawing as this platform's documentation shows it: the pattern with the mapping's changes
  // of shape, and the hosting option's after them, applied before layout. The walk on it follows.
  const drawn = hostedProduct ? drawnOn(archetype, hostedProduct, hosting && !hosting.mapped ? hosting.id : null) : archetype;
  const drawnWalk = activeWalk ? walkOn(drawn, activeWalk) : null;
  // An open threat lights where it happens, as drawn on this platform, and the controls that
  // break it (or, with every risk tagged, the risks it is). Only on its own tab.
  const threatModel = threatModelFor(archetype.id);
  const openThreat = tab === "threats" && threatId ? threatModel?.threats.find((t) => t.id === threatId) ?? null : null;
  // On Enable by component, what the reader points at or selects: a component's box outlined as an
  // open threat's places are, with its controls' chips lit; one chip; or one risk's tags. A chip the
  // reader pressed outranks a component selected, but not one pointed at.
  const layouts = offersLayouts(archetype.id);
  const [enableLight, setEnableLight] = useState<EnableLight | null>(null);
  const enableProducts = useMemo(() => productsForArchetype(archetype.id), [archetype.id]);
  const lit = tab === "enable" && layouts && layout !== "controls" ? enableLight : null;
  const places = openThreat ? placesOn(drawn, openThreat.at) : lit?.boxes.length ? placesOn(drawn, lit.boxes) : null;
  const tagged = showRisks || highlight?.kind === "risk" || Boolean(lit?.risk);
  const litChips = Boolean(lit?.controls.length && (lit.hover || !highlight) && !tagged);
  const drawnHighlight: Highlight | null = openThreat
    ? tagged
      ? { kind: "risk", id: openThreat.risks[0], with: openThreat.risks.slice(1) }
      : { kind: "mitigation", id: openThreat.controls[0], with: openThreat.controls.slice(1) }
    : lit?.risk
      ? { kind: "risk", id: lit.risk }
      : litChips && lit
        ? { kind: "mitigation", id: lit.controls[0], with: lit.controls.slice(1) }
        : highlight;
  // A risk tag picked on the drawing lights that risk, as opening it under Risks does (and lets
  // go of it if it is the one lit). An open threat gives way to it.
  const pickRisk = (id: string) => {
    if (openThreat) onThreat?.(null);
    onHighlight(highlight?.kind === "risk" && highlight.id === id ? null : { kind: "risk", id });
  };
  const shapeCount = cloudProduct?.implementation.shape?.length ?? 0;
  const placedFor = drawn.drawn && Object.keys(drawn.drawn.boxes).length ? (hosting && !hosting.mapped ? hosting.name : cloudProduct?.cloud.short) : undefined;
  // The stack in a few words: the platform pack, then any add-ons.
  const packName =
    [stack.pack, ...stack.addons]
      .map((id) => hostedProduct?.cloud.packs?.find((p) => p.id === id)?.name)
      .filter(Boolean)
      .join(" + ") || undefined;
  // The framework or server chosen in the settings step, named in the box it fills.
  const builtWith = useMemo(() => {
    const chosen = tool ? toolById.get(tool) : undefined;
    const boxes = chosen ? fillsOn(chosen, archetype.id) : [];
    return chosen && boxes.length ? new Map(boxes.map((id) => [id, chosen.name] as const)) : null;
  }, [tool, archetype.id]);
  const differCount = cloudProduct?.implementation.differences?.length ?? 0;
  const moreCount = cloudProduct?.implementation.alsoNeeded?.length ?? 0;
  const showOnCloud = () => {
    go("overview");
    // After the panel has rendered, bring the cloud's section into view.
    requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById("on-cloud")?.scrollIntoView({ behavior: "smooth", block: "start" })));
  };
  // A product picked in the settings step is the open product; a cloud is also the page's cloud.
  const pickProduct = (id: string | null) => {
    if (id && cloudById.has(id)) {
      onCloud(id);
      // Where it runs and what it is built with are separate choices: a framework already
      // chosen in the settings step stays chosen when the platform changes.
      if (tool && !cloudById.has(tool)) return;
    }
    onPickTool(id);
  };
  // The switch above the drawing: if a cloud's settings are open, they follow it.
  const switchCloud = (id: string | null) => {
    onCloud(id);
    if (tool && cloudById.has(tool)) onPickTool(id);
  };

  const go = (next: Tab) => {
    onTab(next);
    if (next !== "flows") onWalk(null);
    else if (walkIndex === null) onWalk(0);
    if (next !== "enable" && next !== "overview") onHighlight(null);
    // The page stays where the reader is: a tab changes the panel, never the scroll position.
  };

  // A chip picked on the drawing opens its row on Enable, wherever the reader was.
  const pick = useRef<(id: string) => void>(() => {});
  useEffect(() => {
    pick.current = (id: string) => {
      go("enable");
      onHighlight({ kind: "mitigation", id });
      requestAnimationFrame(() =>
        document.getElementById(`control-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }),
      );
    };
  });
  // Stable, so the drawing does not rebuild its nodes on every render of this view.
  const pickChip = useCallback((id: string) => pick.current(id), []);

  // On a phone the drawing is unreadable at page width, so it folds behind a toggle and the
  // tabs lead; a reader who wants the drawing gets it full-bleed and pinch-zoomable.
  const [narrow, setNarrow] = useState(false);
  const [showDrawing, setShowDrawing] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const update = () => setNarrow(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  const drawingVisible = !narrow || showDrawing;
  const scrollToDrawing = () => {
    setShowDrawing(true);
    requestAnimationFrame(() => drawingRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const enablePanel = (
    <EnablePanel
      archetype={archetype}
      open={open}
      onOpen={(id) => onHighlight(id ? { kind: "mitigation", id } : null)}
      onShowDrawing={scrollToDrawing}
      tool={tool}
      focus={focus}
      onPickTool={pickProduct}
      onDropFramework={() => onPickTool(cloudProduct?.id ?? null)}
      host={host}
      onHost={onHost}
      cloud={cloudProduct}
      stack={stack}
      onStack={onStack}
      hiddenSettings={stacked?.hidden ?? []}
    />
  );

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: "overview", label: "How it works" },
    { id: "threats", label: "Threat model", count: threatModel?.threats.length },
    { id: "enable", label: "Enable", count: archetype.mitigations.length },
    { id: "flows", label: "Data flows", count: walks.length },
    { id: "incidents", label: "Incidents", count: incidents.filter((i) => i.archetype === archetype.id).length },
  ];

  return (
    <div className="mt-4">
      {narrow && (
        <button
          type="button"
          onClick={() => setShowDrawing((v) => !v)}
          aria-expanded={showDrawing}
          className="mb-3 w-full rounded-lg border border-line bg-paper px-4 py-2.5 text-left text-[13px] font-semibold text-ink"
        >
          {showDrawing ? "Hide the drawing" : "Show the drawing"}
          <span className="ml-2 font-normal text-ink-3">
            {drawn.blocks.length} blocks · pinch to zoom
          </span>
        </button>
      )}
      {cloudProducts.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <CloudSwitch products={cloudProducts} cloud={cloudProduct?.id ?? null} onCloud={switchCloud} />
          <p className="text-[12.5px] leading-snug text-ink-3" data-cloud-caption>
            {cloudProduct ? (
              <>
                {hasPacks && !cloudProduct.cloud.selfManaged ? (
                  // On a provider's cloud the box keeps the cloud's own service; a stack puts another product there.
                  stackChosen(stack) ? (
                    <>
                      Each box names the product {packName ? `${packName} puts there` : "your stack puts there"}, or the {platformWords(cloudProduct.cloud).service} drawn where it leaves the box to you{hosting ? `, hosted on ${hosting.name}` : ""}.
                    </>
                  ) : (
                    <>Each box names the {platformWords(cloudProduct.cloud).service} that plays it{hosting ? `, hosted on ${hosting.name}` : ""}; hover a box for the other products that can play it, or choose a stack on Enable.</>
                  )
                ) : hasPacks && !stackChosen(stack) ? (
                  <>Each box names its role{hosting ? `, hosted on ${hosting.name}` : ""}; hover a box for the {platformWords(cloudProduct.cloud).service} that can play it, or choose a stack on Enable.</>
                ) : hasPacks ? (
                  <>
                    Each box names the {platformWords(cloudProduct.cloud).service} {packName ? `${packName} puts there` : "your stack puts there"}, or its role where you bring your own{hosting ? `, hosted on ${hosting.name}` : ""}.
                  </>
                ) : (
                  <>Each box names the {platformWords(cloudProduct.cloud).service} that plays it{hosting ? `, hosted on ${hosting.name}` : ""}.</>
                )}
                {(shapeCount > 0 || differCount > 0 || moreCount > 0) && (
                  <>
                    {" "}
                    <button type="button" onClick={showOnCloud} className="font-semibold text-introduced hover:underline" data-cloud-differs-link>
                      {[
                        shapeCount > 0 && `${shapeCount} ${shapeCount === 1 ? "change of shape is" : "changes of shape are"} drawn`,
                        differCount > 0 && `${differCount} ${differCount === 1 ? "place differs" : "places differ"} from this drawing`,
                        moreCount > 0 &&
                          (cloudProduct.cloud.selfManaged
                            ? `${moreCount} more ${moreCount === 1 ? "thing is" : "things are"} yours to run`
                            : `${moreCount} more ${moreCount === 1 ? "service is" : "services are"} needed`),
                      ]
                        .filter(Boolean)
                        .join(", ")
                        .replace(/, (?=[^,]*$)/, " and ")}{" "}
                      →
                    </button>
                  </>
                )}
              </>
            ) : (
              cloudProducts.some((p) => p.cloud.selfManaged)
                ? "Pick a cloud, or your own data centre, to see what plays each component and its own setting for every control."
                : "Pick a cloud to see the service that plays each component and that cloud's own setting for every control."
            )}
          </p>
        </div>
      )}
      {drawingVisible && (
        <>
          <div ref={drawingRef} id="pattern-drawing" className="-mx-6 scroll-mt-20 overflow-hidden border-y border-line bg-paper lg:mx-0 lg:rounded-xl lg:border">
            <PatternDrawing
              archetype={drawn}
              walk={drawnWalk}
              highlight={drawnHighlight}
              onHighlight={onHighlight}
              onPickRisk={pickRisk}
              places={places}
              // One kind of marker at a time: risk tags while one is open under How it works or Show risks is pressed, a walk's steps on Data flows, control chips otherwise.
              pins={tagged ? "risks" : "controls"}
              showRisks={showRisks}
              onShowRisks={onShowRisks}
              onPickMitigation={pickChip}
              services={services}
              ownBoundary={cloudProduct?.cloud.boundary ?? null}
              builtWith={builtWith}
              className="w-full"
            />
          </div>
          <DrawingLegend className="mt-3 px-1" risks={tagged} places={Boolean(places?.length)} placesLabel={openThreat ? undefined : "The component lit from Enable"} cloud={cloudProduct?.cloud.short} own={Boolean(cloudProduct?.cloud.selfManaged)} roles={hasPacks} placedFor={placedFor} />
        </>
      )}

      <div
        id="pattern-tabs"
        className="sticky top-14 z-20 -mx-6 mt-5 flex scroll-mt-20 gap-1 overflow-x-auto border-b border-line bg-mist/95 px-6 backdrop-blur lg:mx-0 lg:px-0"
        role="tablist"
      >
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => go(t.id)}
            className={`-mb-px shrink-0 whitespace-nowrap rounded-t-md border-b-2 px-3.5 py-2.5 text-[13.5px] transition-colors ${
              tab === t.id
                ? "border-ink font-semibold text-ink"
                : "border-transparent text-ink-3 hover:text-ink"
            }`}
          >
            {t.label}
            {t.count !== undefined && <span className="ml-1.5 opacity-60">{t.count}</span>}
          </button>
        ))}
      </div>

      <div className="mt-5" role="tabpanel" aria-label={tabs.find((t) => t.id === tab)?.label}>
        {tab === "overview" && (
          <ArchetypeDetail
            archetype={archetype}
            cloud={cloudProduct}
            onEnable={() => go("enable")}
            riskOpen={highlight?.kind === "risk" ? highlight.id : null}
            risks={
              <PatternRisks
                archetype={archetype}
                lit={highlight?.kind === "risk" ? highlight.id : null}
                onLight={(id) => onHighlight(id ? { kind: "risk", id } : null)}
                onPickControl={pickChip}
              />
            }
          />
        )}

        {tab === "threats" && (
          <ThreatModelPanel archetype={archetype} open={openThreat?.id ?? null} onOpen={(id) => onThreat?.(id)} onPickControl={pickChip} onShowDrawing={narrow ? scrollToDrawing : undefined} />
        )}

        {tab === "incidents" && <PatternIncidents archetype={archetype} feed={feed?.items} total={feed?.total} />}

        {tab === "flows" && (
          <div className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
            <div>
              <p className="text-[12px] leading-snug text-ink-3">
                Pick a flow to number its steps on the drawing. The first is the full walk.
              </p>
              <div className="mt-3">
                <WalkList walks={walks} walk={walkIndex} onWalk={onWalk} />
              </div>
            </div>
            <div className="min-w-0 rounded-xl border border-line bg-paper">
              {activeWalk ? (
                <>
                  <div className="flex items-baseline gap-2 border-b border-line px-4 py-2.5 text-[12.5px]">
                    <span className="ident text-[10px] font-semibold uppercase tracking-[0.1em] text-ink-3">
                      Sequence
                    </span>
                    <span className="font-semibold text-ink">{activeWalk.title}</span>
                    <span className="ml-auto text-[11px] text-ink-3">{activeWalk.steps.length} steps</span>
                  </div>
                  <FlowSequence archetype={drawn} walk={drawnWalk ?? activeWalk} className="px-4 pb-4 pt-2" />
                </>
              ) : (
                <p className="px-5 py-10 text-center text-[13px] text-ink-3">
                  Pick a flow on the left to see its sequence diagram here and its numbers on the drawing.
                </p>
              )}
            </div>
          </div>
        )}

        {tab === "flows" && (
          <section className="mt-8" aria-labelledby="crossings-title">
            <h3 id="crossings-title" className="display text-[16px] font-bold text-ink">Boundary crossings</h3>
            <div className="mt-2">
              <CrossingsRegister archetype={drawn} onPickMitigation={pickChip} />
            </div>
          </section>
        )}

        {tab === "enable" && !layouts && enablePanel}
        {tab === "enable" && layouts && (
          // Where the layouts by component are offered, a selector leads the tab; "By control" is the panel every other pattern shows.
          <div className="space-y-4" id="enable-views">
            <LayoutSelector
              layout={layout}
              onLayout={(next) => {
                setEnableLight(null);
                onLayout?.(next);
              }}
            />
            {layout !== "controls" ? (
              <EnableLayouts
                // Each layout starts afresh: nothing selected, the other options folded.
                key={layout}
                layout={layout}
                archetype={archetype}
                products={enableProducts}
                tool={tool}
                onPickTool={pickProduct}
                onDropFramework={() => onPickTool(cloudProduct?.id ?? null)}
                cloud={cloudProduct}
                host={host}
                onHost={onHost}
                stack={stack}
                onStack={onStack}
                open={open}
                onOpen={(id) => onHighlight(id ? { kind: "mitigation", id } : null)}
                onLight={setEnableLight}
              />
            ) : (
              enablePanel
            )}
          </div>
        )}
      </div>
    </div>
  );
}
