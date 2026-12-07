import { useEffect, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import { Sheet } from "./Sheet";
import { Textarea } from "../../atoms/Textarea/Textarea";
import { Button } from "../../atoms/Button/Button";
import { realInputOrSkip, type RealInput } from "../../../test/real-input";

/**
 * A sheet with a long description (five lines at 375px, six at 320) and a
 * field, on a touch screen with a phone's keyboard up, in Chromium and
 * WebKit.
 *
 * As in Sheet.keyboard.checks.stories.tsx, neither engine has an on-screen
 * keyboard, so the page's `visualViewport` is a stand-in: the same width,
 * 300px shorter with the keyboard up. The rest is the real layout.
 *
 * - **The header yields:** when the header would leave the content less
 *   than half the panel, the description scrolls with the content and only
 *   the title row stays. The focused field then shows whole above the
 *   keyboard at 320x568 and 375x667 at 100% text. At 200% the title row
 *   alone is over half the panel at both sizes, and the field's top shows;
 *   the log gives the figures. With no keyboard at 200% the content has
 *   room for the field.
 * - **Only where there's no room:** the header is measured as it is. A
 *   one-line description beside the taller close button adds 16px, not its
 *   own 24, and stays while the content keeps half the panel. A sheet whose
 *   content fits isn't touched, however tall its header, and a moved
 *   description goes back once the content comes to fit.
 * - **The panel follows the keyboard, not the focus:** one tap on a button
 *   while a field has focus presses it, keyboard up or down, with a mouse's
 *   press and release and with a finger's tap. The press takes focus from
 *   the field; the panel stays put until the visual viewport grows back.
 * - **`data-keyboard`** is on the panel while it sits on the keyboard, a
 *   field left included, and gone once the keyboard is down.
 *
 * Checks, not documentation: hidden from the sidebar and the docs page.
 */
const meta = {
  title: "Organisms/Sheet/Keyboard room checks",
  tags: ["!dev", "!autodocs", "touch"],
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const KEYBOARD = 300;
const HELP =
  "Say what this is for in a few words. They show beside it in the list, where everyone on the team can read them. You can change them until the list closes on Sunday at midnight, your time.";

const harness: { open: (open: boolean) => void; tall: (tall: boolean) => void; saves: number } = { open: () => {}, tall: () => {}, saves: 0 };

function Words() {
  const [open, setOpen] = useState(false);
  const [words, setWords] = useState("Found on the shore, age nine.");
  useEffect(() => {
    harness.open = setOpen;
  }, []);
  return (
    <div style={{ padding: 16 }}>
      <p>The page behind the sheet.</p>
      <Sheet isOpen={open} onClose={() => setOpen(false)} title="Add a note" description={HELP}>
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ height: 240 }}>Two things to choose from.</div>
          <Textarea label="A few words" rows={3} value={words} onChange={(e) => setWords(e.target.value)} />
          <Button onClick={() => (harness.saves += 1)}>Save</Button>
        </div>
      </Sheet>
    </div>
  );
}

/* A one-line description, under a one-line title, beside the 44px close
   button: the title column is 36px without it and 60 with it, so it adds 16
   to the header. With the keyboard up at 375x526 the panel is 226px; the
   header, 108 with the description, leaves the content 117, over half. Had
   the description counted its whole 24, the content would have been 109. */
function OneLine() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    harness.open = setOpen;
  }, []);
  return (
    <div style={{ padding: 16 }}>
      <Sheet isOpen={open} onClose={() => setOpen(false)} title="Add a note" description="Only you see these.">
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ height: 240 }}>Two things to choose from.</div>
          <Textarea label="A few words" rows={3} />
        </div>
      </Sheet>
    </div>
  );
}

/* The same description over content that fits: with the keyboard up
   at 375x667 the header is over half the 367px panel, and nothing is cut.
   `tall` starts it with a 240px block above the field, which doesn't fit;
   `harness.tall(false)` takes the block out. */
function Fits({ tall: startTall = false }: { tall?: boolean }) {
  const [open, setOpen] = useState(false);
  const [tall, setTall] = useState(startTall);
  useEffect(() => {
    harness.open = setOpen;
    harness.tall = setTall;
  }, []);
  return (
    <div style={{ padding: 16 }}>
      <Sheet isOpen={open} onClose={() => setOpen(false)} title="Add a note" description={HELP}>
        {tall && <div style={{ height: 240, marginBottom: 16 }}>Two things to choose from.</div>}
        <Textarea label="A few words" rows={1} />
      </Sheet>
    </div>
  );
}

