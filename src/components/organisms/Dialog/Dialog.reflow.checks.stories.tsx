import { useEffect, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { composeStories } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import { Dialog, type DialogProps } from "./Dialog";
import * as stories from "./Dialog.stories";
import { realInputOrSkip } from "../../../test/real-input";
import { ALL_MAIN, MAIN, STILL, apart, at, boxes, engine, past, restore, twin } from "../../../test/reflow";

/**
 * Dialog at 320px and 200% text: a word longer than the panel is wide, in the
 * title or the description, breaks inside it, and the close button stays in
 * the panel. Measured as rendered in Chromium and WebKit, each dialog read as
 * it is and with `main`'s classes put back (the twin: the title's column with
 * no `min-w-0` and no `wrap-anywhere`).
 *
 * - **Nothing is pushed:** a long word in the title, in the description and
 *   in both, at `md` and `xs`, at 320px, 100% and 200%, 375px at 200%, and
 *   right to left: nothing past the panel, and the close button at the end of
 *   its row. The twin: with `main`'s classes the close button ends past
 *   the panel at 320px, at 100% and 200%.
 * - **Words that fit break where they did:** a title of ordinary words wraps
 *   at its spaces at 320px and 100% and at 768px and 200%, line for line as
 *   `main`'s does; a word longer than the title's column goes to a line of its
 *   own and breaks inside itself. (At 320px and 200%, an `md` dialog's title
 *   column is 86px, so most words at its 40px type are longer.)
 * - **What fits is unchanged:** every Dialog story, each opened by its own
 *   button, at 320 to 1,280px, 100% and 200%, wherever `main`'s fits in its
 *   panel: every element and every line of words in the portal to 0.05px.
 *
 * Checks, not documentation: hidden from the sidebar and the docs page.
 */
const meta = {
  title: "Organisms/Dialog/Reflow checks",
  tags: ["!dev", "!autodocs", "real-input"],
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const WORD = "Pneumonoultramicroscopicsilicovolcanoconiosis";
type Case = { key: string } & Pick<DialogProps, "title" | "description" | "size">;
const CASES: Case[] = [
  { key: "title", title: `Edit ${WORD}` },
  { key: "description", title: "Rename item", description: `Was ${WORD}.` },
  { key: "both", title: `Edit ${WORD}`, description: `Was ${WORD}.` },
  { key: "xs", title: `Edit ${WORD}`, size: "xs" },
  { key: "words", title: "Edit before approving the photos from the lake house", description: "Fix typos, trim, or file it as the right kind of post." },
];


/* 5.28.0's column, `MAIN.dialog`, with the header no query container too:
   5.28.0 had none, and in a header under 12rem the description's `-me-9`
   would otherwise reach the twin, taking 2.25rem off its longest word's
   least width. On CI's Linux fonts that word, not the title's, sets the
   column's least width at 320px and 200%, and the twin's close button came
   to rest on the screen's edge (0px off, from 0.11px). */
const V528 = `${MAIN.dialog}[role="dialog"] .rst\\:\\@container{container-type:normal}`;

/* The open dialog's panel: the box around its title and close button. */
const panel = () => document.querySelector('[role="dialog"] button[aria-label]')!.closest(".rst\\:rounded-2xl")!;
const close = () => document.querySelector('[role="dialog"] button[aria-label]')!;
/* How far the close button's own box, the 20px its 44px target overhangs on
   purpose, is pushed past the end of the header row it shares with the title:
   0 when the title's column leaves it room. */
const pushed = (row: Element) => {
  const end = row.lastElementChild!.getBoundingClientRect();
  const r = row.getBoundingClientRect();
  return Math.max(0, end.right - r.right, r.left - end.left);
};
const portal = () => document.querySelector("#headlessui-portal-root")!;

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
        <Dialog key={c.key} isOpen={open === c.key} onClose={() => setOpen(null)} title={c.title} description={c.description} size={c.size}>
          <p>Body</p>
        </Dialog>
      ))}
    </>
  );
}

/* Open, with Headless UI's entrance finished: the panel in place. */
async function opened() {
  await waitFor(() => expect(document.querySelector('[role="dialog"] h2')).not.toBeNull());
  await waitFor(() => expect(document.querySelector('[role="dialog"] [data-enter], [role="dialog"] [data-transition], [role="dialog"][data-transition]')).toBeNull());
}
async function closed() {
  await waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull());
}

