import * as React from "react";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { Chip } from "./Chip";
import "@testing-library/jest-dom";

describe("Chip", () => {
  it("is a plain span when it does nothing", () => {
    /* A chip with no handlers is decoration, and decoration must not be a tab
       stop announcing itself as a control. That case is what `Pill` is for. */
    render(<Chip>Static</Chip>);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByText("Static").tagName).toBe("SPAN");
  });

  describe("removable", () => {
    it("names the dismiss control after the thing it removes", () => {
      /* Eight chips in a row all named "Remove" is a list a screen reader user
         cannot navigate, so a string label is used to build a real name. */
      render(<Chip onRemove={() => {}}>Baseball</Chip>);
      expect(
        screen.getByRole("button", { name: "Remove Baseball" }),
      ).toBeInTheDocument();
    });

    it("falls back when the label is not plain text, and takes an override", () => {
      render(
        <Chip onRemove={() => {}}>
          <span>Rich</span>
        </Chip>,
      );
      expect(screen.getByRole("button", { name: "Remove" })).toBeInTheDocument();

      cleanup();
      render(
        <Chip onRemove={() => {}} removeLabel="Clear the era filter">
          <span>Rich</span>
        </Chip>,
      );
      expect(
        screen.getByRole("button", { name: "Clear the era filter" }),
      ).toBeInTheDocument();
    });

    it("fires onRemove, and the chip body is not itself a control", () => {
      const onRemove = vi.fn();
      render(<Chip onRemove={onRemove}>Baseball</Chip>);

      expect(screen.getAllByRole("button")).toHaveLength(1);
      fireEvent.click(screen.getByRole("button"));
      expect(onRemove).toHaveBeenCalledTimes(1);
    });
  });

  describe("selectable", () => {
    it("is a toggle button that reports its pressed state", () => {
      const onSelectedChange = vi.fn();
      render(
        <Chip selected onSelectedChange={onSelectedChange}>
          Fishing
        </Chip>,
      );
      const chip = screen.getByRole("button", { name: "Fishing" });

      expect(chip).toHaveAttribute("aria-pressed", "true");
      fireEvent.click(chip);
      expect(onSelectedChange).toHaveBeenCalledWith(false);
    });

    it("reports not-pressed rather than omitting the state", () => {
      /* `aria-pressed` absent means "not a toggle"; absent-when-false would
         make an unselected filter announce as a plain button. */
      render(<Chip onSelectedChange={() => {}}>Fishing</Chip>);
      expect(screen.getByRole("button")).toHaveAttribute("aria-pressed", "false");
    });
  });

  describe("both at once", () => {
    it("renders two sibling buttons, not a button inside a button", () => {
      /* A button inside a button is invalid HTML and browsers resolve it by
         dropping one, which silently loses either the toggle or the dismiss.
         Two siblings in a styled wrapper is the only structure that gives both
         a name, a focus ring and a tab stop. */
      const onRemove = vi.fn();
      const onSelectedChange = vi.fn();
      render(
        <Chip selected={false} onSelectedChange={onSelectedChange} onRemove={onRemove}>
          Outdoors
        </Chip>,
      );

      const body = screen.getByRole("button", { name: "Outdoors" });
      const dismiss = screen.getByRole("button", { name: "Remove Outdoors" });
      expect(body.contains(dismiss)).toBe(false);
      expect(dismiss.contains(body)).toBe(false);

      fireEvent.click(body);
      expect(onSelectedChange).toHaveBeenCalledWith(true);
      fireEvent.click(dismiss);
      expect(onRemove).toHaveBeenCalledTimes(1);
    });
  });

  it("ignores selected when there is no handler to make it real", () => {
    /* A chip that reports a pressed state and cannot be pressed is worse than
       one that reports nothing, so `selected` alone is deliberately inert.
       Pinned because the silent version of this is a consumer marking a
       removable chip selected and seeing nothing happen. */
    render(
      <Chip selected onRemove={() => {}}>
        Baseball
      </Chip>,
    );
    expect(screen.getByRole("button", { name: "Remove Baseball" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { pressed: true })).not.toBeInTheDocument();
  });

  it("keeps a consumer onClick working instead of replacing it", () => {
    /* Spread last, a consumer's `onClick` overwrote the toggle and the chip
       silently stopped selecting. Both run now. */
    const onClick = vi.fn();
    const onSelectedChange = vi.fn();
    render(
      <Chip selected={false} onSelectedChange={onSelectedChange} onClick={onClick}>
        Fishing
      </Chip>,
    );
    fireEvent.click(screen.getByRole("button"));

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onSelectedChange).toHaveBeenCalledWith(true);
  });

  it("keeps the state it owns when a consumer passes the same prop", () => {
    /* Spread last, a consumer's `aria-pressed` or `type` replaced the
       component's own. Spread first, the component wins for everything it
       sets. `role` is deliberately NOT in that set — a consumer overriding it
       is a real escape hatch, and one they own the consequences of. */
    render(
      <Chip selected onSelectedChange={() => {}} aria-pressed={false}>
        Fishing
      </Chip>,
    );
    const chip = screen.getByRole("button");
    expect(chip).toHaveAttribute("aria-pressed", "true");
    /* `type` cannot even be passed: `ChipProps` is span-typed, so the build's
       stricter pass rejects button-only props. That is a real limit of the
       current signature, noted rather than worked around. */
    expect(chip).toHaveAttribute("type", "button");
  });

  it("forwards a ref in every shape it renders", () => {
    /* The selectable-only branch never attached it, so `ref.current` was null
       for the most common interactive chip and a consumer measuring or
       focusing it got nothing, with no type error to warn them. */
    const selectableRef = React.createRef<HTMLElement>();
    const removableRef = React.createRef<HTMLElement>();
    render(
      <>
        <Chip ref={selectableRef} selected onSelectedChange={() => {}}>
          A
        </Chip>
        <Chip ref={removableRef} onRemove={() => {}}>
          B
        </Chip>
      </>,
    );
    expect(selectableRef.current?.tagName).toBe("BUTTON");
    expect(removableRef.current?.tagName).toBe("SPAN");
  });

  it("hides a leading icon from the accessible name", () => {
    /* An Avatar or an `<img alt>` would otherwise join the toggle's name and
       not the dismiss button's, so the two halves of one chip disagree about
       what the chip is called. */
    render(
      <Chip onRemove={() => {}} leadingIcon={<img alt="Ada Lovelace" src="a.png" />}>
        Fishing
      </Chip>,
    );
    /* The image is still in the DOM — it is hidden from the accessibility
       tree, not deleted — so the assertion is on the wrapper's `aria-hidden`
       and on the name the dismiss button ends up with. */
    expect(screen.getByAltText("Ada Lovelace").parentElement).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    expect(
      screen.getByRole("button", { name: "Remove Fishing" }),
    ).toBeInTheDocument();
  });

  it("disables both controls together", () => {
    render(
      <Chip disabled selected={false} onSelectedChange={() => {}} onRemove={() => {}}>
        Outdoors
      </Chip>,
    );
    for (const button of screen.getAllByRole("button")) {
      expect(button).toBeDisabled();
    }
  });

  it("shows a pointer on every control, and on nothing else", () => {
    /* Tailwind v4's preflight dropped the UA `cursor: pointer` on buttons, so
       a control that does not say it renders an arrow and reads as inert. The
       second half matters as much: a pointer over a chip that does nothing
       when clicked promises an interaction that is not there. */
    const { rerender } = render(
      <Chip selected={false} onSelectedChange={() => {}} onRemove={() => {}}>
        Outdoors
      </Chip>,
    );
    for (const button of screen.getAllByRole("button")) {
      expect(button.className).toContain("rst:cursor-pointer");
    }

    rerender(<Chip>Static</Chip>);
    expect(screen.getByText("Static").className).not.toContain("rst:cursor-pointer");
  });

  it("refuses visibly when disabled rather than going inert", () => {
    /* `pointer-events-none` would hide the cursor entirely, so there would be
       nothing to see: a disabled chip and a broken one would look identical.
       The buttons need their own `disabled:` rule because a button sets its
       own cursor and the shell's never reaches it. */
    render(
      <Chip disabled selected={false} onSelectedChange={() => {}} onRemove={() => {}}>
        Outdoors
      </Chip>,
    );
    const shell = screen.getByText("Outdoors").closest("span[class*='cursor']");

    expect(shell?.className).toContain("rst:cursor-not-allowed");
    expect(shell?.className).not.toContain("rst:pointer-events-none");
    for (const button of screen.getAllByRole("button")) {
      expect(button.className).toContain("rst:disabled:cursor-not-allowed");
    }
  });

  it("carries a focus ring on every control it renders", () => {
    /* 4.6.0 gave every control a visible ring; a new one arriving without it
       would be a step back on the newest component in the library. */
    render(
      <Chip selected={false} onSelectedChange={() => {}} onRemove={() => {}}>
        Outdoors
      </Chip>,
    );
    for (const button of screen.getAllByRole("button")) {
      expect(button.className).toContain("rst:focus-visible:ring-2");
      expect(button.className).toContain("rst:focus-visible:ring-ring");
    }
  });

  describe("the selectable chip's 44px target", () => {
    /* Literal classes: the target is a pseudo-element, which jsdom does not
       lay out. The Chip stories measure the real thing with
       `elementFromPoint` in a browser. */
    const TARGET = [
      "rst:relative",
      "rst:before:absolute",
      "rst:before:inset-x-0",
      "rst:before:top-1/2",
      "rst:before:h-11",
      "rst:before:-translate-y-1/2",
      "rst:before:content-['']",
    ];

    it.each(["sm", "md"] as const)("is 44px tall at size %s", (size) => {
      render(
        <Chip size={size} onSelectedChange={() => {}}>
          Baseball
        </Chip>,
      );
      expect(screen.getByRole("button", { name: "Baseball" })).toHaveClass(...TARGET);
    });

    it("reaches up and down only, never sideways onto a neighbor", () => {
      render(<Chip onSelectedChange={() => {}}>Baseball</Chip>);
      const classes = screen.getByRole("button").className;
      expect(classes).not.toMatch(/before:-inset|before:-?left-|before:-?right-|before:w-/);
    });

    it("leaves a removable chip alone", () => {
      /* The dismiss control keeps its own `after:-inset-2`, and the shell
         around it gets nothing: it is not a control. */
      const { container } = render(<Chip onRemove={() => {}}>Fishing</Chip>);
      const shell = container.firstElementChild as HTMLElement;
      expect(shell.tagName).toBe("SPAN");
      expect(shell.className).not.toContain("before:h-11");
      expect(screen.getByRole("button", { name: "Remove Fishing" })).toHaveClass(
        "rst:after:-inset-2",
      );
    });

    it("leaves the selectable-and-removable pair alone", () => {
      const { container } = render(
        <Chip onSelectedChange={() => {}} onRemove={() => {}}>
          Outdoors
        </Chip>,
      );
      expect(container.innerHTML).not.toContain("before:h-11");
    });

    it("leaves a plain chip alone", () => {
      const { container } = render(<Chip>Static</Chip>);
      expect(container.innerHTML).not.toContain("before:h-11");
    });
  });
  describe("an action", () => {
    it("is one button with no pressed state, named by its label", () => {
      const onClick = vi.fn();
      render(<Chip onClick={onClick}>Ask about this week</Chip>);
      const button = screen.getByRole("button", { name: "Ask about this week" });
      expect(button.tagName).toBe("BUTTON");
      expect(button).toHaveAttribute("type", "button");
      expect(button).not.toHaveAttribute("aria-pressed");
      expect(screen.getAllByRole("button")).toHaveLength(1);
      fireEvent.click(button);
      expect(onClick).toHaveBeenCalledTimes(1);
    });

    it("carries the control classes, the 44px target, wrapping and a hover", () => {
      render(<Chip onClick={() => {}} variant="solid" colorScheme="primary">Go</Chip>);
      const button = screen.getByRole("button");
      expect(button).toHaveClass(
        "rst:cursor-pointer",
        "rst:focus-visible:ring-2",
        "rst:before:h-11",
        "rst:whitespace-normal",
        "rst:wrap-anywhere",
        "rst:text-left",
        "rst:hover:bg-primary-600",
        "rst:hover:text-primary-600-ink",
      );
      expect(button).not.toHaveClass("rst:whitespace-nowrap");
    });

    it("takes no hover while disabled, and can't be pressed", () => {
      const onClick = vi.fn();
      render(<Chip onClick={onClick} disabled>Go</Chip>);
      const button = screen.getByRole("button");
      expect(button).toBeDisabled();
      expect(button.className).not.toMatch(/hover:bg/);
      fireEvent.click(button);
      expect(onClick).not.toHaveBeenCalled();
    });

    it("leaves a removable chip and a span on one line, with no hover", () => {
      const { container } = render(
        <>
          <Chip>Static</Chip>
          <Chip onRemove={() => {}}>Removable</Chip>
          <Chip onSelectedChange={() => {}} onRemove={() => {}}>Both</Chip>
        </>,
      );
      expect(container.innerHTML).not.toMatch(/whitespace-normal|wrap-anywhere|hover:bg|1lh|\u200B/);
      expect(container.innerHTML.match(/whitespace-nowrap/g)).toHaveLength(3);
    });

    it("stays a toggle or a removable chip when onClick comes with one", () => {
      render(
        <>
          <Chip onClick={() => {}} onSelectedChange={() => {}}>Toggle</Chip>
          <Chip onClick={() => {}} onRemove={() => {}}>Removable</Chip>
        </>,
      );
      expect(screen.getByRole("button", { name: "Toggle" })).toHaveAttribute("aria-pressed", "false");
      expect(screen.getByText("Removable").tagName).toBe("SPAN");
    });
  });

  describe("a toggle", () => {
    it("wraps its label, with the action's corners and no hover", () => {
      render(<Chip onSelectedChange={() => {}}>Sandy loam, drains within the hour</Chip>);
      const button = screen.getByRole("button");
      expect(button).toHaveAttribute("aria-pressed", "false");
      expect(button).toHaveClass("rst:whitespace-normal", "rst:wrap-anywhere", "rst:text-left", "rst:items-center");
      expect(button).not.toHaveClass("rst:whitespace-nowrap", "rst:items-baseline");
      expect(button.className).toMatch(/supports-\[height:1lh\]:rounded-\[calc\(0\.5lh/);
      expect(button.className).not.toMatch(/hover:bg/);
    });

    it("pins its icon to the first line, and keeps it out of the name", () => {
      render(
        <Chip onSelectedChange={() => {}} leadingIcon={<svg data-testid="check" />}>
          Loamy
        </Chip>,
      );
      const slot = screen.getByTestId("check").parentElement!;
      expect(slot).toHaveAttribute("aria-hidden", "true");
      expect(slot).toHaveClass("rst:self-start");
      expect(slot.textContent).toBe("\u200B");
      expect(screen.getByRole("button", { name: "Loamy" })).toBeInTheDocument();
    });

    it("keeps a toggle beside a dismiss control on one line", () => {
      render(
        <Chip onSelectedChange={() => {}} onRemove={() => {}} leadingIcon={<svg data-testid="check" />}>
          Loamy
        </Chip>,
      );
      expect(screen.getByTestId("check").parentElement).not.toHaveClass("rst:self-start");
      expect(screen.getByText("Loamy").closest("span")!.className).toMatch(/whitespace-nowrap/);
    });
  });

  describe("a link", () => {
    it("is an <a> with the action's look, named by its label", () => {
      render(<Chip href="/games">All games</Chip>);
      const link = screen.getByRole("link", { name: "All games" });
      expect(link.tagName).toBe("A");
      expect(link).toHaveAttribute("href", "/games");
      expect(link).not.toHaveAttribute("aria-pressed");
      expect(link).toHaveClass("rst:cursor-pointer", "rst:before:h-11", "rst:whitespace-normal", "rst:hover:bg-gray-200");
    });

    it("draws through `as`, with href, classes, ref and its own props", () => {
      const Link = React.forwardRef<HTMLAnchorElement, React.AnchorHTMLAttributes<HTMLAnchorElement> & { prefetch?: boolean }>(
        ({ prefetch, ...props }, ref) => <a ref={ref} data-prefetch={String(prefetch)} {...props} />,
      );
      const ref = React.createRef<HTMLAnchorElement>();
      render(<Chip href="/vote" as={Link} prefetch={false} ref={ref}>Start voting</Chip>);
      const link = screen.getByRole("link", { name: "Start voting" });
      expect(link).toHaveAttribute("data-prefetch", "false");
      expect(link).toHaveAttribute("href", "/vote");
      expect(link).toHaveClass("rst:before:h-11");
      expect(ref.current).toBe(link);
    });

    it("hears a click", () => {
      const onClick = vi.fn((e: React.MouseEvent) => e.preventDefault());
      render(<Chip href="/games" onClick={onClick}>All games</Chip>);
      fireEvent.click(screen.getByRole("link"));
      expect(onClick).toHaveBeenCalledTimes(1);
    });

    it("guards a new tab, and lets a rel of your own replace it", () => {
      render(
        <>
          <Chip href="https://example.com" target="_blank">Out</Chip>
          <Chip href="https://example.com" target="_blank" rel="sponsored">Paid</Chip>
        </>,
      );
      expect(screen.getByRole("link", { name: "Out" })).toHaveAttribute("rel", "noopener noreferrer");
      expect(screen.getByRole("link", { name: "Paid" })).toHaveAttribute("rel", "sponsored");
    });

    it("goes nowhere when disabled, still a link in the Tab order", () => {
      const onClick = vi.fn();
      render(<Chip href="/games" disabled onClick={onClick}>All games</Chip>);
      const link = screen.getByRole("link", { name: "All games" });
      expect(link).not.toHaveAttribute("href");
      expect(link).toHaveAttribute("aria-disabled", "true");
      expect(link).toHaveAttribute("tabindex", "0");
      fireEvent.click(link);
      expect(onClick).not.toHaveBeenCalled();
    });

    it("drops href beside a toggle or a dismiss control, and says so", () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      render(
        <>
          {/* @ts-expect-error: a link isn't a toggle */}
          <Chip href="/x" onSelectedChange={() => {}}>Toggle</Chip>
          {/* @ts-expect-error: a link has no dismiss control */}
          <Chip href="/y" onRemove={() => {}}>Removable</Chip>
        </>,
      );
      expect(screen.queryByRole("link")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Toggle" })).toHaveAttribute("aria-pressed");
      expect(screen.getByRole("button", { name: "Remove Removable" })).toBeInTheDocument();
      expect(warn).toHaveBeenCalledWith(expect.stringContaining("href can't go with onSelectedChange or onRemove"));
      warn.mockRestore();
    });
  });
});
