import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import {
  Combobox as HeadlessCombobox,
  ComboboxButton,
  ComboboxInput,
  ComboboxOption,
  ComboboxOptions,
  Field,
  Label,
} from "@headlessui/react";
import { Combobox } from "./Combobox";
import { realInputOrSkip, type RealInput } from "../../../test/real-input";
import { untilFrame } from "../../../test/settle";

/**
 * The names a screen reader hears for Combobox, its input and toggle closed
 * and its list open, in Chromium and WebKit: each name as Playwright computes
 * it in the page (`realAriaName`), and in Chromium also as its own
 * accessibility tree hands it over (`axStates`, in the `ax-tree` project).
 *
 * - **An open list is named by its field:** "Time zone", the label, not "Show
 *   options for Time zone", the toggle that Headless UI names it by. Through
 *   5.34.2 that was the name with a visible `label`. With an `aria-label`
 *   alone, by that, as since 5.32. A caller's `aria-labelledby` names it over
 *   either.
 * - **The input and the toggle keep their names:** "Time zone" and "Show
 *   options for Time zone".
 * - **The twin** is Combobox's wiring on 5.34.2, written out in Headless UI:
 *   its open list is named by the toggle.
 *
 * The expected names are literals, written from the requirement, not read
 * from the component.
 *
 * Checks, not documentation: hidden from the sidebar and the docs page.
 */
const meta = {
  title: "Atoms/Combobox/Names checks",
  tags: ["!dev", "!autodocs", "real-input", "ax-tree"],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const OPTIONS = [
  { value: "utc", label: "UTC" },
  { value: "accra", label: "Africa/Accra" },
  { value: "chicago", label: "America/Chicago" },
];
const noop = () => {};

/* The twin: Combobox on 5.34.2 with a visible label, its list left to Headless UI. */
function Twin() {
  return (
    <Field>
      <Label>Time zone</Label>
      <HeadlessCombobox value="utc" onChange={noop}>
        <ComboboxInput displayValue={() => "UTC"} />
        <ComboboxButton aria-label="Show options for Time zone">
          <span aria-hidden="true">▾</span>
        </ComboboxButton>
        <ComboboxOptions anchor="bottom start" modal={false}>
          {OPTIONS.map((o) => (
            <ComboboxOption key={o.value} value={o.value}>
              {o.label}
            </ComboboxOption>
          ))}
        </ComboboxOptions>
      </HeadlessCombobox>
    </Field>
  );
}

function Fields() {
  return (
    <div style={{ display: "grid", gap: 16, width: 320 }}>
      <div data-case="label">
        <Combobox label="Time zone" options={OPTIONS} value="utc" onChange={noop} />
      </div>
      <div data-case="aria-label">
        <Combobox aria-label="Time zone" options={OPTIONS} value="utc" onChange={noop} />
      </div>
      <div data-case="label and aria-label">
        <Combobox label="Time zone" aria-label="Unused" options={OPTIONS} value="utc" onChange={noop} />
      </div>
      <div data-case="aria-labelledby">
        <span id="combobox-names-zone">Home zone</span>
        <Combobox label="Time zone" aria-labelledby="combobox-names-zone" options={OPTIONS} value="utc" onChange={noop} />
      </div>
      <div data-case="twin">
        <Twin />
      </div>
    </div>
  );
}

const CASES = ["label", "aria-label", "label and aria-label", "aria-labelledby", "twin"] as const;
type Case = (typeof CASES)[number];
const part = (c: Case, tag: "input" | "button") => document.querySelector<HTMLElement>(`[data-case="${c}"] ${tag}`)!;
const listbox = () => document.querySelector<HTMLElement>('[role="listbox"]');

type AX = (selectors: string[]) => Promise<{ role: string; name: string }[]>;
/* The tree's name for an element, in the `ax-tree` project; null elsewhere. */
async function treeName(real: RealInput, el: HTMLElement): Promise<string | null> {
  const ax = (real.commands as unknown as { axStates?: AX }).axStates;
  if (!ax) return null;
  const probe = `names-${Math.random().toString(36).slice(2)}`;
  el.setAttribute("data-ax-probe", probe);
  try {
    const [state] = await ax([`[data-ax-probe="${probe}"]`]);
    return `${state.role} "${state.name}"`;
  } finally {
    el.removeAttribute("data-ax-probe");
  }
}

/* The name Playwright computes for an element, in either engine. */
async function pageName(real: RealInput, el: HTMLElement): Promise<string> {
  const probe = `names-${Math.random().toString(36).slice(2)}`;
  el.setAttribute("data-names-probe", probe);
  try {
    const { role, name } = await real.commands.realAriaName(`[data-names-probe="${probe}"]`);
    return `${role} "${name}"`;
  } finally {
    el.removeAttribute("data-names-probe");
  }
}

/* The page's name and, where there is one, the tree's. */
async function namesOf(real: RealInput, el: HTMLElement) {
  return [await pageName(real, el), await treeName(real, el)].filter((n): n is string => n !== null);
}

/* Each case's input and toggle, then, opened by a real click on the toggle,
   its list. */
async function readAll(real: RealInput) {
  const out: Record<string, { input: string[]; toggle: string[]; list: string[] }> = {};
  for (const c of CASES) {
    const input = await namesOf(real, part(c, "input"));
    const toggle = await namesOf(real, part(c, "button"));
    part(c, "button").setAttribute("data-names-open", "");
    await real.commands.realClick("[data-names-open]");
    part(c, "button").removeAttribute("data-names-open");
    await untilFrame(() => listbox(), `${c}: the list opens`);
    const list = await namesOf(real, listbox()!);
    await real.commands.realPress(["Escape"]);
    await untilFrame(() => !listbox(), `${c}: the list closes`);
    out[c] = { input, toggle, list };
  }
  return out;
}

export const AnOpenListIsNamedByItsField: Story = {
  render: () => <Fields />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    const got = await readAll(real);
    const engine = navigator.userAgent.includes("Chrome") ? "chromium" : "webkit";
    const tree = !!(real.commands as unknown as { axStates?: AX }).axStates;
    const log = JSON.stringify(got);
    console.info(`COMBOBOX NAMES ${engine}${tree ? " with the tree" : ""} ${log}`);
    /* The page's name first; the tree's after it, where it's read. */
    const both = (name: string) => (tree ? [name, name] : [name]);
    const field = {
      input: both('combobox "Time zone"'),
      toggle: both('button "Show options for Time zone"'),
      list: both('listbox "Time zone"'),
    };
    await expect(got.label, log).toEqual(field);
    await expect(got["aria-label"], log).toEqual(field);
    /* Given both, the label names all three. */
    await expect(got["label and aria-label"], log).toEqual(field);
    /* A caller's ids name the input and the list over the label. */
    await expect(got["aria-labelledby"], log).toEqual({ ...field, input: both('combobox "Home zone"'), list: both('listbox "Home zone"') });
    /* The twin: the same input and toggle, its open list named by the toggle. */
    await expect(got.twin, log).toEqual({ ...field, list: both('listbox "Show options for Time zone"') });
  },
};
