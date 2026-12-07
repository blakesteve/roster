import type { Meta, StoryObj } from "@storybook/react-vite";
import { composeStories } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import { MediaPreview, type MediaPreviewProps } from "./MediaPreview";
import * as stories from "./MediaPreview.stories";
import { realInputOrSkip } from "../../../test/real-input";
import { ALL_MAIN, MAIN, STILL, apart, at, boxes, engine, past, r2, restore, twin } from "../../../test/reflow";

/**
 * MediaPreview at 320px and 200% text, where its 9rem frame is 288px: it
 * stays inside a narrower container, and `fit="natural"` draws a photo at its
 * own width, between the frame's width and the container's. Measured as
 * rendered in Chromium and WebKit, each preview read as it is and with
 * `main`'s classes put back (the twin: no `max-w-full`).
 *
 * - **Nothing is pushed:** a photo, wide and tall, at either fit, and the
 *   fallback with and without a link, in a page's column and in a card's
 *   (256 and 158px at 320px and 200%), at 320px, 100% and 200%, 375px at
 *   200%, and right to left. The twin: with `main`'s classes the frame runs
 *   past both columns.
 * - **`fit="natural"`:** at 100% a 3:2 photo is 167 by 112px, a tall one
 *   takes the frame's 144px, and a 4:1 one 442px; each is the box an app's
 *   `w-auto min-w-36` gives `main`'s, to 0.05px, in a row and in block flow,
 *   and the fallback is the frame's size in both. In a narrower column the
 *   photo takes the column's width, floor included.
 * - **What fits is unchanged:** every preview in every MediaPreview story and
 *   in these checks, at 320 to 1,280px, 100% and 200%, wherever `main`'s
 *   fits: every element and every line of words to 0.05px.
 *
 * Checks, not documentation: hidden from the sidebar and the docs page. Story
 * styling is inline, so none of it ships in roster.css.
 */
const meta = {
  title: "Molecules/MediaPreview/Reflow checks",
  tags: ["!dev", "!autodocs", "real-input"],
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const photo = (w: number, h: number) =>
  "data:image/svg+xml," +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#8a9a7b"/><circle cx="${w / 2}" cy="${h / 2}" r="${h / 4}" fill="#3d6b8c"/></svg>`);
const WIDE = photo(1200, 800);
const TALL = photo(600, 800);
const PANORAMA = photo(1600, 400);

const CASES: Record<string, MediaPreviewProps> = {
  wide: { src: WIDE, alt: "A lake, wide" },
  tall: { src: TALL, alt: "A lake, tall" },
  naturalWide: { src: WIDE, alt: "A lake, wide", fit: "natural" },
  naturalTall: { src: TALL, alt: "A lake, tall", fit: "natural" },
  naturalPanorama: { src: PANORAMA, alt: "A lake, end to end", fit: "natural" },
  fallback: { src: null, href: "#original", alt: "A lake" },
  fallbackNothing: { src: null, alt: "A lake" },
  naturalFallback: { src: null, href: "#original", alt: "A lake", fit: "natural" },
};

const PREVIEW = "[data-reflow] .rst\\:h-28.rst\\:shrink-0";

/* Each case in a page's column, padded 1rem a side, and in a card's inside
   it, padded 1.5rem with a border: 256 and 158px at 320px and 200% text. A
   row as apps lay previews out, and the card's in plain block flow. */
function Columns({ only }: { only?: string[] }) {
  const cases = Object.entries(CASES).filter(([id]) => !only || only.includes(id));
  return (
    <div data-reflow="" style={{ padding: "1rem" }}>
      <style>{STILL}</style>
      {cases.map(([id, props]) => (
        <div key={id} data-case={id} style={{ marginBottom: "1rem" }}>
          <div data-column="page" style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
            <MediaPreview {...props} />
          </div>
          <div data-column="card" style={{ padding: "1.5rem", border: "1px solid #d6d3d1", marginTop: "0.5rem" }}>
            <MediaPreview {...props} />
          </div>
        </div>
      ))}
    </div>
  );
}

/* Every image decoded or swapped for its fallback. */
const loaded = () =>
  waitFor(
    () => {
      for (const img of document.querySelectorAll<HTMLImageElement>("[data-reflow] img")) {
        expect(img.complete && img.naturalWidth > 0).toBe(true);
      }
    },
    { timeout: 5000 },
  );

const preview = (id: string, column: "page" | "card") => document.querySelector(`[data-case="${id}"] [data-column="${column}"] ${PREVIEW.replace("[data-reflow] ", "")}`)!;
const column = (id: string, c: "page" | "card") => document.querySelector(`[data-case="${id}"] [data-column="${c}"]`)!;
/* The column's content box: the card's border box less its padding and border. */
const inside = (el: Element) => {
  const b = el.getBoundingClientRect();
  const s = getComputedStyle(el);
  return r2(b.width - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) - parseFloat(s.borderLeftWidth) - parseFloat(s.borderRightWidth));
};
/* How far a preview runs past its column's content box. */
const beyond = (id: string, c: "page" | "card") => past(column(id, c), column(id, c), true).by;