const FIELD = '[data-testid="sheet-content"] textarea';
const SAVE = '[data-testid="sheet-content"] button';
const q = <E extends Element = HTMLElement>(s: string) => document.querySelector<E>(s)!;
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]');
const panel = () => q('[data-testid="sheet-panel"]');
const zone = () => q('[data-testid="sheet-drag-zone"]');
const content = () => q('[data-testid="sheet-content"]');
const field = () => q<HTMLTextAreaElement>(FIELD);
const save = () => q<HTMLButtonElement>(SAVE);
const description = () => document.getElementById(dialog()!.getAttribute("aria-describedby") ?? "")!;
const where = () => (content().contains(description()) ? "content" : zone().contains(description()) ? "header" : "nowhere");
const marked = () => panel().hasAttribute("data-keyboard");
const inTransition = () => !!document.querySelector("#headlessui-portal-root [data-enter], #headlessui-portal-root [data-leave], #headlessui-portal-root [data-transition]");
const frames = async (n = 2) => {
  for (let i = 0; i < n; i++) await new Promise<void>((r) => requestAnimationFrame(() => r()));
};
const r = (n: number) => Math.round(n);
const r1 = (n: number) => Math.round(n * 10) / 10;
const engine = () => (navigator.userAgent.includes("Chrome") ? "chromium" : "webkit");

/* A finger's browser, or nothing in Storybook's own UI. Under the test runner
   a fine pointer throws, so a project that lost its touch screen fails. */
function touch(): RealInput | undefined {
  const real = realInputOrSkip();
  if (real && !matchMedia("(pointer: coarse)").matches) throw new Error("this check needs a coarse pointer: the storybook-touch project's");
  return real;
}

/** What a phone's `visualViewport` says, as far as Sheet reads it. */
type StandIn = EventTarget & { height: number; offsetTop: number; width: number; scale: number };
const OWN = Object.getOwnPropertyDescriptor(window, "visualViewport");
function standIn(): StandIn {
  const vv = Object.assign(new EventTarget(), { height: innerHeight, offsetTop: 0, width: innerWidth, scale: 1 });
  Object.defineProperty(window, "visualViewport", { value: vv, configurable: true });
  return vv;
}
async function move(vv: StandIn, to: { height: number; offsetTop?: number }, event: "resize" | "scroll" = "resize") {
  Object.assign(vv, { offsetTop: 0, ...to });
  vv.dispatchEvent(new Event(event));
  await frames(4);
}

async function at(real: RealInput, width: number, height: number, percent: number) {
  await real.page.viewport(width, height);
  await waitFor(() => expect([innerWidth, innerHeight]).toEqual([width, height]));
  document.documentElement.style.fontSize = percent === 100 ? "" : `${percent}%`;
  await frames();
}
async function restore(real: RealInput) {
  harness.open(false);
  await waitFor(() => expect(dialog()).toBeNull(), { timeout: 3000 });
  if (OWN) Object.defineProperty(window, "visualViewport", OWN);
  else delete (window as { visualViewport?: unknown }).visualViewport;
  document.documentElement.style.fontSize = "";
  await real.page.viewport(1280, 720);
}
/* Open and at rest: in place at the bottom, nothing running, focus on the
   close button, where an opening puts it. */
async function openSettled() {
  harness.open(true);
  await waitFor(() => expect(dialog()).not.toBeNull());
  await waitFor(
    () => {
      expect(inTransition()).toBe(false);
      expect(Math.abs(panel().getBoundingClientRect().bottom - innerHeight)).toBeLessThan(0.5);
      expect(document.activeElement?.getAttribute("aria-label")).toBe("Close");
    },
    { timeout: 3000 },
  );
  await frames();
}
async function closed() {
  harness.open(false);
  await waitFor(() => expect(dialog()).toBeNull(), { timeout: 3000 });
}

/* The field tapped, scrolled into the content's view first, as a reader
   would scroll to it. Whether the tap reached it: with no room for the
   field, it lands on whatever covers it. */
