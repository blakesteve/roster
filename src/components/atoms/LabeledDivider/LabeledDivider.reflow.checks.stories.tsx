import type { Meta, StoryObj } from "@storybook/react-vite";
import { composeStories } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { LabeledDivider, type LabeledDividerProps } from "./LabeledDivider";
import * as stories from "./LabeledDivider.stories";
import { realInputOrSkip } from "../../../test/real-input";
import { ALL_MAIN, MAIN, STILL, apart, at, boxes, engine, past, restore, twin, wraps } from "../../../test/reflow";

/**
 * LabeledDivider at 320px and 200% text: when its labels don't fit on one line
 * with the room around the rule, `trailing` takes a line of its own, at the far
 * end, and nothing runs past the column. Measured as rendered in Chromium and
 * WebKit, each divider read as it is and with `main`'s classes put back (the
 * twin: the row unwrapped, `trailing` without `ms-auto`).
 *
 * - **Nothing is pushed:** five dividers in a page's padded column at 320px,
 *   100% and 200%, 375px at 200%, and right to left. The twin: with `main`'s
 *   classes, "Every part" and its count run past at 320px and 200%.
 * - **Wrapped, `trailing` sits at the far end** below the label's line, both
 *   ways round and right to left, and the rule still runs beside the label.
 *   At 768px and 100% the same dividers are one line.
 * - **What fits is unchanged:** every divider in every LabeledDivider story and
 *   in these checks, at 320 to 1,280px, 100% and 200%, wherever `main`'s fits
 *   on one line with no label's words wrapped: every element and every line of
 *   words to 0.05px.
 *
 * Checks, not documentation: hidden from the sidebar and the docs page. Story
 * styling is inline, so none of it ships in roster.css.
 */
const meta = {
  title: "Atoms/LabeledDivider/Reflow checks",
  tags: ["!dev", "!autodocs", "real-input"],
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/* As a page sets them: in a column padded 1.5rem a side, 224px at 320px and
   200% text. */
const CASES: Record<string, LabeledDividerProps> = {
  count: { label: "Every part", trailing: "40 components · v5.28.0" },
  end: { align: "end", label: "Archive", trailing: "2 projects" },
  long: { label: "Everything shipped in 2026", trailing: "12" },
  only: { label: "Selected work" },
  endLong: { align: "end", label: "Components and their tokens", trailing: "40 exported" },
};

const ROOT = "[data-reflow] div:has(> [role=presentation])";

function Cases() {
  return (
    <div data-reflow="">
      <style>{STILL}</style>
      {Object.entries(CASES).map(([id, props]) => (
        <div key={id} data-case={id} style={{ padding: "0.75rem 1.5rem" }}>
          <LabeledDivider {...props} />
        </div>
      ))}
    </div>
  );
}

const composed = Object.entries(composeStories(stories));
function Everything() {
  return (
    <div data-reflow="">
      <style>{STILL}</style>
      {composed.map(([name, Story]) => (
        <div key={name} data-story={name} style={{ padding: "1rem" }}>
          <Story />
        </div>
      ))}
      {Object.entries(CASES).map(([id, props]) => (
        <div key={id} data-case={id} style={{ padding: "0.75rem 1.5rem" }}>
          <LabeledDivider {...props} />
        </div>
      ))}
    </div>
  );
}

const divider = (id: string) => document.querySelector(`[data-case="${id}"] ${ROOT.replace("[data-reflow] ", "")}`)!;

export const NothingIsPushed: Story = {
  render: () => <Cases />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    const was = twin(MAIN.labeledDivider);
    const now: string[] = [];
    let read = 0;
    let before = { by: 0, what: "" };
    try {
      for (const [width, percent, dir] of [[320, 100, "ltr"], [320, 200, "ltr"], [375, 200, "ltr"], [320, 200, "rtl"]] as const) {
        await at(real, width, percent, dir);
        for (const id of Object.keys(CASES)) {
          read += 1;
          const p = past(divider(id));
          if (p.by > 0.05) now.push(`${width} ${percent}% ${dir} ${id}: ${p.by}px, ${p.what}`);
        }
        if (width === 320 && percent === 200 && dir === "ltr") {
          await was.on();
          before = past(divider("count"));
          await was.off();
        }
      }
    } finally {
      was.remove();
      await restore(real);
    }
    console.info(`LABELED DIVIDER PAST ${engine()} ${read} read; main's "count" at 320 and 200%: ${before.by}px, ${before.what}`);
    await expect(read).toBe(4 * 5);
    await expect(now).toEqual([]);
    // The twin: main's runs past.
    await expect(before.by).toBeGreaterThan(20);
  },
};

