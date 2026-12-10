import { expect, waitFor } from "storybook/test";
import type { RealInput } from "./real-input";

/**
 * Readings for the reflow checks: what runs past its container, and every box
 * a component draws, read at a viewport width and a text size (the
 * `storybook-real-input` project, Chromium and WebKit). Test-only.
 */

export const STILL = "*,*::before,*::after{transition:none!important;animation:none!important}";

export const r2 = (n: number) => Math.round(n * 100) / 100;
export const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
export const engine = () => (navigator.userAgent.includes("Chrome") ? "chromium" : "webkit");

type Box = { l: number; r: number; t: number; b: number };
const boxOf = (r: DOMRect | Box): Box => ("left" in r ? { l: r.left, r: r.right, t: r.top, b: r.bottom } : r);

function* textNodes(root: Element) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) if (w.currentNode.textContent?.trim()) yield w.currentNode as Text;
}
const lineRects = (n: Text) => {
  const range = document.createRange();
  range.selectNodeContents(n);
  return [...range.getClientRects()].filter((r) => r.width);
};

/* What an element shows of a box: the box cut by every ancestor up to (not
   including) `stop` that clips its overflow, as a Badge's ellipsis does. */
const shown = (from: Element, box: Box, stop: Element): Box | null => {
  let b = box;
  for (let el = from.parentElement; el && el !== stop; el = el.parentElement) {
    const s = getComputedStyle(el);
    if (s.overflowX === "visible" && s.overflowY === "visible") continue;
    const c = boxOf(el.getBoundingClientRect());
    b = { l: Math.max(b.l, c.l), r: Math.min(b.r, c.r), t: Math.max(b.t, c.t), b: Math.min(b.b, c.b) };
    if (b.r <= b.l || b.b <= b.t) return null;
  }
  return b;
};

/** Everything drawn inside `root`: each element's boxes and each line of words, as shown. */
export const drawn = (root: Element, stop: Element = root) => {
  const out: { box: Box; what: string }[] = [];
  for (const el of [root, ...root.querySelectorAll("*")]) {
    if (el === stop) continue;
    for (const r of el.getClientRects()) {
      if (!r.width && !r.height) continue;
      const b = shown(el, boxOf(r), stop);
      if (b) out.push({ box: b, what: `${el.tagName.toLowerCase()} "${(el.textContent ?? "").trim().slice(0, 24)}"` });
    }
  }
  for (const n of textNodes(root)) {
    for (const r of lineRects(n)) {
      const b = shown(n as unknown as Element, boxOf(r), stop);
      if (b) out.push({ box: b, what: `words "${n.textContent!.trim().slice(0, 24)}"` });
    }
  }
  return out;
};

/**
 * How far anything drawn inside `root` runs past `container`'s border box, on
 * either side, and what runs furthest. Clipped overflow counts only where it
 * shows. With `content`, past its content box instead: into its padding.
 */
export const past = (container: Element, root: Element = container, content = false) => {
  const c = boxOf(container.getBoundingClientRect());
  if (content) {
    const s = getComputedStyle(container);
    c.l += parseFloat(s.paddingLeft) + parseFloat(s.borderLeftWidth);
    c.r -= parseFloat(s.paddingRight) + parseFloat(s.borderRightWidth);
  }
  let worst = { by: 0, what: "" };
  for (const { box, what } of drawn(root, container)) {
    const by = Math.max(box.r - c.r, c.l - box.l);
    if (by > worst.by) worst = { by, what };
  }
  return { by: r2(worst.by), what: worst.what };
};

/** Every element's box and every line of words inside `root`, against its corner. */
export const boxes = (root: Element) => {
  const o = boxOf(root.getBoundingClientRect());
  const rel = (b: Box) => [b.l - o.l, b.r - o.l, b.t - o.t, b.b - o.t].map(r2);
  return {
    elements: [root, ...root.querySelectorAll("*")].map((el) => [...el.getClientRects()].map((r) => rel(boxOf(r)))),
    words: [...textNodes(root)].map((n) => lineRects(n).map((r) => rel(boxOf(r)))),
  };
};

