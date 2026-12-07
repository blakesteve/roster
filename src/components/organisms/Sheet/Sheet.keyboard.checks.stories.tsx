import { useEffect, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import { Sheet } from "./Sheet";
import { Input } from "../../atoms/Input/Input";
import { Textarea } from "../../atoms/Textarea/Textarea";
import { Button } from "../../atoms/Button/Button";
import { realInputOrSkip, type RealInput } from "../../../test/real-input";

/**
 * A form in a sheet with a phone's keyboard up, checked rendered in Chromium
 * and WebKit, and again under reduced motion in Chromium.
 *
 * Neither engine here has an on-screen keyboard, so the page's
 * `visualViewport` is a stand-in that says what a phone's does: the same
 * width, 300px shorter once a field has focus, and panned down by the
 * browser. Everything else is the real layout: the fixed boxes, the cap, the
 * content's own scroll, at 320x568, 375x667 and 390x844, at 100% and 200%
 * text.
 *
 * - **The panel's bottom is the visual viewport's,** to a pixel, with the
 *   whole panel inside it, as the keyboard comes up and after the browser
 *   pans; the twin is 5.25's Sheet, whose bottom stays the layout
 *   viewport's, 300px down, behind the keyboard.
 * - **The focused field shows:** each of the six, focused in turn with the
 *   keyboard up, sits below the header and above the keyboard, by the
 *   content's own scroll; the page never scrolls. A field taller than the
 *   room there shows its top. Save, the last control, is above the keyboard
 *   with the content scrolled to its end, and scrolled to, it shows.
 * - **The room is small at 320x568 and 200%:** the title takes two lines,
 *   and the header 225 of the 268px above the keyboard, so the content
 *   shows 43px, and a field or Save, 80px tall there, shows only its top.
 *   The log says how much shows at each size.
 * - **With the keyboard down the sheet is back** where it was before any of
 *   it, to the pixel. **With no keyboard nothing moves:** a field focused
 *   with the stand-in at full height, with no `visualViewport` at all, or
 *   with the browser's own, a desktop's, leaves the panel's box as it was at
 *   rest, its style as it was once the field is left, and the content
 *   unscrolled: each field is focused with `preventScroll`, so any scroll
 *   would be the sheet's.
 * - **No transition:** the bottom is there on the frame after the keyboard's
 *   `resize`, and nothing on the panel or its box is animating then, with
 *   motion and under reduced motion.
 * - **Nor for the description:** a long one leaves the header for the
 *   content on that same frame, and goes back once the keyboard is down,
 *   with nothing in the panel animating either way.
 *
 * Checks, not documentation: hidden from the sidebar and the docs page.
 */
const meta = {
  title: "Organisms/Sheet/Keyboard checks",
  tags: ["!dev", "!autodocs", "real-input", "reduced-motion"],
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const KEYBOARD = 300;
const SIZES: [number, number][] = [
  [320, 568],
  [375, 667],
  [390, 844],
];
const FIELDS = ["Name", "Email", "Phone", "Street", "City", "Anything else"];

const control: { open: (open: boolean) => void } = { open: () => {} };

function Form() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    control.open = setOpen;
  }, []);
  return (
    <div style={{ padding: 16 }}>
      <p>The page behind the sheet.</p>
      <Sheet isOpen={open} onClose={() => setOpen(false)} title="Your details">
        <div className="rst:flex rst:flex-col rst:gap-3">
          <Input label="Name" />
          <Input label="Email" type="email" />
          <Input label="Phone" type="tel" />
          <Input label="Street" />
          <Input label="City" />
          <Textarea label="Anything else" rows={3} />
          <div className="rst:flex rst:justify-end">
            <Button>Save</Button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}

/* A header that leaves the content less than half the panel with the
   keyboard up at 320x568: the description moves into the content. */