async function tapField(real: RealInput) {
  content().scrollTop += field().getBoundingClientRect().top - content().getBoundingClientRect().top - 8;
  await frames();
  await real.commands.realTap(FIELD);
  await frames(4);
  return document.activeElement === field();
}

/* How much of `el` doesn't show: above the content's top, or below its
   bottom or the keyboard. */
function out(el: Element) {
  const b = content().getBoundingClientRect();
  const vv = window.visualViewport!;
  const top = Math.max(b.top, vv.offsetTop);
  const bottom = Math.min(b.bottom, vv.offsetTop + vv.height);
  const e = el.getBoundingClientRect();
  return { above: Math.max(0, r(top - e.top)), below: Math.max(0, r(e.bottom - bottom)) };
}
const showing = () => {
  const b = content().getBoundingClientRect();
  const vv = window.visualViewport!;
  return r1(Math.min(b.bottom, vv.offsetTop + vv.height) - Math.max(b.top, vv.offsetTop));
};
const figures = () =>
  `header ${r1(zone().getBoundingClientRect().height)}, content showing ${showing()}, field ${r1(field().getBoundingClientRect().height)}, panel ${r1(panel().getBoundingClientRect().height)}, description in the ${where()}`;

/* Where the title row alone is over half the panel with the keyboard up,
   at 200% text: 224px of 268 at 320x568, where the title takes two lines,
   and 184 of 367 at 375x667, the handle's strip and the close button with
   a one-line title. The field's top shows there, 8px at most below the
   header, and no more fits. */
const TITLE_ROW_OVER_HALF = ["320x568 200%", "375x667 200%"];

export const TheFieldShowsWholeAboveTheKeyboard: Story = {
  render: () => <Words />,
  play: async () => {
    const real = touch();
    if (!real) return;
    const wrong: string[] = [];
    const seen: string[] = [];
    try {
      for (const [width, height] of [
        [320, 568],
        [375, 667],
      ]) {
        for (const percent of [100, 200]) {
          const size = `${width}x${height} ${percent}%`;
          await at(real, width, height, percent);
          const vv = standIn();
          await openSettled();
          if (!(await tapField(real))) {
            wrong.push(`${size}: the tap didn't reach the field, ${figures()}`);
            field().focus({ preventScroll: true });
          }
          await move(vv, { height: height - KEYBOARD });
          const up = `${size} up: ${figures()}`;
          seen.push(up);
          const titleRow = zone().getBoundingClientRect().height;
          const half = panel().getBoundingClientRect().height / 2;
          if (TITLE_ROW_OVER_HALF.includes(size)) {
            if (titleRow <= half) wrong.push(`${size}: the title row ${r1(titleRow)} isn't over half the panel, ${r1(half)}`);
            const top = field().getBoundingClientRect().top - Math.max(content().getBoundingClientRect().top, vv.offsetTop);
            if (top < -0.5 || top > 8.5) wrong.push(`${up}: the field's top ${r1(top)} below the content's`);
          } else {
            const o = out(field());
            if (o.above || o.below) wrong.push(`${up}: ${o.above} hidden above, ${o.below} below`);
          }
          if (where() !== "content") wrong.push(`${up}: the description didn't move`);
          if (!marked()) wrong.push(`${size} up: no data-keyboard`);
          if (scrollY !== 0) wrong.push(`${size}: the page scrolled ${scrollY}`);

          /* Down, the field still focused: the description back in the
             header where the header fits under 92dvh, which it doesn't at
             200% text. */
          await move(vv, { height });
          seen.push(`${size} down: ${figures()}`);
          if (marked()) wrong.push(`${size} down: data-keyboard`);
          const expected = percent === 100 ? "header" : "content";
          if (where() !== expected) wrong.push(`${size} down: the description in the ${where()}, not the ${expected}`);
          await closed();
        }
      }
    } finally {
      await restore(real);
    }
    console.info(`SHEET ROOM ${engine()} ${seen.join("; ")}`);
    await expect(seen).toHaveLength(8);
    await expect(wrong).toEqual([]);
  },
};

