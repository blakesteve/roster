import { useEffect, useState, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import { Sheet } from "./Sheet";
import { Button } from "../../atoms/Button/Button";
import { realInputOrSkip } from "../../../test/real-input";
import { STILL, apart, at, engine, past, r2, restore, twin } from "../../../test/reflow";

/**
 * Sheet's header at 320px and 200% text: the close button stays at the end
 * of the title's line and on the screen, whatever the header's `actions`, and
 * nothing in the header runs past the panel.
 * Measured as rendered in Chromium and WebKit, each sheet read as it is and
 * with `main`'s header put back (the twin: the title's column and the actions
 * straight in the row, with no row of their own to wrap in, the actions on
 * one line, and the title's column a basis of 0 with no `break-word`).
 *
 * - **The close button stays on the screen:** a title of ordinary words with
 *   "Save changes", with two actions, with one short one, a long word with
 *   one, a description with one, and a long word with none, at 320px, 100%
 *   and 200%, 375px at 200%, and right to left. The close button is inside
 *   the viewport and its row, and nothing runs past the panel or its
 *   column: the actions drop under a title whose longest word can't sit
 *   beside them, a long word breaks inside the title, and two actions too
 *   wide for a line take two.
 *   The twin: with `main`'s header, "Save changes" at 320px and 200% takes
 *   the title's room and pushes the close button off the screen.
 * - **What fits is unchanged:** each sheet at 320 to 1,280px, 100% and 200%,
 *   wherever `main`'s close button stays in its row, nothing of `main`'s runs
 *   past the panel, and its title's words stay in their column rather than
 *   running out over the actions: every element in the
 *   panel and every line of words, to 0.05px, the new row aside.
 *
 * Checks, not documentation: hidden from the sidebar and the docs page.
 */
const meta = {
  title: "Organisms/Sheet/Reflow checks",
  tags: ["!dev", "!autodocs", "real-input"],
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const WORD = "Pneumonoultramicroscopicsilicovolcanoconiosis";
const save = (
  <Button size="sm" onClick={() => {}}>
    Save changes
  </Button>
);
type Case = { key: string; title: string; description?: string; actions?: ReactNode };
const CASES: Case[] = [
  { key: "save", title: "Write the rewrite yourself", actions: save },
  {
    key: "two",
    title: "Edit the game",
    actions: (
      <>
        <Button size="sm" variant="ghost" onClick={() => {}}>
          Undo
        </Button>
        {save}
      </>
    ),
  },
  {
    key: "short",
    title: "Write the rewrite yourself",
    actions: (
      <Button size="sm" onClick={() => {}}>
        Save
      </Button>
    ),
  },
  { key: "word", title: `Edit ${WORD}`, actions: save },
  { key: "described", title: "Rename item", description: "It's saved as you write it, and no automatic rewrite replaces it.", actions: save },
  { key: "none", title: `Edit ${WORD}` },
];

/* The new row: the title's column and the actions, wrapping. */
const ROW = "[data-testid=sheet-drag-zone] .rst\\:flex-wrap.rst\\:flex-1";
/* `main`'s header: that row's children straight in the header row again,
   the actions on one line 44px tall, and the title's column with no
   `wrap-anywhere`. */
const MAIN_HEADER = `${ROW}{display:contents}${ROW} > .rst\\:flex-wrap.rst\\:min-h-11{flex-wrap:nowrap;max-width:none;height:2.75rem}[data-testid=sheet-drag-zone] .rst\\:wrap-break-word{overflow-wrap:normal;flex-basis:0%}`;

let show: (key: string | null) => void = () => {};
function Cases() {
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    show = setOpen;
  }, []);
  return (
    <>
      <style>{STILL}</style>
      {CASES.map((c) => (
        <Sheet key={c.key} isOpen={open === c.key} onClose={() => setOpen(null)} title={c.title} description={c.description} actions={c.actions}>
          <p>Body</p>
        </Sheet>
      ))}
    </>
  );
}

const panel = () => document.querySelector('[data-testid="sheet-panel"]')!;
const close = () => panel().querySelector('button[aria-label="Close"]')!;
const headerRow = () => close().parentElement!;
async function opened() {
  await waitFor(() => expect(document.querySelector('[data-testid="sheet-panel"]')).not.toBeNull());
  await waitFor(() => expect(panel().matches("[data-enter], [data-transition]")).toBe(false));
}
async function closed() {
  await waitFor(() => expect(document.querySelector('[data-testid="sheet-panel"]')).toBeNull());
}

/* How far the close button's box is off the screen, and past its row, on
   either side: 0 when it's where it belongs. */