function Described() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    control.open = setOpen;
  }, []);
  return (
    <div style={{ padding: 16 }}>
      <p>The page behind the sheet.</p>
      <Sheet
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Add a note"
        description="Say what this is for in a few words. They show beside it in the list, where everyone on the team can read them. You can change them until the list closes on Sunday at midnight, your time."
      >
        <div className="rst:flex rst:flex-col rst:gap-3">
          <div style={{ height: 240 }}>Two things to choose from.</div>
          <Textarea label="A few words" rows={3} />
          <Button>Save</Button>
        </div>
      </Sheet>
    </div>
  );
}

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]');
const panel = () => document.querySelector<HTMLElement>('[data-testid="sheet-panel"]')!;
const content = () => document.querySelector<HTMLElement>('[data-testid="sheet-content"]')!;
const field = (name: string) =>
  [...panel().querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea")].find((el) => el.labels?.[0]?.textContent === name)!;
const save = () => [...panel().querySelectorAll("button")].find((b) => b.textContent === "Save")!;
const inTransition = () => !!document.querySelector("#headlessui-portal-root [data-enter], #headlessui-portal-root [data-leave], #headlessui-portal-root [data-transition]");
const r1 = (n: number) => Math.round(n * 10) / 10;

/** What a phone's `visualViewport` says, as far as Sheet reads it. */
type StandIn = EventTarget & { height: number; offsetTop: number; width: number; scale: number };
function standIn(): StandIn {
  const vv = Object.assign(new EventTarget(), { height: innerHeight, offsetTop: 0, width: innerWidth, scale: 1 });
  Object.defineProperty(window, "visualViewport", { value: vv, configurable: true });
  return vv;
}
function noVisualViewport() {
  Object.defineProperty(window, "visualViewport", { value: undefined, configurable: true });
}
/* The browser's own, put back as it was. Chromium has it on `window` itself,
   so taking the stand-in off would leave none. */
const OWN = Object.getOwnPropertyDescriptor(window, "visualViewport");
function realVisualViewport() {
  if (OWN) Object.defineProperty(window, "visualViewport", OWN);
  else delete (window as { visualViewport?: unknown }).visualViewport;
}

async function move(vv: StandIn, to: { height: number; offsetTop: number }, event: "resize" | "scroll" = "resize") {
  Object.assign(vv, to);
  vv.dispatchEvent(new Event(event));
  await frame();
  await frame();
}

async function at(real: RealInput, width: number, height: number, percent: number) {
  await real.page.viewport(width, height);
  await waitFor(() => expect([innerWidth, innerHeight]).toEqual([width, height]));
  document.documentElement.style.fontSize = percent === 100 ? "" : `${percent}%`;
  await frame();
  await frame();
}
async function restore(real: RealInput) {
  control.open(false);
  await waitFor(() => expect(dialog()).toBeNull(), { timeout: 3000 });
  realVisualViewport();
  document.documentElement.style.fontSize = "";
  await real.page.viewport(1280, 720);
}
/* Open and at rest: in place at the bottom, opaque, nothing running. Not
   merely "no transition", which is also true on the frame before the
   entrance starts. */
async function openSettled() {
  control.open(true);
  await waitFor(() => expect(dialog()).not.toBeNull());
  await waitFor(
    () => {
      const p = panel();
      expect(inTransition()).toBe(false);
      expect(p.matches("[data-closed]")).toBe(false);
      expect(Math.abs(p.getBoundingClientRect().bottom - innerHeight)).toBeLessThan(0.5);
      expect(getComputedStyle(p).opacity).toBe("1");
      expect(p.getAnimations().filter((a) => a.playState === "running")).toHaveLength(0);
    },
    { timeout: 3000 },
  );
  await frame();
}
async function closed() {
  control.open(false);
  await waitFor(() => expect(dialog()).toBeNull(), { timeout: 3000 });
}

const box = (el: Element) => {
  const r = el.getBoundingClientRect();
  return [r.left, r.top, r.width, r.height].map(r1);
};
const engine = () => (navigator.userAgent.includes("Chrome") ? "chromium" : "webkit");
const motion = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "reduced" : "motion");
const animating = () =>
  [panel(), panel().parentElement!].flatMap((el) => el.getAnimations()).filter((a) => a.playState === "running").length;

