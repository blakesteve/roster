import type { Meta, StoryObj } from "@storybook/react-vite";
import { composeStories } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { Disclosure } from "./Disclosure";
import * as stories from "./Disclosure.stories";
import { realInputOrSkip } from "../../../test/real-input";
import { MAIN, STILL, apart, at, boxes, engine, r2, restore, twin } from "../../../test/reflow";

/**
 * A Disclosure's title shrinks to its row: a long title that truncates inside
 * ends inside the button, before the chevron, and whatever sits at its end
 * shows. Measured as rendered in Chromium and WebKit.
 *
 * - **A long unbroken name with `truncate`,** and a record after it, at 320px
 *   and 200% text and at 375px and 100%: the title ends before the chevron,
 *   the record shows whole, and nothing scrolls sideways. The twin, `main`'s
 *   title span put back (`MAIN.disclosure`), runs under the chevron or past
 *   the button, and the page scrolls sideways at one size at least. Which
 *   of the two, where it scrolls, and by how much follow the fonts, so none
 *   is pinned.
 * - **Where the title fits nothing moves:** every Disclosure story, at 320 to
 *   1,280px and 100 and 200%, against the twin, every box and every line of
 *   words to 0.05px, wherever the twin's title ends before its chevron and
 *   the chevron sits in its place inside the button's padding, with no
 *   slack: a title over by a hundredth of a pixel is one the fix shrinks.
 *   Where main's doesn't fit at 100%, everything this branch's title shows
 *   (each box and line of words, cut where a box around it clips) ends
 *   before its chevron. A title the fix can't shrink, such as a name and a
 *   Badge in a row that doesn't wrap, runs under the chevron, and that
 *   fails here on any platform; Outline's row wraps for that reason.
 *
 * Checks, not documentation: hidden from the sidebar and the docs page. Story
 * styling is inline, so none of it ships in roster.css.
 */
const meta = {
  title: "Atoms/Disclosure/Reflow checks",
  tags: ["!dev", "!autodocs", "real-input"],
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const NAME = "Bartholomew-Featherstonehaugh-Worthington";
/* A title a caller writes: a name that truncates, and a record at its end. */
const Title = () => (
  <span data-title="" style={{ display: "flex", alignItems: "baseline", gap: "0.5rem" }}>
    <span data-name="" style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
      {NAME}
    </span>
    <span data-record="" style={{ flexShrink: 0 }}>
      10-3
    </span>
  </span>
);

function Long() {
  return (
    <div style={{ padding: "8px 16px" }}>
      <style>{STILL}</style>
      {(["white", "outline", "ghost"] as const).map((variant) => (
        <div key={variant} data-case={variant} style={{ marginBottom: 8 }}>
          <Disclosure variant={variant} title={<Title />}>
            Standings detail.
          </Disclosure>
        </div>
      ))}
    </div>
  );
}

type Box = { l: number; r: number };
const box = (el: Element): Box => {
  const r = el.getBoundingClientRect();
  return { l: r.left, r: r.right };
};
/* The title against its button, its chevron and the page, left to right. */
const reading = (c: Element) => {
  const button = c.querySelector("button")!;
  const chevron = button.lastElementChild!;
  const title = box(c.querySelector("[data-title]")!);
  const record = box(c.querySelector("[data-record]")!);
  const name = c.querySelector<HTMLElement>("[data-name]")!;
  return {
    /* Before a chevron that is itself inside the button: main's title pushed
       the chevron out ahead of it. */
    beforeChevron: r2(box(chevron).l - title.r) >= 0 && box(chevron).r <= box(button).r + 0.05,
    recordInButton: record.r <= box(button).r + 0.05 && record.r <= box(chevron).l + 0.05,
    truncated: name.scrollWidth > name.clientWidth,
  };
};
const sideways = () => r2(document.documentElement.scrollWidth - window.innerWidth);

export const ALongTitleShrinksToItsRow: Story = {
  render: () => <Long />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    const was = twin(MAIN.disclosure);
    const got: Record<string, unknown> = {};
    const before: Record<string, unknown> = {};
    try {
      for (const [width, percent] of [[320, 200], [375, 100]] as const) {
        await at(real, width, percent);
        for (const c of document.querySelectorAll("[data-case]")) {
          got[`${width} ${percent}% ${c.getAttribute("data-case")}`] = reading(c);
        }
        got[`${width} ${percent}% sideways`] = sideways();
        await was.on();
        for (const c of document.querySelectorAll("[data-case]")) {
          before[`${width} ${percent}% ${c.getAttribute("data-case")}`] = reading(c);
        }
        before[`${width} ${percent}% sideways`] = sideways();
        await was.off();
      }
    } finally {
      was.remove();
      await restore(real);
    }
    const log = `DISCLOSURE TITLE ${engine()} ${JSON.stringify(got)} main's: ${JSON.stringify(before)}`;
    console.info(log);
    for (const key of Object.keys(got)) {
      if (key.endsWith("sideways")) await expect(got[key], `${key}: ${log}`).toBe(0);
      else await expect(got[key], `${key}: ${log}`).toEqual({ beforeChevron: true, recordInButton: true, truncated: true });
    }
    // The twin: main fails each case, its title under the chevron or its
    // record past the button, and the page scrolls sideways at some size.
    // Which, and where, follows the fonts: on Linux main's record stays in
    // its button at 375px and 100%, and the page doesn't scroll there.
    const scrolls = Object.keys(before).filter((k) => k.endsWith("sideways") && (before[k] as number) > 0);
    await expect(scrolls.length, log).toBeGreaterThan(0);
    for (const key of Object.keys(before)) {
      if (!key.endsWith("sideways")) {
        const b = before[key] as { beforeChevron: boolean; recordInButton: boolean };
        await expect(b.beforeChevron && b.recordInButton, `${key}: ${log}`).toBe(false);
      }
    }
  },
};

