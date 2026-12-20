import { useEffect, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { Sheet } from "./Sheet";
import { PageRegions } from "../../../test/PageRegions";
import { realInputOrSkip } from "../../../test/real-input";

/**
 * A sheet closed during its entrance and opened again, checked rendered in
 * Chromium and WebKit.
 *
 * Closed as its entrance starts to move, the panel and the backdrop each turn
 * around, and the panel's way back is the shorter: measured, 20ms against the
 * backdrop's 31 in Chromium, 37 against 52 in WebKit. On 5.19.1, and before it
 * for any open but one mounted open, a sheet opened again between the two
 * ends came back with its backdrop, holding the page, and no panel, with focus
 * on `<body>`. Turned around later, the panel's way back can be the longer
 * (in WebKit it was, 50ms into the entrance) and nothing is lost, so each
 * check closes on the first frame the entrance has started, not after a set
 * time: on a busy machine a set time lands before the entrance starts, or
 * too late. A try in which the entrance was never seen counts as no window.
 *
 * That window is a few milliseconds wide, and where it falls depends on how
 * soon the machine turns the entrance around: in CI's Linux Chromium it never
 * came in 20 tries. So the window checks widen it with a style of the story's
 * own that gives the backdrop a 700ms transition. Its leave then ends well
 * after the panel's on every machine, the way the natural one does by a few
 * milliseconds. The set-gaps check keeps the sheet's own timing.
 *
 * - **Opened again in that window, it shows its panel:** the panel there,
 *   focus inside it within three frames of the panel showing, and then at
 *   rest on screen, slid all the way in, for a sheet that mounts open and
 *   for one mounted closed and opened later. The window is found, not
 *   guessed: the sheet opens again the moment its panel is down while the
 *   dialog is still there, until it has come four times, for up to 12
 *   tries, and a run in which it never came is a failure, not a pass. The twin is 5.19.1's Sheet: every one stuck.
 * - **Focus comes back by Sheet's own doing.** Each close takes focus off
 *   first, as Escape and a tap outside do, and Headless UI counts the dialog
 *   open through its leave, so it doesn't focus it again.
 * - **At set gaps too:** opened again 20, 40, 60 and 100ms after that close,
 *   as a page's own reopen is. A try whose entrance was never seen (once in
 *   a WebKit run here; Headless UI skips a transition now and then, as the
 *   older checks find for a leave) is tried again, up to twice. Focus is in
 *   within three frames of the panel showing. Each try logs its timeline:
 *   whether the dialog was still there, and the frame (and ms) the panel
 *   showed, focus came in and the entrance ended, and the longest frame.
 *   Once in CI, WebKit's focus came 364ms after a reopen, about when its
 *   entrance ends, though Sheet's own focus comes a frame or two after the
 *   panel shows.
 * - **Focus comes in once the panel can take it:** opened again 60ms after
 *   that close with the panel held out of the layout for 8 frames, as when
 *   Headless UI shows it again later than Sheet's first frame, focus is in
 *   within three frames of the panel showing. Through 5.34.1, Sheet tried once, on
 *   the first frame, and a hidden button takes no focus, so it stayed on
 *   `<body>`: 8 tries of 8, in both engines. The likeliest cause of the
 *   364ms try.
 * - **A closed sheet never leaves the page held,** after every close.
 *
 * Every bound is in frames or tries, never in milliseconds, so a slow runner
 * stretches it. A try that doesn't come back logs what was there: each part,
 * and focus.
 *
 * Checks, not documentation: hidden from the sidebar and the docs page.
 */
const meta = {
  title: "Organisms/Sheet/Reopen checks",
  tags: ["!dev", "!autodocs", "real-input"],
  parameters: { layout: "padded" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/* Focus is in within this many frames of the panel showing, laid out: Sheet
   tries each frame, so it lands on the frame the panel can take it or the
   next, and the reading's own frame adds one. Frames, not milliseconds: a
   slow runner's frames are longer, so the bound stretches with it. */
const FOCUS_FRAMES = 3;
/* How long a reading watches, in frames: past any entrance (280ms is 17
   frames at 60fps, and fewer when frames are longer). */
const WATCH_FRAMES = 120;

/* Set by the sheet as it renders, so a check can open and close it at any moment. */
const sheet = { open: () => {}, close: () => {}, reset: () => {} };

function Reopen({ mountsOpen, slowBackdrop = false }: { mountsOpen: boolean; slowBackdrop?: boolean }) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(!mountsOpen);
  useEffect(() => {
    sheet.open = () => {
      setMounted(true);
      setOpen(true);
    };
    sheet.close = () => setOpen(false);
    sheet.reset = () => {
      setOpen(false);
      setMounted(!mountsOpen);
    };
  }, [mountsOpen]);
  return (
    <PageRegions>
      {/* Unlayered, so it beats Roster's layered utilities: the backdrop's
          transition, made longer than the panel's. */}
      {slowBackdrop && <style>{'[data-testid="sheet-backdrop"] { transition-duration: 700ms !important; }'}</style>}
      {mounted && (
        <Sheet isOpen={open} onClose={() => setOpen(false)} title="Again">
          <button type="button">Inside</button>
        </Sheet>
      )}
    </PageRegions>
  );
}

const frame = () => new Promise<number>((resolve) => requestAnimationFrame(resolve));
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const dialog = () => document.querySelector('[role="dialog"]');
const panel = () => dialog()?.querySelector<HTMLElement>('[data-testid="sheet-panel"]') ?? null;
const backdrop = () => dialog()?.querySelector<HTMLElement>('[data-testid="sheet-backdrop"]') ?? null;
/* A part out of the page, hidden in it, or not laid out: its own leave is
   over, or it can't take focus yet. */
const down = (part: HTMLElement | null) => !part || !!part.closest("[hidden]") || getComputedStyle(part).display === "none" || !part.getClientRects().length;
const panelDown = () => down(panel());
/* What's there when a reopen hasn't come back. */
const state = () => {
  const part = (el: HTMLElement | null) => (!el ? "gone" : down(el) ? "hidden" : "shown");
  return `panel ${part(panel())}, backdrop ${part(backdrop())}, focus on ${document.activeElement?.tagName ?? "nothing"}`;
};
const held = () => {
  const main = document.querySelector<HTMLElement>('[data-testid="page-main"]');
  return !!main && (main.inert || main.getAttribute("aria-hidden") === "true");
};
/* Its entrance under way: Headless UI has taken `data-closed` off to start it. */
const entering = () => {
  const p = panel();
  return !!p && p.hasAttribute("data-enter") && !p.hasAttribute("data-closed");
};

type Try = { reopened: boolean; line: Timeline; slidIn: boolean; heldAfter: boolean; seen?: string };
/* Focus came in, within FOCUS_FRAMES of the panel showing. */
const inTime = (t: Timeline) => t.shownFrame !== null && t.focusFrame !== null && t.focusFrame - t.shownFrame <= FOCUS_FRAMES;

/**
 * Opens the sheet from its starting state and closes it as its entrance
 * starts, taking focus off first as Escape and a tap outside do. Whether the
 * entrance was seen: if not, it closed at rest WATCH_FRAMES later.
 */
async function openThenClose(): Promise<boolean> {
  sheet.reset();
  for (let i = 0; i < 240 && (dialog() || held()); i += 1) await frame();
  await frame();
  await frame();
  const seen = await new Promise<boolean>((started) => {
    const observer = new MutationObserver(() => {
      if (entering()) finish(true);
    });
    let left = WATCH_FRAMES;
    let tick = requestAnimationFrame(function count() {
      if ((left -= 1) <= 0) finish(false);
      else tick = requestAnimationFrame(count);
    });
    function finish(found: boolean) {
      observer.disconnect();
      cancelAnimationFrame(tick);
      started(found);
    }
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-enter", "data-closed"] });
    sheet.open();
  });
  (document.activeElement as HTMLElement | null)?.blur();
  sheet.close();
  return seen;
}

/** Whether the panel comes to rest on screen, slid all the way in, not held at `translate-y-full`. */
async function slidIn(): Promise<boolean> {
  for (let i = 0; i < WATCH_FRAMES; i += 1) {
    await frame();
    const p = panel();
    if (!p || panelDown() || p.matches("[data-closed], [data-enter], [data-transition]")) continue;
    const box = p.getBoundingClientRect();
    if (Math.abs(box.bottom - innerHeight) <= 1 && box.top < innerHeight - 40) return true;
  }
  return false;
}

/** Closed for good: whether the page is still held once the sheet has gone. */
async function heldOnceGone() {
  sheet.close();
  for (let i = 0; i < 2 * WATCH_FRAMES && (dialog() || held()); i += 1) await frame();
  return held();
}

/** Closed as its entrance starts and opened again the moment its panel is down while the dialog stays. */
async function inTheWindow(): Promise<Try> {
  if (!(await openThenClose())) return { reopened: false, line: none(), slidIn: false, heldAfter: await heldOnceGone(), seen: "no entrance" };
  const reopened = await new Promise<boolean>((done) => {
    const observer = new MutationObserver(() => {
      if (!dialog()) return finish(false);
      if (panelDown()) {
        sheet.open();
        finish(true);
      }
    });
    let left = WATCH_FRAMES;
    let tick = requestAnimationFrame(function count() {
      if ((left -= 1) <= 0) finish(false);
      else tick = requestAnimationFrame(count);
    });
    function finish(found: boolean) {
      observer.disconnect();
      cancelAnimationFrame(tick);
      done(found);
    }
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "style", "class"] });
  });
  const line = reopened ? await timeline() : none();
  const seen = reopened && line.focusFrame === null ? state() : undefined;
  const slid = reopened && line.focusFrame !== null ? await slidIn() : false;
  return { reopened, line, slidIn: slid, heldAfter: await heldOnceGone(), seen };
}

