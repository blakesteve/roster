import { useState, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import { Chip } from "./Chip";
import { Chip533 } from "../../../test/Chip533";
import { realInputOrSkip, type RealInput } from "../../../test/real-input";
import { STILL, apart, at, boxes, engine, frame, past, r2, restore, wraps } from "../../../test/reflow";

/**
 * An action chip (`onClick` alone) and a link chip (`href`), checked as
 * rendered with the real mouse and keyboard in Chromium and WebKit.
 *
 * - **Nothing that exists moves:** every plain, removable and
 *   toggle-and-removable chip, with and without an icon, in each variant and
 *   size, beside the same chip as 5.33.0 drew it (`src/test/Chip533.tsx`):
 *   every box and line of words within 0.05px, and the same corners, colors
 *   and white space. A toggle under the real pointer keeps its fill. (A
 *   toggle wraps now; `Chip.toggle.checks.stories.tsx` measures it.)
 * - **An action at one line is today's chip:** a button and a link beside a
 *   5.33.0 toggle with the same label, to 0.05px, corners included.
 * - **What it is:** a button or a link named by its label, with no pressed
 *   state. Tab reaches both; Enter presses both, Space the button only. The
 *   ring shows on a keyboard focus. The target is 44px tall at `sm` and `md`.
 * - **It wraps:** a 60-character label in a 180px column, and a long label at
 *   320px and 200% text, stay inside the column on more lines, with corners
 *   of half the one-line height and the icon beside the first line.
 * - **It answers the pointer:** each variant and color hovered by the real
 *   mouse, light and dark: the fill changes, the label keeps 4.5:1 and an
 *   outline's border 3:1 against the page.
 *
 * Checks, not documentation: hidden from the sidebar and the docs page.
 */
const meta = {
  title: "Atoms/Chip/Action checks",
  tags: ["!dev", "!autodocs", "real-input"],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const SIZES = ["sm", "md"] as const;
const VARIANTS = ["soft", "outline", "solid"] as const;
const SCHEMES = ["primary", "success", "error", "amber", "info", "neutral"] as const;
const noop = () => {};

const Icon = () => (
  <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true" style={{ display: "block" }}>
    <rect x="2" y="2" width="12" height="12" rx="2" />
  </svg>
);
/* An icon taller than the line, as an Avatar is. */
const Tall = () => <span style={{ display: "block", width: 24, height: 24, borderRadius: 12, background: "currentColor" }} />;

const Still = () => <style>{STILL}</style>;

/* ── Nothing that exists moves ─────────────────────────────────────────── */

type Mode = "plain" | "toggle" | "pressed" | "removable" | "both";
/* The chips that stay on one line. A toggle wraps now, and
   `Chip.toggle.checks.stories.tsx` measures it against 5.34.0. */
const MODES: Mode[] = ["plain", "removable", "both"];
const ICONS = { none: undefined, icon: <Icon />, tall: <Tall /> };

function modeProps(mode: Mode) {
  return {
    plain: {},
    toggle: { onSelectedChange: noop, selected: false },
    pressed: { onSelectedChange: noop, selected: true },
    removable: { onRemove: noop },
    both: { onSelectedChange: noop, onRemove: noop },
  }[mode];
}

const CASES = SIZES.flatMap((size) =>
  VARIANTS.flatMap((variant) =>
    MODES.flatMap((mode) =>
      (Object.keys(ICONS) as (keyof typeof ICONS)[]).map((icon) => ({ id: `${size} ${variant} ${mode} ${icon}`, size, variant, mode, icon })),
    ),
  ),
);

/* The corner a box draws: its radius, never more than half its height. */
const corner = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r2(Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius), r.height / 2, r.width / 2));
};
const look = (el: Element) => {
  const s = getComputedStyle(el);
  return [corner(el), s.color, s.backgroundColor, s.borderTopColor, s.whiteSpace, s.textAlign];
};

