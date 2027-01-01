import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { Combobox, type ComboboxItem } from "./Combobox";
import { realInputOrSkip, type RealInput } from "../../../test/real-input";
import { untilFrame } from "../../../test/settle";

/**
 * A Combobox whose options come from the app's own search, driven with real
 * keys in Chromium and WebKit. Each name is read as Playwright computes it in
 * the page (`realAriaName`) and, in Chromium, as its accessibility tree hands
 * it over (`axStates`, in the `ax-tree` project).
 *
 * - **Each keystroke reaches `onInputChange`,** and the list shows the app's
 *   results as given.
 * - **While `loading`, the list is busy** and says "Searching…", and the
 *   polite status says so too. When the results land, the status says how
 *   many came back.
 * - **An option's badge is part of its name:** "alice, Friend".
 * - **A long label truncates beside its badge,** which stays whole, clear
 *   of the check mark's room.
 * - **A pick with the value held at null empties the field:** the list
 *   closes, focus stays in the input, `onInputChange` hears `""`, and the
 *   next name can be typed at once.
 *
 * The search answers only when the check says so, so nothing here waits on a
 * clock: every wait is counted in frames.
 *
 * The expected names are literals, written from the requirement, not read
 * from the component.
 *
 * Checks, not documentation: hidden from the sidebar and the docs page.
 */