/* A divider's parts: its label, its rule and its trailing words. */
const parts = (id: string) => {
  const root = divider(id);
  const rule = root.querySelector(":scope > [role=presentation]")!.getBoundingClientRect();
  const [label, trailing] = [...root.children].filter((c) => c.getAttribute("role") !== "presentation").map((c) => c.getBoundingClientRect());
  return { col: root.getBoundingClientRect(), rule, label, trailing };
};

export const TrailingWrapsToTheFarEnd: Story = {
  render: () => <Cases />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    const wrapped: string[] = [];
    const flat: string[] = [];
    try {
      for (const dir of ["ltr", "rtl"] as const) {
        await at(real, 320, 200, dir);
        for (const id of ["count", "end"]) {
          const { col, rule, label, trailing } = parts(id);
          const far = (r: DOMRect) => (dir === "ltr" ? col.right - r.right : r.left - col.left);
          const near = (r: DOMRect) => (dir === "ltr" ? r.left - col.left : col.right - r.right);
          const fault = [
            trailing.top < label.bottom - 0.5 && "trailing beside the label",
            Math.abs(far(trailing)) > 0.5 && `trailing ${far(trailing).toFixed(1)}px from the far end`,
            (rule.top < label.top || rule.bottom > label.bottom) && "rule off the label's line",
            id === "count" && Math.abs(far(rule)) > 0.5 && `rule ${far(rule).toFixed(1)}px from the far end`,
            id === "end" && Math.abs(near(rule)) > 0.5 && `rule ${near(rule).toFixed(1)}px from the near end`,
            id === "end" && Math.abs(far(label)) > 0.5 && `label ${far(label).toFixed(1)}px from the far end`,
            rule.width < 8 && `rule ${rule.width.toFixed(1)}px`,
          ].filter(Boolean);
          wrapped.push(`${dir} ${id}: ${fault.join(", ") || "ok"} (trailing ${trailing.width.toFixed(1)} of ${col.width.toFixed(1)}px)`);
        }
      }
      /* At 100% "count" needs 294px for one line, more than 320px leaves it. */
      await at(real, 768, 100);
      for (const id of ["count", "end"]) {
        const { label, trailing } = parts(id);
        const middle = (r: DOMRect) => r.top + r.height / 2;
        flat.push(`${id}: ${Math.abs(middle(label) - middle(trailing)) <= 0.5 ? "one line" : "two lines"}`);
      }
    } finally {
      await restore(real);
    }
    console.info(`LABELED DIVIDER WRAPPED ${engine()} ${wrapped.join("; ")}; at 768px and 100%: ${flat.join(", ")}`);
    for (const w of wrapped) await expect(w).toMatch(/: ok \(/);
    // "end"'s count is narrower than the column, so its place is ms-auto's.
    await expect(wrapped.filter((w) => w.includes(" end: ") && !/trailing (\S+) of \1px/.test(w)).length).toBe(2);
    await expect(flat).toEqual(["count: one line", "end: one line"]);
  },
};

export const WhatFitsIsUnchanged: Story = {
  render: () => <Everything />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    const was = twin(ALL_MAIN);
    const moved: string[] = [];
    const read: string[] = [];
    try {
      for (const percent of [100, 200]) {
        for (const width of [320, 375, 768, 1280]) {
          await at(real, width, percent);
          const roots = [...document.querySelectorAll(ROOT)];
          await was.on();
          const before = roots.map((r) => (past(r).by <= 0.05 && !wraps(r) ? boxes(r) : null));
          await was.off();
          roots.forEach((r, i) => {
            if (!before[i]) return;
            const host = r.closest("[data-story], [data-case]")!;
            const where = `${width} ${percent}% ${host.getAttribute("data-story") ?? host.getAttribute("data-case")} #${i}`;
            read.push(where);
            const off = apart(boxes(r), before[i]);
            if (off > 0.05) moved.push(`${where}: ${off}px`);
          });
        }
      }
    } finally {
      was.remove();
      await restore(real);
    }
    const all = document.querySelectorAll(ROOT).length;
    console.info(`LABELED DIVIDER UNCHANGED ${engine()} ${composed.length} stories, ${all} dividers; ${read.length} of ${all * 8} readings fit in main's, ${moved.length} moved`);
    // Every divider fits at 1,280px and 100%, so every one is read there.
    await expect(read.filter((r) => r.startsWith("1280 100% ")).length).toBe(all);
    await expect(moved).toEqual([]);
  },
};