function Pair({ id, now, then }: { id: string; now: ReactNode; then: ReactNode }) {
  return (
    <div data-pair={id} style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>
      <div data-now style={{ width: 260 }}>{now}</div>
      <div data-then style={{ width: 260 }}>{then}</div>
    </div>
  );
}

/* What a chip shows, against its corner: its box, its icon's and each line
   of its label. An action's icon slot holds a zero-width space, which draws
   nothing, so it's read the same way as a toggle's. */
const shows = (chip: Element) => {
  const o = chip.getBoundingClientRect();
  const rel = (r: DOMRect) => [r.left - o.left, r.right - o.left, r.top - o.top, r.bottom - o.top].map(r2);
  const label = [...chip.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim());
  const lines = label.flatMap((n) => {
    const range = document.createRange();
    range.selectNodeContents(n);
    return [...range.getClientRects()].filter((r) => r.width).map(rel);
  });
  const icon = chip.querySelector("[aria-hidden] > svg, [aria-hidden] > span");
  return { box: rel(o), icon: icon ? rel(icon.getBoundingClientRect()) : null, lines };
};

function compare() {
  const off: string[] = [];
  for (const pair of document.querySelectorAll<HTMLElement>("[data-pair]")) {
    const now = pair.querySelector("[data-now]")!.firstElementChild!;
    const then = pair.querySelector("[data-then]")!.firstElementChild!;
    const action = pair.dataset.pair!.startsWith("action") || pair.dataset.pair!.startsWith("link");
    const by = action ? apart(shows(now), shows(then)) : apart(boxes(now), boxes(then));
    if (by > 0.05) off.push(`${pair.dataset.pair}: boxes ${by}`);
    const [a, b] = [look(now), look(then)];
    /* An action is compared with a toggle for its box and corner; its own
       white space and alignment are what let it wrap. */
    const [x, y] = action ? [a.slice(0, 4), b.slice(0, 4)] : [a, b];
    if (JSON.stringify(x) !== JSON.stringify(y)) off.push(`${pair.dataset.pair}: ${JSON.stringify(x)} vs ${JSON.stringify(y)}`);
  }
  return off;
}

export const NothingThatExistsMoves: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 12, padding: 24 }}>
      <Still />
      <div data-check="away" style={{ height: 8 }} />
      {CASES.map((c) => (
        <Pair
          key={c.id}
          id={c.id}
          now={
            <Chip size={c.size} variant={c.variant} leadingIcon={ICONS[c.icon]} {...modeProps(c.mode)}>
              Baseball
            </Chip>
          }
          then={
            <Chip533 size={c.size} variant={c.variant} leadingIcon={ICONS[c.icon]} {...modeProps(c.mode)}>
              Baseball
            </Chip533>
          }
        />
      ))}
      <div style={{ display: "flex", gap: 16 }}>
        {VARIANTS.map((variant) => (
          <Chip key={variant} variant={variant} onSelectedChange={noop} data-toggle={variant}>
            Baseball
          </Chip>
        ))}
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const real = realInputOrSkip();
    if (!real) return;
    /* The pointer off the chips: it stays where the last story left it. */
    await real.commands.realHover('[data-check="away"]');
    await frame();
    await expect(canvasElement.querySelectorAll("[data-pair]")).toHaveLength(CASES.length);
    await expect(compare()).toEqual([]);
    /* A toggle keeps its fill under the real pointer: the hover is an
       action's. */
    const changed: string[] = [];
    for (const variant of VARIANTS) {
      const id = `md ${variant} toggle`;
      const chip = canvasElement.querySelector(`[data-toggle="${variant}"]`)!;
      const before = getComputedStyle(chip).backgroundColor;
      chip.setAttribute("data-check", "hover-toggle");
      await real.commands.realHover('[data-check="hover-toggle"]');
      await frame();
      const after = getComputedStyle(chip).backgroundColor;
      if (after !== before) changed.push(`${id}: ${before} -> ${after}`);
      chip.removeAttribute("data-check");
    }
    await expect(changed).toEqual([]);
  },
};