export const NothingIsPushed: Story = {
  render: () => <Cases />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    const was = twin(V528);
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
          const row = pushed(close().closest(".rst\\:justify-between")!);
          if (p.by > 0.05 || row > 0.05) now.push(`${c.key} ${width} ${percent}% ${dir}: ${p.by}px past the panel, ${p.what}; close ${row}px past its row`);
          if (c.key === "title" && width === 320 && dir === "ltr") {
            await was.on();
            const b = panel().getBoundingClientRect();
            before.push(`${percent}%: close ${Math.round(close().getBoundingClientRect().right - b.right)}px past`);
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
    console.info(`DIALOG PAST ${engine()} ${read} read; main's "title" at 320px: ${before.join(", ")}`);
    await expect(read).toBe(CASES.length * 4);
    await expect(now).toEqual([]);
    // The twin: main's close button ends far past the panel, at either size.
    await expect(before.length).toBe(2);
    for (const b of before) await expect(Number(b.match(/close (-?\d+)px/)![1])).toBeGreaterThan(100);
  },
};

/* Where each line of the title starts: the six letters it begins with. */
const lineStarts = () => {
  const title = document.querySelector('[role="dialog"] h2')!;
  const node = title.firstChild as Text;
  const range = document.createRange();
  range.selectNodeContents(node);
  return [...range.getClientRects()].map((line) => {
    const caret = document.caretRangeFromPoint(line.left + 1, (line.top + line.bottom) / 2)!;
    return node.textContent!.slice(caret.startOffset, caret.startOffset + 6);
  });
};

export const WordsThatFitBreakWhereTheyDid: Story = {
  render: () => <Cases />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    const was = twin(V528);
    const got: Record<string, string[]> = {};
    try {
      show("words");
      await opened();
      for (const [width, percent] of [[320, 100], [768, 200]] as const) {
        await at(real, width, percent);
        got[`${width} ${percent}%`] = lineStarts();
        await was.on();
        got[`${width} ${percent}% main`] = lineStarts();
        await was.off();
      }
      show(null);
      await closed();
      show("title");
      await opened();
      await at(real, 320, 200);
      got.long = lineStarts();
      show(null);
      await closed();
    } finally {
      show(null);
      was.remove();
      await restore(real);
    }
    console.info(`DIALOG LINES ${engine()} ${JSON.stringify(got)}`);
    const words = CASES.find((c) => c.key === "words")!.title.split(" ");
    for (const size of ["320 100%", "768 200%"]) {
      // Ordinary words wrap at their spaces, where main's do.
      await expect(got[size]).toEqual(got[`${size} main`]);
      await expect(got[size].length).toBeGreaterThan(1);
      for (const start of got[size]) await expect(words.some((w) => `${w} `.startsWith(start.slice(0, w.length + 1)) || start.startsWith(w))).toBe(true);
    }
    // The long word goes to a line of its own and breaks inside itself.
    await expect(got.long.slice(0, 2)).toEqual(["Edit P", "Pneumo"]);
    await expect(got.long.length).toBeGreaterThan(3);
  },
};

const composed = Object.entries(composeStories(stories));
let mountStory: (name: string | null) => void = () => {};
function OneStory() {
  const [name, setName] = useState<string | null>(null);
  useEffect(() => {
    mountStory = setName;
  }, []);
  const Found = composed.find(([n]) => n === name)?.[1];
  return (
    <div data-reflow="" style={{ padding: "1rem" }}>
      <style>{STILL}</style>
      {Found ? <Found key={name} /> : null}
    </div>
  );
}

/* What the portal draws, as it is and as `main`'s classes draw it, wherever
   `main`'s fits: nothing past any panel, and no close button pushed past the
   end of its row. */
async function readBoth(was: ReturnType<typeof twin>) {
  await was.on();
  const panels = [...document.querySelectorAll('[role="dialog"]')].flatMap((d) => [...d.querySelectorAll(".rst\\:rounded-2xl")]);
  const rows = panels.flatMap((p) => [...p.querySelectorAll(".rst\\:justify-between")]);
  const fits = panels.every((p) => past(p).by <= 0.05) && rows.every((r) => pushed(r) <= 0.05);
  const before = fits ? boxes(portal()) : null;
  await was.off();
  return before ? apart(boxes(portal()), before) : null;
}

const SIZES = [[320, 100], [768, 100], [1280, 100], [320, 200], [768, 200], [1280, 200]] as const;

/* Each story mounted alone and opened by its own button, unless it opens on
   its first render. Some render into <body>, outside this frame, and one
   opens Roster's dialog inside another dialog. */
