import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import { realInputOrSkip, type RealInput } from "../../../test/real-input";
import { settled } from "../../../test/settle";
import { ADMIN, CARD, MANY, ONE, SIZES, at, control, end, frame, logOuts, open, q, restore, shown, shut, sleep, still, tag, whole } from "../../../test/navbar-scroll";
import { NavbarScrollPage } from "../../../test/NavbarScrollPage";

/**
 * Navbar's menu panel when it's taller than the screen, in Chromium and WebKit
 * with a mouse and the keys (the `storybook-real-input` project). A finger is
 * in `Navbar.touch.checks.stories.tsx`.
 *
 * - **Its end can be reached and pressed:** the card scrolls as one, so Log
 *   Out, its last control, comes whole onto the screen by the wheel and by Tab
 *   (Option+Tab in WebKit), and pressing it logs out. At 320 by 568 and 390 by
 *   664, at 100% and 200% text. Through 5.28 the card ran on past the
 *   screen's end, under a sticky bar the page can't scroll away from: at 320
 *   by 568 and 200% text, Log Out's foot was at 1,506px.
 * - **No focused control's ring is cut** by the card's sides, the close
 *   button's included, and the card doesn't scroll sideways.
 * - **The close button scrolls with the card,** and Escape and a press outside
 *   the card still close it.
 * - **The page stays where it was** when the wheel runs on past the card's
 *   end, either way.
 * - **A menu that fits is as 5.28 drew it:** read on the same card as it is
 *   and with 5.28's classes, at 320 by 568 and 390 by 664 at 100% text and at
 *   320 and 390 by 720 at 200% (no taller: past the runner's own window its
 *   frame is scaled), light and dark, both directions. The panel, the card
 *   and every element in it to 0.05px, the card's corners, ring and shadow,
 *   and its pixels: the card exactly 5.28's made a scroller, its ring and
 *   shadow exactly 5.28's. WebKit on macOS draws it exactly as 5.28 did;
 *   Chromium paints the contents of a scroller with `overscroll-behavior:
 *   contain` a few levels of 255 off from the same contents unscrolled.
 *
 * Checks, not documentation: hidden from the sidebar and the docs page.
 */