const ONE_LINE = SIZES.flatMap((size) =>
  VARIANTS.flatMap((variant) =>
    (["none", "icon"] as const).flatMap((icon) => [
      { id: `action ${size} ${variant} ${icon}`, size, variant, icon, link: false },
      { id: `link ${size} ${variant} ${icon}`, size, variant, icon, link: true },
    ]),
  ),
);

export const AnActionAtOneLineIsTodaysChip: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 12, padding: 24 }}>
      <Still />
      <div data-check="away" style={{ height: 8 }} />
      {ONE_LINE.map((c) => (
        <Pair
          key={c.id}
          id={c.id}
          now={
            c.link ? (
              <Chip href="#one-line" size={c.size} variant={c.variant} leadingIcon={ICONS[c.icon]}>
                Ask about this week
              </Chip>
            ) : (
              <Chip onClick={noop} size={c.size} variant={c.variant} leadingIcon={ICONS[c.icon]}>
                Ask about this week
              </Chip>
            )
          }
          then={
            <Chip533 onSelectedChange={noop} size={c.size} variant={c.variant} leadingIcon={ICONS[c.icon]}>
              Ask about this week
            </Chip533>
          }
        />
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const real = realInputOrSkip();
    if (!real) return;
    /* The pointer off the chips: it stays where the last story left it. */
    await real.commands.realHover('[data-check="away"]');
    await frame();
    await expect(canvasElement.querySelectorAll("[data-pair]")).toHaveLength(ONE_LINE.length);
    const heights = [...canvasElement.querySelectorAll("[data-pair$=' none'] [data-now] > *")].map((el) => r2(el.getBoundingClientRect().height));
    console.info(`CHIP ONE LINE ${engine()} heights ${JSON.stringify(heights)}`);
    await expect(compare()).toEqual([]);
  },
};

/* An icon taller than the line, as an Avatar is: the chip is as tall as it
   was and everything sits where it did, but its corners are the text line's,
   11px at `sm` and 15px at `md`, not half the taller chip. CSS can't read
   the icon's height, and the corners are what keep a wrapped label from
   becoming a lozenge. WebKit lays the label 0.5px from where it did, since
   it lays a line at whole pixels. */
export const ATallIconKeepsTheTextLinesCorners: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 12, padding: 24 }}>
      <Still />
      <div data-check="away" style={{ height: 8 }} />
      {SIZES.map((size) => (
        <Pair
          key={size}
          id={`tall ${size}`}
          now={<Chip onClick={noop} size={size} leadingIcon={<Tall />}>Ask about this week</Chip>}
          then={<Chip533 onSelectedChange={noop} size={size} leadingIcon={<Tall />}>Ask about this week</Chip533>}
        />
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const real = realInputOrSkip();
    if (!real) return;
    await real.commands.realHover('[data-check="away"]');
    await frame();
    const bound = engine() === "chromium" ? 0.05 : 0.5;
    const read: Record<string, unknown> = {};
    for (const size of SIZES) {
      const pair = canvasElement.querySelector(`[data-pair="tall ${size}"]`)!;
      const now = pair.querySelector("[data-now]")!.firstElementChild!;
      const then = pair.querySelector("[data-then]")!.firstElementChild!;
      read[size] = { by: apart(shows(now), shows(then)), corner: corner(now), then: corner(then) };
    }
    console.info(`CHIP TALL ICON ${engine()} ${JSON.stringify(read)}`);
    await expect(Object.values(read).every((r) => (r as { by: number }).by <= bound), JSON.stringify(read)).toBe(true);
    await expect(Object.values(read).map((r) => [(r as { corner: number }).corner, (r as { then: number }).then])).toEqual([
      [engine() === "chromium" ? 11 : 10.99, 15],
      [15, 17],
    ]);
  },
};

/* ── What it is ────────────────────────────────────────────────────────── */

const TAB = () => (engine() === "chromium" ? "Tab" : "Alt+Tab");

function Controls() {
  const [count, setCount] = useState(0);
  const [went, setWent] = useState(0);
  return (
    <div style={{ display: "grid", gap: 24, padding: 32, justifyItems: "start" }}>
      <button type="button" data-check="before">Before</button>
      <output data-check="count">{count}</output>
      <output data-check="went">{went}</output>
      {SIZES.map((size) => (
        <div key={size} style={{ display: "flex", gap: 24 }}>
          <Chip size={size} onClick={() => setCount((n) => n + 1)} data-check={`action-${size}`}>
            Ask about this week
          </Chip>
          {/* A click on the link is counted and goes nowhere: the test page
              stays put. Enter clicks a link; Space doesn't. */}
          <Chip
            size={size}
            href="#chip-went"
            data-check={`link-${size}`}
            onClick={(event: ReactMouseEvent) => {
              event.preventDefault();
              setWent((n) => n + 1);
            }}
          >
            All games
          </Chip>
        </div>
      ))}
    </div>
  );
}

const count = () => Number(document.querySelector('[data-check="count"]')!.textContent);
const went = () => Number(document.querySelector('[data-check="went"]')!.textContent);
const focused = () => document.activeElement?.getAttribute("data-check");

async function tabTo(real: RealInput, check: string) {
  for (let i = 0; i < 8 && focused() !== check; i++) await real.commands.realPress([TAB()]);
  await expect(focused()).toBe(check);
}

export const ItIsAButtonOrALink: Story = {
  render: () => <Controls />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    {
      for (const size of SIZES) {
        const action = `[data-check="action-${size}"]`;
        const link = `[data-check="link-${size}"]`;
        await expect(await real.commands.realAriaName(action)).toEqual({ role: "button", name: "Ask about this week" });
        await expect(await real.commands.realAriaName(link)).toEqual({ role: "link", name: "All games" });
        await expect([action, link].map((q) => document.querySelector(q)!.hasAttribute("aria-pressed"))).toEqual([false, false]);

        /* Tab reaches it; the ring shows; Enter and Space press the button. */
        document.querySelector<HTMLElement>('[data-check="before"]')!.focus();
        await tabTo(real, `action-${size}`);
        await expect(document.querySelector(action)!.matches(":focus-visible")).toBe(true);
        await expect(getComputedStyle(document.querySelector(action)!).boxShadow).not.toBe("none");
        const n = count();
        await real.commands.realPress(["Enter"]);
        await waitFor(() => expect(count()).toBe(n + 1));
        await real.commands.realPress(["Space"]);
        await waitFor(() => expect(count()).toBe(n + 2));

        /* The link: Tab, the ring, Space does nothing, Enter follows it. */
        await tabTo(real, `link-${size}`);
        await expect(getComputedStyle(document.querySelector(link)!).boxShadow).not.toBe("none");
        const m = went();
        await real.commands.realPress(["Space"]);
        await frame();
        await expect(went()).toBe(m);
        await real.commands.realPress(["Enter"]);
        await waitFor(() => expect(went()).toBe(m + 1));

        /* The target: 44px tall, centered on the chip, its own width. */
        for (const selector of [action, link]) {
          const el = document.querySelector(selector)!;
          const r = el.getBoundingClientRect();
          const [x, mid] = [(r.left + r.right) / 2, (r.top + r.bottom) / 2];
          const hit = (dy: number) => document.elementFromPoint(x, mid + dy) === el;
          await expect([hit(-21.5), hit(21.5), hit(-23), hit(23)], `${selector} at ${r2(r.height)}px`).toEqual([true, true, false, false]);
        }
      }
    }
  },
};

