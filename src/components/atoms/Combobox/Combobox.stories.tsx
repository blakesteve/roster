import { useEffect, useRef, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { Combobox } from "./Combobox";
import { Select } from "../Select/Select";
import { Chip } from "../Chip/Chip";
import type { ComboboxItem } from "./Combobox";

const SPORTS = [
  { value: "nfl", label: "NFL" },
  { value: "nfl-playoffs", label: "NFL Playoffs" },
  { value: "ncaaf", label: "NCAA Football" },
  { value: "nba", label: "NBA" },
  { value: "nba-playoffs", label: "NBA Playoffs" },
  { value: "ncaam", label: "NCAA Men's" },
  { value: "march-madness", label: "March Madness (Men)" },
  { value: "wnba", label: "WNBA" },
  { value: "mlb", label: "MLB" },
  { value: "nhl", label: "NHL" },
];

const meta = {
  title: "Atoms/Combobox",
  component: Combobox,
  tags: ["autodocs"],
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component: [
          "A `Select` you can type into.",
          "",
          "Built on Headless UI's `Combobox` for the same reason `Select` is built on its `Listbox`: that *is* the primitive, and it already owns active-option tracking, the keyboard model and the input's `aria-activedescendant` wiring.",
          "",
          "What Roster adds is deliberately the **same** presentation `Select` uses — the panel, its surface tokens, the `.dark` carry across the portal and the option rows all come from `src/internal/`. A combobox that opened a different-looking menu than a select on the same form is the bug this prevents.",
        ].join("\n"),
      },
    },
  },
  argTypes: {
    variant: {
      control: "select",
      options: ["outline", "soft", "white", "ghost", "slate"],
    },
    size: { control: "inline-radio", options: ["sm", "default", "lg"] },
    disabled: { control: "boolean" },
  },
} satisfies Meta<typeof Combobox>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * `value` and `onChange` are applied AFTER the spread on purpose. `Playground`
 * spreads its `args`, which carry the meta's own frozen `value: null` and no-op
 * `onChange` — spread last, those took the state and the story could never hold
 * a selection.
 */
function Stateful(props: Partial<React.ComponentProps<typeof Combobox>>) {
  const [value, setValue] = useState<string | number | null>(null);
  return (
    <Combobox
      options={SPORTS}
      className="rst:max-w-xs"
      {...props}
      value={value}
      onChange={setValue}
    />
  );
}

export const Playground: Story = {
  args: { options: SPORTS, value: null, onChange: () => {} },
  /* `args` are spread, so the controls in the panel actually drive the story.
     Without this the argTypes above render a set of knobs that do nothing. */
  render: (args) => <Stateful {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByRole("combobox"), "nc");

    /* The panel portals to <body>, so it is outside `canvasElement`. */
    const list = await within(document.body).findByRole("listbox");
    const options = within(list).getAllByRole("option");
    await expect(options).toHaveLength(2);

    /* Selecting, not just filtering. Filtering is Headless UI's own state and
       passes whether or not `value`/`onChange` reach the component, which is
       why this story sat broken with a green test. */
    await userEvent.click(options[0]);
    await expect(canvas.getByRole("combobox")).toHaveValue("NCAA Football");
  },
  parameters: {
    docs: {
      description: {
        story:
          "Type to filter. The default rule is a case-insensitive substring on `label`, which is what every hand-rolled version in the portfolio did.",
      },
    },
  },
};

/**
 * Side by side with the component it is a variation of.
 */
export const NextToSelect: Story = {
  args: { options: SPORTS, value: null, onChange: () => {} },
  render: () => (
    <div className="rst:flex rst:flex-wrap rst:items-end rst:gap-4">
      <Stateful label="Combobox" placeholder="Type to filter" />
      <Select
        label="Select"
        options={SPORTS}
        value={null}
        onChange={() => {}}
        className="rst:max-w-xs"
      />
    </div>
  ),
  parameters: {
    docs: {
      description: {
        story:
          "Open both. The panel, its surface, the option rows and the check mark are the same object — they come from `src/internal/popup.ts` rather than from two copies of the same class list.\n\nThat sharing is the whole reason this branch extracted anything. The `.dark` carry in particular is subtle enough that it has already been got wrong once in a consuming app, and copying it into a third component is how it drifts.",
      },
    },
  },
};

export const Empty: Story = {
  args: { options: SPORTS, value: null, onChange: () => {} },
  render: () => (
    <Stateful label="Sport" emptyMessage="No sport by that name" />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.type(canvas.getByRole("combobox"), "curling");

    const list = await within(document.body).findByRole("listbox");
    await expect(within(list).getByText("No sport by that name")).toBeInTheDocument();
    /* A disabled option: `role="listbox"` may only contain options, so a bare
       paragraph announced as nothing at all. Disabled keeps it out of the
       keyboard cycle while leaving it announced. */
    await expect(within(list).getByRole("option")).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  },
  parameters: {
    docs: {
      description: {
        story:
          "`emptyMessage` fills the panel when nothing matches. It renders as a **disabled** option rather than a paragraph: `role=\"listbox\"` may only contain options, and Headless UI's pass that neutralises stray children runs once when the panel opens — an empty state only ever appears after that, so a paragraph was never walked and the listbox announced as empty. Disabled keeps it out of the keyboard cycle while leaving it announced.",
      },
    },
  },
};

