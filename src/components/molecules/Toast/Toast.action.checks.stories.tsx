import { useEffect, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import { Toast } from "./Toast";
import { Toaster } from "./Toaster";
import { toast } from "./toast-api";
import { Button } from "../../atoms/Button/Button";
import { realInputOrSkip, type RealInput } from "../../../test/real-input";
import { at, engine, frame, past, restore } from "../../../test/reflow";

/**
 * A toast's action, and a toast that's leaving, checked with a real mouse,
 * real keys and real viewports in Chromium and WebKit.
 *
 * A dismissed toast stays mounted until react-hot-toast removes it, a second
 * later, faded out over the first 200ms. Through 5.32.0 it took presses all
 * that time, so a double click on Undo ran it twice.
 *
 * - **A leaving toast takes no press.** A double click on a button in it runs
 *   the handler once, and so does a press 100ms into the fade, where the
 *   faded button still is. These use a button the app put in the message, as
 *   apps did before `action`, so they say the same thing on `main`, where
 *   the handler runs twice.
 * - **A leaving toast takes no focus,** and focus inside it goes back where it
 *   came from, or to the page when that's gone.
 * - **Focus inside holds the toast,** as the pointer over it always did, and
 *   the pointer leaving doesn't end the hold while focus is still inside.
 * - **`action`:** a Roster Button after the message, 44px to press, read with
 *   the message; it runs once and dismisses, and `false` keeps the toast up.
 * - **At 320px and 200% text,** light and dark, short and long messages:
 *   nothing scrolls sideways and nothing leaves the toast.
 *
 * Checks, not documentation: hidden from the sidebar and the docs page.
 */
const meta = {
  title: "Molecules/Toast/Action checks",
  tags: ["!dev", "!autodocs", "real-input"],
  parameters: { layout: "padded" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

let removeOrigin = () => {};

function Page({ dark = false }: { dark?: boolean }) {
  const [gone, setGone] = useState(false);
  useEffect(() => {
    removeOrigin = () => setGone(true);
    toast.remove();
    return () => {
      toast.remove();
    };
  }, []);
  return (
    <div className={dark ? "dark" : undefined}>
      <h1 data-check="away">Leagues</h1>
      {!gone && (
        <button type="button" data-check="origin">
          Delete Wildcats
        </button>
      )}
      <Toaster position="bottom-center" />
    </div>
  );
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const toastOf = (text: string) =>
  [...document.querySelectorAll<HTMLElement>("[data-roster-toaster] [aria-live]")].find((el) =>
    el.textContent?.includes(text),
  ) ?? null;
/* `rst:opacity-0` is the leave on `main` and here alike. */
const leaving = (el: HTMLElement | null) => !!el && el.className.includes("rst:opacity-0");
const where = () => {
  const el = document.activeElement as HTMLElement | null;
  if (!el || el === document.body) return "body";
  if (el.closest("[data-roster-toaster]")) return `${el.textContent?.trim() || el.getAttribute("aria-label")} in the toast`;
  if (el.dataset.check) return el.dataset.check;
  return el.tagName.toLowerCase();
};

/* The way apps put Undo in a toast before `action`, minus MegaSquad's own
   once-flag: a Button in the message that dismisses and counts. */
function handRolled(count: { n: number }, duration = 10_000, after = () => {}) {
  return toast.success(
    (t) => (
      <span>
        Deleted Wildcats.{" "}
        <Button
          size="sm"
          variant="outline"
          colorScheme="neutral"
          data-check="undo"
          onClick={() => {
            count.n++;
            after();
            toast.dismiss(t.id);
          }}
        >
          Undo
        </Button>
      </span>
    ),
    { duration },
  );
}

/* The button `action` draws, marked so the real mouse can find it. */
async function markAction(label: string) {
  let button: HTMLElement | null = null;
  await waitFor(() => {
    button = [...document.querySelectorAll<HTMLElement>("[data-roster-toaster] button")].find(
      (b) => b.textContent?.trim() === label,
    ) ?? null;
    expect(button, `no "${label}" button in the toast`).not.toBeNull();
  });
  button!.setAttribute("data-check", "action");
  return button!;
}

/* The pointer off the toasts: it stays where the last story left it, and
   resting over a toast holds it, rightly. */
async function setUp(real: RealInput) {
  await real.page.viewport(375, 700);
  await frame();
  await real.commands.realHover('[data-check="away"]');
}

/* Option+Tab in WebKit: Safari's Tab reaches text fields only, by default. */
const TAB = () => (engine() === "chromium" ? "Tab" : "Alt+Tab");
const BACK = () => (engine() === "chromium" ? "Shift+Tab" : "Alt+Shift+Tab");

/* Focus on the origin, then Tab: the toast is the last thing on the page. */
async function tabIn(real: RealInput) {
  document.querySelector<HTMLElement>('[data-check="origin"]')!.focus();
  await real.commands.realPress([TAB()]);
  await waitFor(() => expect(where()).toMatch(/in the toast$/));
}

export const ADoubleClickOnALeavingToastRunsOnce: Story = {
  render: () => <Page />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    await setUp(real);
    const count = { n: 0 };
    handRolled(count);
    await waitFor(() => expect(toastOf("Deleted Wildcats.")).not.toBeNull());
    await wait(400);
    await real.commands.realClick('[data-check="undo"]', { count: 2 });
    await wait(300);
    await expect(count.n, "presses that ran").toBe(1);
  },
};

export const APressDuringTheFadeLandsNowhere: Story = {
  render: () => <Page />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    await setUp(real);
    const count = { n: 0 };
    handRolled(count);
    await waitFor(() => expect(toastOf("Deleted Wildcats.")).not.toBeNull());
    await wait(400);
    await real.commands.realClick('[data-check="undo"]');
    await wait(100);
    /* Still there and leaving: the press below is into the fade. */
    const el = toastOf("Deleted Wildcats.");
    await expect(leaving(el), "the toast is leaving").toBe(true);
    await real.commands.realClick('[data-check="undo"]', { blind: true });
    await wait(300);
    await expect(count.n, "presses that ran").toBe(1);
    await expect(el!.hasAttribute("inert"), "the leaving toast is inert").toBe(true);
  },
};

export const FocusGoesBackWhereItCameFromAndCantReturn: Story = {
  render: () => <Page />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    await setUp(real);
    const count = { n: 0 };
    handRolled(count);
    await waitFor(() => expect(toastOf("Deleted Wildcats.")).not.toBeNull());
    await tabIn(real);
    await real.commands.realPress(["Enter"]);
    await waitFor(() => expect(leaving(toastOf("Deleted Wildcats."))).toBe(true));
    await expect(where(), "focus after Undo").toBe("origin");
    /* Tab again while it fades: nothing in the toast takes focus. */
    await real.commands.realPress([TAB()]);
    await wait(50);
    await expect(where(), "Tab during the leave").not.toMatch(/in the toast$/);
    await expect(count.n).toBe(1);
  },
};

export const WithNowhereToGoBackFocusGoesToThePage: Story = {
  render: () => <Page />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    await setUp(real);
    const count = { n: 0 };
    handRolled(count, 10_000, () => removeOrigin());
    await waitFor(() => expect(toastOf("Deleted Wildcats.")).not.toBeNull());
    await tabIn(real);
    await real.commands.realPress(["Enter"]);
    await waitFor(() => expect(leaving(toastOf("Deleted Wildcats."))).toBe(true));
    await waitFor(() => expect(document.querySelector('[data-check="origin"]')).toBeNull());
    await expect(where(), "focus after Undo, its origin gone").toBe("body");
  },
};