/* ── It wraps ──────────────────────────────────────────────────────────── */

const SIXTY = "What do people who loved the same games as me play next week";
const LONG = "Which of this week's new releases would suit someone who likes slow tactics games";

function Column({ width }: { width: number | string }) {
  return (
    <div style={{ display: "grid", gap: 24, padding: 16 }}>
      <Still />
      {SIZES.map((size) =>
        ([false, true] as const).map((link) => (
          <div key={`${size}${link}`} data-column={`${size} ${link ? "link" : "action"}`} style={{ width, display: "flex", flexWrap: "wrap", rowGap: 16, columnGap: 8 }}>
            {link ? (
              <>
                <Chip size={size} href="#short" data-one>Short</Chip>
                <Chip size={size} href="#long" leadingIcon={<Icon />} data-long>{SIXTY}</Chip>
                <Chip size={size} href="#longer" data-long>{LONG}</Chip>
              </>
            ) : (
              <>
                <Chip size={size} onClick={noop} data-one>Short</Chip>
                <Chip size={size} onClick={noop} leadingIcon={<Icon />} data-long>{SIXTY}</Chip>
                <Chip size={size} onClick={noop} data-long>{LONG}</Chip>
              </>
            )}
          </div>
        )),
      )}
    </div>
  );
}

function readWrap() {
  const out: Record<string, unknown> = {};
  const fails: string[] = [];
  for (const column of document.querySelectorAll<HTMLElement>("[data-column]")) {
    const id = column.dataset.column!;
    const one = column.querySelector("[data-one]")!;
    const oneLine = one.getBoundingClientRect().height;
    const spill = past(column);
    if (spill.by > 0) fails.push(`${id}: ${spill.by}px past the column at ${spill.what}`);
    for (const chip of column.querySelectorAll("[data-long]")) {
      const h = chip.getBoundingClientRect().height;
      const radius = parseFloat(getComputedStyle(chip).borderTopLeftRadius);
      if (!wraps(chip)) fails.push(`${id}: "${chip.textContent!.slice(0, 12)}" didn't wrap`);
      /* Half the one-line height. WebKit lays `sm`'s 15.9996px line at 15,
         so its one line is 21 and the corner, from the 1lh it doesn't round,
         10.99: 0.5px rounder, there only. */
      if (Math.abs(radius - oneLine / 2) > (engine() === "webkit" ? 0.5 : 0.05)) fails.push(`${id}: corner ${r2(radius)}, one line ${r2(oneLine)}`);
      if (h < oneLine * 1.5) fails.push(`${id}: ${r2(h)}px tall, one line is ${r2(oneLine)}`);
      const icon = chip.querySelector("[aria-hidden] > svg");
      if (icon) {
        /* The icon beside the first line: its center within 1px of the
           first line's. */
        const range = document.createRange();
        range.selectNodeContents(chip.lastChild!);
        const first = range.getClientRects()[0];
        const ir = icon.getBoundingClientRect();
        const by = Math.abs((ir.top + ir.bottom) / 2 - (first.top + first.bottom) / 2);
        if (by > 1) fails.push(`${id}: icon ${r2(by)}px off the first line`);
      }
      out[`${id} ${chip.textContent!.length}`] = { height: r2(h), corner: r2(radius), oneLine: r2(oneLine) };
    }
  }
  return { out, fails };
}

