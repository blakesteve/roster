import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, expectTypeOf, vi } from "vitest";
import React from "react";
import { Button, type ButtonProps, type ButtonLinkProps } from "./Button";
import "@testing-library/jest-dom";

/**
 * `Button` with `href`: what it renders and what its types allow. How it
 * looks against a `<button>`, and how it behaves under real keys and a real
 * mouse, is `Button.href.checks.stories.tsx`.
 */

const VARIANTS = ["solid", "soft", "outline", "ghost", "link", "tint", "tint-subtle", "plain"] as const;
const SIZES = ["xs", "sm", "default", "lg", "icon", "compact"] as const;
const SCHEMES = ["primary", "orange", "teal", "purple", "amber", "success", "error", "neutral"] as const;
const Icon = () => <svg data-icon="" />;
/* The one class a link has that its button doesn't: its focus outline where
   the button's is (Chromium moves a link's out 1px). */
const LINK_ONLY = "rst:not-forced-colors:focus-visible:outline-offset-0";

/* Every look a Button takes, and each of its options on top of a look. */
const LOOKS: ButtonProps[] = [
  ...VARIANTS.flatMap((variant) =>
    SIZES.flatMap((size) => SCHEMES.map((colorScheme) => ({ variant, size, colorScheme, startIcon: <Icon />, endIcon: <Icon /> }))),
  ),
  ...VARIANTS.flatMap((variant) => [
    { variant },
    { variant, layout: "tile" as const, startIcon: <Icon /> },
    { variant, layout: "tile" as const },
    { variant, singleLine: true },
    { variant, surface: "dark" as const },
    { variant, unavailable: true, startIcon: <Icon /> },
    { variant, className: "rst:px-6 rst:w-full" },
  ]),
];

const markup = (el: React.ReactElement) => {
  const { container, unmount } = render(el);
  const root = container.firstElementChild as HTMLElement;
  const out = { tag: root.tagName, className: root.getAttribute("class"), inner: root.innerHTML, root };
  unmount();
  return out;
};

describe("Button with href", () => {
  it("draws every look as the <button> does: the same classes, its outline's aside, and the same row", () => {
    let read = 0;
    for (const look of LOOKS) {
      const button = markup(<Button {...look}>Save the changes</Button>);
      const link = markup(
        <Button href="/saved" {...(look as object)}>
          Save the changes
        </Button>,
      );
      expect(button.tag).toBe("BUTTON");
      expect(link.tag).toBe("A");
      expect({ look: Object.keys(look).join(" "), className: link.className, inner: link.inner }).toEqual({
        look: Object.keys(look).join(" "),
        className: `${LINK_ONLY} ${button.className}`,
        inner: button.inner,
      });
      read++;
    }
    expect(read).toBe(LOOKS.length);
  });

  it("is a link to where it goes, with nothing of a button's", () => {
    render(
      <Button href="/saved" aria-label="Your saved games">
        Saved
      </Button>,
    );
    const link = screen.getByRole("link", { name: "Your saved games" });
    expect(link.tagName).toBe("A");
    expect(link).toHaveAttribute("href", "/saved");
    for (const name of ["type", "disabled", "aria-pressed", "aria-busy", "aria-disabled", "role", "tabindex", "rel", "target"]) {
      expect([name, link.hasAttribute(name)]).toEqual([name, false]);
    }
  });

  it("forwards its ref to the <a>", () => {
    const ref = React.createRef<HTMLAnchorElement>();
    render(
      <Button href="/saved" ref={ref}>
        Saved
      </Button>,
    );
    expect(ref.current).toBe(screen.getByRole("link"));
  });

  it("opens a new tab with noopener noreferrer, unless the caller gives its own rel", () => {
    render(
      <>
        <Button href="https://example.com" target="_blank">
          Default
        </Button>
        <Button href="https://example.com" target="_blank" rel="noopener">
          Own
        </Button>
        <Button href="https://example.com" target="_blank" rel="">
          Empty
        </Button>
        <Button href="/here" target="_self">
          Same tab
        </Button>
      </>,
    );
    expect(screen.getByRole("link", { name: "Default" })).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByRole("link", { name: "Own" })).toHaveAttribute("rel", "noopener");
    expect(screen.getByRole("link", { name: "Empty" })).toHaveAttribute("rel", "");
    expect(screen.getByRole("link", { name: "Same tab" })).not.toHaveAttribute("rel");
  });

  it("renders `as` with the href, the classes, its own props and the ref", () => {
    const seen: Record<string, unknown>[] = [];
    const StandIn = React.forwardRef<HTMLAnchorElement, { href: string; className?: string; prefetch?: boolean; children?: React.ReactNode }>(
      function StandIn({ prefetch, ...props }, ref) {
        seen.push({ prefetch, ...props });
        return <a ref={ref} data-stand-in="" {...props} />;
      },
    );
    const ref = React.createRef<HTMLAnchorElement>();
    render(
      <Button as={StandIn} href="/games/42" prefetch={false} variant="tint" colorScheme="teal" startIcon={<Icon />} ref={ref}>
        Open
      </Button>,
    );
    const button = markup(
      <Button variant="tint" colorScheme="teal" startIcon={<Icon />}>
        Open
      </Button>,
    );
    const link = screen.getByRole("link", { name: "Open" });
    expect(link).toHaveAttribute("data-stand-in");
    expect(seen.at(-1)).toMatchObject({ href: "/games/42", prefetch: false, className: `${LINK_ONLY} ${button.className}` });
    expect(link.innerHTML).toBe(button.inner);
    expect(ref.current).toBe(link);
  });

  it("unavailable: a focusable link with no href, that says so and swallows presses", () => {
    const onClick = vi.fn();
    const onKeyDown = vi.fn();
    const StandIn = vi.fn((props: { href: string; children?: React.ReactNode }) => <a {...props} />);
    render(
      <>
        <Button href="/saved" unavailable onClick={onClick} onKeyDown={onKeyDown} target="_blank" rel="external">
          Saved
        </Button>
        <Button as={StandIn} href="/saved" unavailable>
          Through as
        </Button>
        <Button href="/saved" unavailable tabIndex={-1}>
          Roving
        </Button>
      </>,
    );
    const link = screen.getByRole("link", { name: "Saved" });
    expect(link.tagName).toBe("A");
    for (const name of ["href", "target", "rel"]) expect([name, link.hasAttribute(name)]).toEqual([name, false]);
    expect(link).toHaveAttribute("role", "link");
    expect(link).toHaveAttribute("aria-disabled", "true");
    expect(link).toHaveAttribute("tabindex", "0");
    expect(link.className).toContain("rst:opacity-50");

    const click = new MouseEvent("click", { bubbles: true, cancelable: true });
    link.dispatchEvent(click);
    fireEvent.keyDown(link, { key: "Enter" });
    expect([onClick.mock.calls.length, onKeyDown.mock.calls.length, click.defaultPrevented]).toEqual([0, 0, true]);

    /* `as` isn't drawn: a framework's link can need an href. */
    expect(StandIn).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: "Through as" })).not.toHaveAttribute("href");
    expect(screen.getByRole("link", { name: "Roving" })).toHaveAttribute("tabindex", "-1");
  });

  it("reads none of a button's own props, if they come untyped", () => {
    const button = markup(<Button variant="tint-subtle">Saved</Button>);
    const untyped = { isLoading: true, loadingLabel: "Saving", disabled: true, pressed: true, type: "submit" } as object;
    const link = markup(
      <Button href="/saved" variant="tint-subtle" {...untyped}>
        Saved
      </Button>,
    );
    expect([link.className, link.inner]).toEqual([`${LINK_ONLY} ${button.className}`, button.inner]);
    for (const name of ["disabled", "aria-pressed", "aria-busy", "aria-disabled"]) {
      expect([name, link.root.hasAttribute(name)]).toEqual([name, false]);
    }
  });
});

