import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { Label, Radio, RadioGroup as HeadlessRadioGroup } from "@headlessui/react";
import { RadioTileGroup, type RadioTileOption } from "./RadioTileGroup";
import { RadioGroup } from "../RadioGroup/RadioGroup";
import { realInputOrSkip, type RealInput } from "../../../test/real-input";

/**
 * The name a screen reader hears for a RadioTileGroup given `aria-labelledby`,
 * in Chromium and WebKit: each name as Playwright computes it in the page
 * (`realAriaName`), and in Chromium also as its own accessibility tree hands
 * it over (`axStates`, in the `ax-tree` project), with the group's
 * description.
 *
 * - **A passed `aria-labelledby` names the group,** in every look: with no
 *   `label`, and over a visible `label`, which still shows. An explicit name
 *   wins over the visible one, as `aria-labelledby` wins over a `<label>` in
 *   HTML.
 * - **Without one, `label` names it,** as before.
 * - **A passed `aria-describedby` still joins the group's own description,**
 *   after the helper text.
 * - **The twins** are Headless UI's radio group as Roster drew it on 5.25:
 *   named by its `Label` over the passed id, and with no `Label`, not named
 *   at all.
 *
 * The expected names are literals, written from the requirement, not read
 * from the component.
 *
 * Checks, not documentation: hidden from the sidebar and the docs page.
 */
const meta = {
  title: "Molecules/RadioTileGroup/Names checks",
  tags: ["!dev", "!autodocs", "real-input", "ax-tree"],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const OPTIONS: RadioTileOption[] = [
  { value: "console", label: "Console", colorScheme: "primary" },
  { value: "pc", label: "PC", colorScheme: "teal" },
];
const noop = () => {};

function Groups() {
  return (
    <div style={{ display: "grid", gap: 16, width: 360 }}>
      <h3 id="names-setup">Your setup</h3>
      <p id="names-note">Pick the one you play on most.</p>
      <div data-case="outlined, label and id">
        <RadioTileGroup label="Platform" aria-labelledby="names-setup" options={OPTIONS} value="" onChange={noop} />
      </div>
      <div data-case="plain, id">
        <RadioTileGroup variant="plain" aria-labelledby="names-setup" options={OPTIONS} value="" onChange={noop} />
      </div>
      <div data-case="tinted, label and id">
        <RadioTileGroup variant="tinted" label="Platform" aria-labelledby="names-setup" options={OPTIONS} value="pc" onChange={noop} />
      </div>
      <div data-case="label">
        <RadioTileGroup label="Platform" options={OPTIONS} value="" onChange={noop} />
      </div>
      <div data-case="described">
        <RadioTileGroup
          label="Platform"
          aria-labelledby="names-setup"
          aria-describedby="names-note"
          helperText="You can change it later."
          options={OPTIONS}
          value=""
          onChange={noop}
        />
      </div>
      {/* The twins: Headless UI's group as Roster drew it on 5.25. */}
      <div data-case="twin, label and id">
        <HeadlessRadioGroup value="" onChange={noop} aria-labelledby="names-setup">
          <Label>Platform</Label>
          {OPTIONS.map((o) => (
            <Radio key={o.value} value={o.value}>
              {o.label}
            </Radio>
          ))}
        </HeadlessRadioGroup>
      </div>
      <div data-case="twin, id">
        <HeadlessRadioGroup value="" onChange={noop} aria-labelledby="names-setup">
          {OPTIONS.map((o) => (
            <Radio key={o.value} value={o.value}>
              {o.label}
            </Radio>
          ))}
        </HeadlessRadioGroup>
      </div>
      {/* Read, not pinned here: RadioGroup's own names check pins it. */}
      <div data-case="radio group, label and id">
        <RadioGroup label="Platform" aria-labelledby="names-setup" options={OPTIONS} value="" onChange={noop} />
      </div>
    </div>
  );
}

const CASES = [
  "outlined, label and id",
  "plain, id",
  "tinted, label and id",
  "label",
  "described",
  "twin, label and id",
  "twin, id",
  "radio group, label and id",
] as const;

type AX = (selectors: string[]) => Promise<{ role: string; name: string; description: string }[]>;

/* Each case's group: the page's name, and where it's read, the tree's name
   and description. */
async function read(real: RealInput) {
  const ax = (real.commands as unknown as { axStates?: AX }).axStates;
  const out: Record<string, string[]> = {};
  for (const c of CASES) {
    const group = document.querySelector<HTMLElement>(`[data-case="${c}"] [role="radiogroup"]`)!;
    const probe = `names-${Math.random().toString(36).slice(2)}`;
    group.setAttribute("data-names-probe", probe);
    try {
      const page = await real.commands.realAriaName(`[data-names-probe="${probe}"]`);
      const row = [`${page.role} "${page.name}"`];
      if (ax) {
        const [tree] = await ax([`[data-names-probe="${probe}"]`]);
        row.push(`${tree.role} "${tree.name}"`, `described "${tree.description}"`);
      }
      out[c] = row;
    } finally {
      group.removeAttribute("data-names-probe");
    }
  }
  return out;
}

export const APassedIdNamesTheGroup: Story = {
  render: () => <Groups />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    const got = await read(real);
    const engine = navigator.userAgent.includes("Chrome") ? "chromium" : "webkit";
    const tree = !!(real.commands as unknown as { axStates?: AX }).axStates;
    console.info(`TILE GROUP NAMES ${engine}${tree ? " with the tree" : ""} ${JSON.stringify(got)}`);
    /* The page's name; then, where it's read, the tree's name and description. */
    const named = (name: string, description = "") =>
      tree ? [`radiogroup "${name}"`, `radiogroup "${name}"`, `described "${description}"`] : [`radiogroup "${name}"`];
    await expect(got["outlined, label and id"]).toEqual(named("Your setup"));
    await expect(got["plain, id"]).toEqual(named("Your setup"));
    await expect(got["tinted, label and id"]).toEqual(named("Your setup"));
    await expect(got.label).toEqual(named("Platform"));
    await expect(got.described).toEqual(named("Your setup", "You can change it later. Pick the one you play on most."));
    /* The twins: the passed id lost, to the label or to nothing. */
    await expect(got["twin, label and id"]).toEqual(named("Platform"));
    await expect(got["twin, id"]).toEqual(named(""));
  },
};