/* A reopen's timeline, in frames from the open (and in ms, for the log
   only): whether the dialog was still there (its leave not over) or had
   gone, when its panel showed and was laid out, when focus came inside, when
   the entrance ended, and the longest frame. */
type Timeline = {
  stayed: boolean;
  shownFrame: number | null;
  focusFrame: number | null;
  enteredFrame: number | null;
  ms: { shown: number | null; focus: number | null; entered: number | null; longest: number };
};
const none = (): Timeline => ({ stayed: false, shownFrame: null, focusFrame: null, enteredFrame: null, ms: { shown: null, focus: null, entered: null, longest: 0 } });
async function timeline(): Promise<Timeline> {
  const at = performance.now();
  const t: Timeline = { ...none(), stayed: !!dialog() };
  let last = at;
  for (let f = 1; f <= WATCH_FRAMES && (t.focusFrame === null || t.enteredFrame === null); f += 1) {
    await frame();
    const now = performance.now();
    t.ms.longest = Math.max(t.ms.longest, Math.round(now - last));
    last = now;
    const ms = Math.round(now - at);
    const p = panel();
    if (t.shownFrame === null && !panelDown()) [t.shownFrame, t.ms.shown] = [f, ms];
    if (t.focusFrame === null && !panelDown() && p!.contains(document.activeElement)) [t.focusFrame, t.ms.focus] = [f, ms];
    if (t.enteredFrame === null && t.shownFrame !== null && p && !p.matches("[data-closed], [data-enter], [data-transition]")) [t.enteredFrame, t.ms.entered] = [f, ms];
  }
  return t;
}

