"use client";

/**
 * Step 1 of the three-step Enable, quiet: the recommendation first and the alternatives with as
 * little text as possible, reasons in tooltips, no tables, comparisons or framework cards. Three
 * ways of showing the same choices, for the owner to compare:
 *
 * - Variant 1, choice lines (ChoiceLines): one line per choice the pattern has (Platform,
 *   Hosting, Stack, Built with), the recommended in bold, the alternatives as small chips.
 * - Variant 2, stack cards (StackCards): the platform pills and at most three stack cards, with one
 *   "All options" link to today's full choose step, folded at the bottom.
 * - Variant 3, choose in place (StackLine, PlaceMenus, FillMenu): the platform pills and one line
 *   naming the recommended stack; hosting and framework are a menu each at the top of step 2, and
 *   each component's product a menu in its own header.
 *
 * Every choice sets the state the address carries (`cloud`, `host`, `stack`, `addons`, `tool`), as
 * today's choose step does, so steps 2 and 3 change the same way whichever variant made it.
 */
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";

import { cloudSlug, hostingInEffect, KIND_LABEL, NO_STACK, packShort, packsFor, platformWords, stackChosen, type CloudProduct, type Stack } from "@/components/cloud/model";
import { archetypeById, type Product } from "@/lib/data";
import { patternHref } from "@/lib/routes";
import type { Archetype } from "@/lib/types";
import { ChooseBuild } from "./ChooseBuild";
import { componentChoices, frameworkChoices, hostingChoices, recommendedName, recommendedPack, stackChoices, stackProducts, type Fill, type HostingChoice, type StackChoice } from "./component-model";
import { ProductPills } from "./ProductSettings";

/** What every variant of step 1 is given: the choices made, and how to make another. */
export interface ChooseProps {
  archetype: Archetype;
  products: Product[];
  /** The platform it runs on, as hosted and stacked. */
  platform: CloudProduct | null;
  framework: Product | null;
  host: string | null;
  stack: Stack;
  onStack: (stack: Stack) => void;
  onPlatform: (id: string) => void;
  onHost: (id: string | null) => void;
  /** A framework picked, or null to let go of the one chosen. */
  onFramework: (id: string | null) => void;
}

// --- Small parts -------------------------------------------------------------------------------

const KIND_DOT: Record<string, string> = { open: "#1f9d6e", commercial: "#6b5ca5", mixed: "#9a9fa6" };

/** Open source or commercial, as a dot; the words are in the tooltip of what carries it. */
export function KindDot({ kind }: { kind?: string }) {
  if (!kind) return null;
  return <span className="inline-block h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: KIND_DOT[kind] ?? KIND_DOT.mixed }} aria-hidden data-kind-dot={kind} />;
}

const tip = (...parts: (string | undefined | null | false)[]) => parts.filter(Boolean).join(" · ") || undefined;

const CHIP = "inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-[3px] text-[12px] leading-snug transition-colors";
const chipState = (on: boolean) => (on ? "border-ink bg-ink text-white" : "border-line bg-paper text-ink-2 hover:border-ink-3 hover:text-ink");

/** The recommended choice: bold, its reason in the tooltip; filled while it is in effect. */
function Recommended({ on, why, onPick, children, data }: { on: boolean; why?: string; onPick: () => void; children: ReactNode; data: string }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onPick}
      title={tip("Recommended", why)}
      className={`${CHIP} font-bold ${on ? "border-ink bg-ink text-white" : "border-line-strong bg-paper text-ink hover:border-ink"}`}
      data-choice-recommended={data}
    >
      {children}
    </button>
  );
}

/** An alternative: its name only, open source or commercial as a dot; filled while it is in effect. */
function Alternative({ on, kind, why, onPick, children, data }: { on: boolean; kind?: string; why?: string; onPick: () => void; children: ReactNode; data: string }) {
  return (
    <button type="button" aria-pressed={on} onClick={onPick} title={tip(kind && KIND_LABEL[kind], why)} className={`${CHIP} ${chipState(on)}`} data-choice-alternative={data}>
      <KindDot kind={kind} />
      <span className="min-w-0 truncate">{children}</span>
    </button>
  );
}