/* The part of the content that shows: below the header, inside the visual viewport. */
function showing(vv: StandIn) {
  const c = content().getBoundingClientRect();
  return { top: Math.max(c.top, vv.offsetTop), bottom: Math.min(c.bottom, vv.offsetTop + vv.height) };
}
/**
 * Where an element is against that part: "in" when all of it is, or, for
 * one taller than the part, when its top is at the part's top, 8px in at
 * most, as the sheet leaves a focused field.
 */
function shows(el: Element, vv: StandIn) {
  const { top, bottom } = showing(vv);
  const r = el.getBoundingClientRect();
  if (r.top >= top - 0.5 && r.bottom <= bottom + 0.5) return "in";
  if (r.height > bottom - top && r.top >= top - 0.5 && r.top <= top + 8.5) return "in";
  return `out: ${r1(r.top)} to ${r1(r.bottom)}, showing ${r1(top)} to ${r1(bottom)}`;
}

export const TheSheetSitsOnTheKeyboard: Story = {
  render: () => <Form />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    const wrong: string[] = [];
    const seen: string[] = [];
    /* How much of the content shows with the keyboard up: the rest is the header's. */
    const room: string[] = [];
    try {
      for (const [width, height] of SIZES) {
        for (const percent of [100, 200]) {
          const where = `${width}x${height} ${percent}%`;
          await at(real, width, height, percent);
          const vv = standIn();
          await openSettled();
          const atRest = box(panel());

          // A field focused, then the keyboard up, the browser leaving the visual viewport at the top.
          field("Name").focus();
          await frame();
          await move(vv, { height: height - KEYBOARD, offsetTop: 0 });
          const bottom = () => r1(panel().getBoundingClientRect().bottom);
          const top = () => r1(panel().getBoundingClientRect().top);
          if (bottom() !== height - KEYBOARD) wrong.push(`${where} up: bottom ${bottom()}, keyboard at ${height - KEYBOARD}`);
          if (top() < 0) wrong.push(`${where} up: top ${top()}`);
          if (animating()) wrong.push(`${where} up: ${animating()} animating`);
          seen.push(`${where} ${bottom()}`);

          // Each field in turn, the keyboard staying up.
          for (const name of FIELDS) {
            field(name).focus();
            await frame();
            await frame();
            const s = shows(field(name), vv);
            if (s !== "in") wrong.push(`${where} ${name} ${s}`);
          }
          if (scrollY !== 0) wrong.push(`${where}: the page scrolled ${scrollY}`);

          /* Save: scrolled to the end, it's above the keyboard, not behind
             it; and scrolled to, it shows. */
          content().scrollTop = content().scrollHeight;
          await frame();
          const end = save().getBoundingClientRect().bottom;
          if (end > showing(vv).bottom + 0.5) wrong.push(`${where} Save at the end: bottom ${r1(end)}, showing to ${r1(showing(vv).bottom)}`);
          content().scrollTop += save().getBoundingClientRect().top - showing(vv).top;
          await frame();
          const sv = shows(save(), vv);
          if (sv !== "in") wrong.push(`${where} Save ${sv}`);
          room.push(`${where} ${r1(showing(vv).bottom - showing(vv).top)} of ${r1(vv.height)}`);

          // Panned: the browser moves the visual viewport down 120px.
          await move(vv, { height: height - KEYBOARD, offsetTop: 120 }, "scroll");
          if (bottom() !== height - KEYBOARD + 120) wrong.push(`${where} panned: bottom ${bottom()}, keyboard at ${height - KEYBOARD + 120}`);
          if (top() < 120 - 0.5) wrong.push(`${where} panned: top ${top()}, visible from 120`);

          // The keyboard down, the field still focused: back where it was.
          await move(vv, { height, offsetTop: 0 });
          if (JSON.stringify(box(panel())) !== JSON.stringify(atRest)) wrong.push(`${where} down: ${box(panel())} was ${atRest}`);
          await closed();
        }
      }
    } finally {
      await restore(real);
    }
    console.info(`SHEET KEYBOARD ${engine()} ${motion()} bottoms ${seen.join("; ")}; content showing ${room.join("; ")}`);
    await expect(seen).toHaveLength(SIZES.length * 2);
    await expect(wrong).toEqual([]);
  },
};