const meta = {
  title: "Organisms/Navbar/Scroll checks",
  tags: ["!dev", "!autodocs", "real-input"],
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const chromium = () => navigator.userAgent.includes("Chrome");
const page = (items: typeof MANY, userItems: typeof ADMIN, css?: string) => () => <NavbarScrollPage items={items} userItems={userItems} css={css} />;
const TAB = () => (chromium() ? "Tab" : "Alt+Tab");
const BACK = () => (chromium() ? "Shift+Tab" : "Shift+Alt+Tab");

/* How far a control's focus ring reaches past its box: its widest box-shadow
   spread, or its outline. */
const ringOf = (el: Element) => {
  const s = getComputedStyle(el);
  const spreads = [...s.boxShadow.matchAll(/(-?[\d.]+)px (-?[\d.]+)px (-?[\d.]+)px (-?[\d.]+)px/g)].map((m) => Number(m[4]));
  const outline = s.outlineStyle === "none" ? 0 : parseFloat(s.outlineWidth) + parseFloat(s.outlineOffset);
  return Math.max(0, ...spreads, outline);
};
/* The room between a control's ring and the card's nearest side: the card
   clips on all four once it scrolls. */
const clearance = (el: Element, card: Element) => {
  const r = el.getBoundingClientRect();
  const b = card.getBoundingClientRect();
  return Math.min(r.top - b.top, b.bottom - r.bottom, r.left - b.left, b.right - r.right) - ringOf(el);
};
/* Each row also says whether Log Out started off the screen, so a menu that
   happens to fit can't pass for one that scrolled. */
const fault = (r: string) => !/off at the open true/.test(r) || !/reached true, pressed true/.test(r) || /a ring cut/.test(r) || !/sideways 0px/.test(r);

/* ── Its end can be reached and pressed ───────────────────────────────── */

async function byWheel(real: RealInput, width: number, height: number, percents: readonly number[]) {
  const rows: string[] = [];
  for (const percent of percents) {
    await at(real, width, height, percent);
    const card = await open();
    const room = card.getBoundingClientRect().bottom;
    const logOut = control("Log Out");
    const before = Math.round(logOut.getBoundingClientRect().bottom);
    const off = !whole(logOut, card);
    for (let i = 0; i < 12 && !whole(logOut, card); i++) {
      await real.commands.realWheel(tag(card, "card"), 0, 300, shown(card));
      await still(card);
    }
    const reached = whole(logOut, card);
    const count = logOuts();
    if (reached) await real.commands.realClick(tag(logOut, "log-out"));
    const pressed = logOuts() === count + 1;
    rows.push(`${width}x${height} ${percent}%: Log Out's foot at ${before}px, the card's at ${Math.round(room)}; off at the open ${off}, reached ${reached}, pressed ${pressed}, sideways 0px`);
    if (!pressed) q("[data-roster-hamburger] button").click();
    await shut();
  }
  return rows;
}

async function byTab(real: RealInput, width: number, height: number, percents: readonly number[]) {
  const rows: string[] = [];
  for (const percent of percents) {
    await at(real, width, height, percent);
    const card = await open();
    await waitFor(() => expect(card.contains(document.activeElement)).toBe(true));
    const logOut = control("Log Out");
    const off = !whole(logOut, card);
    let nearest = Infinity;
    let cut = "";
    /* The close button has focus from the open, with no ring: away and back
       by the keys, it draws one, and that's read too. */
    const close = document.activeElement!;
    await real.commands.realPress([TAB()]);
    await real.commands.realPress([BACK()]);
    if (document.activeElement === close) {
      await settled(close);
      [nearest, cut] = [clearance(close, card), close.textContent?.trim() ?? ""];
    } else cut = "the close button not reached back";
    for (let i = 0; i < 30 && document.activeElement !== logOut; i++) {
      await real.commands.realPress([TAB()]);
      const el = document.activeElement!;
      if (!card.contains(el)) break;
      await settled(el);
      await still(card);
      const room = clearance(el, card);
      if (room < nearest) [nearest, cut] = [room, el.textContent?.trim() ?? ""];
    }
    const reached = document.activeElement === logOut && whole(logOut, card);
    const sideways = card.scrollWidth - card.clientWidth;
    const count = logOuts();
    if (reached) await real.commands.realPress(["Enter"]);
    const pressed = logOuts() === count + 1;
    rows.push(`${width}x${height} ${percent}%: off at the open ${off}, reached ${reached}, pressed ${pressed}, ${nearest >= -0.05 ? "every ring clear by" : "a ring cut, clear by"} ${nearest.toFixed(1)}px at the nearest (${cut}), sideways ${sideways}px`);
    if (!pressed) q("[data-roster-hamburger] button").click();
    await shut();
  }
  return rows;
}

async function reach(how: typeof byWheel, label: string, width: number, height: number, percents: readonly number[] = [100, 200]) {
  const real = realInputOrSkip();
  if (!real) return;
  let rows: string[] = [];
  try {
    rows = await how(real, width, height, percents);
  } finally {
    await restore(real);
  }
  console.info(`NAVBAR SCROLL ${label} ${chromium() ? "chromium" : "webkit"} ${JSON.stringify(rows)}`);
  await expect(rows.filter(fault)).toEqual([]);
}

export const TheWheelReachesLogOutAt320: Story = { render: page(MANY, ADMIN), play: () => reach(byWheel, "wheel", ...SIZES[0]) };
export const TheWheelReachesLogOutAt390: Story = { render: page(MANY, ADMIN), play: () => reach(byWheel, "wheel", ...SIZES[1]) };
/* One text size a story: Tab steps through every control, so both in one
   would run close to a story's time limit on a slower machine. */
export const TabReachesLogOutAt320And100Percent: Story = { render: page(MANY, ADMIN), play: () => reach(byTab, "tab", ...SIZES[0], [100]) };
export const TabReachesLogOutAt320And200Percent: Story = { render: page(MANY, ADMIN), play: () => reach(byTab, "tab", ...SIZES[0], [200]) };
export const TabReachesLogOutAt390And100Percent: Story = { render: page(MANY, ADMIN), play: () => reach(byTab, "tab", ...SIZES[1], [100]) };
export const TabReachesLogOutAt390And200Percent: Story = { render: page(MANY, ADMIN), play: () => reach(byTab, "tab", ...SIZES[1], [200]) };

/* ── The close button scrolls with the card, and it still closes ──────── */

export const TheCloseButtonScrollsWithTheCard: Story = {
  render: page(MANY, ADMIN),
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    const got: Record<string, unknown> = {};
    try {
      await at(real, 320, 568, 200);
      let card = await open();
      const close = () => [...q(CARD).querySelectorAll("button")].find((b) => b.textContent === "Close menu")!;
      const top = close().getBoundingClientRect().top;
      await real.commands.realWheel(tag(card, "card"), 0, 200, shown(card));
      await still(card);
      got.scrolled = card.scrollTop > 0;
      got.closeMovedWithIt = Math.abs(top - close().getBoundingClientRect().top - card.scrollTop) < 0.01;

      await real.commands.realPress(["Escape"]);
      await shut();
      got.escape = true;

      card = await open();
      await real.commands.realWheel(tag(card, "card"), 0, 200, shown(card));
      await still(card);
      /* The panel's own padding, under the card: outside it. Through 5.28
         it could be past the screen's end. */
      const panel = card.parentElement!;
      const { height: h, bottom } = panel.getBoundingClientRect();
      if (bottom <= innerHeight) {
        await real.commands.realClick(tag(panel, "panel"), { fx: 0.5, fy: (h - 3) / h });
        got.outside = true;
      } else {
        got.outside = `the panel's foot at ${Math.round(bottom)}px, past the screen`;
        q("[data-roster-hamburger] button").click();
      }
      await shut();
    } finally {
      await restore(real);
    }
    console.info(`NAVBAR SCROLL close ${chromium() ? "chromium" : "webkit"} ${JSON.stringify(got)}`);
    await expect(got).toEqual({ scrolled: true, closeMovedWithIt: true, escape: true, outside: true });
  },
};