export const FocusInsideHoldsTheToast: Story = {
  render: () => <Page />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    await setUp(real);
    handRolled({ n: 0 }, 1200);
    await waitFor(() => expect(toastOf("Deleted Wildcats.")).not.toBeNull());
    await tabIn(real);
    await wait(2000);
    await expect(leaving(toastOf("Deleted Wildcats.")), "left with focus inside").toBe(false);
    await real.commands.realPress([BACK()]);
    await expect(where()).toBe("origin");
    await waitFor(() => expect(leaving(toastOf("Deleted Wildcats."))).toBe(true), { timeout: 3000 });
  },
};

export const ThePointerLeavingDoesntEndAHoldByFocus: Story = {
  render: () => <Page />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    await setUp(real);
    handRolled({ n: 0 }, 1200);
    await waitFor(() => expect(toastOf("Deleted Wildcats.")).not.toBeNull());
    await real.commands.realHover('[data-check="undo"]');
    await tabIn(real);
    await real.commands.realHover('[data-check="away"]');
    await wait(2000);
    await expect(leaving(toastOf("Deleted Wildcats.")), "left after the pointer did, focus inside").toBe(false);
    await real.commands.realPress([BACK()]);
    await waitFor(() => expect(leaving(toastOf("Deleted Wildcats."))).toBe(true), { timeout: 3000 });
  },
};