const offScreen = () => {
  const c = close().getBoundingClientRect();
  return r2(Math.max(0, c.right - window.innerWidth, -c.left));
};
const pastRow = () => {
  const c = close().getBoundingClientRect();
  const r = headerRow().getBoundingClientRect();
  return r2(Math.max(0, c.right - r.right, r.left - c.left));
};

export const TheCloseButtonStaysOnTheScreen: Story = {
  render: () => <Cases />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    const was = twin(MAIN_HEADER);
    const now: string[] = [];
    const before: string[] = [];
    let read = 0;
    try {
      for (const c of CASES) {
        show(c.key);
        await opened();
        for (const [width, percent, dir] of [[320, 100, "ltr"], [320, 200, "ltr"], [375, 200, "ltr"], [320, 200, "rtl"]] as const) {
          await at(real, width, percent, dir);
          read += 1;
          const p = past(panel());
          const col = past(panel().querySelector("h2")!.parentElement!);
          const off = offScreen();
          const row = pastRow();
          if (p.by > 0.05 || col.by > 0.05 || off > 0.05 || row > 0.05) now.push(`${c.key} ${width} ${percent}% ${dir}: close ${off}px off the screen, ${row}px past its row; ${p.by}px past the panel, ${p.what}; ${col.by}px past the title's column`);
          if (c.key === "save" && width === 320 && percent === 200 && dir === "ltr") {
            await was.on();
            before.push(`main: close ${offScreen()}px off the screen, ${pastRow()}px past its row`);
            await was.off();
          }
        }
        show(null);
        await closed();
      }
    } finally {
      show(null);
      was.remove();
      await restore(real);
    }
    const log = `${engine()} ${read} read; now: ${now.join("; ") || "none"}; ${before.join(", ")}`;
    console.info(`SHEET HEADER ${log}`);
    await expect(read, log).toBe(CASES.length * 4);
    await expect(now, log).toEqual([]);
    /* The twin: main's header puts the close button off the screen. */
    await expect(before.length, log).toBe(1);
    await expect(Number(before[0].match(/close (-?[\d.]+)px off/)![1]) > 0, log).toBe(true);
  },
};

/* Every element in the panel and every line of words, against the panel's
   corner, the new row left out: as `main`'s header draws it, it has no box. */
const readPanel = () => {
  const root = panel();
  const o = root.getBoundingClientRect();
  const rel = (r: DOMRect) => [r.left - o.left, r.right - o.left, r.top - o.top, r.bottom - o.top].map(r2);
  const elements = [root, ...root.querySelectorAll("*")].filter((el) => !el.matches(ROW)).map((el) => [...el.getClientRects()].map(rel));
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const words: number[][][] = [];
  while (walker.nextNode()) {
    const range = document.createRange();
    range.selectNodeContents(walker.currentNode);
    words.push([...range.getClientRects()].filter((r) => r.width).map(rel));
  }
  return { elements, words };
};

export const WhatFitsIsUnchanged: Story = {
  render: () => <Cases />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    const was = twin(MAIN_HEADER);
    const moved: string[] = [];
    const read: string[] = [];
    try {
      for (const c of CASES) {
        show(c.key);
        await opened();
        for (const width of [320, 375, 768, 1280]) {
          for (const percent of [100, 200]) {
            await at(real, width, percent);
            await was.on();
            const column = panel().querySelector("h2")!.parentElement!;
            const fits = pastRow() <= 0.05 && offScreen() <= 0.05 && past(panel()).by <= 0.05 && past(column).by <= 0.05;
            const before = fits ? readPanel() : null;
            await was.off();
            if (!before) continue;
            read.push(`${c.key} ${width} ${percent}%`);
            const off = apart(readPanel(), before);
            if (off > 0.05) moved.push(`${c.key} ${width} ${percent}%: ${off}px`);
          }
        }
        show(null);
        await closed();
      }
    } finally {
      show(null);
      was.remove();
      await restore(real);
    }
    const log = `${engine()} ${read.length} of ${CASES.length * 8} readings fit in main's; not read: ${CASES.flatMap((c) => [320, 375, 768, 1280].flatMap((w) => [100, 200].map((p) => `${c.key} ${w} ${p}%`))).filter((k) => !read.includes(k)).join(", ")}; moved: ${moved.join("; ") || "none"}`;
    console.info(`SHEET UNCHANGED ${log}`);
    /* Every sheet fits at 1,280px and 100% in main's, so each is read, but
       the long word beside an action, which runs out of main's column even
       there. */
    await expect(read.filter((r) => r.endsWith(" 1280 100%")), log).toEqual(CASES.filter((c) => c.key !== "word").map((c) => `${c.key} 1280 100%`));
    await expect(moved, log).toEqual([]);
  },
};
