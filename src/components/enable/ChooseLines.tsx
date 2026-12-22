"use client";

/**
 * Step 1 of Enable by component: what you are enabling. On a pattern the organisation hosts, one
 * line per choice the pattern has (Platform, Hosting, Stack, Built with), the recommended choice
 * in bold and the alternatives as small chips, reasons in tooltips; on one it buys, the products.
 * Under them, folded, "Compare options": every choice with one or two plain lines on when it fits
 * and what it puts in place, and no tables.
 *
 * Every choice sets the state the address carries (`cloud`, `host`, `stack`, `addons`, `tool`),
 * so steps 2 and 3 change with it.
 */
import { useState, type ReactNode } from "react";
import Link from "next/link";

import { cloudSlug, isControlBox, KIND_LABEL, packsFor, packShort, pickFor, picksOf, productsInEffect, stackChosen, type CloudProduct, type Stack } from "@/components/cloud/model";
import { archetypeById, type Product } from "@/lib/data";
import { patternHref } from "@/lib/routes";
import type { Archetype, Paragraph } from "@/lib/types";
import { fillFor, flowOrder, frameworkChoices, hostingChoices, recommendedName, recommendedPack, stackChoices, stackProducts, type HostingChoice } from "./component-model";
import { ProductPills } from "./ProductSettings";

/** What step 1 is given: the choices made, and how to make another. */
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

// --- The choice lines ----------------------------------------------------------------------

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

