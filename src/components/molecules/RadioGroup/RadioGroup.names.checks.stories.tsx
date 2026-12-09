import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { RadioGroup, type RadioGroupOption } from "./RadioGroup";
import { realInputOrSkip, type RealInput } from "../../../test/real-input";

/**
 * The name a screen reader hears for a RadioGroup given `aria-labelledby`, in
 * Chromium and WebKit: each name as Playwright computes it in the page
 * (`realAriaName`), and in Chromium also as its own accessibility tree hands
 * it over (`axStates`, in the `ax-tree` project), with the group's
 * description. RadioTileGroup's names check is the same, for the tiles.
 *
 * - **A passed `aria-labelledby` names the group,** with no `label`, and over
 *   a visible `label`, which still shows, in both orientations. An explicit
 *   name wins over the visible one, as `aria-labelledby` wins over a `<label>`
 *   in HTML.
 * - **Without one, `label` names it,** as before.
 * - **A passed `aria-describedby` still joins the group's own description,**
 *   after the helper text.
 *
 * Through 5.30.0 Headless UI wrote over the passed id, with `label`'s or with
 * nothing, so on that code the first three cases read "Platform", "" and
 * "Platform".
 *
 * The expected names are literals, written from the requirement, not read
 * from the component.
 *
 * Checks, not documentation: hidden from the sidebar and the docs page.
 */
const meta = {
  title: "Molecules/RadioGroup/Names checks",
  tags: ["!dev", "!autodocs", "real-input", "ax-tree"],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const OPTIONS: RadioGroupOption[] = [
  { value: "console", label: "Console" },
  { value: "pc", label: "PC" },
];
const noop = () => {};

function Groups() {
  return (
    <div style={{ display: "grid", gap: 16, width: 360 }}>
      <h3 id="radio-names-setup">Your setup</h3>
      <p id="radio-names-note">Pick the one you play on most.</p>
      <div data-case="label and id">
        <RadioGroup label="Platform" aria-labelledby="radio-names-setup" options={OPTIONS} value="" onChange={noop} />
      </div>
      <div data-case="id">
        <RadioGroup aria-labelledby="radio-names-setup" options={OPTIONS} value="" onChange={noop} />
      </div>
      <div data-case="horizontal, label and id">
        <RadioGroup
          orientation="horizontal"
          label="Platform"
          aria-labelledby="radio-names-setup"
          options={OPTIONS}
          value="pc"
          onChange={noop}
        />
      </div>
      <div data-case="label">
        <RadioGroup label="Platform" options={OPTIONS} value="" onChange={noop} />
      </div>
      <div data-case="described">
        <RadioGroup
          label="Platform"
          aria-labelledby="radio-names-setup"
          aria-describedby="radio-names-note"
          helperText="You can change it later."
          options={OPTIONS}
          value=""
          onChange={noop}
        />
      </div>
    </div>
  );
}

const CASES = ["label and id", "id", "horizontal, label and id", "label", "described"] as const;

type AX = (selectors: string[]) => Promise<{ role: string; name: string; description: string }[]>;

/* Each case's group: the page's name, and where it's read, the tree's name
   and description. */
async function read(real: RealInput) {
  const ax = (real.commands as unknown as { axStates?: AX }).axStates;
  const out: Record<string, string[]> = {};
  for (const c of CASES) {
    const group = document.querySelector<HTMLElement>(`[data-case="${c}"] [role="radiogroup"]`)!;
    const probe = `radio-names-${Math.random().toString(36).slice(2)}`;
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
    console.info(`RADIO GROUP NAMES ${engine}${tree ? " with the tree" : ""} ${JSON.stringify(got)}`);
    /* The page's name; then, where it's read, the tree's name and description. */
    const named = (name: string, description = "") =>
      tree ? [`radiogroup "${name}"`, `radiogroup "${name}"`, `described "${description}"`] : [`radiogroup "${name}"`];
    await expect(got["label and id"]).toEqual(named("Your setup"));
    await expect(got.id).toEqual(named("Your setup"));
    await expect(got["horizontal, label and id"]).toEqual(named("Your setup"));
    await expect(got.label).toEqual(named("Platform"));
    await expect(got.described).toEqual(named("Your setup", "You can change it later. Pick the one you play on most."));
    /* The label still shows where the passed id names the group. */
    await expect(document.querySelector(`[data-case="label and id"]`)?.textContent).toContain("Platform");
  },
};