export const TheActionRunsOnceAndDismisses: Story = {
  render: () => <Page />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    await setUp(real);
    let runs = 0;
    toast.success("Deleted Wildcats.", { action: { label: "Undo", onClick: () => void runs++ } });
    const button = await markAction("Undo");
    const el = toastOf("Deleted Wildcats.")!;
    /* Read with the message, in the toast's live region. */
    await expect(el.getAttribute("aria-live")).toBe("polite");
    await expect(el.textContent).toMatch(/Deleted Wildcats\.\s*Undo/);
    await expect(await real.commands.realAriaName('[data-check="action"]')).toEqual({ role: "button", name: "Undo" });
    /* 28px drawn, 44 to press: just inside each edge of the 44 it's the
       button, and just outside it isn't. Read once the toast has slid in. */
    await wait(400);
    const b = button.getBoundingClientRect();
    await expect(Math.round(b.height)).toBe(28);
    const cx = b.left + b.width / 2;
    const cy = b.top + b.height / 2;
    for (const dy of [-21.5, 21.5]) {
      await expect(document.elementFromPoint(cx, cy + dy), `${dy} from the middle`).toBe(button);
    }
    for (const dy of [-23, 23]) {
      await expect(document.elementFromPoint(cx, cy + dy), `${dy} from the middle`).not.toBe(button);
    }
    await real.commands.realClick('[data-check="action"]', { count: 2 });
    await waitFor(() => expect(leaving(el)).toBe(true));
    await wait(300);
    await expect(runs, "runs of onClick").toBe(1);
  },
};

export const ReturningFalseKeepsTheToastUp: Story = {
  render: () => <Page />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    await setUp(real);
    let runs = 0;
    toast.error("Couldn't save.", {
      action: {
        label: "Try again",
        onClick: () => {
          runs++;
          return false;
        },
      },
    });
    await markAction("Try again");
    await wait(400);
    await real.commands.realClick('[data-check="action"]');
    await wait(400);
    const el = toastOf("Couldn't save.")!;
    await expect(leaving(el), "left after false").toBe(false);
    await real.commands.realClick('[data-check="action"]');
    await expect(runs).toBe(2);
  },
};

const SHORT = "Deleted Wildcats.";
const LONG =
  "Deleted Sunday Night Wildcats Fantasy League 2026, with its fourteen members and three seasons of picks.";
const VIEWS: [number, number][] = [
  [320, 100],
  [320, 200],
  [375, 200],
];

function reflow(dark: boolean): Story {
  return {
    render: () => <Page dark={dark} />,
    play: async () => {
      const real = realInputOrSkip();
      if (!real) return;
      try {
        for (const [width, percent] of VIEWS) {
          await at(real, width, percent, "ltr", 700);
          for (const message of [SHORT, LONG]) {
            toast.remove();
            toast.success(message, { action: { label: "Undo", onClick: () => {} }, duration: Infinity });
            await waitFor(() => expect(toastOf(message)).not.toBeNull());
            await wait(400);
            const el = toastOf(message)!;
            const button = [...el.querySelectorAll("button")].find((x) => x.textContent?.trim() === "Undo")!;
            await expect(button, "the toast's own Undo").toBeDefined();
            const view = `${width}px ${percent}% ${dark ? "dark" : "light"} ${message === SHORT ? "short" : "long"}`;
            const r = el.getBoundingClientRect();
            await expect(document.documentElement.scrollWidth, `${view}: scrolls sideways`).toBeLessThanOrEqual(window.innerWidth);
            await expect(r.left, `${view}: toast off the left`).toBeGreaterThanOrEqual(0);
            await expect(r.right, `${view}: toast off the right`).toBeLessThanOrEqual(window.innerWidth);
            const out = past(el);
            await expect(out.by, `${view}: ${out.what} past the toast`).toBeLessThanOrEqual(0.5);
            const b = button.getBoundingClientRect();
            await expect(b.bottom, `${view}: the button below the toast`).toBeLessThanOrEqual(r.bottom);
            /* On the first line: the icon, the dismiss control, and the
               button where it sits beside the message, centered on the
               message's first line of words. */
            const mid = (q: DOMRect) => (q.top + q.bottom) / 2;
            const words = [...el.querySelectorAll("div")].find((d) => d.childNodes[0]?.nodeType === 3)!;
            const range = document.createRange();
            range.selectNodeContents(words.childNodes[0]);
            const line = range.getClientRects()[0];
            const on = [["icon", el.querySelector("svg")!], ["dismiss", el.querySelector("button[aria-label]")]] as [string, Element | null][];
            if (b.top < line.bottom) on.push(["button", button]);
            for (const [name, part] of on) {
              if (!part) continue;
              const off = Math.abs(mid(part.getBoundingClientRect()) - mid(line));
              await expect(off, `${view}: the ${name} off the first line by ${off.toFixed(2)}px`).toBeLessThanOrEqual(1);
            }
          }
        }
      } finally {
        await restore(real);
      }
    },
  };
}