/** A managed way of hosting: another pattern, so a link to it rather than a choice. */
function ManagedLink({ archetype, platform, option }: { archetype: Archetype; platform: CloudProduct; option: HostingChoice }) {
  const other = option.pattern ? archetypeById.get(option.pattern) : undefined;
  if (!other || other.id === archetype.id) return null;
  return (
    <Link
      href={patternHref(other.id, { tab: "enable", cloud: cloudSlug(platform.id) })}
      title={tip(option.name, `A managed service: drawn as another pattern, ${other.title}`, option.why)}
      className={`${CHIP} ${chipState(false)}`}
      data-choice-managed={option.id}
    >
      <span className="min-w-0 truncate">{option.short}</span>
      <span aria-hidden className="text-introduced">→</span>
    </Link>
  );
}

// --- A menu ------------------------------------------------------------------------------------

export interface MenuItem {
  key: string;
  label: string;
  on?: boolean;
  recommended?: boolean;
  kind?: string;
  /** A few muted words after the label: how choosing it is made ("with Open source"). */
  note?: string;
  title?: string;
  onPick?: () => void;
  /** A page instead of a choice: another pattern, or a product's own page. */
  href?: string;
  external?: boolean;
}

/**
 * A small menu: its trigger reads as what is in effect, with ▾; its items are the alternatives,
 * the recommended marked, the one in effect ticked. Items that are pages rather than choices come
 * last, under `linksLabel`. A dropdown from tablet width, a sheet at the foot of a phone's screen.
 */
