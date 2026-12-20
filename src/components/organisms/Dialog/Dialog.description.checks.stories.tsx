import { useEffect, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { composeStories } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import { Dialog, type DialogProps } from "./Dialog";
import * as stories from "./Dialog.stories";
import { realInputOrSkip, type RealInput } from "../../../test/real-input";
import { STILL, apart, at, boxes, engine, frame, r2, restore, twin } from "../../../test/reflow";

/**
 * A Dialog's description in a cramped header: at 320px with the browser's own
 * text size at 200%, it shared a column with the title beside the close
 * button, about 86px wide at `md`, so most of its words split across lines.
 * A header under 12rem wide now gives it the whole row, under the title and
 * the close button.
 *
 * - **No word splits at 200%** (Chromium, the only engine whose text size a
 *   check can set): every Dialog story that shows a description, and a few
 *   dialogs of this file's own, at 320px and 375px, left to right and right
 *   to left. A word splits only if it is wider than the whole row. The twin,
 *   5.34.1's layout (the header no query container), splits words there.
 * - **Nothing moves at 100%** (Chromium and WebKit): every Dialog story at
 *   320px and 1,280px, and this file's own dialogs, `full` among them,
 *   every element and every line of words in the portal
 *   to 0.05px against the twin.
 *
 * Checks, not documentation: hidden from the sidebar and the docs page.
 */
const meta = {
  title: "Organisms/Dialog/Description checks",
  tags: ["!dev", "!autodocs", "real-input"],
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/* 5.34.1: the header row no query container, so the description keeps its
   column at any width. */
const V5341 = '[role="dialog"] .rst\\:\\@container{container-type:normal}';

type Case = { key: string } & Pick<DialogProps, "title" | "description" | "size" | "status">;
const CASES: Case[] = [
  { key: "md", title: "Rename item", description: "Choose a different name for this document before sharing it." },
  { key: "xs", title: "Leave the group", description: "Members keep everything you posted.", size: "xs" },
  { key: "lg", title: "Delete the season", description: "Standings, brackets and messages go with it.", size: "lg", status: "destructive" },
  { key: "full", title: "Import players", description: "Paste a spreadsheet column of names.", size: "full" },
];

const header = () => document.querySelector('[role="dialog"] .rst\\:justify-between') as HTMLElement | null;
const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize);

/* Headless UI's entrance over: the panel in place. */
async function opened() {
  await waitFor(() => expect(document.querySelector('[role="dialog"]')).not.toBeNull());
  await waitFor(() => expect(document.querySelector('[role="dialog"] [data-enter], [role="dialog"] [data-transition], [role="dialog"][data-transition]')).toBeNull());
}
async function closed() {
  await waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull());
}

let canvas: CanvasRenderingContext2D | null = null;
/* A word's width set on one line in its paragraph's font. */
const natural = (p: Element, word: string) => {
  canvas ??= document.createElement("canvas").getContext("2d")!;
  const s = getComputedStyle(p);
  canvas.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
  canvas.letterSpacing = s.letterSpacing === "normal" ? "0px" : s.letterSpacing;
  return canvas.measureText(word).width;
};

/* Each word of the description that its lines split, read from its text
   nodes' rects: a word whose letters sit on more than one line. Fair only
   when the word is wider than the whole header row. */
function splits() {
  const p = header()?.querySelector("p");
  if (!p) return null;
  const width = header()!.getBoundingClientRect().width;
  const out: { word: string; fair: boolean }[] = [];
  const walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  while (walk.nextNode()) {
    const node = walk.currentNode as Text;
    for (const m of node.data.matchAll(/\S+/g)) {
      range.setStart(node, m.index);
      range.setEnd(node, m.index + m[0].length);
      const tops = new Set([...range.getClientRects()].filter((r) => r.width).map((r) => Math.round(r.top)));
      if (tops.size > 1) out.push({ word: m[0], fair: natural(p, m[0]) > width + 0.5 });
    }
  }
  return { width: r2(width / rem()), out };
}

const composed = Object.entries(composeStories(stories));
let mount: (what: string | null) => void = () => {};
function Mounted() {
  const [what, setWhat] = useState<string | null>(null);
  useEffect(() => {
    mount = setWhat;
  }, []);
  const Found = composed.find(([n]) => n === what)?.[1];
  const c = CASES.find((k) => `case ${k.key}` === what);
  return (
    <div data-reflow="" style={{ padding: "1rem" }}>
      <style>{STILL}</style>
      {Found ? <Found key={what} /> : null}
      {c ? (
        <Dialog isOpen onClose={() => mount(null)} title={c.title} description={c.description} size={c.size} status={c.status}>
          <p>Body</p>
        </Dialog>
      ) : null}
    </div>
  );
}

/* Mounts a story, or one of the cases, and opens its dialog: by the story's
   own button, unless it opens on its first render. One opens Roster's dialog
   inside another dialog. False if no dialog opened. */
async function show(what: string) {
  const opener = (text: string) => [...document.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent?.trim().startsWith(text));
  const settle = () => new Promise((r) => setTimeout(r, 50));
  mount(what);
  await settle();
  if (!document.querySelector('[role="dialog"]')) (opener("Open") ?? document.querySelector<HTMLButtonElement>("[data-reflow] button"))?.click();
  await settle();
  opener("Open inner")?.click();
  try {
    await opened();
    return true;
  } catch {
    mount(null);
    return false;
  }
}
async function hide() {
  mount(null);
  await closed();
}

