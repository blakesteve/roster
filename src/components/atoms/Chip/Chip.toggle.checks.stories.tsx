import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import { Chip } from "./Chip";
import { Chip534 } from "../../../test/Chip534";
import { realInputOrSkip, type RealInput } from "../../../test/real-input";
import { STILL, apart, boxes, engine, frame, past, r2, restore } from "../../../test/reflow";

/**
 * A toggle chip (`onSelectedChange`) breaks its label inside itself when the
 * label is wider than its container, as an action chip does, checked as
 * rendered in Chromium and WebKit.
 *
 * - **Nothing that fits moves:** every toggle, pressed or not, in each
 *   variant and size, with no icon, a 14px one and a 24px one, beside the
 *   same chip as 5.34.0 drew it (`src/test/Chip534.tsx`): its box, its icon
 *   and each line of its label within 0.05px, the same colors and corners.
 *   The 24px icon's corners are the one difference, and are read on their
 *   own. Plain, removable and toggle-and-removable chips are compared whole,
 *   white space included: they don't wrap.
 * - **A long label wraps in its column:** at 320px, a row in a 238px content
 *   box, with labels that ran to 257 and 265px on one line. Every line of
 *   words stays inside its chip and the column, the chip's corners are half
 *   its one-line height, and its icon is centered on the first line, in both
 *   engines. The twin runs past.
 * - **At 200% text,** the browser's own setting (Chromium's DevTools
 *   protocol), not a bigger `html` font size: the same, in a 158px box.
 *   Chromium only, since WebKit has no such setting to drive.
 * - **It still toggles:** a wrapped chip is one button with `aria-pressed`,
 *   pressed by the real mouse.
 *
 * Checks, not documentation: hidden from the sidebar and the docs page.
 */
const meta = {
  title: "Atoms/Chip/Toggle wrap checks",
  tags: ["!dev", "!autodocs", "real-input"],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const SIZES = ["sm", "md"] as const;
const VARIANTS = ["soft", "outline", "solid"] as const;
const noop = () => {};

const Icon = () => (
  <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true" style={{ display: "block" }}>
    <path d="M6 11.2 2.8 8l-1.1 1.1L6 13.4l8.3-8.3-1.1-1.1z" />
  </svg>
);
/* An icon taller than the line, as an Avatar is. */
const Tall = () => <span style={{ display: "block", width: 24, height: 24, borderRadius: 12, background: "currentColor" }} />;
const ICONS = { none: undefined, icon: <Icon />, tall: <Tall /> };
type IconKey = keyof typeof ICONS;

const Still = () => <style>{STILL}</style>;

/* The corner a box draws: its radius, never more than half its height. */
const corner = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r2(Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius), r.height / 2, r.width / 2));
};

/* What a chip shows, against its corner: its box, its icon's and each line
   of its label. A wrapping toggle's icon slot holds a zero-width space,
   which draws nothing, so it's read the same way as the twin's. */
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

/* ── Nothing that fits moves ───────────────────────────────────────────── */

type Mode = "toggle" | "pressed" | "plain" | "removable" | "both";
const MODES: Mode[] = ["toggle", "pressed", "plain", "removable", "both"];
const modeProps = (mode: Mode) =>
  ({
    toggle: { onSelectedChange: noop, selected: false },
    pressed: { onSelectedChange: noop, selected: true },
    plain: {},
    removable: { onRemove: noop },
    both: { onSelectedChange: noop, onRemove: noop },
  })[mode];

const CASES = SIZES.flatMap((size) =>
  VARIANTS.flatMap((variant) =>
    MODES.flatMap((mode) =>
      (Object.keys(ICONS) as IconKey[]).flatMap((icon) =>
        [false, true].map((disabled) => ({ id: `${size} ${variant} ${mode} ${icon}${disabled ? " disabled" : ""}`, size, variant, mode, icon, disabled })),
      ),
    ),
  ),
);