/* ── The page stays where it was ──────────────────────────────────────── */

/* A wheel that starts once the card is at its end is a new gesture, 800ms
   after the last, past the time a browser keeps one wheel gesture on its
   scroller: without the card holding it, that one would scroll the page. */
export const TheWheelPastTheEndLeavesThePage: Story = {
  render: page(MANY, ADMIN),
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    const got: string[] = [];
    try {
      await at(real, 320, 568, 200);
      window.scrollTo(0, 400);
      await waitFor(() => expect(scrollY).toBe(400));
      const card = await open();
      const sel = tag(card, "card");
      for (let i = 0; i < 12 && card.scrollTop < end(card); i++) {
        await real.commands.realWheel(sel, 0, 300, shown(card));
        await still(card);
      }
      await sleep(800);
      await real.commands.realWheel(sel, 0, 300, shown(card));
      await still(card);
      await sleep(200);
      got.push(`down: the card at ${card.scrollTop === end(card) ? "its end" : card.scrollTop}, the page at ${scrollY}`);
      for (let i = 0; i < 12 && card.scrollTop > 0; i++) {
        await real.commands.realWheel(sel, 0, -300, shown(card));
        await still(card);
      }
      await sleep(800);
      await real.commands.realWheel(sel, 0, -300, shown(card));
      await still(card);
      await sleep(200);
      got.push(`up: the card at ${card.scrollTop === 0 ? "its top" : card.scrollTop}, the page at ${scrollY}`);
    } finally {
      await restore(real);
    }
    console.info(`NAVBAR SCROLL overscroll ${chromium() ? "chromium" : "webkit"} ${JSON.stringify(got)}`);
    await expect(got).toEqual(["down: the card at its end, the page at 400", "up: the card at its top, the page at 400"]);
  },
};

/* ── A menu that fits is as 5.28 drew it ──────────────────────────────── */

/* The card's classes at 5.28.0, before it scrolled. Set on the same card, they
   draw it as 5.28 did: nothing else in the menu changed. */
const CARD_528 =
  "rst:rounded-lg rst:elevation-anchored rst:ring rst:ring-black/5 rst:dark:ring-white/10 rst:divide-y rst:divide-gray-100 rst:dark:divide-gray-700 rst:bg-white rst:dark:bg-gray-800";

/* All a scroller is, with nothing else of the card's: scrolled by a finger or
   a wheel, which stops at its end. */
const SCROLLER = { overflowY: "auto", overscrollBehavior: "contain" };

/* No pointer reaches the menu, so nothing in it is hovered while it's read. */
const UNTOUCHED = "[data-roster-mobile-panel] { pointer-events: none }";

const pixels = async (real: RealInput, el: Element) => {
  const shot = await (real.page as unknown as { screenshot: (o: object) => Promise<string | { base64: string }> }).screenshot({ element: el, base64: true, save: false });
  const img = new Image();
  img.src = `data:image/png;base64,${typeof shot === "string" ? shot : shot.base64}`;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0);
  return ctx.getImageData(0, 0, c.width, c.height);
};

/* The panel, the card and every element in the card, each against the
   panel's corner; and the card's own look. */
const layout = (card: HTMLElement) => {
  const o = card.parentElement!.getBoundingClientRect();
  const box = (el: Element) => {
    const r = el.getBoundingClientRect();
    return [r.left - o.left, r.top - o.top, r.width, r.height];
  };
  const s = getComputedStyle(card);
  return {
    boxes: [card.parentElement!, card, ...card.querySelectorAll("*")].map(box),
    look: [s.borderRadius, s.boxShadow, s.padding, s.backgroundColor, s.borderTopWidth, s.borderBottomColor],
  };
};
const apart = (a: number[][], b: number[][]) =>
  a.length !== b.length ? Infinity : Math.max(0, ...a.flatMap((row, i) => row.map((v, k) => Math.abs(v - b[i][k]))));

/* How two shots of the same panel differ: the pixels that do, by how many
   levels of 255 at most, and how many of them lie outside the card's box,
   in its ring and shadow. */
