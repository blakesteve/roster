import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import { Navbar } from "./Navbar";
import { realInputOrSkip, type RealInput } from "../../../test/real-input";
import { MenuButtons524 } from "../../../test/MenuButtons524";
import { NAVBAR, TWIN, closed, ringOn, type Pair } from "../../../test/navbar-rings";
import { ADMIN, MANY, SIZES, at, control, end, logOuts, open, q, restore, shown, shut, sleep, still, tag, whole } from "../../../test/navbar-scroll";
import { NavbarScrollPage } from "../../../test/NavbarScrollPage";

/**
 * Navbar's menu with a finger, in Chromium and WebKit with a touch screen (the
 * `storybook-touch` project).
 *
 * - **A tap leaves no ring** on the close button it focuses, and none on the
 *   menu button when the close button is tapped. The mouse and the keys are
 *   in `Navbar.checks.stories.tsx`, with the reason.
 * - **A finger reaches the end of a menu taller than the screen:** swiping
 *   the card brings Log Out whole onto the screen, and a tap on it logs out,
 *   at 320 by 568 and 390 by 664, at 100% and 200% text. A swipe that starts
 *   once the card is at its end leaves the page where it was, either way.
 *   The wheel and the keys are in `Navbar.scroll.checks.stories.tsx`.
 *   Chromium only for the swipe: Playwright has no real finger swipe in
 *   WebKit. There the card is scrolled by script and the tap is real.
 *
 * Checks, not documentation: hidden from the sidebar and the docs page.
 */
const meta = {
  title: "Organisms/Navbar/Touch checks",
  tags: ["!dev", "!autodocs"],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const LOGO = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1' height='1'/%3E";
const chromium = () => navigator.userAgent.includes("Chrome");

async function tapped(real: RealInput, pair: Pair) {
  await real.commands.realTap(pair.menu);
  const closeOnOpen = await ringOn(pair.close);
  await real.commands.realTap(pair.close);
  const menuOnClose = await ringOn(pair.menu);
  await closed(pair);
  return [closeOnOpen.ring, menuOnClose.ring];
}

/* The twin, 5.24's pair, rings the menu button after a tap in Chromium. In
   WebKit that depends on the platform, as it does for the mouse, so WebKit's
   is logged, not pinned. */
export const ATapLeavesNoRing: Story = {
  tags: ["touch"],
  render: () => (
    <div style={{ minHeight: 700 }}>
      <Navbar logoSrc={LOGO} brandName="Tidewater" position="static" items={[{ label: "Charts", path: "/charts" }]} />
      <div style={{ padding: 16 }}>
        <MenuButtons524 />
      </div>
    </div>
  ),
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    await real.page.viewport(375, 700);
    try {
      await waitFor(() => expect(window.innerWidth).toBe(375));
      const navbar = await tapped(real, NAVBAR);
      const twin = await tapped(real, TWIN);
      console.info(`NAVBAR TAP RINGS ${chromium() ? "chromium" : "webkit"} ${JSON.stringify({ navbar, twin })}`);
      await expect(navbar).toEqual([false, false]);
      await expect(twin[0]).toBe(false);
      if (chromium()) await expect(twin[1]).toBe(true);
    } finally {
      await real.page.viewport(1280, 720);
    }
  },
};

/* ── A finger reaches the end of a menu taller than the screen ───────── */

const page = () => <NavbarScrollPage items={MANY} userItems={ADMIN} />;

async function byFinger(real: RealInput, width: number, height: number) {
  const rows: string[] = [];
  for (const percent of [100, 200]) {
    await at(real, width, height, percent);
    const card = await open();
    const logOut = control("Log Out");
    const off = !whole(logOut, card);
    let swiped = true;
    let swipes = 0;
    /* Three reach it at 200% text; twice that, and it's not coming. */
    for (; swipes < 6 && swiped && !whole(logOut, card); swipes++) {
      swiped = await real.commands.realTouchSwipe(tag(card, "card"), 0, -250, shown(card));
      await still(card);
    }
    if (!swiped) {
      logOut.scrollIntoView({ block: "nearest" });
      await still(card);
    }
    const reached = whole(logOut, card);
    const count = logOuts();
    if (reached) await real.commands.realTap(tag(logOut, "log-out"));
    const pressed = logOuts() === count + 1;
    rows.push(`${width}x${height} ${percent}%: off at the open ${off}, ${swiped ? `swiped ${swipes === 1 ? "once" : `${swipes} times`}` : "scrolled by script"}, reached ${reached}, tapped ${pressed}`);
    if (!pressed) q("[data-roster-hamburger] button").click();
    await shut();
  }
  return rows;
}

/* Each story's tags are written out: the projects find their stories by
   reading this file, not by running it. */
async function reachByFinger(width: number, height: number) {
  const real = realInputOrSkip();
  if (!real) return;
  let rows: string[] = [];
  try {
    rows = await byFinger(real, width, height);
  } finally {
    await restore(real);
  }
  console.info(`NAVBAR SCROLL finger ${chromium() ? "chromium" : "webkit"} ${JSON.stringify(rows)}`);
  await expect(rows.filter((r) => !/off at the open true/.test(r) || !/reached true, tapped true/.test(r))).toEqual([]);
  if (chromium()) await expect(rows.filter((r) => !/swiped/.test(r))).toEqual([]);
}

export const AFingerReachesLogOutAt320: Story = { tags: ["touch"], parameters: { layout: "fullscreen" }, render: page, play: () => reachByFinger(...SIZES[0]) };
export const AFingerReachesLogOutAt390: Story = { tags: ["touch"], parameters: { layout: "fullscreen" }, render: page, play: () => reachByFinger(...SIZES[1]) };

/* A swipe that starts once the card is at its end is a new gesture: without
   the card holding it, that one would scroll the page. Upward, the card
   starts at its end, put there by script. */
async function pastTheEnd(way: "down" | "up") {
  const real = realInputOrSkip();
  if (!real) return;
  let got = "";
  try {
    await at(real, 320, 568, 200);
    window.scrollTo(0, 400);
    await waitFor(() => expect(scrollY).toBe(400));
    const card = await open();
    if (way === "up") {
      card.scrollTop = end(card);
      await still(card);
    }
    const sel = tag(card, "card");
    const atEnd = () => (way === "down" ? card.scrollTop >= end(card) : card.scrollTop <= 0);
    const swipe = async () => {
      const swiped = await real.commands.realTouchSwipe(sel, 0, way === "down" ? -250 : 250, shown(card));
      await still(card);
      return swiped;
    };
    if (!(await swipe())) got = "no real swipe here";
    else {
      for (let i = 0; i < 12 && !atEnd(); i++) await swipe();
      await sleep(300);
      await swipe();
      await sleep(200);
      const stop = way === "down" ? "its end" : "its top";
      got = `${way}: the card at ${atEnd() ? stop : card.scrollTop}, the page at ${scrollY}`;
    }
    q("[data-roster-hamburger] button").click();
    await shut();
  } finally {
    await restore(real);
  }
  console.info(`NAVBAR SCROLL finger overscroll ${chromium() ? "chromium" : "webkit"} ${got}`);
  await expect(got).toBe(chromium() ? `${way}: the card at ${way === "down" ? "its end" : "its top"}, the page at 400` : "no real swipe here");
}

export const ASwipeDownPastTheEndLeavesThePage: Story = { tags: ["touch"], parameters: { layout: "fullscreen" }, render: page, play: () => pastTheEnd("down") };
export const ASwipeUpPastTheTopLeavesThePage: Story = { tags: ["touch"], parameters: { layout: "fullscreen" }, render: page, play: () => pastTheEnd("up") };