export const NothingThatFitsMoves: Story = {
  render: () => (
    <div style={{ display: "grid", gap: 10, padding: 24 }}>
      <Still />
      <div data-check="away" style={{ height: 8 }} />
      {CASES.map((c) => (
        <div key={c.id} data-pair={c.id} style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>
          <div data-now style={{ width: 260 }}>
            <Chip size={c.size} variant={c.variant} leadingIcon={ICONS[c.icon]} disabled={c.disabled} {...modeProps(c.mode)}>
              Loamy, well drained
            </Chip>
          </div>
          <div data-then style={{ width: 260 }}>
            <Chip534 size={c.size} variant={c.variant} leadingIcon={ICONS[c.icon]} disabled={c.disabled} {...modeProps(c.mode)}>
              Loamy, well drained
            </Chip534>
          </div>
        </div>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const real = realInputOrSkip();
    if (!real) return;
    await real.commands.realHover('[data-check="away"]');
    await frame();
    await expect(canvasElement.querySelectorAll("[data-pair]")).toHaveLength(CASES.length);
    const off: string[] = [];
    const tallCorners: Record<string, [number, number]> = {};
    for (const pair of canvasElement.querySelectorAll<HTMLElement>("[data-pair]")) {
      const id = pair.dataset.pair!;
      const now = pair.querySelector("[data-now]")!.firstElementChild!;
      const then = pair.querySelector("[data-then]")!.firstElementChild!;
      const toggle = id.includes(" toggle ") || id.includes(" pressed ");
      /* A toggle's slot holds the zero-width space, so it's read by what it
         shows; everything else is read box by box. */
      const by = toggle ? apart(shows(now), shows(then)) : apart(boxes(now), boxes(then));
      if (by > 0.05) off.push(`${id}: ${by}px`);
      const look = (el: Element) => {
        const s = getComputedStyle(el);
        return [s.color, s.backgroundColor, s.borderTopColor, s.opacity, ...(toggle ? [] : [s.whiteSpace, s.textAlign])];
      };
      if (JSON.stringify(look(now)) !== JSON.stringify(look(then))) off.push(`${id}: ${JSON.stringify(look(now))} vs ${JSON.stringify(look(then))}`);
      if (toggle && id.includes(" tall")) tallCorners[id] = [corner(now), corner(then)];
      else if (corner(now) !== corner(then)) off.push(`${id}: corner ${corner(now)} vs ${corner(then)}`);
    }
    console.info(`CHIP TOGGLE TALL CORNERS ${engine()} ${JSON.stringify(tallCorners)}`);
    await expect(off).toEqual([]);
  },
};

/* ── A long label wraps ───────────────────────────────────────────────── */

const LABELS = [
  "Clay, holds water after rain for days",
  "Sandy loam, drains within the hour after rain",
  "Loamy",
  "Chalky, alkaline, stony over the bedrock below",
];

function Row({ size, twin = false }: { size: (typeof SIZES)[number]; twin?: boolean }) {
  const [on, setOn] = useState<string[]>([LABELS[1]]);
  const C = twin ? Chip534 : Chip;
  return (
    <div data-column={`${size}${twin ? " twin" : ""}`} style={{ display: "flex", flexWrap: "wrap", columnGap: 8, rowGap: 16 }}>
      {LABELS.map((label, i) => (
        <C
          key={label}
          size={size}
          variant={on.includes(label) ? "solid" : "outline"}
          colorScheme={on.includes(label) ? "primary" : "neutral"}
          selected={on.includes(label)}
          onSelectedChange={() => setOn((t) => (t.includes(label) ? t.filter((x) => x !== label) : [...t, label]))}
          leadingIcon={i % 2 ? <Icon /> : undefined}
          data-chip={label}
        >
          {label}
        </C>
      ))}
    </div>
  );
}

/* A 320px page whose padding is partly in rem, so its content box is 238px
   at 100% text and 158px at 200%, as the sheet that found this measured. */
function Sheet() {
  return (
    <div style={{ paddingInline: "calc(1px + 2.5rem)", paddingBlock: 24, display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 32 }}>
      <Still />
      <div data-check="away" style={{ height: 8 }} />
      {SIZES.map((size) => (
        <Row key={size} size={size} />
      ))}
      {SIZES.map((size) => (
        <Row key={`${size}twin`} size={size} twin />
      ))}
    </div>
  );
}

/* Each line of words in a chip, as the engine lays it. */
const lineRects = (chip: Element) =>
  [...chip.childNodes]
    .filter((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim())
    .flatMap((n) => {
      const range = document.createRange();
      range.selectNodeContents(n);
      return [...range.getClientRects()].filter((r) => r.width);
    });

function readWrap(twin: boolean) {
  const fails: string[] = [];
  const out: Record<string, unknown> = {};
  for (const column of document.querySelectorAll<HTMLElement>(`[data-column]`)) {
    if (column.dataset.column!.endsWith(" twin") !== twin) continue;
    const id = column.dataset.column!;
    const c = column.getBoundingClientRect();
    const spill = past(column);
    if (spill.by > 0) fails.push(`${id}: ${spill.by}px past the column at ${spill.what}`);
    const one = column.querySelector('[data-chip="Loamy"]')!;
    const oneLine = one.getBoundingClientRect().height;
    for (const chip of column.querySelectorAll<HTMLElement>("[data-chip]")) {
      const r = chip.getBoundingClientRect();
      const lines = lineRects(chip);
      /* The words, not only the box: every line inside the chip's padding
         box and the column. */
      for (const l of lines) {
        if (l.right > Math.min(r.right, c.right) + 0.05 || l.left < Math.max(r.left, c.left) - 0.05) {
          fails.push(`${id} "${chip.dataset.chip!.slice(0, 12)}": a line at ${r2(l.left)}-${r2(l.right)}, chip ${r2(r.left)}-${r2(r.right)}, column ${r2(c.left)}-${r2(c.right)}`);
        }
      }
      const count = new Set(lines.map((l) => Math.round(l.top))).size;
      if (chip === one) {
        if (count !== 1) fails.push(`${id}: "Loamy" took ${count} lines`);
        continue;
      }
      const radius = parseFloat(getComputedStyle(chip).borderTopLeftRadius);
      /* Half the one-line height. WebKit lays `sm`'s 15.9996px line at 15,
         so the corner from `1lh` reads 0.5px rounder there only. */
      if (Math.abs(radius - oneLine / 2) > (engine() === "webkit" ? 0.5 : 0.05)) fails.push(`${id}: corner ${r2(radius)}, one line ${r2(oneLine)}`);
      const icon = chip.querySelector("[aria-hidden] > svg");
      if (icon && lines.length) {
        const ir = icon.getBoundingClientRect();
        const by = Math.abs((ir.top + ir.bottom) / 2 - (lines[0].top + lines[0].bottom) / 2);
        if (by > 1) fails.push(`${id}: icon ${r2(by)}px off the first line`);
      }
      out[`${id} ${chip.dataset.chip!.slice(0, 10)}`] = { width: r2(r.width), lines: count, height: r2(r.height), corner: r2(radius) };
    }
  }
  return { fails, out };
}

async function at320(real: RealInput) {
  await real.page.viewport(320, 900);
  await waitFor(() => expect(window.innerWidth).toBe(320));
  await real.commands.realHover('[data-check="away"]');
  await frame();
  await frame();
}

export const ALongLabelWrapsInItsColumn: Story = {
  render: () => <Sheet />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    try {
      await at320(real);
      const box = document.querySelector("[data-column]")!.getBoundingClientRect().width;
      await expect(r2(box)).toBe(238);
      /* The labels are as long as the ones that ran past: on one line they'd
         be over 238px. The twin shows them on one line. */
      const twinWidths = [...document.querySelectorAll<HTMLElement>('[data-column="md twin"] [data-chip]')].map((el) => r2(el.getBoundingClientRect().width));
      console.info(`CHIP TOGGLE TWIN WIDTHS ${engine()} ${JSON.stringify(twinWidths)}`);
      await expect(twinWidths.filter((w) => w > 238).length).toBeGreaterThanOrEqual(2);
      const { fails, out } = readWrap(false);
      console.info(`CHIP TOGGLE WRAP 320 ${engine()} ${JSON.stringify(out)}`);
      await expect(fails).toEqual([]);
      /* The twin: on main the same rows run past. */
      await expect(readWrap(true).fails.length).toBeGreaterThan(0);
    } finally {
      await restore(real);
    }
  },
};

export const ItWrapsAtTwiceTheBrowsersText: Story = {
  render: () => <Sheet />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    try {
      await at320(real);
      if (!(await real.commands.realTextSize(200))) {
        await expect(engine()).toBe("webkit");
        return;
      }
      await waitFor(() => expect(parseFloat(getComputedStyle(document.documentElement).fontSize)).toBe(32));
      await frame();
      await frame();
      const box = document.querySelector("[data-column]")!.getBoundingClientRect().width;
      const { fails, out } = readWrap(false);
      console.info(`CHIP TOGGLE WRAP 320 at 200% ${r2(box)}px ${JSON.stringify(out)}`);
      await expect(r2(box)).toBe(158);
      await expect(fails).toEqual([]);
      await expect(readWrap(true).fails.length).toBeGreaterThan(0);
    } finally {
      await real.commands.realTextSize(100);
      await restore(real);
    }
  },
};

export const AWrappedChipStillToggles: Story = {
  render: () => <Sheet />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    try {
      await at320(real);
      const chip = document.querySelector<HTMLElement>(`[data-column="md"] [data-chip="${LABELS[3]}"]`)!;
      await expect(lineRects(chip).length).toBeGreaterThan(1);
      await expect(await real.commands.realAriaName(`[data-column="md"] [data-chip="${LABELS[3]}"]`)).toEqual({ role: "button", name: LABELS[3] });
      await expect(chip.getAttribute("aria-pressed")).toBe("false");
      chip.setAttribute("data-check", "wrapped");
      /* Pressed on its second line, so the whole wrapped chip is the button. */
      await real.commands.realClick('[data-check="wrapped"]', { fy: 0.8 });
      await waitFor(() => expect(chip.getAttribute("aria-pressed")).toBe("true"));
    } finally {
      await restore(real);
    }
  },
};

/* ── A row that scrolls still scrolls ─────────────────────────────────── */

/* A row that scrolls sideways keeps each chip on one line, as wide as it
   was, and scrolls: a chip shrinks only below a one-line width that's wider
   than its container (`min-width: fit-content`). Without it, wrapping let
   every chip in the row shrink and break its label instead. Toggles and
   actions both, beside the 5.34.0 toggle. */
const SHORT = ["Clay", "Sandy loam", "Loamy", "Chalky", "Peaty", "Silty clay"];

export const ARowThatScrollsStillScrolls: Story = {
  render: () => (
    <div style={{ width: 280, display: "grid", gap: 16, padding: 16 }}>
      <Still />
      {(["toggle", "action", "twin"] as const).map((kind) => (
        <div key={kind} data-scroll={kind} style={{ display: "flex", gap: 8, overflowX: "auto", paddingBlock: 8 }}>
          {SHORT.map((label) =>
            kind === "twin" ? (
              <Chip534 key={label} onSelectedChange={noop} data-chip={label}>{label}</Chip534>
            ) : kind === "toggle" ? (
              <Chip key={label} onSelectedChange={noop} data-chip={label}>{label}</Chip>
            ) : (
              <Chip key={label} onClick={noop} data-chip={label}>{label}</Chip>
            ),
          )}
        </div>
      ))}
    </div>
  ),
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    await frame();
    const read = (kind: string) => {
      const row = document.querySelector<HTMLElement>(`[data-scroll="${kind}"]`)!;
      return {
        widths: [...row.querySelectorAll("[data-chip]")].map((el) => r2(el.getBoundingClientRect().width)),
        lines: [...row.querySelectorAll("[data-chip]")].map((el) => new Set(lineRects(el).map((l) => Math.round(l.top))).size),
        scrolls: row.scrollWidth > row.clientWidth,
      };
    };
    const twin = read("twin");
    for (const kind of ["toggle", "action"]) {
      const now = read(kind);
      await expect(now.lines, kind).toEqual(SHORT.map(() => 1));
      await expect(now.scrolls, kind).toBe(true);
      await expect(apart(now.widths, twin.widths), `${kind} ${JSON.stringify(now.widths)} vs ${JSON.stringify(twin.widths)}`).toBeLessThanOrEqual(0.05);
    }
  },
};