export const NothingIsPushed: Story = {
  render: () => <Columns />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    const was = twin(MAIN.mediaPreview);
    const now: string[] = [];
    const before: string[] = [];
    let read = 0;
    try {
      await loaded();
      for (const [width, percent, dir] of [[320, 100, "ltr"], [320, 200, "ltr"], [375, 200, "ltr"], [320, 200, "rtl"]] as const) {
        await at(real, width, percent, dir);
        for (const id of Object.keys(CASES)) {
          for (const c of ["page", "card"] as const) {
            read += 1;
            const by = beyond(id, c);
            if (by > 0.05) now.push(`${width} ${percent}% ${dir} ${id} in the ${c}: ${by}px`);
          }
        }
        if (width === 320 && percent === 200 && dir === "ltr") {
          await was.on();
          for (const c of ["page", "card"] as const) before.push(`${c} ${beyond("wide", c)}`);
          await was.off();
        }
      }
    } finally {
      was.remove();
      await restore(real);
    }
    console.info(`MEDIA PREVIEW PAST ${engine()} ${read} read; main's "wide" at 320 and 200%: ${before.join(", ")}px`);
    await expect(read).toBe(4 * 8 * 2);
    await expect(now).toEqual([]);
    // The twin: main's frame is 288px, past a 256px and a 158px column.
    await expect(before).toEqual(["page 32", "card 130"]);
  },
};

export const NaturalFit: Story = {
  render: () => (
    <div>
      <Columns only={["naturalWide", "naturalTall", "naturalPanorama", "naturalFallback"]} />
      <div data-reflow="" data-override="" style={{ padding: "1rem" }}>
        {/* `main`'s, as an app widened it: its own `w-auto min-w-36`. */}
        {[WIDE, TALL, PANORAMA].map((src) => (
          <div key={src} style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginBottom: "1rem" }}>
            <MediaPreview src={src} alt="A lake" style={{ width: "auto", minWidth: "9rem" }} />
          </div>
        ))}
      </div>
    </div>
  ),
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    const got: Record<string, unknown> = {};
    try {
      await loaded();
      await at(real, 768, 100);
      const size = (el: Element) => [r2(el.getBoundingClientRect().width), r2(el.getBoundingClientRect().height)];
      const ids = ["naturalWide", "naturalTall", "naturalPanorama"];
      got.at100 = Object.fromEntries([...ids, "naturalFallback"].map((id) => [id, size(preview(id, "page"))]));
      /* In plain block flow too, where a flex box set to `w-auto` would fill the line. */
      got.at100Block = Object.fromEntries([...ids, "naturalFallback"].map((id) => [id, size(preview(id, "card"))]));
      const overrides = [...document.querySelectorAll("[data-override] img")];
      got.againstOverride = ids.map((id, i) => apart(boxes(preview(id, "page")), boxes(overrides[i])));
      await at(real, 320, 200);
      got.at200 = Object.fromEntries(
        [...ids, "naturalFallback"].map((id) => [id, { page: [size(preview(id, "page"))[0], inside(column(id, "page"))], card: [size(preview(id, "card"))[0], inside(column(id, "card"))] }]),
      );
    } finally {
      await restore(real);
    }
    console.info(`MEDIA PREVIEW NATURAL ${engine()} ${JSON.stringify(got)}`);
    /* At 100%: 7rem tall, and the photo's own width at the 110px inside its
       1px border, plus the border: 3:2 is 167px, 4:1 442px. 9rem at least. */
    await expect(got.at100).toEqual({ naturalWide: [167, 112], naturalTall: [144, 112], naturalPanorama: [442, 112], naturalFallback: [144, 112] });
    await expect(got.at100Block).toEqual(got.at100);
    // The box an app's own `w-auto min-w-36` gave main's, so it can drop them.
    for (const off of got.againstOverride as number[]) await expect(off).toBeLessThanOrEqual(0.05);
    // At 200% the 288px floor yields to the column: each is the column's width.
    for (const [id, c] of Object.entries(got.at200 as Record<string, { page: number[]; card: number[] }>)) {
      await expect([id, c.card[0]]).toEqual([id, c.card[1]]);
      await expect([id, c.page[0]]).toEqual([id, c.page[1]]);
    }
  },
};

const composed = Object.entries(composeStories(stories));
export const WhatFitsIsUnchanged: Story = {
  render: () => (
    <div data-reflow="">
      <style>{STILL}</style>
      {composed.map(([name, S]) => (
        <div key={name} data-story={name} style={{ padding: "1rem" }}>
          <S />
        </div>
      ))}
      <Columns />
    </div>
  ),
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    const was = twin(ALL_MAIN);
    const moved: string[] = [];
    let read = 0;
    let wide = 0;
    try {
      /* The stories' fallbacks come from failed loads, which `loaded` waits out. */
      await loaded();
      for (const percent of [100, 200]) {
        for (const width of [320, 375, 768, 1280]) {
          await at(real, width, percent);
          /* Each preview with what holds it: a story's frame, or a case's column. */
          const hosts = [...document.querySelectorAll("[data-story], [data-column]")];
          await was.on();
          const before = hosts.map((h) => (past(h, h, true).by <= 0.05 ? boxes(h) : null));
          await was.off();
          hosts.forEach((h, i) => {
            if (!before[i]) return;
            read += 1;
            if (width === 1280 && percent === 100) wide += 1;
            const off = apart(boxes(h), before[i]);
            if (off > 0.05) moved.push(`${width} ${percent}% ${h.getAttribute("data-story") ?? `${h.closest("[data-case]")!.getAttribute("data-case")} ${h.getAttribute("data-column")}`}: ${off}px`);
          });
        }
      }
    } finally {
      was.remove();
      await restore(real);
    }
    const hosts = document.querySelectorAll("[data-story], [data-column]").length;
    console.info(`MEDIA PREVIEW UNCHANGED ${engine()} ${composed.length} stories, ${hosts} places; ${read} of ${hosts * 8} readings fit in main's, ${moved.length} moved`);
    await expect(wide).toBe(hosts);
    await expect(moved).toEqual([]);
  },
};