export function Menu({
  name,
  label,
  heading,
  title,
  items,
  linksLabel = "Elsewhere",
  defaultOpen = false,
}: {
  name: string;
  label: ReactNode;
  /** What the menu chooses, at its top: on a phone the sheet is away from its trigger. */
  heading: string;
  title?: string;
  items: MenuItem[];
  linksLabel?: string;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  const choices = items.filter((i) => !i.href);
  const links = items.filter((i) => i.href);
  const pick = (item: MenuItem) => {
    setOpen(false);
    if (!item.on) item.onPick?.();
  };
  return (
    <span ref={ref} className="relative inline-flex min-w-0 max-w-full" data-menu={name}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        title={title}
        className="inline-flex min-w-0 max-w-full items-baseline gap-1 rounded text-left text-ink-2 underline decoration-ink-3/60 decoration-dotted underline-offset-[3px] hover:text-ink hover:decoration-ink"
        data-menu-trigger
      >
        <span className="min-w-0 truncate">{label}</span>
        <span aria-hidden className="shrink-0 text-[10px] text-ink-3">
          ▾
        </span>
      </button>
      {open && (
        <span
          role="menu"
          aria-label={heading}
          className="fixed inset-x-4 bottom-4 z-40 block max-h-[70vh] overflow-y-auto rounded-lg border border-line bg-paper p-1 text-[12.5px] font-normal shadow-lg sm:absolute sm:inset-x-auto sm:bottom-auto sm:left-0 sm:top-full sm:mt-1 sm:w-[21rem]"
          data-menu-items={name}
        >
          <span className="block px-2 pb-0.5 pt-1 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ink-3">{heading}</span>
          {choices.map((item) => (
            <button
              key={item.key}
              type="button"
              role="menuitemradio"
              aria-checked={Boolean(item.on)}
              onClick={() => pick(item)}
              title={item.title}
              className={`flex w-full items-baseline gap-2 rounded-md px-2 py-1.5 text-left hover:bg-mist ${item.on ? "bg-mist/60" : ""}`}
              data-menu-item={item.key}
            >
              <span aria-hidden className="w-3 shrink-0 text-ink">
                {item.on ? "✓" : ""}
              </span>
              <KindDot kind={item.kind} />
              <span className="min-w-0 flex-1">
                <span className={`${item.recommended ? "font-bold" : "font-semibold"} text-ink`}>{item.label}</span>
                {item.recommended && <span className="ml-1.5 text-[11px] font-semibold text-[#06644a]">recommended</span>}
                {item.note && <span className="ml-1.5 text-[11px] text-ink-3">{item.note}</span>}
              </span>
            </button>
          ))}
          {links.length > 0 && (
            <>
              <span className="mt-1 block border-t border-line px-2 pb-0.5 pt-1.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-ink-3">{linksLabel}</span>
              {links.map((item) =>
                item.external ? (
                  <a key={item.key} role="menuitem" href={item.href} target="_blank" rel="noreferrer" title={item.title} className="flex items-baseline gap-2 rounded-md px-2 py-1 text-ink-2 hover:bg-mist hover:text-ink" data-menu-link={item.key}>
                    <span aria-hidden className="w-3 shrink-0" />
                    <KindDot kind={item.kind} />
                    <span className="min-w-0 flex-1">{item.label}</span>
                    <span aria-hidden className="text-introduced">↗</span>
                  </a>
                ) : (
                  <Link key={item.key} role="menuitem" href={item.href!} title={item.title} className="flex items-baseline gap-2 rounded-md px-2 py-1 text-ink-2 hover:bg-mist hover:text-ink" data-menu-link={item.key}>
                    <span aria-hidden className="w-3 shrink-0" />
                    <span className="min-w-0 flex-1">{item.label}</span>
                    <span aria-hidden className="text-introduced">→</span>
                  </Link>
                ),
              )}
            </>
          )}
        </span>
      )}
    </span>
  );
}

// --- Variant 1 · Choice lines ----------------------------------------------------------------------

function Line({ label, name, children }: { label: string; name: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-4 gap-y-1 sm:grid-cols-[88px_minmax(0,1fr)] sm:items-baseline" data-choice-line={name}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-3">{label}</p>
      <div className="flex min-w-0 flex-wrap items-center gap-1.5">{children}</div>
    </div>
  );
}

const platformsOf = (products: Product[]) => products.filter((p): p is CloudProduct => p.kind === "cloud");

function PickPlatform({ platform }: Pick<ChooseProps, "platform">) {
  return platform ? null : (
    <p className="text-[12.5px] leading-snug text-ink-3" data-choose-wait>
      Pick where it runs for its recommended stack, and the settings that deliver each control there.
    </p>
  );
}

export function ChoiceLines(props: ChooseProps) {
  const { archetype, products, platform, framework, host, stack, onStack, onPlatform, onHost, onFramework } = props;
  const hosting = platform ? hostingChoices(platform, host) : [];
  const stacks = platform ? stackChoices(archetype, platform, stack) : null;
  const frameworks = frameworkChoices(products, platform, framework);
  const preferred = frameworks.find((f) => f.recommended);
  return (
    <div className="space-y-2.5" data-choice-lines>
      <Line label="Platform" name="platform">
        <ProductPills products={platformsOf(products)} selected={platform?.id ?? ""} onPick={onPlatform} label="Where it runs" />
      </Line>
      <PickPlatform platform={platform} />
      {platform && hosting.length > 1 && (
        <Line label="Hosting" name="hosting">
          {hosting
            .filter((o) => o.recommended)
            .map((o) => (
              <Recommended key={o.id} on={o.on} why={tip(o.name, o.why)} onPick={() => onHost(null)} data={o.id}>
                {o.short}
              </Recommended>
            ))}
          {hosting
            .filter((o) => !o.recommended)
            .map((o) =>
              o.kind === "managed" ? (
                <ManagedLink key={o.id} archetype={archetype} platform={platform} option={o} />
              ) : (
                <Alternative key={o.id} on={o.on} why={tip(o.name, o.why)} onPick={() => onHost(o.next)} data={o.id}>
                  {o.short}
                </Alternative>
              ),
            )}
        </Line>
      )}
      {platform && stacks && stacks.packs.length + stacks.addons.length > 0 && (
        <Line label="Stack" name="stack">
          <Recommended on={stacks.recommended.on} why={stacks.recommended.why} onPick={() => onStack(stacks.recommended.next)} data={stacks.recommended.id}>
            {stacks.recommended.name}
          </Recommended>
          {stacks.packs.map((c) => (
            <Alternative key={c.id} on={c.on} kind={c.kind} why={c.why} onPick={() => onStack(c.on ? stacks.recommended.next : c.next)} data={c.id}>
              {c.name}
            </Alternative>
          ))}
          {stacks.addons.map((c) => (
            <Alternative key={c.id} on={c.on} kind={c.kind} why={c.why} onPick={() => onStack(c.next)} data={c.id}>
              + {c.name}
            </Alternative>
          ))}
        </Line>
      )}
      {platform && frameworks.length > 0 && (
        <Line label="Built with" name="framework">
          {preferred ? (
            <Recommended on={preferred.on} why={tip(`${platform.cloud.selfManaged ? "This mapping's" : `${platform.cloud.short}'s guides'`} default`, preferred.why)} onPick={() => onFramework(preferred.on ? null : preferred.id)} data={preferred.id}>
              {preferred.name}
            </Recommended>
          ) : (
            <span className="cursor-help pr-1 text-[12px] text-ink-3" title="None is recommended: any framework that fills the box runs there. Pick one to add its own settings." data-choice-any>
              any
            </span>
          )}
          {frameworks
            .filter((f) => f !== preferred)
            .map((f) => (
              <Alternative key={f.id} on={f.on} why={f.why} onPick={() => onFramework(f.on ? null : f.id)} data={f.id}>
                {f.name}
              </Alternative>
            ))}
        </Line>
      )}
    </div>
  );
}

// --- Variant 2 · Stack cards --------------------------------------------------------------------------

/** The choices other than the stack, in a few words, beside "All options": what is chosen, or what is there. */
function otherChoices({ products, platform, framework, host, stack }: ChooseProps): string {
  if (!platform) return "";
  const hosting = hostingInEffect(platform, host);
  const addons = packsFor(platform).addons.filter((p) => stack.addons.includes(p.id));
  const chosen = [hosting && !hosting.mapped ? `hosted on ${hosting.name}` : null, ...addons.map((p) => `+ ${packShort(p)}`), framework ? `built with ${framework.name}` : null].filter(Boolean);
  if (chosen.length) return chosen.join(" · ");
  const has = [
    hostingChoices(platform, host).length > 1 ? "hosting" : null,
    packsFor(platform).addons.length ? "add-ons" : null,
    products.some((p) => p.kind === "tool") ? "what it is built with" : null,
  ].filter((x): x is string => Boolean(x));
  return has.length ? `${has.length > 1 ? `${has.slice(0, -1).join(", ")} and ${has.at(-1)}` : has[0]}, every option compared` : "";
}

function StackCard({ archetype, platform, choice, onPick }: { archetype: Archetype; platform: CloudProduct; choice: StackChoice; onPick: () => void }) {
  const pack = packsFor(platform).platform.find((p) => p.id === choice.id) ?? (choice.recommended ? recommendedPack(platform) : undefined);
  const what = choice.recommended ? (pack?.why ?? `Each component's recommended product ${platformWords(platform.cloud).on}.`) : (pack?.fits ?? "");
  const products = stackProducts(archetype, platform, choice);
  return (
    <button
      type="button"
      aria-pressed={choice.on}
      onClick={onPick}
      className={`flex h-full min-w-0 flex-col rounded-lg border p-3 text-left transition-colors ${choice.on ? "border-ink bg-paper ring-1 ring-ink" : "border-line bg-paper hover:border-ink-3"}`}
      data-stack-card={choice.id}
    >
      <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <KindDot kind={choice.kind} />
        <span className="min-w-0 text-[13px] font-semibold leading-snug text-ink" title={pack?.name}>
          {/* The tag beside it says recommended, so the name need not. */}
          {choice.recommended && !pack ? "Per component" : choice.name}
        </span>
        {choice.recommended && <span className="rounded border border-[#a7dcc4] bg-[#e8f6ef] px-1.5 py-px text-[10.5px] font-semibold text-[#06644a]">Recommended</span>}
      </span>
      <span className="mt-1 line-clamp-2 text-[12px] leading-snug text-ink-2" title={tip(choice.kind && KIND_LABEL[choice.kind], what)} data-stack-card-what>
        {what}
      </span>
      <span className="mt-auto block truncate pt-1.5 text-[11.5px] text-ink-3" title={products.join(", ")} data-stack-card-products>
        {products.join(", ")}
      </span>
    </button>
  );
}

export function StackCards(props: ChooseProps) {
  const { archetype, products, platform, framework, host, stack, onStack, onPlatform, onHost, onFramework } = props;
  const [all, setAll] = useState(false);
  const stacks = platform ? stackChoices(archetype, platform, stack) : null;
  const cards = stacks ? [stacks.recommended, ...stacks.packs.slice(0, 2)] : [];
  const others = otherChoices(props);
  return (
    <div className="space-y-3" data-stack-cards>
      <ProductPills products={platformsOf(products)} selected={platform?.id ?? ""} onPick={onPlatform} label="Where it runs" />
      <PickPlatform platform={platform} />
      {platform && cards.length > 1 && (
        <div className="grid gap-2 md:grid-cols-3" role="group" aria-label="Stack">
          {cards.map((c) => (
            <StackCard key={c.id} archetype={archetype} platform={platform} choice={c} onPick={() => onStack(c.next)} />
          ))}
        </div>
      )}
      {platform && cards.length <= 1 && stacks && (
        <p className="text-[12.5px] leading-snug text-ink-2" title={stacks.recommended.why}>
          <span className="font-semibold text-ink">{stacks.recommended.name}</span>
        </p>
      )}
      {platform && (
        <p className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-[12.5px] leading-snug">
          <button type="button" onClick={() => setAll((v) => !v)} aria-expanded={all} className="font-semibold text-introduced hover:underline" data-all-options>
            {all ? "Hide all options" : "All options"}
          </button>
          {others && <span className="text-ink-3">{others}</span>}
        </p>
      )}
      {all && platform && (
        <div className="border-t border-line pt-3" data-all-options-panel>
          <ChooseBuild
            withPlatform={false}
            archetype={archetype}
            products={products}
            platform={platform}
            framework={framework}
            host={host}
            stack={stack}
            onStack={onStack}
            onPickPlatform={onPlatform}
            onPickHost={onHost}
            onPickFramework={onFramework}
          />
        </div>
      )}
    </div>
  );
}

// --- Variant 3 · Choose in place ----------------------------------------------------------------------

/** The stack in one line, as the components name it below: recommended, or the reader's own. */
export function StackLine({ platform, stack, fills, onReset }: { platform: CloudProduct; stack: Stack; fills: Fill[]; onReset: () => void }) {
  const own = stackChosen(stack);
  const pack = own ? undefined : recommendedPack(platform);
  const chosen = [stack.pack, ...stack.addons].map((id) => packsFor(platform).platform.concat(packsFor(platform).addons).find((p) => p.id === id)).filter((p) => p !== undefined);
  const on = platformWords(platform.cloud).on;
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-[12.5px] leading-relaxed text-ink-2" data-stack-line={own ? "yours" : "recommended"}>
      <p className="min-w-0 flex-1 basis-full truncate sm:basis-0" title={fills.map((f) => f.text).join(" · ")}>
        <span className="font-semibold text-ink" title={pack?.why}>
          {own ? `Your choice ${on}` : `Recommended ${on}`}
          {pack ? ` (${packShort(pack)})` : own && chosen.length ? ` (${chosen.map((p) => packShort(p)).join(" + ")})` : ""}:
        </span>{" "}
        {fills.map((f, i) => (
          <Fragment key={f.text}>
            {i > 0 && <span className="text-ink-3"> · </span>}
            <span title={f.why} data-stack-item>
              {f.text}
            </span>
          </Fragment>
        ))}
      </p>
      {own && (
        <button type="button" onClick={onReset} className="shrink-0 font-semibold text-ink-3 hover:text-ink hover:underline" data-use-recommended>
          Use the recommended
        </button>
      )}
    </div>
  );
}

