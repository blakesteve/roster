import type { Meta, StoryObj } from "@storybook/react-vite";
import { composeStories } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import { Badge } from "../../atoms/Badge/Badge";
import { ModerationQueue } from "./ModerationQueue";
import * as stories from "./ModerationQueue.stories";
import { realInputOrSkip } from "../../../test/real-input";
import { ALL_MAIN, MAIN, STILL, apart, at, boxes, engine, frame, past, r2, restore, twin } from "../../../test/reflow";

/**
 * ModerationQueue in a narrow card at large text: nothing runs past the card's
 * column. Measured as rendered in Chromium and WebKit, each queue read as it
 * is and with `main`'s classes put back (the twins).
 *
 * - **Nothing is pushed:** an item's heading and its meta (four Badges, one
 *   too long for the card, and a date) inside the card's column, in a page
 *   padded 1rem a side, at 320px, 100% and 200%, 375px at 200%, and right to
 *   left; and the long Badge ends in an ellipsis. The twin: with `main`'s
 *   classes (the meta row with no `min-w-0`) the long Badge sets the row's
 *   width and runs past.
 * - **The buttons stack in a narrow card:** an item with Approve and a
 *   Decline that asks a reason (two choices and a note), Decline open on the
 *   first item, at 320px and 375px at 200% text, 320px at 150%, and right to
 *   left. The step's and the bar's buttons are inside the column, each its
 *   full width and `lg`'s 2.75rem tall; everything in the step is inside the
 *   column too; and the step's frame is a rule above it: a 1px top border,
 *   1rem above the prompt, and no sides, corners or bottom. The twin (the
 *   column no query container): at 320px and 200% the buttons run past the
 *   card's column, and at 150% the step's Decline crosses its frame's edge.
 * - **It switches at 9.25rem:** with the column exactly 9.25rem, at 100% and
 *   200% text, the step keeps its frame, the buttons their own widths and
 *   `lg`'s 2rem a side, and Decline and Cancel fit inside the frame; 1px
 *   narrower, the narrow look.
 * - **What fits is unchanged:** every item in every ModerationQueue story and
 *   in these queues, an open step among them, at 320 to 1,280px, 100% and
 *   200%, wherever everything in `main`'s card fits in its column and the
 *   column is at least 9.25rem: every element and every line of words to
 *   0.05px. `main`'s classes go back on all four components at once, since a
 *   queue draws previews too.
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

/* The column's width, in rem, below which the step and the bar stack. */
const THRESHOLD = 9.25;
const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize);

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

/* Approve, and a Decline that asks a reason: two choices and a note. */
function Deciding() {
  return (
    <div style={{ padding: "0 1rem" }} data-deciding="">
      <style>{STILL}</style>
      <ModerationQueue<Item>
        label="Waiting"
        items={ITEMS}
        getKey={(i) => i.id}
        itemLabel={(i) => i.title}
        renderContent={() => <p style={{ margin: 0 }}>A day out on the water.</p>}
        actions={[
          { id: "approve", label: "Approve", done: "Approved", tone: "success", run: async () => {} },
          {
            id: "decline",
            label: "Decline",
            done: "Declined",
            tone: "danger",
            reason: {
              prompt: "Decline this? It won't be posted.",
              options: [
                { value: "twice", label: "Sent twice" },
                { value: "elsewhere", label: "Not from the lake" },
              ],
              note: "optional",
              noteLabel: "A note (optional)",
            },
            run: async () => {},
          },
        ]}
      />
    </div>
  );
}

/* An item's card, and the row holding its heading and meta. */
const card = (key: string) => document.querySelector(`[data-reflow] [data-queue-item="${key}"] > div`)!;
const header = (key: string) => card(key).firstElementChild!.firstElementChild!;
/* The long Badge's words: cut with an ellipsis where they don't fit. */
const ellipsis = () => {
  const words = [...card("a").querySelectorAll("span")].find((s) => s.textContent === "the lake house · new tag" && !s.children.length)!;
  return getComputedStyle(words).textOverflow === "ellipsis" && words.scrollWidth > words.clientWidth;
};

