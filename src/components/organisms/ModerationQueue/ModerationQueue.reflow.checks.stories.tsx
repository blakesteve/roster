import type { Meta, StoryObj } from "@storybook/react-vite";
import { composeStories } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import { Badge } from "../../atoms/Badge/Badge";
import { ModerationQueue } from "./ModerationQueue";
import * as stories from "./ModerationQueue.stories";
import { realInputOrSkip } from "../../../test/real-input";
import { ALL_MAIN, MAIN, STILL, apart, at, boxes, engine, past, restore, twin } from "../../../test/reflow";

/**
 * ModerationQueue's meta row at 320px and 200% text: a Badge too long for the
 * card ends in an ellipsis inside it, and nothing in the row runs past the
 * card's column. Measured as rendered in Chromium and WebKit, each queue read
 * as it is and with `main`'s classes put back (the twin: the meta row with no
 * `min-w-0`).
 *
 * - **Nothing is pushed:** an item's heading and its meta (four Badges, one
 *   too long for the card, and a date) inside the card's column, in a page
 *   padded 1rem a side, at 320px, 100% and 200%, 375px at 200%, and right to
 *   left; and the long Badge ends in an ellipsis. The twin: with `main`'s
 *   classes the long Badge sets the row's width and runs past.
 * - **What fits is unchanged:** every item in every ModerationQueue story and
 *   in this queue, at 320 to 1,280px, 100% and 200%, wherever everything in
 *   `main`'s card fits in its column: every element and every line of words
 *   to 0.05px. `main`'s classes go back on all four components at once, since
 *   a queue draws previews too.
 *
 * Checks, not documentation: hidden from the sidebar and the docs page. Story
 * styling is inline, so none of it ships in roster.css.
 */
const meta = {
  title: "Organisms/ModerationQueue/Reflow checks",
  tags: ["!dev", "!autodocs", "real-input"],
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

type Item = { id: string; title: string };
const ITEMS: Item[] = [
  { id: "a", title: "Summer at the lake" },
  { id: "b", title: "The rope swing" },
];

function Queue() {
  return (
    <div style={{ padding: "0 1rem" }} data-reflow="">
      <style>{STILL}</style>
      <ModerationQueue<Item>
        label="Submissions"
        items={ITEMS}
        getKey={(i) => i.id}
        itemLabel={(i) => i.title}
        renderMeta={(i) => (
          <>
            <Badge variant="primary">story</Badge>
            <Badge variant="neutral">public</Badge>
            <Badge variant="amber">Behind a quote</Badge>
            {i.id === "a" ? <Badge variant="teal">the lake house · new tag</Badge> : null}
            <span>12/5/2026, 3:45:12 PM</span>
          </>
        )}
        renderContent={() => <p style={{ margin: 0 }}>A day out on the water.</p>}
        actions={[{ id: "keep", label: "Keep", done: "Kept", run: async () => {} }]}
      />
    </div>
  );
}

/* An item's card, and the row holding its heading and meta. */
const card = (key: string) => document.querySelector(`[data-queue-item="${key}"] > div`)!;
const header = (key: string) => card(key).firstElementChild!.firstElementChild!;
/* The long Badge's words: cut with an ellipsis where they don't fit. */
const ellipsis = () => {
  const words = [...card("a").querySelectorAll("span")].find((s) => s.textContent === "the lake house · new tag" && !s.children.length)!;
  return getComputedStyle(words).textOverflow === "ellipsis" && words.scrollWidth > words.clientWidth;
};

export const NothingIsPushed: Story = {
  render: () => <Queue />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    const was = twin(MAIN.moderationQueue);
    const now: string[] = [];
    let cut = false;
    let before = { by: 0, what: "" };
    let read = 0;
    try {
      await waitFor(() => expect(document.querySelector("[data-queue-item]")).not.toBeNull());
      for (const [width, percent, dir] of [[320, 100, "ltr"], [320, 200, "ltr"], [375, 200, "ltr"], [320, 200, "rtl"]] as const) {
        await at(real, width, percent, dir);
        for (const key of ["a", "b"]) {
          read += 1;
          const p = past(card(key), header(key), true);
          if (p.by > 0.05) now.push(`${width} ${percent}% ${dir} ${key}: ${p.by}px, ${p.what}`);
        }
        if (width === 320 && percent === 200 && dir === "ltr") {
          cut = ellipsis();
          await was.on();
          before = past(card("a"), header("a"), true);
          await was.off();
        }
      }
    } finally {
      was.remove();
      await restore(real);
    }
    console.info(`MODERATION QUEUE PAST ${engine()} ${read} read; the long Badge cut: ${cut}; main's at 320 and 200%: ${before.by}px, ${before.what}`);
    await expect(read).toBe(4 * 2);
    await expect(now).toEqual([]);
    await expect(cut).toBe(true);
    // The twin: main's row is as wide as the long Badge, past the card's column.
    await expect(before.by).toBeGreaterThan(20);
  },
};

const composed = Object.entries(composeStories(stories));
export const WhatFitsIsUnchanged: Story = {
  render: () => (
    <div>
      {composed.map(([name, S]) => (
        <div key={name} data-story={name} style={{ padding: "1rem" }}>
          <S />
        </div>
      ))}
      <Queue />
    </div>
  ),
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    const was = twin(ALL_MAIN);
    const moved: string[] = [];
    let read = 0;
    let wide = 0;
    let items = 0;
    try {
      await waitFor(() => expect(document.querySelectorAll("[data-queue-item]").length).toBeGreaterThan(4));
      /* Every preview decoded or swapped for its fallback. */
      await waitFor(() => {
        for (const img of document.querySelectorAll("img")) expect(img.complete && img.naturalWidth > 0).toBe(true);
      }, { timeout: 5000 });
      for (const percent of [100, 200]) {
        for (const width of [320, 375, 768, 1280]) {
          await at(real, width, percent);
          const all = [...document.querySelectorAll("[data-queue-item]")];
          items = all.length;
          await was.on();
          const before = all.map((a) => (past(a.firstElementChild!, a.firstElementChild!, true).by <= 0.05 ? boxes(a) : null));
          await was.off();
          all.forEach((a, i) => {
            if (!before[i]) return;
            read += 1;
            if (width === 1280 && percent === 100) wide += 1;
            const off = apart(boxes(a), before[i]);
            if (off > 0.05) moved.push(`${width} ${percent}% ${a.closest("[data-story]")?.getAttribute("data-story") ?? "queue"} ${a.getAttribute("data-queue-item")}: ${off}px`);
          });
        }
      }
    } finally {
      was.remove();
      await restore(real);
    }
    console.info(`MODERATION QUEUE UNCHANGED ${engine()} ${composed.length} stories, ${items} items; ${read} of ${items * 8} readings fit in main's, ${moved.length} moved: ${moved.join("; ")}`);
    await expect(wide).toBe(items);
    await expect(moved).toEqual([]);
  },
};