export function PlatformAndStack({ fills, ...props }: ChooseProps & { fills: Fill[] }) {
  const { products, platform, stack, onStack, onHost, onFramework, framework } = props;
  return (
    <div className="space-y-2.5" data-platform-and-stack>
      <ProductPills products={platformsOf(products)} selected={platform?.id ?? ""} onPick={props.onPlatform} label="Where it runs" />
      <PickPlatform platform={platform} />
      {platform && (
        <StackLine
          platform={platform}
          stack={stack}
          fills={fills}
          onReset={() => {
            onStack(NO_STACK);
            onHost(null);
            if (framework) onFramework(null);
          }}
        />
      )}
    </div>
  );
}

/** Variant 3's hosting and framework choices: a small menu each, at the top of step 2. */
export function PlaceMenus({ archetype, products, platform, framework, host, onHost, onFramework }: ChooseProps) {
  if (!platform) return null;
  const hosting = hostingChoices(platform, host);
  const current = hosting.find((o) => o.on);
  const frameworks = frameworkChoices(products, platform, framework);
  const preferred = frameworks.find((f) => f.recommended);
  if (hosting.length < 2 && !frameworks.length) return null;
  return (
    <div className="mb-3 flex flex-wrap items-baseline gap-x-6 gap-y-1.5 text-[12.5px]" data-place-menus>
      {hosting.length > 1 && current && (
        <span className="inline-flex min-w-0 max-w-full items-baseline gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-3">Hosting</span>
          <Menu
            name="hosting"
            heading={`How it is hosted ${platformWords(platform.cloud).on}`}
            label={current.short}
            title={tip(current.name, current.why)}
            linksLabel="Managed: another pattern"
            items={hosting.flatMap((o): MenuItem[] =>
              o.kind !== "managed"
                ? [{ key: o.id, label: o.short, on: o.on, recommended: o.recommended, title: tip(o.name, o.why), onPick: () => onHost(o.next) }]
                : o.pattern && o.pattern !== archetype.id
                  ? [{ key: o.id, label: o.short, title: tip(o.name, o.why), href: patternHref(o.pattern, { tab: "enable", cloud: cloudSlug(platform.id) }) }]
                  : [],
            )}
          />
        </span>
      )}
      {frameworks.length > 0 && (
        <span className="inline-flex min-w-0 max-w-full items-baseline gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-3">Built with</span>
          <Menu
            name="framework"
            heading="What it is built with"
            label={framework ? (frameworks.find((f) => f.on)?.name ?? "") : "any framework"}
            title={framework ? undefined : preferred ? `${preferred.name} is the default; any framework that fills the box runs there` : "None is recommended: any framework that fills the box runs there"}
            items={[
              ...frameworks.map((f) => ({ key: f.id, label: f.name, on: f.on, recommended: f.recommended, title: f.why, onPick: () => onFramework(f.id) })),
              ...(framework ? [{ key: "none", label: "None: let go of it", onPick: () => onFramework(null) }] : []),
            ]}
          />
        </span>
      )}
    </div>
  );
}