export const WithErrorAndHelp: Story = {
  args: { options: SPORTS, value: null, onChange: () => {} },
  render: () => (
    <div className="rst:flex rst:flex-col rst:gap-6 rst:max-w-xs">
      <Stateful label="Sport" helperText="Start typing to narrow the list." />
      <Stateful label="Sport" errorMessage="Pick a sport before continuing." />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const invalid = canvas
      .getAllByRole("combobox")
      .find((el) => el.getAttribute("aria-invalid") === "true");
    await expect(invalid).toBeTruthy();
  },
  parameters: {
    docs: {
      description: {
        story:
          "Same wording, weight and spacing as `Input` and `Select`. `errorMessage` implies the error state and sets `aria-invalid` on the input, so the field is reported invalid rather than only looking it.",
      },
    },
  },
};

export const Sizes: Story = {
  args: { options: SPORTS, value: null, onChange: () => {} },
  render: () => (
    <div className="rst:flex rst:flex-col rst:gap-4 rst:max-w-xs">
      <Stateful size="sm" label="Small" />
      <Stateful label="Default" />
      <Stateful size="lg" label="Large" />
    </div>
  ),
  parameters: {
    docs: {
      description: {
        story:
          "The same scale as `Button`, `Input` and `Select` — `sm` / `default` / `lg` are `h-9` / `h-10` / `h-11` — so a combobox and a submit button line up in a row.",
      },
    },
  },
};

const MEMBERS: ComboboxItem[] = [
  { value: "alice", label: "alice", badge: "Friend" },
  { value: "alan", label: "alan" },
  { value: "albert", label: "albert", badge: "Friend" },
  { value: "alex", label: "alex" },
  { value: "alvin", label: "alvin" },
  { value: "bea", label: "bea", badge: "Friend" },
  { value: "bo", label: "bo" },
];

/* A pretend server: friends first, then anyone whose name starts with the
   query, five at most, from two letters, after a short wait. */
function useMemberSearch() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ComboboxItem[]>([]);
  const [loading, setLoading] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const search = (next: string) => {
    setQuery(next);
    clearTimeout(timer.current);
    const q = next.trim().toLowerCase();
    if (q.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    timer.current = setTimeout(() => {
      const found = MEMBERS.filter((m) => m.label.startsWith(q));
      setResults([...found.filter((m) => m.badge), ...found.filter((m) => !m.badge)].slice(0, 5));
      setLoading(false);
    }, 400);
  };
  return { query, search, results, loading };
}

function InvitePicker() {
  const [picked, setPicked] = useState<ComboboxItem[]>([]);
  const { query, search, results, loading } = useMemberSearch();
  return (
    <div className="rst:flex rst:max-w-xs rst:flex-col rst:gap-3">
      {picked.length > 0 && (
        <div className="rst:flex rst:flex-wrap rst:gap-2">
          {picked.map((m) => (
            <Chip key={m.value} onRemove={() => setPicked((all) => all.filter((p) => p.value !== m.value))}>
              {m.label}
            </Chip>
          ))}
        </div>
      )}
      <Combobox
        label="Invite members"
        placeholder="Type a username"
        options={results.filter((r) => !picked.some((p) => p.value === r.value))}
        /* Held at null: each pick becomes a chip and the field empties. */
        value={null}
        onChange={(value) => {
          const member = results.find((r) => r.value === value);
          if (member) setPicked((all) => [...all, member]);
        }}
        onInputChange={search}
        loading={loading}
        emptyMessage={query.trim().length < 2 ? "Type two letters to search" : "Nobody by that name"}
      />
    </div>
  );
}

export const SearchesAsYouType: Story = {
  args: { options: [], value: null, onChange: () => {} },
  render: () => <InvitePicker />,
  parameters: {
    docs: {
      description: {
        story: [
          "For options the app finds itself, on a server say. `onInputChange` hands over each change to what's typed, and with it, and no `filter`, Combobox filters nothing: `options` are the app's results, shown as given. It's called with `\"\"` when the typed text resets as the list closes.",
          "",
          "`loading` marks the list busy and shows *Searching…* where it would say nothing matched. A polite status announces the search, then how many came back (or `emptyMessage`). Pass `loading` from the start, `false` until the first search, so the status is on the page before it speaks. Its words come from `labels.searching` and `labels.results`.",
          "",
          "An option's `badge` is a short tag after its label, read as part of its name: *alice, Friend*. Matching and the input's text use the label alone.",
          "",
          "Here the value is held at `null`, so each pick becomes a `Chip` above the field and the field empties, ready for the next name. Try *al*, or *zz*.",
        ].join("\n"),
      },
    },
  },
};

export const WithBadges: Story = {
  args: { options: MEMBERS, value: null, onChange: () => {} },
  render: () => <Stateful label="Member" options={MEMBERS} />,
  parameters: {
    docs: {
      description: {
        story: "`badge` on an option shows a short tag after its label and is part of the option's accessible name. A long label truncates; the badge doesn't.",
      },
    },
  },
};