export const NothingLeavesTheToastLight = reflow(false);
export const NothingLeavesTheToastDark = reflow(true);

/* Every tone, soft and solid, light and dark: the action's label against what
   it sits on, at rest and hovered, 4.5:1; its border against the toast, 3:1.
   Colors are read as painted: each computed value drawn on a canvas over the
   toast's own fill, so oklch and color-mix come back as the pixels they are. */
const TONES = ["success", "error", "amber", "info", "primary", "neutral"] as const;
const FILLS = ["soft", "solid"] as const;

function Grid() {
  return (
    <div className="rst:flex rst:flex-col rst:gap-4">
      {[false, true].map((dark) => (
        <div key={String(dark)} className={dark ? "dark rst:bg-gray-950 rst:p-4" : "rst:p-4"}>
          {FILLS.map((variant) =>
            TONES.map((tone) => (
              <Toast
                key={`${variant}-${tone}`}
                data-cell={`${tone} ${variant} ${dark ? "dark" : "light"}`}
                colorScheme={tone}
                variant={variant}
                className="rst:mb-2"
                action={{ label: "Undo", onClick: () => {} }}
              >
                Deleted Wildcats.
              </Toast>
            )),
          )}
        </div>
      ))}
    </div>
  );
}

const canvas = () => {
  const c = document.createElement("canvas");
  c.width = c.height = 1;
  return c.getContext("2d", { willReadFrequently: true })!;
};
/* Paints `layers` bottom to top on one pixel and reads it back. */
function paint(...layers: string[]): [number, number, number] {
  const ctx = canvas();
  ctx.clearRect(0, 0, 1, 1);
  for (const color of layers) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 1, 1);
  }
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return [r, g, b];
}
const lum = ([r, g, b]: number[]) => {
  const c = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a: number[], b: number[]) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100;
};

export const TheActionReadsOnEveryToast: Story = {
  render: () => <Grid />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    await frame();
    const rows: string[] = [];
    const fails: string[] = [];
    for (const cell of document.querySelectorAll<HTMLElement>("[data-cell]")) {
      const button = cell.querySelector("button")!;
      const t = getComputedStyle(cell);
      const bs = getComputedStyle(button);
      /* The toast's fill over the page behind it, then the button's own. */
      const page = cell.closest(".dark") ? getComputedStyle(cell.parentElement!).backgroundColor : "#ffffff";
      const toast = paint("#ffffff", page, t.backgroundColor);
      const rest = paint("#ffffff", page, t.backgroundColor, bs.backgroundColor);
      /* Hover as the class emits it: the label's color at 10%, over the toast. */
      const hover = paint("#ffffff", page, t.backgroundColor, `color-mix(in oklab, ${bs.color} 10%, transparent)`);
      const label = paint("#ffffff", page, t.backgroundColor, bs.color);
      const border = paint("#ffffff", page, t.backgroundColor, bs.borderTopColor);
      const r = { rest: ratio(label, rest), hover: ratio(label, hover), border: ratio(border, toast) };
      rows.push(`| ${cell.dataset.cell!.split(" ").join(" | ")} | ${r.rest} | ${r.hover} | ${r.border} |`);
      if (r.rest < 4.5 || r.hover < 4.5) fails.push(`${cell.dataset.cell} label ${r.rest} / ${r.hover}`);
      if (r.border < 3) fails.push(`${cell.dataset.cell} border ${r.border}`);
    }
    console.info(`ACTION CONTRAST ${engine()}\n${rows.join("\n")}`);
    await expect(rows).toHaveLength(24);
    await expect(fails, fails.join("; ")).toEqual([]);
  },
};
