import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { Combobox } from "./Combobox";
import { realInputOrSkip } from "../../../test/real-input";
import { untilFrame } from "../../../test/settle";

/**
 * A Combobox reopened after a pick, under a real keyboard and mouse in
 * Chromium and WebKit.
 *
 * - **The next opening starts from the full list,** not from what was typed
 *   before the pick, when the app keeps state of its own beside the value, as
 *   one recording its picks does. Through 5.34.3 the typed text was cleared by
 *   the panel's Transition `afterLeave`, which never came when the app
 *   re-rendered as the list closed: reopened, the list still showed only what
 *   matched "nb", 1 option of 3.
 * - With the value alone in state, as the twin, it started from the full list
 *   before and still does.
 *
 * Every wait is counted in frames.
 *
 * Checks, not documentation: hidden from the sidebar and the docs page.
 */
const meta = {
  title: "Atoms/Combobox/Reopen checks",
  tags: ["!dev", "!autodocs", "real-input"],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const OPTIONS = [
  { value: "nfl", label: "NFL" },
  { value: "nba", label: "NBA" },
  { value: "ncaam", label: "NCAA Men's" },
];

function Recording() {
  const [value, setValue] = useState<string | number | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  return (
    <div style={{ width: 320 }}>
      <p>{history.join(", ")}</p>
      <Combobox
        label="Sport"
        options={OPTIONS}
        value={value}
        onChange={(next) => {
          setValue(next);
          setHistory((all) => [...all, String(next)]);
        }}
      />
    </div>
  );
}

function ValueAlone() {
  const [value, setValue] = useState<string | number | null>(null);
  return (
    <div style={{ width: 320 }}>
      <Combobox label="Sport" options={OPTIONS} value={value} onChange={setValue} />
    </div>
  );
}

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
const count = () => document.querySelectorAll('[role="option"]').length;

/* Types "nb", picks NBA with Enter, lets the panel go, reopens from the toggle:
   how many options it shows. */
async function reopenAfterAPick(): Promise<number | null> {
  const real = realInputOrSkip();
  if (!real) return null;
  await untilFrame(() => document.querySelector('[role="combobox"]'), "the field renders");
  await real.commands.realClick('[role="combobox"]');
  await real.commands.realPress(["n", "b"]);
  await untilFrame(() => count() === 1, "the list narrows to NBA");
  /* Enter picks the active option, so not before there is one. */
  await untilFrame(() => document.querySelector('[role="combobox"]')!.getAttribute("aria-activedescendant"), "NBA is active");
  await real.commands.realPress(["Enter"]);
  await untilFrame(() => !document.querySelector('[role="listbox"]'), "the list closes after the pick");
  /* Past the panel's leave and its reset. */
  for (let f = 0; f < 30; f += 1) await frame();
  await real.commands.realClick('[aria-label^="Show options"]');
  await untilFrame(() => count() > 0, "the list reopens");
  const shown = count();
  await real.commands.realPress(["Escape"]);
  await untilFrame(() => !document.querySelector('[role="listbox"]'), "the list closes on Escape");
  return shown;
}

export const ReopensToTheFullListWhenTheAppRecordsPicks: Story = {
  render: () => <Recording />,
  play: async () => {
    const shown = await reopenAfterAPick();
    if (shown === null) return;
    console.info(`COMBOBOX REOPEN recording: ${shown} of 3`);
    await expect(shown).toBe(3);
  },
};

export const ReopensToTheFullListWithTheValueAlone: Story = {
  render: () => <ValueAlone />,
  play: async () => {
    const shown = await reopenAfterAPick();
    if (shown === null) return;
    console.info(`COMBOBOX REOPEN value alone: ${shown} of 3`);
    await expect(shown).toBe(3);
  },
};