async function twiceTheText(real: RealInput) {
  if (!(await real.commands.realTextSize(200))) return false;
  await waitFor(() => expect(rem()).toBe(32));
  await frame();
  await frame();
  return true;
}

export const NoWordSplitsAtTwiceTheBrowsersText: Story = {
  render: () => <Mounted />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    const was = twin(V5341);
    const unfair: string[] = [];
    const before: string[] = [];
    const read: string[] = [];
    const unopened: string[] = [];
    try {
      await at(real, 320, 100);
      if (!(await twiceTheText(real))) {
        await expect(engine()).toBe("webkit");
        console.info("DIALOG DESCRIPTION 200% skipped: no text size to set in WebKit");
        return;
      }
      for (const what of [...composed.map(([n]) => n), ...CASES.map((c) => `case ${c.key}`)]) {
        if (!(await show(what))) {
          unopened.push(what);
          continue;
        }
        for (const [width, dir] of [[320, "ltr"], [375, "ltr"], [320, "rtl"]] as const) {
          await at(real, width, 100, dir);
          // `at` leaves the browser's text size alone: still twice.
          await expect(rem()).toBe(32);
          const now = splits();
          if (!now) break;
          read.push(`${width} ${dir} ${what} ${now.width}rem`);
          for (const s of now.out) if (!s.fair) unfair.push(`${width} ${dir} ${what}: "${s.word}" in ${now.width}rem`);
          if (width === 320 && dir === "ltr") {
            await was.on();
            const then = splits()!;
            before.push(...then.out.filter((s) => !s.fair).map((s) => `${what}: "${s.word}" in ${then.width}rem`));
            await was.off();
          }
        }
        await hide();
      }
    } finally {
      mount(null);
      was.remove();
      await real.commands.realTextSize(100);
      await restore(real);
    }
    const log = `read: ${read.join("; ")}; split now: ${unfair.join("; ") || "none"}; split in 5.34.1 at 320px: ${before.length}, ${before.join("; ")}; unopened: ${unopened.join(", ") || "none"}`;
    console.info(`DIALOG DESCRIPTION 200% ${log}`);
    await expect(unopened, log).toEqual([]);
    // Every case and every story with a description was read, at all three.
    await expect(read.filter((r) => r.includes(" case ")).length, log).toBe(CASES.length * 3);
    await expect(read.length, log).toBeGreaterThanOrEqual((CASES.length + 8) * 3);
    await expect(unfair, log).toEqual([]);
    // The twin: 5.34.1's column splits words in every case and most stories.
    await expect(before.length, log).toBeGreaterThan(CASES.length + 8);
    for (const c of CASES) await expect(before.some((b) => b.startsWith(`case ${c.key}:`)), log).toBe(true);
  },
};

/* Every story at 100%, as it is and as 5.34.1 draws it. Also logs the
   narrowest header, the room the 12rem threshold leaves. */
async function unchanged(names: string[]) {
  const real = realInputOrSkip();
  if (!real) return;
  const was = twin(V5341);
  const moved: string[] = [];
  const read: string[] = [];
  const unopened: string[] = [];
  let narrowest = Infinity;
  try {
    for (const name of names) {
      if (!(await show(name))) {
        unopened.push(name);
        continue;
      }
      for (const width of [320, 1280]) {
        await at(real, width, 100);
        const h = header();
        if (h) narrowest = Math.min(narrowest, h.getBoundingClientRect().width / rem());
        const now = boxes(document.querySelector("#headlessui-portal-root")!);
        await was.on();
        const then = boxes(document.querySelector("#headlessui-portal-root")!);
        await was.off();
        const off = apart(now, then);
        read.push(`${width} ${name}`);
        if (off > 0.05) moved.push(`${width} ${name}: ${off}px`);
      }
      await hide();
    }
  } finally {
    mount(null);
    was.remove();
    await restore(real);
  }
  const log = `${engine()} ${read.length} readings of ${names.length} stories; narrowest header at 100%: ${r2(narrowest)}rem; moved: ${moved.join("; ") || "none"}; unopened: ${unopened.join(", ") || "none"}`;
  console.info(`DIALOG DESCRIPTION UNCHANGED ${log}`);
  await expect(unopened, log).toEqual([]);
  await expect(read.length, log).toBe(names.length * 2);
  await expect(moved, log).toEqual([]);
  // The threshold is below any header at 100%, with room to spare.
  await expect(narrowest, log).toBeGreaterThan(12.5);
}

/* Two halves, so neither runs near a test's time limit. */
const half = Math.ceil(composed.length / 2);

export const NothingMovesAtTheUsualTextFirstHalf: Story = {
  render: () => <Mounted />,
  play: () => unchanged(composed.slice(0, half).map(([n]) => n)),
};

export const NothingMovesAtTheUsualTextSecondHalf: Story = {
  render: () => <Mounted />,
  play: () => unchanged([...composed.slice(half).map(([n]) => n), ...CASES.map((c) => `case ${c.key}`)]),
};