export const ALongLabelWrapsInItsColumn: Story = {
  render: () => <Column width={180} />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    await frame();
    await expect(SIXTY).toHaveLength(60);
    const { out, fails } = readWrap();
    console.info(`CHIP WRAP 180 ${engine()} ${JSON.stringify(out)}`);
    await expect(fails).toEqual([]);
  },
};

export const ItWrapsAt320AndTwiceTheText: Story = {
  render: () => <Column width="calc(100vw - 32px)" />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    try {
      for (const percent of [100, 200]) {
        await at(real, 320, percent);
        const { out, fails } = readWrap();
        console.info(`CHIP WRAP 320 ${percent}% ${engine()} ${JSON.stringify(out)}`);
        await expect(fails, `at ${percent}%`).toEqual([]);
        /* Corners scale with the text: 15 and 11 at 100%, twice at 200%. */
        const corners = [...document.querySelectorAll("[data-column] [data-one]")].map((el) => r2(parseFloat(getComputedStyle(el).borderTopLeftRadius)));
        const k = percent / 100;
        const want = [11 * k, 11 * k, 15 * k, 15 * k].map((c) => c + (1 - k));
        await expect(corners.every((c, i) => Math.abs(c - want[i]) <= 0.05), `${JSON.stringify(corners)} vs ${JSON.stringify(want)}`).toBe(true);
      }
    } finally {
      await restore(real);
    }
  },
};