export const ThereIsRoomForTheFieldWithLargeText: Story = {
  render: () => <Words />,
  play: async () => {
    const real = touch();
    if (!real) return;
    const wrong: string[] = [];
    const seen: string[] = [];
    try {
      for (const [width, height] of [
        [320, 568],
        [375, 667],
      ]) {
        const size = `${width}x${height} 200%`;
        await at(real, width, height, 200);
        await openSettled();
        seen.push(`${size}: ${figures()}, content ${content().clientHeight}`);
        if (content().clientHeight < field().offsetHeight) wrong.push(`${size}: content ${content().clientHeight}, field ${field().offsetHeight}`);
        if (where() !== "content") wrong.push(`${size}: the description in the ${where()}`);
        await closed();
      }
    } finally {
      await restore(real);
    }
    console.info(`SHEET ROOM LARGE TEXT ${engine()} ${seen.join("; ")}`);
    await expect(seen).toHaveLength(2);
    await expect(wrong).toEqual([]);
  },
};

/* Each sheet opened at its size with the keyboard down, its field focused,
   then the keyboard raised; the description stays in the header. */
async function staysUp(real: RealInput, width: number, height: number) {
  await at(real, width, height, 100);
  const vv = standIn();
  await openSettled();
  field().focus({ preventScroll: true });
  await move(vv, { height: height - KEYBOARD });
  const header = zone().getBoundingClientRect().height;
  const box = panel().getBoundingClientRect().height;
  return { header, box, body: content().clientHeight, cut: content().scrollHeight - content().clientHeight > 1 };
}

export const TheDescriptionStaysWhereThereIsRoom: Story = {
  render: () => <OneLine />,
  play: async () => {
    const real = touch();
    if (!real) return;
    const wrong: string[] = [];
    const seen: string[] = [];
    try {
      const m = await staysUp(real, 375, 526);
      const got = `375x526 up: header ${r1(m.header)}, content ${m.body} of the panel's ${r1(m.box)}, description in the ${where()}`;
      seen.push(got);
      if (r1(m.header) !== 108 || r1(m.box) !== 226 || !m.cut) wrong.push(`${got}: not the case this checks, header 108 of 226 with something cut`);
      if (m.body < m.box / 2) wrong.push(`${got}: the content under half`);
      if (where() !== "header") wrong.push(`${got}: the description moved with the content over half`);
      if (!marked()) wrong.push(`${got}: no data-keyboard`);
      await closed();
    } finally {
      await restore(real);
    }
    console.info(`SHEET ROOM ONE LINE ${engine()} ${seen.join("; ")}`);
    await expect(seen).toHaveLength(1);
    await expect(wrong).toEqual([]);
  },
};

export const ASheetThatFitsIsntTouched: Story = {
  render: () => <Fits />,
  play: async () => {
    const real = touch();
    if (!real) return;
    const wrong: string[] = [];
    const seen: string[] = [];
    try {
      const m = await staysUp(real, 375, 667);
      const got = `375x667 up: header ${r1(m.header)} of the panel's ${r1(m.box)}, ${m.cut ? "something cut" : "nothing cut"}, description in the ${where()}`;
      seen.push(got);
      if (m.header <= (667 - KEYBOARD) / 2 || m.cut) wrong.push(`${got}: not the case this checks, a header over half of 367 with nothing cut`);
      if (where() !== "header") wrong.push(`${got}: the description moved with nothing cut`);
      if (!marked()) wrong.push(`${got}: no data-keyboard`);
      await closed();
    } finally {
      await restore(real);
    }
    console.info(`SHEET ROOM FITS ${engine()} ${seen.join("; ")}`);
    await expect(seen).toHaveLength(1);
    await expect(wrong).toEqual([]);
  },
};

/* Moved while the content doesn't fit, then the content shrinks until it
   would fit with the description back in the header: it goes back. */
export const TheDescriptionGoesBackWhenTheContentComesToFit: Story = {
  render: () => <Fits tall />,
  play: async () => {
    const real = touch();
    if (!real) return;
    const wrong: string[] = [];
    const seen: string[] = [];
    try {
      const m = await staysUp(real, 375, 667);
      const before = `375x667 up, the block in: header ${r1(m.header)}, ${m.cut ? "something cut" : "nothing cut"}, description in the ${where()}`;
      seen.push(before);
      if (where() !== "content") wrong.push(`${before}: not the case this checks, the description moved`);
      harness.tall(false);
      await frames(4);
      const cut = content().scrollHeight - content().clientHeight > 1;
      const after = `the block out: header ${r1(zone().getBoundingClientRect().height)} of the panel's ${r1(panel().getBoundingClientRect().height)}, ${cut ? "something cut" : "nothing cut"}, description in the ${where()}`;
      seen.push(after);
      if (where() !== "header") wrong.push(`${after}: the description stayed in the content`);
      if (cut) wrong.push(`${after}: something cut`);
      await closed();
    } finally {
      harness.tall(true);
      await restore(real);
    }
    console.info(`SHEET ROOM COMES TO FIT ${engine()} ${seen.join("; ")}`);
    await expect(seen).toHaveLength(2);
    await expect(wrong).toEqual([]);
  },
};