type Kind = "full height" | "none" | "the browser's own";
function nothingMoves(kind: Kind): Story {
  return {
    render: () => <Form />,
    play: async () => {
      const real = realInputOrSkip();
      if (!real) return;
      const wrong: string[] = [];
      let read = 0;
      try {
        for (const [width, height] of SIZES) {
          for (const percent of [100, 200]) {
            const where = `${width}x${height} ${percent}%`;
            await at(real, width, height, percent);
            if (kind === "full height") standIn();
            else if (kind === "none") noVisualViewport();
            else realVisualViewport();
            await openSettled();
            const atRest = box(panel());
            const style = panel().getAttribute("style");
            for (const name of FIELDS) {
              /* With no scroll of the browser's own, which WebKit makes a
                 frame or so later: any scroll after this is the sheet's. */
              const scrolled = content().scrollTop;
              field(name).focus({ preventScroll: true });
              await frame();
              await frame();
              read += 1;
              if (content().scrollTop !== scrolled) wrong.push(`${where} ${name}: content scrolled ${scrolled} to ${content().scrollTop}`);
              if (JSON.stringify(box(panel())) !== JSON.stringify(atRest)) wrong.push(`${where} ${name}: ${box(panel())} was ${atRest}`);
              if (panel().parentElement!.style.bottom) wrong.push(`${where} ${name}: bottom ${panel().parentElement!.style.bottom}`);
              if (scrollY !== 0) wrong.push(`${where} ${name}: the page scrolled ${scrollY}`);
            }
            (document.activeElement as HTMLElement).blur();
            await frame();
            if (panel().getAttribute("style") !== style) wrong.push(`${where}: style ${panel().getAttribute("style")} was ${style}`);
            await closed();
          }
        }
      } finally {
        await restore(real);
      }
      console.info(`SHEET NO KEYBOARD ${kind} ${engine()} ${motion()} ${read} read, visualViewport ${typeof window.visualViewport}`);
      await expect(read).toBe(SIZES.length * 2 * FIELDS.length);
      await expect(wrong).toEqual([]);
    },
  };
}

/** A stand-in that stays the page's height: a field focused, no keyboard. */
export const NothingMovesAtFullHeight = nothingMoves("full height");
/** No `visualViewport` at all. */
export const NothingMovesWithNoVisualViewport = nothingMoves("none");
/** The browser's own, a desktop's: the layout viewport's size. */
export const NothingMovesOnADesktop = nothingMoves("the browser's own");

export const NothingAnimatesTheDescriptionsMove: Story = {
  render: () => <Described />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    const wrong: string[] = [];
    const running = () => panel().getAnimations({ subtree: true }).filter((a) => a.playState === "running").length;
    const describedBy = () => document.getElementById(dialog()!.getAttribute("aria-describedby") ?? "")!;
    const where = () => (content().contains(describedBy()) ? "content" : "header");
    try {
      await at(real, 320, 568, 100);
      const vv = standIn();
      await openSettled();
      field("A few words").focus({ preventScroll: true });
      /* The field's own focus styles, done before the keyboard comes. */
      await waitFor(() => expect(running()).toBe(0));
      Object.assign(vv, { height: 568 - KEYBOARD, offsetTop: 0 });
      vv.dispatchEvent(new Event("resize"));
      await frame();
      if (where() !== "content") wrong.push(`up: the description in the ${where()}`);
      if (r1(panel().getBoundingClientRect().bottom) !== 568 - KEYBOARD) wrong.push(`up: bottom ${r1(panel().getBoundingClientRect().bottom)}`);
      if (running()) wrong.push(`up: ${running()} animating`);
      Object.assign(vv, { height: 568 });
      vv.dispatchEvent(new Event("resize"));
      await frame();
      if (where() !== "header") wrong.push(`down: the description in the ${where()}`);
      if (r1(panel().getBoundingClientRect().bottom) !== 568) wrong.push(`down: bottom ${r1(panel().getBoundingClientRect().bottom)}`);
      if (running()) wrong.push(`down: ${running()} animating`);
      await closed();
    } finally {
      await restore(real);
    }
    console.info(`SHEET DESCRIPTION MOVE ${engine()} ${motion()} ${wrong.length} wrong`);
    await expect(wrong).toEqual([]);
  },
};
