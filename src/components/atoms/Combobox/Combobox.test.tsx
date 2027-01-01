import { render, screen, fireEvent, within, waitFor, cleanup } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { Combobox } from "./Combobox";
import { Select } from "../Select/Select";
import "@testing-library/jest-dom";

const options = [
  { value: "nfl", label: "NFL" },
  { value: "nba", label: "NBA" },
  { value: "ncaam", label: "NCAA Men's" },
];

const open = () => fireEvent.click(screen.getByRole("button"));
const type = (text: string) =>
  fireEvent.change(screen.getByRole("combobox"), { target: { value: text } });

describe("Combobox", () => {
  it("filters by a case-insensitive substring of the label", async () => {
    render(<Combobox options={options} value={null} onChange={() => {}} />);
    open();
    type("nc");

    const list = await screen.findByRole("listbox");
    expect(within(list).getAllByRole("option")).toHaveLength(1);
    expect(within(list).getByText("NCAA Men's")).toBeInTheDocument();
  });

  it("selects the active option by keyboard and reports its value", async () => {
    /* By keyboard rather than by click, and not only because Headless UI wants
       a full pointer sequence that `fireEvent.click` does not produce: arrowing
       to a row and pressing Enter is the interaction Headless UI actually owns
       here, so it is the one worth pinning. */
    const onChange = vi.fn();
    render(<Combobox options={options} value={null} onChange={onChange} />);
    const input = screen.getByRole("combobox");

    fireEvent.keyDown(input, { key: "ArrowDown" });
    await screen.findByRole("listbox");
    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onChange).toHaveBeenCalledWith("nba");
  });

  it("shows a message rather than an empty panel when nothing matches", async () => {
    render(
      <Combobox options={options} value={null} onChange={() => {}} emptyMessage="No sports" />,
    );
    open();
    type("zzz");

    const list = await screen.findByRole("listbox");
    expect(within(list).getByText("No sports")).toBeInTheDocument();
  });

  it("announces the empty message without making it choosable", async () => {
    /* It has to be an option: `role="listbox"` may only contain options, and
       Headless UI's tree walker that neutralises stray children runs once when
       the panel opens — an empty state only ever appears after that, so a bare
       `<p>` was never walked and the listbox announced as empty. Disabled
       keeps it out of the keyboard cycle while leaving it announced. */
    const onChange = vi.fn();
    render(<Combobox options={options} value={null} onChange={onChange} />);
    const input = screen.getByRole("combobox");
    open();
    type("zzz");

    const list = await screen.findByRole("listbox");
    const empty = within(list).getByRole("option");
    expect(empty).toHaveAttribute("aria-disabled", "true");

    fireEvent.keyDown(input, { key: "Enter" });
    expect(onChange).not.toHaveBeenCalled();
  });

  it("keeps the chevron's room even when inputClassName sets padding", () => {
    /* Structural, not decorative: `inputClassName="rst:px-2"` was deleting
       `pr-9` through tailwind-merge and the typed text ran under the icon. */
    render(
      <Combobox
        options={options}
        value={null}
        onChange={() => {}}
        inputClassName="rst:px-2"
      />,
    );
    expect(screen.getByRole("combobox").className).toContain("rst:pr-9");
  });

  it("reports a cleared field instead of swallowing it", () => {
    /* Headless UI reports a clear as `null`. Filtering that out made the
       selection unclearable — emptying the input fired nothing. */
    const onChange = vi.fn();
    render(<Combobox options={options} value="nfl" onChange={onChange} />);
    const input = screen.getByRole("combobox");

    fireEvent.change(input, { target: { value: "" } });
    fireEvent.keyDown(input, { key: "Escape" });
    expect(onChange.mock.calls.some(([v]) => v === null)).toBe(true);
  });

  it("takes a custom filter, including one that ignores the query", async () => {
    /* The escape hatch for fuzzy matching, or for filtering server-side. */
    render(
      <Combobox
        options={options}
        value={null}
        onChange={() => {}}
        filter={(all) => all}
      />,
    );
    open();
    type("zzz");

    const list = await screen.findByRole("listbox");
    expect(within(list).getAllByRole("option")).toHaveLength(3);
  });

  it("resets the filter for the next opening, without flashing it back first", async () => {
    /* Clearing the query on close repopulates the list while the panel is
       still on screen, so the filter appears to undo itself as it fades.
       Clearing after the leave transition means the reset happens with nothing
       visible, and a reopen still starts from the full list. */
    render(<Combobox options={options} value={null} onChange={() => {}} />);
    open();
    type("nc");

    let list = await screen.findByRole("listbox");
    expect(within(list).getAllByRole("option")).toHaveLength(1);

    fireEvent.keyDown(screen.getByRole("combobox"), { key: "Escape" });
    await waitFor(() =>
      expect(screen.queryByRole("listbox")).not.toBeInTheDocument(),
    );

    open();
    list = await screen.findByRole("listbox");
    expect(within(list).getAllByRole("option")).toHaveLength(3);
  });

  it("does not repopulate the list while the panel is still on screen", async () => {
    /* The half the reset test cannot see: clearing on close refills the list
       while it is still fading, so the filter appears to undo itself. Asserted
       by checking the filtered set survives the frame the panel closes on —
       `afterLeave` runs after that, an on-close handler would run during it. */
    render(<Combobox options={options} value={null} onChange={() => {}} />);
    open();
    type("nc");
    const list = await screen.findByRole("listbox");
    expect(within(list).getAllByRole("option")).toHaveLength(1);

    fireEvent.keyDown(screen.getByRole("combobox"), { key: "Escape" });
    expect(within(list).getAllByRole("option")).toHaveLength(1);
  });

  it("shows the selected label in the input rather than its value", () => {
    render(<Combobox options={options} value="ncaam" onChange={() => {}} />);
    expect(screen.getByRole("combobox")).toHaveValue("NCAA Men's");
  });

  it("reports invalidity on the input and says what is wrong", () => {
    render(
      <Combobox
        options={options}
        value={null}
        onChange={() => {}}
        errorMessage="Pick a sport"
      />,
    );
    const input = screen.getByRole("combobox");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAttribute(
      "aria-describedby",
      screen.getByText("Pick a sport").id,
    );
  });

  it("dims its label and description when disabled", () => {
    render(
      <Combobox
        options={options}
        value={null}
        onChange={() => {}}
        label="Sport"
        helperText="Start typing"
        disabled
      />,
    );
    expect(screen.getByText("Sport").closest("[data-disabled]")).toBeTruthy();
    expect(screen.getByText("Start typing").closest("[data-disabled]")).toBeTruthy();
  });

  it("draws its label from the surface token, like every other control", () => {
    render(<Combobox options={options} value={null} onChange={() => {}} label="Sport" />);
    const label = screen.getByText("Sport");
    expect(label).toHaveClass("rst:text-[var(--roster-control-text)]");
    expect(label).not.toHaveClass("rst:text-gray-900");
  });

  it("sizes the panel to the input, not to the chevron beside it", async () => {
    /* Headless UI writes both `--input-width` and `--button-width` inline on
       the panel. For a Listbox the button is the whole trigger; here it is the
       little chevron, so `--button-width` rendered the menu about 20px wide
       and unreadable. */
    render(<Combobox options={options} value={null} onChange={() => {}} />);
    open();

    const list = await screen.findByRole("listbox");
    /* The input's width as laid out, Headless UI's painted one until then. */
    expect(list.className).toContain("rst:w-[var(--rst-popup-width,var(--input-width))]");
    expect(list.className).not.toContain("--button-width");
  });

  describe("an open list", () => {
    it("leaves the field's label live: not inert, not hidden", async () => {
      /* Headless UI's options are modal by default, which made everything
         outside the field inert, its own label with it. */
      render(<Combobox label="Time zone" options={options} value={null} onChange={() => {}} />);
      open();
      await screen.findByRole("listbox");
      const label = screen.getByText("Time zone");
      for (let node: Element | null = label; node && node !== document.body; node = node.parentElement) {
        expect(node.hasAttribute("inert"), node.tagName).toBe(false);
        expect(node.getAttribute("aria-hidden"), node.tagName).not.toBe("true");
      }
      expect(screen.getByRole("combobox", { name: "Time zone" })).toBeInTheDocument();
    });

    it("leaves the page free to scroll", async () => {
      render(<Combobox label="Time zone" options={options} value={null} onChange={() => {}} />);
      open();
      await screen.findByRole("listbox");
      expect(document.documentElement.style.overflow).not.toBe("hidden");
    });

    /* Through 5.34.2 it was named by the toggle: "Show options for Time zone". */
    it("is named by the field's label, not by the toggle", async () => {
      render(<Combobox label="Time zone" options={options} value={null} onChange={() => {}} />);
      open();
      expect(await screen.findByRole("listbox", { name: "Time zone" })).toBeInTheDocument();
    });
  });

  describe("the toggle's name", () => {
    it("says what it opens, from the field's label", () => {
      render(<Combobox label="Time zone" options={options} value={null} onChange={() => {}} />);
      expect(screen.getByRole("button", { name: "Show options for Time zone" })).toBeInTheDocument();
    });

    it("says \"Show options\" for a field with no label", () => {
      render(<Combobox options={options} value={null} onChange={() => {}} />);
      expect(screen.getByRole("button", { name: "Show options" })).toBeInTheDocument();
    });

    it("is replaced through labels, given the label", () => {
      render(
        <Combobox label="Fuseau horaire" options={options} value={null} onChange={() => {}} labels={{ showOptions: (l) => `Afficher : ${l}` }} />,
      );
      expect(screen.getByRole("button", { name: "Afficher : Fuseau horaire" })).toBeInTheDocument();
    });

    it("keeps the English when a catalog passes undefined", () => {
      render(<Combobox label="Time zone" options={options} value={null} onChange={() => {}} labels={{ showOptions: undefined }} />);
      expect(screen.getByRole("button", { name: "Show options for Time zone" })).toBeInTheDocument();
    });

    it("says what it opens from an aria-label, with no label", () => {
      render(<Combobox aria-label="Time zone" options={options} value={null} onChange={() => {}} />);
      expect(screen.getByRole("button", { name: "Show options for Time zone" })).toBeInTheDocument();
    });
  });

  /* Through 5.31.1 an aria-label landed on the wrapper, a div with no role,
     and the input was named by its placeholder. */
  describe("an aria-label with no label", () => {
    it("names the input, and the wrapper doesn't carry it", () => {
      const { container } = render(<Combobox aria-label="Time zone" options={options} value={null} onChange={() => {}} />);
      expect(screen.getByRole("combobox", { name: "Time zone" })).toBeInTheDocument();
      expect(container.querySelector("[aria-label='Time zone']")).toBe(screen.getByRole("combobox"));
    });

    it("is unused beside a label, which still names the input", () => {
      render(<Combobox label="Time zone" aria-label="Unused" options={options} value={null} onChange={() => {}} />);
      expect(screen.getByRole("combobox", { name: "Time zone" })).toBeInTheDocument();
      expect(screen.queryByLabelText("Unused")).toBeNull();
    });

    it("gives way to a caller's aria-labelledby", () => {
      render(
        <>
          <span id="zone-name">Home zone</span>
          <Combobox label="Time zone" aria-labelledby="zone-name" options={options} value={null} onChange={() => {}} />
        </>,
      );
      expect(screen.getByRole("combobox", { name: "Home zone" })).toBeInTheDocument();
    });
  });

  it("opens a panel identical to Select's, class for class", async () => {
    /* The whole reason the internals are shared, so it is asserted against a
       real Select rather than against a class this file could hardcode. The
       only expected difference is the width variable: a Listbox's button is
       its whole trigger, a Combobox's is the chevron. */
    render(<Combobox options={options} value={null} onChange={() => {}} />);
    open();
    const comboPanel = (await screen.findByRole("listbox")).className;
    cleanup();

    render(<Select options={options} value={null} onChange={() => {}} />);
    fireEvent.click(screen.getByRole("button"));
    const selectPanel = (await screen.findByRole("listbox")).className;

    const shared = (c: string) =>
      c.split(/\s+/).filter((x) => !x.includes("-width)")).sort();
    expect(shared(comboPanel)).toEqual(shared(selectPanel));
  });

  describe("the chevron's touch target", () => {
    /* jsdom computes no layout, so this asserts the classes that produce the
       target rather than measuring it, for the same reason Input.test.tsx
       asserts the cause rather than the symptom. Measured in a browser
       instead: 44px wide at all three sizes, with the glyph 10 / 12 / 12px
       from the field's right edge, exactly where it sat before.

       `w-11` rather than left padding, because padding has to be computed
       against the glyph and the glyph does not measure what its classes say.
       Font Awesome injects an unlayered `.svg-inline--fa { width: var(--fa-
       width, 1.25em) }` at runtime that outranks `w-3.5`, so the chevron is
       20px rather than 14 and padding sized for 14 overshoots to 50. */
    it("is 44px wide", () => {
      /* One test, not one per size: `w-11` is unconditional on the button. The
         only size-dependent class here is the right padding, which the two
         tests below cover on both branches. A parameterized version passed
         with the size hard-coded, which is the tell. */
      cleanup();
      render(<Combobox options={options} value={null} onChange={() => {}} />);
      expect(screen.getByRole("button")).toHaveClass("rst:w-11");
    });

    it("keeps the glyph against the right padding rather than moving it", () => {
      /* `justify-end` is what makes the width free. Without it the button
         fills leftward and the chevron slides 18px inward, which is a visual
         regression dressed as an accessibility fix. */
      cleanup();
      render(<Combobox options={options} value={null} onChange={() => {}} />);
      const button = screen.getByRole("button");

      expect(button).toHaveClass("rst:justify-end", "rst:pr-3");
      expect(button.className).not.toMatch(/rst:pl-/);
    });

    it("uses the sm right padding only at sm", () => {
      cleanup();
      render(
        <Combobox options={options} value={null} onChange={() => {}} size="sm" />,
      );
      expect(screen.getByRole("button")).toHaveClass("rst:pr-2.5");
    });

    it("takes its height from the field rather than forcing its own", () => {
      /* `inset-y-0` already made this the full height of the input, so the
         target only ever failed on width. Forcing 44 here would make the
         button taller than the control it sits inside and overflow it, so the
         height stays 36 / 40 / 44 from `sm` / `default` / `lg`. */
      cleanup();
      render(<Combobox options={options} value={null} onChange={() => {}} />);
      const button = screen.getByRole("button");

      expect(button).toHaveClass("rst:inset-y-0");
      /* Every way of forcing a height, not just `h-`. `min-h-11` is the
         tempting one — it reads as "make the target 44 tall" and it makes the
         button taller than a 36px `sm` field, which is the regression this
         test is named for. A `/rst:h-/` guard alone let that through. */
      expect(button.className).not.toMatch(/rst:(min-|max-)?h-/);
    });
  });

  /* For an app that searches for its options itself, on a server say. */
  describe("searching", () => {
    const members = [
      { value: "alice", label: "alice", badge: "Friend" },
      { value: "alan", label: "alan" },
    ];

    it("hands each change to onInputChange, and filters nothing itself", async () => {
      const onInputChange = vi.fn();
      render(<Combobox label="Invite" options={members} value={null} onChange={() => {}} onInputChange={onInputChange} />);
      type("zz");
      expect(onInputChange).toHaveBeenLastCalledWith("zz");
      /* Neither matches "zz", and both are shown: the app's results. */
      const list = await screen.findByRole("listbox");
      expect(within(list).getAllByRole("option")).toHaveLength(2);
    });

    it("still filters with a filter passed beside onInputChange", async () => {
      render(
        <Combobox label="Invite" options={members} value={null} onChange={() => {}} onInputChange={() => {}} filter={(all, q) => all.filter((o) => o.label.startsWith(q))} />,
      );
      type("ali");
      const list = await screen.findByRole("listbox");
      expect(within(list).getAllByRole("option")).toHaveLength(1);
      expect(within(list).getByRole("option", { name: "alice, Friend" })).toBeInTheDocument();
    });

    it("names an option by its label and badge, and fills the input with the label alone", async () => {
      const onChange = vi.fn();
      render(<Combobox label="Invite" options={members} value={null} onChange={onChange} />);
      open();
      expect(await screen.findByRole("option", { name: "alice, Friend" })).toBeInTheDocument();
      expect(screen.getByRole("option", { name: "alan" })).toBeInTheDocument();
      cleanup();
      render(<Combobox label="Invite" options={members} value="alice" onChange={onChange} />);
      expect(screen.getByRole("combobox")).toHaveValue("alice");
    });

    it("says it's searching in the list, not that nothing matched, and marks it busy", async () => {
      render(<Combobox label="Invite" options={[]} value={null} onChange={() => {}} onInputChange={() => {}} loading />);
      type("al");
      const list = await screen.findByRole("listbox");
      expect(list).toHaveAttribute("aria-busy", "true");
      expect(within(list).getByRole("option")).toHaveTextContent("Searching…");
      expect(within(list).queryByText("No matches")).toBeNull();
    });

    it("announces the search, then what it found, politely", async () => {
      const props = { label: "Invite", value: null, onChange: () => {}, onInputChange: () => {} };
      const { rerender } = render(<Combobox {...props} options={[]} loading={false} />);
      const status = screen.getByRole("status");
      expect(status).toHaveTextContent(/^$/);
      rerender(<Combobox {...props} options={[]} loading />);
      expect(status).toHaveTextContent("Searching…");
      rerender(<Combobox {...props} options={members} loading={false} />);
      expect(status).toHaveTextContent("2 results");
      rerender(<Combobox {...props} options={[]} loading />);
      rerender(<Combobox {...props} options={[]} loading={false} emptyMessage="Nobody by that name" />);
      expect(status).toHaveTextContent("Nobody by that name");
    });

    it("takes its words from labels", async () => {
      const props = { label: "Invite", value: null, onChange: () => {}, onInputChange: () => {}, labels: { searching: "Recherche…", results: (n: number) => `${n} résultats` } };
      const { rerender } = render(<Combobox {...props} options={[]} loading={false} />);
      rerender(<Combobox {...props} options={[]} loading />);
      expect(screen.getByRole("status")).toHaveTextContent("Recherche…");
      rerender(<Combobox {...props} options={members} loading={false} />);
      expect(screen.getByRole("status")).toHaveTextContent("2 résultats");
    });

    it("has no status in a field that doesn't search", () => {
      render(<Combobox label="Time zone" options={options} value={null} onChange={() => {}} />);
      expect(screen.queryByRole("status")).toBeNull();
    });

    it("empties the input after a pick when the app keeps the value at null, and says so", async () => {
      const onInputChange = vi.fn();
      const onChange = vi.fn();
      render(<Combobox label="Invite" options={members} value={null} onChange={onChange} onInputChange={onInputChange} />);
      type("al");
      await screen.findByRole("listbox");
      /* The first option is active as the list opens; one down is alan. */
      fireEvent.keyDown(screen.getByRole("combobox"), { key: "ArrowDown" });
      fireEvent.keyDown(screen.getByRole("combobox"), { key: "Enter" });
      expect(onChange).toHaveBeenLastCalledWith("alan");
      await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
      expect(screen.getByRole("combobox")).toHaveValue("");
      await waitFor(() => expect(onInputChange).toHaveBeenLastCalledWith(""));
    });
  });
});
