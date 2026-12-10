import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { RadioGroup, type RadioGroupProps } from "./RadioGroup";
import { realInputOrSkip } from "../../../test/real-input";
import { MAIN, STILL, apart, at, boxes, engine, past, restore, twin } from "../../../test/reflow";

/**
 * RadioGroup in a narrow column at 200% text: a word too long for the column
 * beside the radio breaks inside its label or description, and nothing runs
 * past the group. Measured as rendered in Chromium and WebKit, each group in a
 * card padded in `rem`, in a padded page, so the column narrows as the text
 * grows, as a card's does in an app.
 *
 * - **Nothing past the column,** at 320 and 375px, 100 and 200%, right to
 *   left too, down the page and across. The twin, `main`'s classes put back
 *   (`MAIN.radioGroup`), runs past at 320px and 200%: a word in "Steps or
 *   amounts are missing" past a 160px column, wider than the 104px beside
 *   the radio. By how much follows the fonts (3px on a Mac, 5.4 on Linux),
 *   so it isn't pinned.
 * - **Where it fits nothing moves:** at 320 to 1,280px, 100 and 200%, wherever
 *   the twin fits, every box and every line of words, to 0.05px.
 * - **A word too long for the whole column breaks** rather than running past.
 *
 * Checks, not documentation: hidden from the sidebar and the docs page. Story
 * styling is inline, so none of it ships in roster.css.
 */
const meta = {
  title: "Molecules/RadioGroup/Reflow checks",
  tags: ["!dev", "!autodocs", "real-input"],
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const REASONS = [
  { value: "duplicate", label: "We already have this one" },
  { value: "incomplete", label: "Steps or amounts are missing" },
  { value: "not-a-recipe", label: "Not a recipe" },
];
const GROUPS: Record<string, Partial<RadioGroupProps>> = {
  reasons: { label: "Why is it going back?", options: REASONS, helperText: "The cook will see this." },
  described: {
    label: "Who can see this group",
    options: [
      { value: "public", label: "Public", description: "Anyone can find and join it." },
      { value: "unlisted", label: "Unlisted", description: "Only people with the link." },
    ],
    errorMessage: "Choose who can see it.",
  },
  small: { label: "Size", size: "sm", options: REASONS },
  large: { label: "Size", size: "lg", options: REASONS },
  word: { label: "Diagnosis", options: [{ value: "p", label: "Pneumonoultramicroscopicsilicovolcanoconiosis" }, { value: "n", label: "None" }] },
};
const ORIENTATIONS = ["vertical", "horizontal"] as const;
const IDS = Object.keys(GROUPS).flatMap((id) => ORIENTATIONS.map((o) => `${id} ${o}`));
const noop = () => {};

/* A card in a page: 16px each side for the page, 2rem for the card, so at
   320px and 200% the column is 160px. */
function Groups() {
  return (
    <div style={{ padding: "8px 16px" }}>
      <style>{STILL}</style>
      {Object.entries(GROUPS).flatMap(([id, props]) =>
        ORIENTATIONS.map((orientation) => (
          <div key={`${id} ${orientation}`} data-card={`${id} ${orientation}`} style={{ padding: "2rem", border: "1px solid #e7e5e4", borderRadius: 12, marginBottom: 8 }}>
            <RadioGroup options={REASONS} value="incomplete" onChange={noop} orientation={orientation} {...props} />
          </div>
        )),
      )}
    </div>
  );
}

const card = (id: string) => document.querySelector<HTMLElement>(`[data-card="${id}"]`)!;
const group = (id: string) => card(id).querySelector<HTMLElement>('[role="radiogroup"]')!;
/* How far anything the group draws runs past the card's content box. */
const pastOf = (id: string) => past(card(id), group(id), true);

export const NothingRunsPastTheColumn: Story = {
  render: () => <Groups />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    const was = twin(MAIN.radioGroup);
    const now: string[] = [];
    const before: string[] = [];
    let read = 0;
    try {
      const sizes = [[320, 100, "ltr"], [320, 200, "ltr"], [375, 100, "ltr"], [375, 200, "ltr"], [320, 200, "rtl"]] as const;
      for (const [width, percent, dir] of sizes) {
        await at(real, width, percent, dir);
        for (const id of IDS) {
          read += 1;
          const p = pastOf(id);
          if (p.by > 0.05) now.push(`${width} ${percent}% ${dir} ${id}: ${p.by}px, ${p.what}`);
        }
        if (width === 320 && percent === 200 && dir === "ltr") {
          await was.on();
          for (const id of IDS) {
            const p = pastOf(id);
            if (p.by > 0.05) before.push(`${id}: ${p.by}px, ${p.what}`);
          }
          await was.off();
        }
      }
    } finally {
      was.remove();
      await restore(real);
    }
    const log = `RADIOGROUP PAST ${engine()} ${read} read; now: ${now.join("; ")}; main's at 320 and 200%: ${before.join("; ")}`;
    console.info(log);
    await expect(read, log).toBe(5 * IDS.length);
    await expect(now, log).toEqual([]);
    // The twin: main runs past the column, down the page and across; by how
    // much isn't pinned.
    await expect(before.find((b) => b.startsWith("reasons vertical:")), log).toBeDefined();
    await expect(before.find((b) => b.startsWith("reasons horizontal:")), log).toBeDefined();
    await expect(before.find((b) => b.startsWith("word vertical:")), log).toBeDefined();
  },
};