/** The most two readings differ by, number for number; Infinity if their shapes differ. */
export const apart = (a: unknown, b: unknown): number => {
  const [x, y] = [JSON.stringify(a), JSON.stringify(b)];
  if (x.replace(/-?[\d.]+/g, "#") !== y.replace(/-?[\d.]+/g, "#")) return Infinity;
  const [p, q] = [x.match(/-?[\d.]+/g) ?? [], y.match(/-?[\d.]+/g) ?? []];
  return Math.max(0, ...p.map((n, i) => Math.abs(Number(n) - Number(q[i]))));
};

/** Whether any line of words in `root` wraps onto a second line. */
export const wraps = (root: Element) => [...textNodes(root)].some((n) => new Set(lineRects(n).map((r) => Math.round(r.top))).size > 1);

export async function at(real: RealInput, width: number, percent: number, dir: "ltr" | "rtl" = "ltr", height = 900) {
  await real.page.viewport(width, height);
  await waitFor(() => expect(window.innerWidth).toBe(width));
  document.documentElement.style.fontSize = percent === 100 ? "" : `${percent}%`;
  document.documentElement.dir = dir;
  await frame();
  await frame();
}

export async function restore(real: RealInput) {
  document.documentElement.style.fontSize = "";
  document.documentElement.dir = "ltr";
  await real.page.viewport(1280, 720);
}

/**
 * A stylesheet putting `main`'s classes back on what a fix changed: the twin.
 * Off until `on()`; `off()` takes it away again. Unlayered, so it outranks
 * Roster's layered classes.
 */
export function twin(css: string) {
  const style = document.createElement("style");
  style.media = "not all";
  style.textContent = css;
  document.head.append(style);
  return {
    on: async () => {
      style.media = "all";
      await frame();
      await frame();
    },
    off: async () => {
      style.media = "not all";
      await frame();
      await frame();
    },
    remove: () => style.remove(),
  };
}

/**
 * `main`'s classes, put back over each of this branch's fixes: the twins.
 * Each by itself for the check of its own component, and all of them at once
 * for the readings of what fits, since one component's stories draw others.
 */
export const MAIN = {
  /* The row unwrapped, and `trailing` without `ms-auto`. */
  labeledDivider:
    ".rst\\:flex-wrap.rst\\:gap-3:has(> [role=presentation]){flex-wrap:nowrap}.rst\\:flex-wrap.rst\\:gap-3:has(> [role=presentation]) > .rst\\:ms-auto{margin-inline-start:0}",
  /* No `max-w-full` on the frame. */
  mediaPreview: ".rst\\:h-28.rst\\:shrink-0.rst\\:max-w-full{max-width:none}",
  /* The title's column a plain `<div>`. */
  dialog: ".rst\\:justify-between > .rst\\:wrap-anywhere{min-width:auto;overflow-wrap:normal}",
  /* The meta row with no `min-w-0`. */
  moderationQueue: "[data-queue-item] .rst\\:items-baseline > .rst\\:min-w-0{min-width:auto}",
  /* The item's column no query container, so the narrow step and bar never
     apply: the frame, `lg`'s padding, and buttons at their own widths. */
  moderationQueueNarrow: "[data-queue-item] .rst\\:\\@container{container-type:normal}",
  /* No item marked narrow by its labels: with no probe to measure, the
     script never marks one, as on `main`. Takes a frame more than the rest
     to land, since the mark moves in the frame after a resize. */
  moderationQueueByLabel: "[data-queue-probe]{display:none}",
  /* An option's label column with no `wrap-anywhere`. */
  radioGroup: "[role=radiogroup] .rst\\:wrap-anywhere{overflow-wrap:normal}",
  /* A Disclosure's title with no `min-w-0`. */
  disclosure: "button[aria-expanded] > .rst\\:min-w-0.rst\\:flex-1.rst\\:text-left{min-width:auto}",
};
export const ALL_MAIN = Object.values(MAIN).join("");