export const OneTapPressesTheButton: Story = {
  render: () => <Words />,
  play: async () => {
    const real = touch();
    if (!real) return;
    const wrong: string[] = [];
    const seen: string[] = [];
    try {
      for (const up of [true, false]) {
        for (const press of ["press and release", "tap"] as const) {
          const how = `keyboard ${up ? "up" : "down"}, ${press}`;
          await at(real, 375, 667, 100);
          const vv = standIn();
          await openSettled();
          await expect(await tapField(real)).toBe(true);
          if (up) await move(vv, { height: 667 - KEYBOARD });
          await real.userEvent.keyboard(" At low tide.");
          content().scrollTop = content().scrollHeight;
          await frames();
          harness.saves = 0;
          const pressedAt = r(save().getBoundingClientRect().top);
          let releasedAt = Number.NaN;
          document.addEventListener("pointerup", () => (releasedAt = r(save().getBoundingClientRect().top)), { once: true, capture: true });
          if (press === "tap") await real.commands.realTap(SAVE);
          else await real.commands.realClick(SAVE);
          await frames();
          const got = { saves: harness.saves, moved: releasedAt - pressedAt };
          seen.push(`${how}: ${JSON.stringify(got)}`);
          if (got.saves !== 1 || got.moved !== 0) wrong.push(`${how}: ${JSON.stringify(got)}`);
          if (up) {
            /* Still on the keyboard, which is still up, until it goes down. */
            if (r(panel().getBoundingClientRect().bottom) !== 667 - KEYBOARD) wrong.push(`${how}: bottom ${r1(panel().getBoundingClientRect().bottom)} after the press`);
            if (!marked()) wrong.push(`${how}: no data-keyboard after the press`);
            await move(vv, { height: 667 });
            if (r(panel().getBoundingClientRect().bottom) !== 667) wrong.push(`${how}: bottom ${r1(panel().getBoundingClientRect().bottom)} with the keyboard down`);
          }
          if (marked()) wrong.push(`${how}: data-keyboard with the keyboard down`);
          await closed();
        }
      }
    } finally {
      await restore(real);
    }
    console.info(`SHEET ONE TAP ${engine()} ${seen.join("; ")}`);
    await expect(seen).toHaveLength(4);
    await expect(wrong).toEqual([]);
  },
};

export const TheMarkFollowsTheKeyboard: Story = {
  render: () => <Words />,
  play: async () => {
    const real = touch();
    if (!real) return;
    const steps: string[] = [];
    const step = (name: string) => steps.push(`${name} ${marked() ? "marked" : "unmarked"}`);
    try {
      await at(real, 375, 667, 100);
      const vv = standIn();
      await openSettled();
      step("at rest");
      await expect(await tapField(real)).toBe(true);
      step("a field focused, no keyboard");
      await move(vv, { height: 667 - KEYBOARD });
      step("the keyboard up");
      await move(vv, { height: 667 - KEYBOARD, offsetTop: 120 }, "scroll");
      step("panned");
      field().blur();
      await frames();
      step("the field left, the keyboard up");
      await move(vv, { height: 667 });
      step("the keyboard down");
      await expect(await tapField(real)).toBe(true);
      await move(vv, { height: 667 - KEYBOARD });
      step("up again");
      await closed();
    } finally {
      await restore(real);
    }
    console.info(`SHEET MARK ${engine()} ${steps.join("; ")}`);
    await expect(steps).toEqual([
      "at rest unmarked",
      "a field focused, no keyboard unmarked",
      "the keyboard up marked",
      "panned marked",
      "the field left, the keyboard up marked",
      "the keyboard down unmarked",
      "up again marked",
    ]);
  },
};