/* Types: `tsc -b` reads this file, and an `@ts-expect-error` with no error
   under it fails the build. */
export function TypesOfAButtonWithHref() {
  const StandIn = ({ required, ...props }: { href: string; className?: string; target?: string; required: number; children?: React.ReactNode }) => <a data-n={required} {...props} />;
  return (
    <>
      {/* @ts-expect-error A link doesn't load. */}
      <Button href="/a" isLoading>
        A
      </Button>
      {/* @ts-expect-error A link has no loading label. */}
      <Button href="/a" loadingLabel="Going">
        A
      </Button>
      {/* @ts-expect-error `<a>` has no disabled: use `unavailable`. */}
      <Button href="/a" disabled>
        A
      </Button>
      {/* @ts-expect-error A link has no type. */}
      <Button href="/a" type="submit">
        A
      </Button>
      {/* @ts-expect-error A link isn't a toggle. */}
      <Button href="/a" pressed>
        A
      </Button>
      {/* @ts-expect-error `as` takes the component's own props: this one needs `required`. */}
      <Button as={StandIn} href="/a">
        A
      </Button>
      <Button as={StandIn} href="/a" required={1} unavailable target="_blank" variant="plain" startIcon={<Icon />}>
        A
      </Button>
      {/* @ts-expect-error `as` without `href`: there's no link to draw. */}
      <Button href={undefined} as="a">
        A
      </Button>
      <Button type="submit" isLoading loadingLabel="Saving" pressed disabled>
        A
      </Button>
    </>
  );
}

describe("Button's types", () => {
  it("a Button without href is typed as it was", () => {
    expectTypeOf<React.ComponentProps<typeof Button>>().toEqualTypeOf<ButtonProps & React.RefAttributes<HTMLButtonElement>>();
    expectTypeOf<React.ComponentRef<typeof Button>>().toEqualTypeOf<HTMLButtonElement>();
    expectTypeOf<ButtonLinkProps["ref"]>().toEqualTypeOf<React.Ref<HTMLAnchorElement> | undefined>();
  });
});
