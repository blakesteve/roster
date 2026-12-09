import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import { Field, Label, Listbox, ListboxButton, ListboxOption, ListboxOptions } from "@headlessui/react";
import { Select } from "./Select";
import { MultiSelect } from "../MultiSelect/MultiSelect";
import { realInputOrSkip, type RealInput } from "../../../test/real-input";

/**
 * The names a screen reader hears for Select and MultiSelect, closed and
 * open, in Chromium and WebKit: each name as Playwright computes it in the
 * page (`realAriaName`), and in Chromium also as its own accessibility tree
 * hands it over (`axStates`, in the `ax-tree` project).
 *
 * - **An open list is named by its field:** "Sport", the label, not "Zone 1",
 *   the value on the button that opened it. With no visible label, by the
 *   field's `aria-label`. In MultiSelect too.
 * - **A trigger is named by its field, then its value:** "Sport Zone 1", from
 *   the label or, with no label, from the field's `aria-label`, and in
 *   MultiSelect "Sports NFL, NBA". Through 5.30.0 an `aria-label` alone landed
 *   on the wrapper, which has no role, and the trigger was named by its value
 *   alone: "Zone 1". With both, the label wins, for the trigger and the list.
 * - **The twin** is Headless UI's listbox as Roster drew it on 5.25: its open
 *   list is named by its button, the value.
 *
 * The expected names are literals, written from the requirement, not read
 * from the component.
 *
 * Checks, not documentation: hidden from the sidebar and the docs page.
 */
const meta = {
  title: "Atoms/Select/Names checks",
  tags: ["!dev", "!autodocs", "real-input", "ax-tree"],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const ZONES = [
  { value: "zone-1", label: "Zone 1" },
  { value: "zone-2", label: "Zone 2" },
  { value: "zone-3", label: "Zone 3" },
];
const SPORTS = [
  { value: "nfl", label: "NFL" },
  { value: "nba", label: "NBA" },
  { value: "mlb", label: "MLB" },
];
const noop = () => {};

/* The twin: Headless UI's listbox as Roster drew it on 5.25. */
function HeadlessDefaults() {
  return (
    <Field>
      <Label>Sport</Label>
      <Listbox value="zone-1" onChange={noop}>
        <ListboxButton>Zone 1</ListboxButton>
        <ListboxOptions anchor="bottom start">
          {ZONES.map((o) => (
            <ListboxOption key={o.value} value={o.value}>
              {o.label}
            </ListboxOption>
          ))}
        </ListboxOptions>
      </Listbox>
    </Field>
  );
}

function Fields() {
  return (
    <div style={{ display: "grid", gap: 16, width: 320 }}>
      <div data-case="select">
        <Select label="Sport" options={ZONES} value="zone-1" onChange={noop} />
      </div>
      <div data-case="select, aria-label">
        <Select aria-label="Sport" options={ZONES} value="zone-1" onChange={noop} />
      </div>
      <div data-case="multi">
        <MultiSelect label="Sports" options={SPORTS} value={["nfl", "nba"]} onChange={noop} />
      </div>
      <div data-case="multi, aria-label">
        <MultiSelect aria-label="Sports" options={SPORTS} value={["nfl", "nba"]} onChange={noop} />
      </div>
      <div data-case="select, label and aria-label">
        <Select label="Sport" aria-label="League" options={ZONES} value="zone-1" onChange={noop} />
      </div>
      <div data-case="multi, label and aria-label">
        <MultiSelect label="Sports" aria-label="Leagues" options={SPORTS} value={["nfl", "nba"]} onChange={noop} />
      </div>
      <div data-case="twin">
        <HeadlessDefaults />
      </div>
    </div>
  );
}

const CASES = [
  "select",
  "select, aria-label",
  "multi",
  "multi, aria-label",
  "select, label and aria-label",
  "multi, label and aria-label",
  "twin",
] as const;
type Case = (typeof CASES)[number];
const trigger = (c: Case) => document.querySelector<HTMLElement>(`[data-case="${c}"] button[aria-haspopup="listbox"]`)!;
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

/* Each case's trigger and, opened by a real click, its list: the page's names
   and, where there is one, the tree's. */
async function readAll(real: RealInput) {
  const out: Record<string, { trigger: string[]; list: string[] }> = {};
  for (const c of CASES) {
    const t = trigger(c);
    const triggerNames = [await pageName(real, t), await treeName(real, t)].filter((n): n is string => n !== null);
    t.setAttribute("data-names-open", "");
    /* Near the end, clear of a MultiSelect's chips, whose dismiss buttons take a press. */
    await real.commands.realClick(`[data-names-open]`, { fx: 0.9, fy: 0.5 });
    t.removeAttribute("data-names-open");
    await waitFor(() => expect(listbox()).not.toBeNull());
    const l = listbox()!;
    const listNames = [await pageName(real, l), await treeName(real, l)].filter((n): n is string => n !== null);
    await real.commands.realPress(["Escape"]);
    await waitFor(() => expect(listbox()).toBeNull());
    out[c] = { trigger: triggerNames, list: listNames };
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
    console.info(`SELECT NAMES ${engine}${tree ? " with the tree" : ""} ${JSON.stringify(got)}`);
    /* The page's name first; the tree's after it, where it's read. */
    const both = (name: string) => (tree ? [name, name] : [name]);
    await expect(got.select).toEqual({ trigger: both('button "Sport Zone 1"'), list: both('listbox "Sport"') });
    await expect(got["select, aria-label"]).toEqual({ trigger: both('button "Sport Zone 1"'), list: both('listbox "Sport"') });
    await expect(got.multi).toEqual({ trigger: both('button "Sports NFL, NBA"'), list: both('listbox "Sports"') });
    await expect(got["multi, aria-label"]).toEqual({ trigger: both('button "Sports NFL, NBA"'), list: both('listbox "Sports"') });
    /* Given both, the label names the trigger and the list. */
    await expect(got["select, label and aria-label"]).toEqual({ trigger: both('button "Sport Zone 1"'), list: both('listbox "Sport"') });
    await expect(got["multi, label and aria-label"]).toEqual({ trigger: both('button "Sports NFL, NBA"'), list: both('listbox "Sports"') });
    /* No field's wrapper carries an `aria-label`: it names a div with no role. */
    await expect(document.querySelectorAll('[data-case] > [aria-label]').length).toBe(0);
    /* The twin: the same trigger, its open list named by the value. */
    await expect(got.twin).toEqual({ trigger: both('button "Sport Zone 1"'), list: both('listbox "Zone 1"') });
  },
};