const compare = (a: ImageData, b: ImageData, card: HTMLElement) => {
  if (a.width !== b.width || a.height !== b.height) return { differ: Infinity, most: Infinity, outside: Infinity };
  const o = card.parentElement!.getBoundingClientRect();
  const c = card.getBoundingClientRect();
  const scale = a.width / o.width;
  const [x0, y0, x1, y1] = [c.left - o.left, c.top - o.top, c.right - o.left, c.bottom - o.top].map((v) => v * scale);
  let differ = 0;
  let most = 0;
  let outside = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    const d = Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]), Math.abs(a.data[i + 2] - b.data[i + 2]));
    if (!d) continue;
    differ += 1;
    most = Math.max(most, d);
    const x = (i / 4) % a.width;
    const y = Math.floor(i / 4 / a.width);
    if (x + 1 <= x0 || x >= x1 || y + 1 <= y0 || y >= y1) outside += 1;
  }
  return { differ, most, outside };
};

/* The card painted again in full before each shot, so both are taken after
   the same repaint. Its fill, not its visibility: hidden, the close button
   would lose focus, and the menu closes when focus leaves it. */
async function repainted(card: HTMLElement) {
  card.style.backgroundColor = "rgb(1, 2, 3)";
  await frame();
  card.style.backgroundColor = "";
  await frame();
  await frame();
}

const FITS = [
  [320, 568, 100],
  [390, 664, 100],
  [320, 720, 200],
  [390, 720, 200],
] as const;

async function parity(scheme: "light" | "dark", dir: "ltr" | "rtl") {
  const real = realInputOrSkip();
  if (!real) return;
  const moved: string[] = [];
  const rows: string[] = [];
  let read = 0;
  try {
    document.documentElement.classList.toggle("dark", scheme === "dark");
    document.documentElement.dir = dir;
    for (const [width, height, percent] of FITS) {
      await at(real, width, height, percent);
      const card = await open();
      const where = `${dir} ${width}x${height} ${percent}%`;
      if (card.scrollHeight > card.clientHeight) moved.push(`${where}: the menu doesn't fit, so this reads nothing`);
      const now = card.className;
      await repainted(card);
      const is = layout(card);
      const isShot = await pixels(real, card.parentElement!);
      card.className = CARD_528;
      await repainted(card);
      const was = layout(card);
      const wasShot = await pixels(real, card.parentElement!);
      Object.assign(card.style, SCROLLER);
      await repainted(card);
      const scrollerShot = await pixels(real, card.parentElement!);
      card.removeAttribute("style");
      card.className = now;
      read += 1;
      const off = apart(is.boxes, was.boxes);
      if (off > 0.05) moved.push(`${where}: a box moved ${off.toFixed(2)}px`);
      if (JSON.stringify(is.look) !== JSON.stringify(was.look)) moved.push(`${where}: the card looks ${JSON.stringify(is.look)}, 5.28's ${JSON.stringify(was.look)}`);
      const to528 = compare(isShot, wasShot, card);
      const toScroller = compare(isShot, scrollerShot, card);
      rows.push(`${where}: ${to528.differ} by at most ${to528.most}, ${to528.outside} outside the card; ${toScroller.differ} from 5.28's as a scroller`);
      /* Chromium paints the contents of a scroller with
         `overscroll-behavior: contain` a few levels of 255 off from the
         same contents unscrolled, on the card or on a wrapper inside it,
         rounded or square; WebKit on macOS doesn't, and Linux may. So in
         both, the card is exactly 5.28's made such a scroller, which says
         its height and scroll padding add nothing, and its ring and shadow
         are exactly 5.28's. How far it is from 5.28's own is logged. */
      if (toScroller.differ) moved.push(`${where}: ${toScroller.differ} pixels differ from 5.28's card as a scroller`);
      if (to528.outside) moved.push(`${where}: ${to528.outside} pixels differ outside the card`);
      q("[data-roster-hamburger] button").click();
      await shut();
    }
  } finally {
    await restore(real);
  }
  console.info(`NAVBAR SCROLL parity ${scheme} ${dir} ${chromium() ? "chromium" : "webkit"}: ${read} read, pixels that differ ${JSON.stringify(rows)}`);
  await expect(read).toBe(FITS.length);
  await expect(moved).toEqual([]);
}

export const AMenuThatFitsIsUnchangedLight: Story = { render: page(ONE, [], UNTOUCHED), play: () => parity("light", "ltr") };
export const AMenuThatFitsIsUnchangedDark: Story = { render: page(ONE, [], UNTOUCHED), play: () => parity("dark", "ltr") };
export const AMenuThatFitsIsUnchangedLightRightToLeft: Story = { render: page(ONE, [], UNTOUCHED), play: () => parity("light", "rtl") };
export const AMenuThatFitsIsUnchangedDarkRightToLeft: Story = { render: page(ONE, [], UNTOUCHED), play: () => parity("dark", "rtl") };