export const WhereItFitsNothingMoves: Story = {
  render: () => <Groups />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    const was = twin(MAIN.radioGroup);
    const moved: string[] = [];
    const read: string[] = [];
    try {
      const sizes: [number, number][] = [320, 375, 414, 640, 768, 1280].map((w) => [w, 100]);
      sizes.push([320, 200], [375, 200], [640, 200], [1280, 200]);
      for (const [width, percent] of sizes) {
        await at(real, width, percent);
        const nowBoxes = Object.fromEntries(IDS.map((id) => [id, boxes(group(id))]));
        await was.on();
        for (const id of IDS) {
          if (pastOf(id).by > 0.05) continue;
          read.push(`${width} ${percent}% ${id}`);
          const before = boxes(group(id));
          if (apart(nowBoxes[id], before) > 0.05) moved.push(`${width} ${percent}% ${id}`);
        }
        await was.off();
      }
    } finally {
      was.remove();
      await restore(real);
    }
    console.info(`RADIOGROUP UNCHANGED ${engine()} ${read.length} read, ${moved.length} moved: ${moved.join(", ")}`);
    // At 100% every group but the one long word fits main's at every width.
    await expect(read.filter((r) => r.includes(" 100% ") && !r.includes(" word ")).length).toBe(6 * (IDS.length - 2));
    await expect(read).toContain("320 200% small vertical");
    await expect(moved).toEqual([]);
  },
};

export const ALongWordBreaks: Story = {
  render: () => <Groups />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    const got: Record<string, unknown> = {};
    try {
      for (const dir of ["ltr", "rtl"] as const) {
        await at(real, 320, 200, dir);
        for (const id of ["word vertical", "word horizontal", "reasons vertical"]) {
          const label = [...group(id).querySelectorAll("label")].find((l) => /Pneumono|amounts/.test(l.textContent ?? ""))!;
          const range = document.createRange();
          range.selectNodeContents(label);
          got[`${dir} ${id}`] = { lines: new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size, past: pastOf(id).by };
        }
      }
    } finally {
      await restore(real);
    }
    console.info(`RADIOGROUP WORDS ${engine()} ${JSON.stringify(got)}`);
    for (const dir of ["ltr", "rtl"]) {
      for (const id of ["word vertical", "word horizontal", "reasons vertical"]) {
        const g = got[`${dir} ${id}`] as { lines: number; past: number };
        await expect(g.past).toBe(0);
        await expect(g.lines).toBeGreaterThan(1);
      }
    }
  },
};