const meta = {
  title: "Atoms/Combobox/Search checks",
  tags: ["!dev", "!autodocs", "real-input", "ax-tree"],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const MEMBERS: ComboboxItem[] = [
  { value: "alice", label: "alice", badge: "Friend" },
  { value: "alan", label: "alan" },
  { value: "bea", label: "bea", badge: "Friend" },
];

/* The search, answered by the check: what it was asked, in order, and the
   answer to the latest question, waiting. */
const server = { asked: [] as string[], answer: null as null | (() => void) };

function Invite() {
  const [results, setResults] = useState<ComboboxItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const search = (query: string) => {
    server.asked.push(query);
    if (query.length < 2) {
      server.answer = null;
      setResults([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    server.answer = () => {
      setResults(MEMBERS.filter((m) => m.label.startsWith(query)));
      setLoading(false);
    };
  };
  return (
    <div style={{ width: 320 }}>
      <p data-check="picked">{picked.join(",")}</p>
      <Combobox
        label="Invite members"
        options={results}
        value={null}
        onChange={(value) => value !== null && setPicked((all) => [...all, String(value)])}
        onInputChange={search}
        loading={loading}
      />
    </div>
  );
}

const input = () => document.querySelector<HTMLInputElement>('[role="combobox"]')!;
const listbox = () => document.querySelector<HTMLElement>('[role="listbox"]');
const status = () => document.querySelector<HTMLElement>('[role="status"]')!;
const options = () => [...document.querySelectorAll<HTMLElement>('[role="option"]')];

type AX = (selectors: string[]) => Promise<{ role: string; name: string }[]>;
/* The tree's role and name for an element, in the `ax-tree` project; null elsewhere. */
async function treeName(real: RealInput, el: HTMLElement): Promise<string | null> {
  const ax = (real.commands as unknown as { axStates?: AX }).axStates;
  if (!ax) return null;
  const probe = `search-${Math.random().toString(36).slice(2)}`;
  el.setAttribute("data-ax-probe", probe);
  try {
    const [state] = await ax([`[data-ax-probe="${probe}"]`]);
    return `${state.role} "${state.name}"`;
  } finally {
    el.removeAttribute("data-ax-probe");
  }
}

/* The role and name Playwright computes for an element, in either engine. */
async function pageName(real: RealInput, el: HTMLElement): Promise<string> {
  const probe = `search-${Math.random().toString(36).slice(2)}`;
  el.setAttribute("data-search-probe", probe);
  try {
    const { role, name } = await real.commands.realAriaName(`[data-search-probe="${probe}"]`);
    return `${role} "${name}"`;
  } finally {
    el.removeAttribute("data-search-probe");
  }
}

async function namesOf(real: RealInput, el: HTMLElement) {
  return [await pageName(real, el), await treeName(real, el)].filter((n): n is string => n !== null);
}

/* One at a time: reads of the tree mustn't overlap (.storybook/ax-tree.ts). */
async function eachName(real: RealInput, els: HTMLElement[]) {
  const out: string[][] = [];
  for (const el of els) out.push(await namesOf(real, el));
  return out;
}

export const ASearchDrivenPick: Story = {
  render: () => <Invite />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    server.asked = [];
    server.answer = null;
    const tree = !!(real.commands as unknown as { axStates?: AX }).axStates;
    const both = (name: string) => (tree ? [name, name] : [name]);
    const log: Record<string, unknown> = {};
    const done = () => JSON.stringify(log);

    await untilFrame(() => input(), "the field renders");
    /* On the page, empty, before the first search. */
    log.statusBefore = status().textContent;
    await real.commands.realClick('[role="combobox"]');
    await real.commands.realPress(["a", "l"]);

    /* The search is out. */
    await untilFrame(() => listbox()?.getAttribute("aria-busy") === "true", "the list is busy while the search is out");
    log.asked = [...server.asked];
    log.searching = { list: options().map((o) => o.textContent), status: status().textContent, statusRole: await namesOf(real, status()) };

    /* The results land. */
    server.answer!();
    await untilFrame(() => !listbox()?.hasAttribute("aria-busy") && options().length === 2, "the results land");
    log.found = {
      status: status().textContent,
      options: await eachName(real, options()),
      list: await namesOf(real, listbox()!),
    };

    /* One down, then Enter, picks the option the input says is active. Read
       once the key has moved it: an option may be active already as the
       results land, and reading then would name the one before. */
    const before = input().getAttribute("aria-activedescendant");
    await real.commands.realPress(["ArrowDown"]);
    await untilFrame(() => {
      const now = input().getAttribute("aria-activedescendant");
      return now && now !== before;
    }, "ArrowDown moves the active option");
    const active = document.getElementById(input().getAttribute("aria-activedescendant")!)!;
    const chosen = active.querySelector("span")!.textContent!.split(",")[0].trim();
    await real.commands.realPress(["Enter"]);
    await untilFrame(() => !listbox(), "the list closes after the pick");
    await untilFrame(() => server.asked.at(-1) === "", `onInputChange hears the reset, asked ${JSON.stringify(server.asked)}, input "${input().value}", picked "${document.querySelector("[data-check=picked]")?.textContent}", list ${!!listbox()}`);
    log.picked = {
      chosen,
      picked: document.querySelector('[data-check="picked"]')!.textContent,
      input: input().value,
      focusInInput: document.activeElement === input(),
      lastAsked: server.asked.at(-1),
      status: status().textContent,
    };

    /* The next name, at once. */
    await real.commands.realPress(["b", "e"]);
    await untilFrame(() => listbox()?.getAttribute("aria-busy") === "true", "the second search is out");
    server.answer!();
    await untilFrame(() => !listbox()?.hasAttribute("aria-busy") && options().length === 1, "the second results land");
    log.next = { status: status().textContent, options: await eachName(real, options()) };
    await real.commands.realPress(["Escape"]);
    await untilFrame(() => !listbox(), "the list closes on Escape");

    const engine = navigator.userAgent.includes("Chrome") ? "chromium" : "webkit";
    console.info(`COMBOBOX SEARCH ${engine}${tree ? " with the tree" : ""} ${done()}`);

    await expect(log.statusBefore, done()).toBe("");
    /* Each keystroke, as typed. */
    await expect(log.asked, done()).toEqual(["a", "al"]);
    await expect(log.searching, done()).toEqual({ list: ["Searching…"], status: "Searching…", statusRole: both('status ""') });
    await expect(log.found, done()).toEqual({
      status: "2 results",
      options: [both('option "alice, Friend"'), both('option "alan"')],
      list: both('listbox "Invite members"'),
    });
    const picked = log.picked as Record<string, unknown>;
    await expect(["alice", "alan"], done()).toContain(picked.chosen);
    await expect(picked, done()).toEqual({ chosen: picked.chosen, picked: picked.chosen, input: "", focusInInput: true, lastAsked: "", status: "" });
    await expect(log.next, done()).toEqual({ status: "1 result", options: [both('option "bea, Friend"')] });
  },
};

const LONG: ComboboxItem[] = [
  { value: "long", label: "a-member-whose-name-runs-far-past-the-field", badge: "Friend" },
  { value: "short", label: "bo", badge: "Friend" },
];

/**
 * A badge beside a long label, at 320px: the label truncates, the badge stays
 * whole and clear of the room the check mark keeps, in the row's padding.
 */
export const ALongLabelTruncatesAndItsBadgeStaysWhole: Story = {
  render: () => (
    <div style={{ width: 320 }}>
      <Combobox label="Member" options={LONG} value="long" onChange={() => {}} />
    </div>
  ),
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    await untilFrame(() => input(), "the field renders");
    await real.commands.realClick('[aria-label^="Show options"]');
    await untilFrame(() => options().length === 2, "the list opens");
    const rows = options().map((row) => {
      const box = row.getBoundingClientRect();
      const padEnd = parseFloat(getComputedStyle(row).paddingRight);
      const label = row.querySelector<HTMLElement>(".rst\\:truncate")!;
      const badge = row.querySelector<HTMLElement>(".rst\\:shrink-0")!;
      const b = badge.getBoundingClientRect();
      return {
        truncated: label.scrollWidth > label.clientWidth + 0.5,
        badgeWhole: badge.scrollWidth <= badge.clientWidth + 0.5,
        badgeInside: b.left >= box.left && b.right <= box.right - padEnd + 0.5,
        badgeText: badge.textContent,
      };
    });
    await real.commands.realPress(["Escape"]);
    await untilFrame(() => !listbox(), "the list closes");
    const engine = navigator.userAgent.includes("Chrome") ? "chromium" : "webkit";
    console.info(`COMBOBOX BADGE ROWS ${engine} ${JSON.stringify(rows)}`);
    await expect(rows).toEqual([
      { truncated: true, badgeWhole: true, badgeInside: true, badgeText: "Friend" },
      { truncated: false, badgeWhole: true, badgeInside: true, badgeText: "Friend" },
    ]);
  },
};