const STORIES = composeStories(stories);

function AllStories() {
  return (
    <div style={{ padding: "8px 16px" }}>
      <style>{STILL}</style>
      {Object.entries(STORIES).map(([name, S]) => (
        <div key={name} data-story={name} style={{ marginBottom: 8 }}>
          <S />
        </div>
      ))}
    </div>
  );
}

/* How far a story's widest title runs past its chevron, or its chevron past
   its place inside the button's padding, in px; 0 or less where every title fits. No slack: layout
   lands on the same 1/64px grid, and a title over by even a hundredth is
   one the fix shrinks, which truncates whatever truncates inside it (a
   Badge's label). */
const over = (story: Element) =>
  Math.max(
    ...[...story.querySelectorAll("button[aria-expanded]")].map((b) => {
      const title = b.firstElementChild!;
      const chevron = chevronOf(b);
      const range = document.createRange();
      range.selectNodeContents(title);
      const right = Math.max(box(title).r, ...[...range.getClientRects()].map((r) => r.right));
      return Math.max(right - chevron.l, chevron.r - inner(b));
    }),
  );
/* Where a button's chevron sits, from layout rather than its drawn box: an
   open one is turned 180 degrees, and WebKit draws that box half a pixel
   wider. It follows the title's span, past its margin. */
const chevronOf = (b: Element) => {
  const cs = getComputedStyle(b.lastElementChild!);
  const l = box(b.firstElementChild!).r + parseFloat(cs.marginLeft);
  return { l, r: l + parseFloat(cs.width) };
};
/* A button's content edge on the right, inside its padding and border:
   where the chevron sits when nothing pushes it. */
const inner = (b: Element) => {
  const cs = getComputedStyle(b);
  return box(b).r - parseFloat(cs.paddingRight) - parseFloat(cs.borderRightWidth);
};
/* The right edge of what a title shows: every box and line of words in it,
   each cut at the nearest box around it that clips (a `truncate`), so a
   title that truncates is read where it's cut, and one that can't shrink
   (a Badge) is read where it ends, though its span is narrower. */
const shownRight = (title: Element) => {
  const clip = (from: Element | null) => {
    let r = Infinity;
    for (let a = from; a && a !== title.parentElement; a = a.parentElement) {
      if (getComputedStyle(a).overflowX !== "visible") r = Math.min(r, box(a).r);
    }
    return r;
  };
  let right = box(title).r;
  for (const el of title.querySelectorAll("*")) {
    if (el.getBoundingClientRect().width) right = Math.max(right, Math.min(box(el).r, clip(el.parentElement)));
  }
  const walk = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const range = document.createRange();
    range.selectNodeContents(walk.currentNode);
    const cut = clip(walk.currentNode.parentElement);
    for (const r of range.getClientRects()) if (r.width) right = Math.max(right, Math.min(r.right, cut));
  }
  return right;
};
/* What the fix holds to: everything the title shows ends before the
   chevron, and the chevron is inside the button. */
const contained = (story: Element) =>
  [...story.querySelectorAll("button[aria-expanded]")].every((b) => {
    const chevron = chevronOf(b);
    return shownRight(b.firstElementChild!) <= chevron.l + 0.05 && chevron.r <= inner(b) + 0.05;
  });

export const WhereTheTitleFitsNothingMoves: Story = {
  render: () => <AllStories />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    const was = twin(MAIN.disclosure);
    const moved: string[] = [];
    const read: string[] = [];
    const misfit: string[] = [];
    /* main's misfits at 100% that this branch doesn't contain either. */
    const unfixed: string[] = [];
    try {
      const sizes: [number, number][] = [320, 375, 414, 640, 768, 1280].map((w) => [w, 100]);
      sizes.push([320, 200], [375, 200], [640, 200], [1280, 200]);
      for (const [width, percent] of sizes) {
        await at(real, width, percent);
        const stories = [...document.querySelectorAll("[data-story]")];
        const now = stories.map((s) => boxes(s));
        const fixedNow = stories.map((s) => contained(s));
        await was.on();
        stories.forEach((s, i) => {
          const where = `${width} ${percent}% ${s.getAttribute("data-story")}`;
          const raw = over(s);
          const by = r2(raw);
          if (raw > 0) {
            misfit.push(`${where} (${raw}px)`);
            if (percent === 100 && !fixedNow[i]) unfixed.push(where);
            return;
          }
          read.push(where);
          const off = apart(now[i], boxes(s));
          if (off > 0.05) moved.push(`${where} (moved ${off}px; main's ${by}px over)`);
        });
        await was.off();
      }
    } finally {
      was.remove();
      await restore(real);
    }
    const log = `DISCLOSURE UNCHANGED ${engine()} ${read.length} read, ${moved.length} moved: ${moved.join(", ")}; main's titles that don't fit: ${misfit.join(", ")}; of those at 100%, not contained now: ${unfixed.join(", ")}`;
    console.info(log);
    // Wherever main's titles don't fit at 100% (on a Mac, Outline at 320px;
    // which, follows the fonts), this branch's title ends before its chevron
    // and the chevron stays inside the button.
    await expect(unfixed, log).toEqual([]);
    await expect(moved, log).toEqual([]);
  },
};