/** Variant 3: what fills a component, as a menu of what else can, each with the stack that puts it there. */
export function FillMenu({ archetype, platform, blockId, fill, stack, onStack, defaultOpen }: { archetype: Archetype; platform: CloudProduct; blockId: string; fill: Fill; stack: Stack; onStack: (stack: Stack) => void; defaultOpen?: boolean }) {
  const choices = componentChoices(archetype, platform, blockId, stack);
  const order = (c: (typeof choices)[number]) => (c.recommended ? 0 : c.next ? 1 : 2);
  const sorted = [...choices].sort((a, b) => order(a) - order(b));
  const title = archetype.blocks.find((b) => b.id === blockId)?.title ?? blockId;
  return (
    <Menu
      name={`fill-${blockId}`}
      heading={`What fills the ${/^[A-Z][a-z]/.test(title) ? `${title[0].toLowerCase()}${title.slice(1)}` : title}`}
      label={fill.text}
      title={tip(fill.recommended ? "Recommended" : undefined, fill.why)}
      linksLabel="Also fits here, on its own page"
      defaultOpen={defaultOpen}
      items={sorted.map((c) =>
        c.next
          ? { key: c.name, label: c.name, on: c.on, recommended: c.recommended, kind: c.kind, note: c.recommended || c.on ? undefined : c.via, title: tip(KIND_LABEL[c.kind], c.note), onPick: () => onStack(c.next!) }
          : { key: c.name, label: c.name, kind: c.kind, title: tip(KIND_LABEL[c.kind], c.note), href: c.url, external: true },
      )}
    />
  );
}

/** True where a component has alternatives to choose between on the platform. */
export const hasFillMenu = (archetype: Archetype, platform: CloudProduct | null, blockId: string, stack: Stack) =>
  Boolean(platform && componentChoices(archetype, platform, blockId, stack).length > 1);

/** What the chosen stack is called in a few words: the recommended one, or the packs chosen. */
export function stackWords(platform: CloudProduct, stack: Stack): string {
  if (!stackChosen(stack)) return "recommended stack";
  const { platform: packs, addons } = packsFor(platform);
  return [stack.pack, ...stack.addons]
    .map((id) => [...packs, ...addons].find((p) => p.id === id))
    .filter((p) => p !== undefined)
    .map((p) => packShort(p))
    .join(" + ") || recommendedName(platform);
}