async function unchanged(names: string[]) {
  const real = realInputOrSkip();
  if (!real) return;
  const was = twin(ALL_MAIN);
  const moved: string[] = [];
  const read: string[] = [];
  const unopened: string[] = [];
  const opener = (text: string) => [...document.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent?.trim().startsWith(text));
  const settle = () => new Promise((r) => setTimeout(r, 50));
  try {
    for (const name of names) {
      mountStory(name);
      await settle();
      if (!document.querySelector('[role="dialog"]')) (opener("Open") ?? document.querySelector<HTMLButtonElement>("[data-reflow] button"))?.click();
      await settle();
      opener("Open inner")?.click();
      try {
        await opened();
      } catch {
        unopened.push(name);
        mountStory(null);
        continue;
      }
      for (const [width, percent] of SIZES) {
        await at(real, width, percent);
        const off = await readBoth(was);
        if (off === null) continue;
        read.push(`${width} ${percent}% ${name}`);
        if (off > 0.05) moved.push(`${width} ${percent}% ${name}: ${off}px`);
      }
      mountStory(null);
      await closed();
    }
  } finally {
    mountStory(null);
    was.remove();
    await restore(real);
  }
  console.info(`DIALOG UNCHANGED ${engine()} ${names.length} stories; ${read.length} of ${names.length * SIZES.length} readings fit in main's; not at 320px and 200%: ${names.filter((n) => !read.includes(`320 200% ${n}`)).join(", ")}; moved: ${moved.join("; ") || "none"}`);
  // Every story opens a dialog and is read at 1,280px and 100% at least.
  await expect(unopened).toEqual([]);
  await expect(read.filter((r) => r.startsWith("1280 100% ")).length).toBe(names.length);
  await expect(moved).toEqual([]);
}

/* Two halves, so neither runs near a test's time limit. */
const half = Math.ceil(composed.length / 2);

export const WhatFitsIsUnchangedFirstHalf: Story = {
  render: () => <OneStory />,
  play: () => unchanged(composed.slice(0, half).map(([n]) => n)),
};

export const WhatFitsIsUnchangedSecondHalf: Story = {
  render: () => <OneStory />,
  play: () => unchanged(composed.slice(half).map(([n]) => n)),
};

/**
 * A title of ordinary words keeps the close button on the screen at 320px and
 * 200% text, in Chromium and WebKit: the dialog an app's Edit panel opens,
 * with its long description, at `lg`. Each of the title's words is wider than
 * the title's column there, and through 5.28.0 the column couldn't shrink
 * below its longest word, so the row pushed the close button 8px off a 320px
 * screen, and the panel cut most of it off. 5.29.0 gave the column `min-w-0`
 * and `wrap-anywhere`; this pins the screen, not only the panel. The twin is
 * 5.28.0's column (`MAIN.dialog`): off the screen.
 */
export const AnOrdinaryTitleKeepsTheCloseButtonOnTheScreen: Story = {
  render: () => (
    <Dialog
      isOpen
      onClose={() => {}}
      size="lg"
      title="Write the rewrite yourself"
      description="This is what the game page shows in place of the original description. It's saved as you write it, and no automatic rewrite replaces it."
    >
      <style>{STILL}</style>
      <p>Body</p>
    </Dialog>
  ),
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    await opened();
    const was = twin(V528);
    const off = () => {
      const c = close().getBoundingClientRect();
      return Math.round(Math.max(0, c.right - window.innerWidth, -c.left) * 100) / 100;
    };
    const now: string[] = [];
    let before = 0;
    try {
      for (const [width, percent, dir] of [[320, 100, "ltr"], [320, 200, "ltr"], [375, 200, "ltr"], [320, 200, "rtl"]] as const) {
        await at(real, width, percent, dir);
        const o = off();
        const p = past(panel());
        if (o > 0.05 || p.by > 0.05) now.push(`${width} ${percent}% ${dir}: close ${o}px off the screen; ${p.by}px past the panel, ${p.what}`);
        if (width === 320 && percent === 200 && dir === "ltr") {
          await was.on();
          before = off();
          await was.off();
        }
      }
    } finally {
      was.remove();
      await restore(real);
    }
    const log = `${engine()} now: ${now.join("; ") || "none"}; 5.28.0's column at 320px and 200%: close ${before}px off the screen`;
    console.info(`DIALOG ON SCREEN ${log}`);
    await expect(now, log).toEqual([]);
    await expect(before > 0, log).toBe(true);
  },
};