/* Decline opened on the deciding queue's first item; its step and the second item's bar. */
const deciding = () => document.querySelector<HTMLElement>("[data-deciding]")!;
const step = () => deciding().querySelector<HTMLElement>('[data-queue-item="a"] [data-queue-step]')!;
const bar = () => deciding().querySelector<HTMLElement>('[data-queue-item="b"] [role="group"]')!;
async function openDecline() {
  await waitFor(() => expect(deciding().querySelector('[data-queue-item="a"] [data-queue-action="decline"]')).not.toBeNull());
  deciding().querySelector<HTMLElement>('[data-queue-item="a"] [data-queue-action="decline"]')!.click();
  await waitFor(() => expect(step()).not.toBeNull());
}
const buttons = (el: Element) => [...el.querySelectorAll<HTMLElement>("button")];
/* The step's frame as drawn: borders, padding, corners, side by side. */
const frameOf = (el: Element) => {
  const s = getComputedStyle(el);
  return [
    s.borderTopWidth,
    s.borderInlineStartWidth,
    s.borderInlineEndWidth,
    s.borderBottomWidth,
    s.paddingTop,
    s.paddingInlineStart,
    s.paddingInlineEnd,
    s.paddingBottom,
    s.borderStartStartRadius,
    s.borderStartEndRadius,
  ].join(" ");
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

export const ButtonsStackInANarrowCard: Story = {
  render: () => <Deciding />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    const was = twin(MAIN.moderationQueueNarrow);
    const wrong: string[] = [];
    let read = 0;
    let base200 = 0;
    let base150 = 0;
    try {
      await openDecline();
      for (const [width, percent, dir] of [[320, 200, "ltr"], [375, 200, "ltr"], [320, 150, "ltr"], [320, 200, "rtl"]] as const) {
        await at(real, width, percent, dir);
        const r = rem();
        const where = `${width} ${percent}% ${dir}`;
        const column = step().parentElement!;
        const w = column.getBoundingClientRect().width;
        if (w / r >= THRESHOLD) wrong.push(`${where}: a ${r2(w / r)}rem column isn't below the threshold`);
        for (const b of [...buttons(step()), ...buttons(bar())]) {
          read += 1;
          const box = b.getBoundingClientRect();
          const p = past(column, b);
          if (p.by > 0.05) wrong.push(`${where} ${b.textContent}: ${p.by}px past the column`);
          if (Math.abs(box.width - w) > 0.05) wrong.push(`${where} ${b.textContent}: ${r2(box.width)}px wide in ${r2(w)}`);
          if (Math.abs(box.height - 2.75 * r) > 0.05) wrong.push(`${where} ${b.textContent}: ${r2(box.height)}px tall`);
        }
        /* The prompt, the choices and the note too. */
        const p = past(column, step());
        if (p.by > 0.05) wrong.push(`${where} step: ${p.by}px past the column, ${p.what}`);
        /* A rule above, 1rem over the prompt; no sides, corners or bottom. */
        const look = frameOf(step());
        if (look !== `1px 0px 0px 0px ${r}px 0px 0px 0px 0px 0px`) wrong.push(`${where} step drawn as ${look}`);
        if (width === 320 && dir === "ltr") {
          await was.on();
          if (percent === 200) base200 = Math.max(...[...buttons(step()), ...buttons(bar())].map((b) => past(column, b).by));
          else base150 = Math.max(...buttons(step()).map((b) => past(step(), b, true).by));
          await was.off();
        }
      }
    } finally {
      was.remove();
      await restore(real);
    }
    console.info(`MODERATION QUEUE NARROW ${engine()} ${read} buttons read; ${wrong.length} wrong: ${wrong.join("; ")}; main's at 320 and 200%: ${base200}px past the column; at 150%: ${base150}px past the step's frame`);
    await expect(read).toBe(4 * 4);
    await expect(wrong).toEqual([]);
    // The twins: main's buttons run past the card's column at 200%, and its
    // Decline crosses the step's frame at 150%.
    await expect(base200).toBeGreaterThan(20);
    await expect(base150).toBeGreaterThan(5);
  },
};