/** Closed as its entrance starts and opened again `gap` ms after. */
async function atGap(gap: number): Promise<Try> {
  const entered = await openThenClose();
  await wait(gap);
  sheet.open();
  const line = await timeline();
  const seen = !entered ? "no entrance" : line.focusFrame === null ? state() : undefined;
  const slid = line.focusFrame !== null ? await slidIn() : false;
  return { reopened: entered, line, slidIn: slid, heldAfter: await heldOnceGone(), seen };
}

function windowCheck(mountsOpen: boolean): Story {
  return {
    render: () => <Reopen mountsOpen={mountsOpen} slowBackdrop />,
    play: async () => {
      if (!realInputOrSkip()) return;
      /* Tried until the window has come four times, for up to 12 tries: a
         busy machine's long frames can carry the close past where it opens.
         A count, not a time, so a slow runner gets as many tries. */
      const tries: Try[] = [];
      while (tries.length < 12 && tries.filter((t) => t.reopened).length < 4) tries.push(await inTheWindow());
      const reopened = tries.filter((t) => t.reopened);
      console.info(`SHEET REOPEN window, ${mountsOpen ? "mounting open" : "from closed"}: ${JSON.stringify(tries)}`);
      /* A run with no window can't fail, so it doesn't count as a pass. */
      await expect(reopened.length).toBeGreaterThan(0);
      await expect(reopened.filter((t) => !inTime(t.line) || !t.slidIn)).toEqual([]);
      await expect(tries.filter((t) => t.heldAfter)).toEqual([]);
    },
  };
}