/** The lines step 1 shows: all of them, or (under the playbook's deploy chooser) only the stack and the framework. */
export function ChoiceLines({ only, ...props }: ChooseProps & { only?: "extras" }) {
  const { archetype, products, platform, framework, host, stack, onStack, onPlatform, onHost, onFramework } = props;
  const extras = only === "extras";
  const hosting = platform ? hostingChoices(platform, host) : [];
  const stacks = platform ? stackChoices(archetype, platform, stack) : null;
  const frameworks = frameworkChoices(products, platform, framework);
  const preferred = frameworks.find((f) => f.recommended);
  return (
    <div className="space-y-2.5" data-choice-lines>
      {!extras && (
        <Line label="Platform" name="platform">
          <ProductPills products={platformsOf(products)} selected={platform?.id ?? ""} onPick={onPlatform} label="Where it runs" />
        </Line>
      )}
      {!extras && <PickPlatform platform={platform} />}
      {!extras && platform && hosting.length > 1 && (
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
        </Line>
      )}
      {platform && stacks && stacks.packs.length + stacks.addons.length > 0 && <StackParts archetype={archetype} platform={platform} stack={stack} onStack={onStack} />}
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

// --- What the stack puts in each component -------------------------------------------------------

/**
 * Under the Stack line: the product the stack puts in each component, in data-flow order, each
 * with "change" to choose another of that component's options without changing the rest; then
 * the shared services, which take several products at once and are set in step 3. A stack is one
 * product per component, and the gateway one component of it.
 */
function StackParts({ archetype, platform, stack, onStack }: { archetype: Archetype; platform: CloudProduct; stack: Stack; onStack: (stack: Stack) => void }) {
  const [changing, setChanging] = useState<string | null>(null);
  // Folded at first: the Stack line says what was chosen; this is the detail.
  const [shown, setShown] = useState(false);
  const order = flowOrder(archetype);
  const titles = new Map(archetype.blocks.map((b) => [b.id, b.title]));
  const bound = platform.implementation.bindings.filter((b) => b.options?.length && titles.has(b.block));
  const parts = bound.filter((b) => !isControlBox(archetype, b.block)).sort((a, b) => order.indexOf(a.block) - order.indexOf(b.block));
  const shared = bound.filter((b) => isControlBox(archetype, b.block));
  if (!parts.length) return null;
  const unpicked: Stack = { pack: stack.pack, addons: stack.addons };
  const name = stackChosen(unpicked) ? (stack.pack && packsFor(platform).platform.find((p) => p.id === stack.pack)?.name) || "Your stack" : recommendedName(platform);
  const changes = picksOf(stack).length;
  const toggle = (
    <button type="button" onClick={() => setShown((v) => !v)} aria-expanded={shown} className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-introduced hover:underline" data-stack-parts-toggle>
      <svg width="10" height="10" viewBox="0 0 12 12" className={`transition-transform ${shown ? "rotate-90" : ""}`} aria-hidden>
        <path d="M 4 2 L 8 6 L 4 10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      What&rsquo;s in each component
      {changes > 0 && <span className="font-normal text-ink-3">· {changes} changed</span>}
    </button>
  );
  if (!shown)
    return (
      <div className="sm:ml-[104px]" data-stack-parts>
        {toggle}
      </div>
    );
  return (
    <div className="sm:ml-[104px]" data-stack-parts data-open>
      {toggle}
    <div className="mt-1.5 rounded-lg border border-line bg-mist/40 px-3 py-2">
      <p className="text-[12px] leading-snug text-ink-2">
        A stack is one product per component. <span className="font-semibold text-ink">{name}</span> puts these in place; change any one without changing the rest.
      </p>
      <ul className="mt-1.5 divide-y divide-line/70">
        {parts.map((b) => {
          const now = fillFor(archetype, platform, b.block, stack);
          const was = fillFor(archetype, platform, b.block, unpicked);
          const picked = stack.picks?.[b.block];
          const changed = Boolean(picked && picked !== was?.names[0]);
          const open = changing === b.block;
          const current = productsInEffect(b, stack)[0]?.name ?? now?.names[0];
          return (
            <li key={b.block} className="py-1" data-stack-part={b.block} data-changed={changed || undefined}>
              <div className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_auto] items-baseline gap-x-2 text-[12.5px] leading-snug">
                <span className="text-ink-3">{titles.get(b.block)}</span>
                <span className="min-w-0 font-semibold text-ink [overflow-wrap:anywhere]" data-stack-part-product>
                  {now?.text ?? b.service}
                  {changed && <span className="ml-1.5 text-[11px] font-normal text-ink-3">(stack&rsquo;s: {was?.names[0] ?? b.service})</span>}
                </span>
                <button type="button" onClick={() => setChanging(open ? null : b.block)} aria-expanded={open} className="text-[12px] font-semibold text-introduced hover:underline" data-stack-part-change>
                  {open ? "done" : "change"}
                </button>
              </div>
              {open && (
                <div className="mt-1.5 flex flex-wrap gap-1.5 pb-1" role="group" aria-label={`Product for ${titles.get(b.block)}`} data-stack-part-options>
                  {b.options!.map((o) => (
                    <Alternative
                      key={o.name}
                      on={o.name === current}
                      kind={o.kind}
                      why={tip(o.note, o.name === was?.names[0] && "the stack's choice")}
                      onPick={() => {
                        onStack(pickFor(platform, stack, b.block, o.name === was?.names[0] ? null : o.name));
                        setChanging(null);
                      }}
                      data={o.name}
                    >
                      {o.name}
                    </Alternative>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {shared.length > 0 && (
        <div className="mt-1 border-t border-line/70 pt-1.5" data-stack-shared>
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-3">Shared services, set once for every deployment in step 3</p>
          <ul className="mt-0.5">
            {shared.map((b) => (
              <li key={b.block} className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)] items-baseline gap-x-2 py-0.5 text-[12px] leading-snug">
                <span className="text-ink-3">{titles.get(b.block)}</span>
                <span className="min-w-0 text-ink-2 [overflow-wrap:anywhere]">{fillFor(archetype, platform, b.block, stack)?.names.join(", ") ?? b.service}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
    </div>
  );
}

// --- Compare options -----------------------------------------------------------------------------

/** A paragraph's first sentence, as plain text, cut at `max` characters. */
export function firstSentence(p: Paragraph | undefined, max = 220): string {
  const text = (Array.isArray(p) ? p.join(" ") : (p ?? "")).replace(/\s+/g, " ").trim();
  const one = text.match(/^.+?[.!?](?=\s+[A-Z(]|$)/)?.[0] ?? text;
  return one.length > max ? `${one.slice(0, max - 1).replace(/\s+\S*$/, "")}…` : one;
}

/** One option as the comparison shows it: its name and marks, then a line or two. */
function Option({ name, marks = [], on, lines }: { name: string; marks?: (string | false | undefined)[]; on: boolean; lines: (string | false | undefined)[] }) {
  const shown = lines.filter((l): l is string => Boolean(l && l.trim()));
  return (
    <li className="border-t border-line/70 py-1.5" data-compare-option={name}>
      <p className="flex flex-wrap items-baseline gap-x-2 text-[12.5px] leading-snug">
        <span className={`font-semibold ${on ? "text-ink" : "text-ink-2"}`}>{name}</span>
        {marks
          .filter((m): m is string => Boolean(m))
          .map((m) => (
            <span key={m} className={`text-[11px] font-semibold ${m === "Recommended" ? "text-[#06644a]" : "text-ink-3"}`}>
              {m}
            </span>
          ))}
        {on && <span className="text-[11px] font-semibold text-ink-3">· chosen</span>}
      </p>
      {shown.map((l) => (
        <p key={l} className="mt-0.5 line-clamp-2 text-[12px] leading-snug text-ink-2">
          {l}
        </p>
      ))}
    </li>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div data-compare-group={title}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-3">{title}</p>
      <ul className="grid gap-x-8 lg:grid-cols-2">{children}</ul>
    </div>
  );
}

/** The products a pattern bought as a service can be, one line each. */
function CompareProducts({ products, selected }: { products: Product[]; selected: string | null }) {
  return (
    <Group title="Products">
      {products.map((p) =>
        p.kind === "tool" ? (
          <Option key={p.id} name={p.tool.name} on={p.id === selected} marks={[`${p.settings.length} settings`]} lines={[firstSentence(p.tool.summary[0])]} />
        ) : null,
      )}
    </Group>
  );
}

/**
 * Every choice step 1 offers, compared in plain lines: where it can run, how it is hosted there,
 * the stacks and what each puts in the components, and what it can be built with.
 */
function CompareChoices({ archetype, products, platform, framework, host, stack }: ChooseProps) {
  const platforms = platformsOf(products);
  const hosting = platform ? hostingChoices(platform, host) : [];
  const stacks = platform ? stackChoices(archetype, platform, stack) : null;
  const frameworks = frameworkChoices(products, platform, framework);
  const packs = platform ? [...packsFor(platform).platform, ...packsFor(platform).addons] : [];
  const puts = (choice: NonNullable<typeof stacks>["recommended"]) => {
    const names = platform ? stackProducts(archetype, platform, choice) : [];
    return names.length ? `Puts in place: ${names.join(", ")}` : undefined;
  };
  return (
    <div className="space-y-3">
      <Group title="Where it runs">
        {platforms.map((p) => (
          <Option key={p.id} name={p.cloud.short} on={p.id === platform?.id} marks={[recommendedPack(p) ? `Recommended stack: ${recommendedName(p)}` : undefined]} lines={[firstSentence(p.implementation.summary?.[0])]} />
        ))}
      </Group>
      {platform && hosting.length > 1 && (
        <Group title={`Hosting on ${platform.cloud.short}`}>
          {hosting.map((o) => (
            <Option
              key={o.id}
              name={o.name}
              on={o.on}
              marks={[o.recommended && "Recommended", o.kind === "managed" && "A managed service: another pattern"]}
              lines={[o.why]}
            />
          ))}
        </Group>
      )}
      {platform && stacks && stacks.packs.length + stacks.addons.length > 0 && (
        <Group title="Stack">
          {[stacks.recommended, ...stacks.packs, ...stacks.addons].map((c) => {
            const pack = packs.find((p) => p.id === c.id) ?? (c.recommended ? recommendedPack(platform) : undefined);
            return (
              <Option
                key={c.id}
                name={c.addon ? `+ ${c.name}` : c.name}
                on={c.on}
                marks={[c.recommended && "Recommended", c.kind && KIND_LABEL[c.kind], c.addon && "Add-on"]}
                lines={[c.recommended ? (pack?.why ?? "Each component's recommended product.") : pack?.fits, puts(c)]}
              />
            );
          })}
        </Group>
      )}
      {platform && frameworks.length > 0 && (
        <Group title="Built with">
          {frameworks.map((f) => (
            <Option key={f.id} name={f.name} on={f.on} marks={[f.recommended && "Recommended"]} lines={[f.why]} />
          ))}
        </Group>
      )}
    </div>
  );
}

/** "Compare options", folded under the choices: the plain comparison, for whoever wants it. */
export function CompareOptions({ defaultOpen = false, ...props }: (ChooseProps | { products: Product[]; selected: string | null }) & { defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const hosted = "archetype" in props;
  if (hosted && !platformsOf(props.products).length) return null;
  return (
    <div className="mt-3 border-t border-line pt-2.5" data-compare>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-introduced hover:underline" data-compare-toggle>
        <svg width="10" height="10" viewBox="0 0 12 12" className={`transition-transform ${open ? "rotate-90" : ""}`} aria-hidden>
          <path d="M 4 2 L 8 6 L 4 10" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        Compare options
      </button>
      {open && <div className="mt-2.5" data-compare-body>{hosted ? <CompareChoices {...props} /> : <CompareProducts {...props} />}</div>}
    </div>
  );
}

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