export const SwitchesAtTheThreshold: Story = {
  render: () => <Deciding />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    const seen: string[] = [];
    const wrong: string[] = [];
    try {
      await openDecline();
      for (const percent of [100, 200]) {
        await at(real, 1280, percent);
        const r = rem();
        const page = deciding();
        const column = step().parentElement!;
        /* The page's width that leaves the column `px` wide. */
        const columnAt = async (px: number) => {
          page.style.width = "";
          const around = page.getBoundingClientRect().width - column.getBoundingClientRect().width;
          page.style.width = `${px + around}px`;
          await frame();
          return column.getBoundingClientRect().width;
        };
        for (const [px, narrow] of [[THRESHOLD * r, false], [THRESHOLD * r - 1, true]] as const) {
          const w = await columnAt(px);
          const where = `${percent}% at ${r2(w)}px`;
          const all = [...buttons(step()), ...buttons(bar())];
          const pads = new Set(all.map((b) => getComputedStyle(b).paddingInlineStart));
          const full = all.filter((b) => Math.abs(b.getBoundingClientRect().width - w) <= 0.05).length;
          const look = frameOf(step());
          seen.push(`${where}: ${look}; padding ${[...pads].join(",")}; ${full} of ${all.length} full width`);
          if (narrow) {
            if (look !== `1px 0px 0px 0px ${r}px 0px 0px 0px 0px 0px`) wrong.push(`${where}: no rule, ${look}`);
            if (pads.size !== 1 || !pads.has(`${0.75 * r}px`) || full !== all.length) wrong.push(`${where}: buttons not stacked`);
          } else {
            if (look !== `1px 1px 1px 1px ${r}px ${r}px ${r}px ${r}px ${0.5 * r}px ${0.5 * r}px`) wrong.push(`${where}: no frame, ${look}`);
            if (pads.size !== 1 || !pads.has(`${2 * r}px`) || full !== 0) wrong.push(`${where}: buttons stacked`);
            /* The defaults still fit the frame here: Decline and Cancel inside it. */
            const p = Math.max(...buttons(step()).map((b) => past(step(), b, true).by));
            if (p > 0.05) wrong.push(`${where}: ${p}px past the frame`);
          }
        }
        page.style.width = "";
      }
    } finally {
      deciding().style.width = "";
      await restore(real);
    }
    console.info(`MODERATION QUEUE THRESHOLD ${engine()} ${seen.join("; ")}`);
    await expect(seen.length).toBe(4);
    await expect(wrong).toEqual([]);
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
      <Deciding />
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
    let below = 0;
    try {
      await waitFor(() => expect(document.querySelectorAll("[data-queue-item]").length).toBeGreaterThan(6));
      await openDecline();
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
          const fits = all.map((a) => past(a.firstElementChild!, a.firstElementChild!, true).by <= 0.05);
          const before = all.map((a, i) => (fits[i] ? boxes(a) : null));
          await was.off();
          all.forEach((a, i) => {
            if (!before[i]) return;
            /* Below the threshold the narrow look is the change. */
            if (a.querySelector(".rst\\:\\@container")!.getBoundingClientRect().width / rem() < THRESHOLD) {
              below += 1;
              return;
            }
            read += 1;
            if (width === 1280 && percent === 100) wide += 1;
            const off = apart(boxes(a), before[i]);
            const name = a.closest("[data-story]")?.getAttribute("data-story") ?? (a.closest("[data-deciding]") ? "deciding" : "queue");
            if (off > 0.05) moved.push(`${width} ${percent}% ${name} ${a.getAttribute("data-queue-item")}: ${off}px`);
          });
        }
      }
    } finally {
      was.remove();
      await restore(real);
    }
    console.info(`MODERATION QUEUE UNCHANGED ${engine()} ${composed.length} stories, ${items} items; ${read} of ${items * 8} readings fit in main's at or above ${THRESHOLD}rem, ${below} more fit below it; ${moved.length} moved: ${moved.join("; ")}`);
    await expect(wide).toBe(items);
    await expect(moved).toEqual([]);
  },
};