export const OpenedAgainAsItsPanelLeavesMountingOpen = windowCheck(true);
export const OpenedAgainAsItsPanelLeavesFromClosed = windowCheck(false);

export const OpenedAgainAtSetGaps: Story = {
  render: () => <Reopen mountsOpen />,
  play: async () => {
    if (!realInputOrSkip()) return;
    const backs: Record<number, (number | null)[]> = {};
    const lines: Record<number, Timeline[]> = {};
    const late: string[] = [];
    const notes: string[] = [];
    const retried: number[] = [];
    const noEntrance: number[] = [];
    const notIn: number[] = [];
    const leftHeld: number[] = [];
    for (const gap of [20, 40, 60, 100]) {
      backs[gap] = [];
      lines[gap] = [];
      for (let i = 0; i < 2; i += 1) {
        let t = await atGap(gap);
        /* No entrance seen, so nothing was closed early: tried again, up to
           twice. */
        for (let again = 0; again < 2 && !t.reopened; again += 1) {
          retried.push(gap);
          t = await atGap(gap);
        }
        backs[gap].push(t.line.focusFrame === null || t.line.shownFrame === null ? null : t.line.focusFrame - t.line.shownFrame);
        lines[gap].push(t.line);
        if (t.reopened && !inTime(t.line)) late.push(`${gap}ms: ${JSON.stringify(t.line)}`);
        if (t.seen) notes.push(`${gap}ms: ${t.seen}`);
        if (!t.reopened) noEntrance.push(gap);
        if (!t.slidIn) notIn.push(gap);
        if (t.heldAfter) leftHeld.push(gap);
      }
    }
    console.info(
      `SHEET REOPEN gaps, frames from shown to focus: ${JSON.stringify(backs)} ${JSON.stringify(lines)}${notes.length ? ` ${JSON.stringify(notes)}` : ""}${retried.length ? `, retried ${JSON.stringify(retried)}` : ""}`,
    );
    await expect([late, noEntrance, notIn, leftHeld]).toEqual([[], [], [], []]);
  },
};

/* Closed as its entrance starts and opened again 60ms after, with the panel
   out of the layout for `frames` frames, so it can't take focus: as when
   Headless UI shows it again later than Sheet's first frame. The timeline
   from the reopen, so focus is read from the frame the panel shows. */
async function heldHidden(frames: number) {
  const style = document.createElement("style");
  style.textContent = '[data-testid="sheet-panel"]{display:none!important}';
  const entered = await openThenClose();
  await wait(60);
  document.head.append(style);
  sheet.open();
  let left = frames;
  requestAnimationFrame(function count() {
    if ((left -= 1) <= 0) style.remove();
    else requestAnimationFrame(count);
  });
  const line = await timeline();
  style.remove();
  const heldAfter = await heldOnceGone();
  return { entered, line, heldAfter, end: document.activeElement?.tagName };
}

/* Held out of the layout for 8 frames: past Sheet's first frame, and far
   inside the second Sheet keeps trying for. */
const HELD_FRAMES = 8;

export const FocusComesInOnceThePanelCanTakeIt: Story = {
  render: () => <Reopen mountsOpen />,
  play: async () => {
    if (!realInputOrSkip()) return;
    const tries: Awaited<ReturnType<typeof heldHidden>>[] = [];
    for (let i = 0; i < 4; i++) tries.push(await heldHidden(HELD_FRAMES));
    console.info(`SHEET REOPEN held hidden ${HELD_FRAMES} frames: ${JSON.stringify(tries)}`);
    const entered = tries.filter((t) => t.entered);
    await expect(entered.length).toBeGreaterThan(0);
    // The hold took: the panel showed only once it was over.
    await expect(entered.filter((t) => t.line.shownFrame === null || t.line.shownFrame < HELD_FRAMES)).toEqual([]);
    await expect(entered.filter((t) => !inTime(t.line))).toEqual([]);
    await expect(tries.filter((t) => t.heldAfter)).toEqual([]);
  },
};