/* ── It answers the pointer ────────────────────────────────────────────── */

function Hovers({ dark }: { dark: boolean }) {
  return (
    <div style={{ display: "grid" }}>
      <Still />
      <div data-check="away" style={{ height: 24 }} />
      {[dark].map((dark) => (
        <div key={String(dark)} className={dark ? "dark" : undefined}>
          <div data-page className={dark ? "rst:bg-gray-950" : "rst:bg-white"} style={{ display: "grid", gridTemplateColumns: "repeat(6, max-content)", gap: 16, padding: 24 }}>
            {VARIANTS.flatMap((variant) =>
              SCHEMES.map((scheme) => (
                <Chip key={`${variant}${scheme}`} variant={variant} colorScheme={scheme} onClick={noop} data-hover={`${dark ? "dark" : "light"} ${variant} ${scheme}`}>
                  Ask
                </Chip>
              )),
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

const canvas = () => {
  const c = document.createElement("canvas");
  c.width = c.height = 1;
  return c.getContext("2d", { willReadFrequently: true })!;
};
/* Paints `layers` bottom to top on one pixel and reads it back. */
function paint(...layers: string[]): [number, number, number] {
  const ctx = canvas();
  ctx.clearRect(0, 0, 1, 1);
  for (const color of layers) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 1, 1);
  }
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return [r, g, b];
}
const lum = ([r, g, b]: number[]) => {
  const c = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a: number[], b: number[]) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100;
};

function reading(chip: HTMLElement) {
  const s = getComputedStyle(chip);
  const page = getComputedStyle(chip.closest("[data-page]")!).backgroundColor;
  const fill = paint("#ffffff", page, s.backgroundColor);
  return {
    fill: s.backgroundColor,
    label: ratio(paint("#ffffff", page, s.backgroundColor, s.color), fill),
    border: ratio(paint("#ffffff", page, s.borderTopColor), paint("#ffffff", page)),
  };
}

/* The real pointer on each chip in Chromium. In WebKit the dev CSS's hover
   doesn't apply under automation, as in `Button`'s checks, so WebKit
   measures each chip at rest. */
function answers(dark: boolean): Story {
  return {
    render: () => <Hovers dark={dark} />,
    play: async () => {
      const real = realInputOrSkip();
      if (!real) return;
      await real.page.viewport(1280, 720);
      await real.commands.realHover('[data-check="away"]');
      const hovers = engine() === "chromium";
      const rows: string[] = [];
      const fails: string[] = [];
      for (const chip of document.querySelectorAll<HTMLElement>("[data-hover]")) {
        const id = chip.dataset.hover!;
        const rest = reading(chip);
        let hover = rest;
        if (hovers) {
          await real.commands.realHover(`[data-hover="${id}"]`);
          await frame();
          await expect(chip.matches(":hover"), id).toBe(true);
          hover = reading(chip);
          if (hover.fill === rest.fill) fails.push(`${id}: no hover`);
        }
        if (rest.label < 4.5 || hover.label < 4.5) fails.push(`${id}: label ${rest.label} / ${hover.label}`);
        if (id.includes("outline") && rest.border < 3) fails.push(`${id}: border ${rest.border}`);
        rows.push(`| ${id.split(" ").join(" | ")} | ${rest.label} | ${hovers ? hover.label : "-"} | ${id.includes("outline") ? rest.border : "-"} |`);
      }
      await real.commands.realHover('[data-check="away"]');
      console.info(`CHIP HOVER ${engine()}\n${rows.join("\n")}`);
      await expect(rows).toHaveLength(18);
      await expect(fails, fails.join("; ")).toEqual([]);
    },
  };
}

export const ItAnswersThePointerLight = answers(false);
export const ItAnswersThePointerDark = answers(true);
