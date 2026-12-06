import React from "react";
import { type VariantProps } from "class-variance-authority";
import { Button as HeadlessButton } from "@headlessui/react";
import { cn } from "../../../lib/utils";
import { Spinner } from "../Spinner/Spinner";

import { buttonVariants } from "./button-variants";

export interface ButtonProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  /**
   * Shows a spinner and ignores presses while something the button started is
   * in flight. Unlike `disabled`, it keeps the button focusable: a native
   * `disabled` drops focus to the page, so a keyboard or screen reader user
   * who just pressed Save is thrown back to the top. A
   * loading button stays where it is, says it's busy (`aria-busy`) and
   * unavailable (`aria-disabled`), and swallows clicks, Enter and Space, which
   * also stops a submit button sending its form twice.
   */
  isLoading?: boolean;
  /** What a screen reader hears for the spinner while loading: "loading" by default. */
  loadingLabel?: string;
  startIcon?: React.ReactNode;
  endIcon?: React.ReactNode;
  /**
   * Which surface the button sits on.
   *
   * Roster's dark styling keys off an ancestor carrying `.dark`, so a button
   * placed on a hard-coded dark panel that never carries that class (a
   * campfire overlay, a lantern-night backdrop) falls back to the LIGHT
   * styles and flashes a near-white hover. Pass `surface="dark"` to force the
   * dark treatment regardless of the app's theme.
   */
  surface?: "auto" | "dark";
  /**
   * Keeps the label on one line at the size's height, cutting it with an ellipsis
   * when there's no room, instead of wrapping. Only for a control whose label fits
   * at 200% text or is shown in full elsewhere: a cut label fails WCAG 1.4.10.
   * The full label stays the button's accessible name.
   */
  singleLine?: boolean;
  /**
   * `"tile"` stacks `startIcon` over the label in a column, centered, with its
   * own padding and no height of its own, so it fills the grid cell it's in.
   * Any variant. A tile takes one icon, in `startIcon`.
   */
  layout?: "inline" | "tile";
  /**
   * A control that can't be used right now: focusable and in the Tab order,
   * unlike `disabled`, and dimmed to 50%. `aria-disabled` says so, and presses
   * are swallowed as they are while `isLoading`. Tab and other keys pass.
   * `disabled` wins over it, then `isLoading`, which is never dimmed.
   */
  unavailable?: boolean;
  /**
   * For a toggle: says whether it's on, as `aria-pressed` (left off when this
   * is), and draws it on in `tint-subtle` and `plain`. Other variants take the
   * attribute and no new look.
   */
  pressed?: boolean;
  /** A Button with `href` is a link: see `ButtonLinkProps`. */
  href?: never;
}

/* What a link keeps of Button's own props: its look, and not what only a
   button does (submit, load, be disabled, toggle). */
type ButtonLinkLook = Omit<
  ButtonProps,
  keyof React.ButtonHTMLAttributes<HTMLButtonElement> | "href" | "isLoading" | "loadingLabel" | "pressed"
>;

/* What a link can't take. */
type NotOnALink = "type" | "disabled" | "isLoading" | "loadingLabel" | "pressed";

/**
 * A Button that's a link: `href` makes it render an `<a>`, or the component
 * passed as `as`, in the same variant, size, color scheme and icons as a
 * `<button>`, and the same box. `as` takes the element's or component's own
 * props, as `Link` does, so a framework's link gets client navigation.
 *
 * A link goes somewhere rather than acting, so it has no `type`, `disabled`,
 * `isLoading`, `loadingLabel` or `pressed`. `unavailable` renders it with no
 * `href`: a plain `<a>` with `role="link"`, focusable and dimmed, that goes
 * nowhere.
 */
export type ButtonLinkProps<C extends React.ElementType = "a"> = ButtonLinkLook & {
  /** Where the link goes. */
  href: string;
  /**
   * What draws the link: an `<a>` by default, or a component, such as a
   * framework's link for client navigation. It's given `href`, the classes
   * and every other prop.
   */
  as?: C;
  /** A link has no type: it goes, and doesn't submit. */
  type?: never;
  /** `<a>` has no `disabled`: use `unavailable`. */
  disabled?: never;
  /** A link doesn't load: it's gone as soon as it's pressed. */
  isLoading?: never;
  /** A link doesn't load. */
  loadingLabel?: never;
  /** A link isn't a toggle. */
  pressed?: never;
  ref?: React.Ref<React.ComponentRef<C>>;
} & Omit<React.ComponentPropsWithoutRef<C>, keyof ButtonLinkLook | "href" | "as" | NotOnALink>;

/* An icon slot one line tall, pinned to the label's first line (`start`) or
   last (`end`), so a wrapped label keeps the icon beside the words it goes
   with: a start icon or spinner before the first, an end arrow after the
   last. Without `lh` the slot is as tall as its icon and centers, as before
   wrapping. */
const SLOT_FIRST_LINE = "rst:supports-[height:1lh]:h-[1lh] rst:supports-[height:1lh]:self-start";
const SLOT_LAST_LINE = "rst:supports-[height:1lh]:h-[1lh] rst:supports-[height:1lh]:self-end";

/* Text children in a span that cuts with an ellipsis, for `singleLine`.
   Elements pass through: an icon stays an icon. */
function truncated(children: React.ReactNode) {
  return React.Children.map(children, (child) =>
    typeof child === "string" || typeof child === "number" ? <span className="rst:truncate">{child}</span> : child,
  );
}

/* A tile's icon, centered over its label and spaced by the row's gap. */
const SLOT_TILE = "rst:inline-flex rst:shrink-0 rst:items-center";

/* A `plain` icon sits beside the first line, or the last for an end icon,
   spaced by the row's gap. Its slot has no height of its own (the icon
   overflows it, centered on the line), so it can't make the row taller than
   the text: WebKit lays a 15.9996px line at 15, against a 16px slot. */
const SLOT_PLAIN_FIRST_LINE =
  "rst:inline-flex rst:h-0 rst:shrink-0 rst:items-center rst:self-start rst:mt-[calc(var(--rst-line,1rem)/2)]";
const SLOT_PLAIN_LAST_LINE =
  "rst:inline-flex rst:h-0 rst:shrink-0 rst:items-center rst:self-end rst:mb-[calc(var(--rst-line,1rem)/2)]";

/* The sizes whose height is set (`button-variants.ts`) and whose label is a
   line of text: every one of them on the five classic looks, and `compact`
   anywhere. `icon` is a square. */
const setsHeight = (variant: ButtonProps["variant"], size: ButtonProps["size"]) =>
  size === "compact" ? variant !== "plain" : size !== "icon" && variant !== "tint" && variant !== "tint-subtle" && variant !== "plain";

/* The looks with no border for that padding to leave room for. */
const borderless = (variant: ButtonProps["variant"]) => variant === "soft" || variant === "link" || variant === "tint";

/* A line, rounded up to a 16th of a pixel: WebKit cuts each size to a 64th,
   and `text-xs`'s cut line and padding came to 27.98px of 28. */
const ROW_LINE =
  "rst:min-h-[var(--rst-line,0px)] rst:supports-[height:round(up,1px,1px)]:min-h-[round(up,var(--rst-line,0px),0.0625px)]";

/* A focused link's outline where a button's is. Chromium's own stylesheet
   sets `outline-offset: 1px` on a focused link and leaves a button's at 0,
   which shows on the looks that keep the browser's outline. Not in forced
   colors, where `outline-hidden` sets both to 2px. */
const LINK_OUTLINE = "rst:not-forced-colors:focus-visible:outline-offset-0";

/* The handlers a press runs through, capture phase included. Not enter,
   leave or move, which a tooltip needs whether the button is busy or not. */
const PRESS = /^on(?:Click|DoubleClick|AuxClick|(?:Pointer|Mouse)(?:Down|Up)|Key(?:Down|Up|Press)|Touch(?:Start|End))(?:Capture)?$/;

/**
 * A loading button's props without the app's press handlers, plus a click
 * handler that cancels the press. Canceling the click is what stops a submit
 * button sending its form; the keys are covered because Enter and Space on a
 * button arrive as that same click.
 *
 * Headless UI already cancels presses on an `aria-disabled` element, but by
 * swapping every key handler for one that cancels the key, Tab included. An
 * app's own `onKeyDown` would then trap focus on a loading button, so the
 * app's handlers are dropped here instead and the keys left alone.
 */
function withoutPresses(props: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const rest: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(props)) if (!PRESS.test(key)) rest[key] = value;
  return { ...rest, onClick: (e: React.MouseEvent) => e.preventDefault() };
}

const ButtonBase = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      colorScheme,
      variant,
      size,
      isLoading: isLoadingProp = false,
      loadingLabel,
      startIcon,
      endIcon,
      surface = "auto",
      singleLine = false,
      layout = "inline",
      unavailable = false,
      pressed: pressedProp,
      disabled: disabledProp,
      children,
      ...props
    },
    ref,
  ) => {
    /* A link: `ButtonLinkProps`. Its types keep `disabled`, `isLoading` and
       `pressed` off it, and if they come anyway, it doesn't read them. */
    const link = (props as { href?: string }).href !== undefined;
    const isLoading = !link && isLoadingProp;
    const disabled = link ? undefined : disabledProp;
    const pressed = link ? undefined : pressedProp;

    /* `disabled` wins, then `isLoading`, then `unavailable`: a disabled button
       that's also loading is disabled, and a busy one is never dimmed. */
    const busy = isLoading && !disabled;
    const off = unavailable && !disabled && !isLoading;
    const pressProps = busy || off ? withoutPresses(props) : props;

    const tile = layout === "tile";
    const plain = variant === "plain" && !tile;
    const byGap = tile || plain;
    const hugs = !tile && setsHeight(variant, size);
    /* Loading, a tile with an icon draws its spinner over the icon's box, so
       nothing moves. A tile without one, and `plain`, have no icon box to
       stand in: the spinner replaces what shows, and the label stays as the
       accessible name. Every other Button puts the spinner before its label. */
    const overIcon = isLoading && tile && !!startIcon;
    const replaced = isLoading && !overIcon && byGap;
    const label = singleLine ? truncated(children) : children;

    /* What draws it, and the attributes that are its own rather than the
       look's: a button's, as ever, or a link's. A link is an `<a>` or `as`,
       with `href`, and `rel="noopener noreferrer"` in a new tab unless the
       caller gives a `rel`. Unavailable, it goes nowhere: a plain `<a>`
       without `href`, still a link to assistive tech, focusable, and
       swallowing presses as a button does. Not `as`, which can need an
       `href` (a framework's link can throw without one). Enter follows a
       link and Space doesn't, as the browser does it. */
    let Element: React.ElementType = HeadlessButton;
    let own: Record<string, unknown>;
    if (link) {
      const { href, as = "a", target, rel, ...rest } = props as unknown as LinkRest;
      Element = off ? "a" : as;
      own = off
        ? { role: "link", tabIndex: 0, ...withoutPresses(rest), "aria-disabled": true }
        : { href, target, rel: rel ?? (target === "_blank" ? "noopener noreferrer" : undefined), ...rest };
    } else {
      own = {
        disabled,
        ...pressProps,
        "aria-disabled": busy || off ? true : props["aria-disabled"],
        "aria-busy": busy ? true : props["aria-busy"],
        "aria-pressed": pressed ?? props["aria-pressed"],
      };
    }

    return (
      <Element
        className={cn(
          link && LINK_OUTLINE,
          buttonVariants({ colorScheme, variant, size, singleLine, layout, pressed }),
          tile && startIcon && "rst:py-3",
          // The height its padding and one line make, which is the size's, in
          // place of the fixed one. In a flex column WebKit takes a fixed
          // height as the most `min-height: fit-content` can ask for, so a
          // wrapped label never grew the button. Not `auto`: that would let a
          // row stretch it.
          hugs && "rst:h-fit",
          hugs && borderless(variant) && "rst:[--rst-edge:0px]",
          // Roster's dark variant is `&:where(.dark, .dark *)`, so an element
          // carrying `.dark` itself satisfies it. That is all forcing the
          // dark surface requires.
          surface === "dark" && "dark",
          busy && "rst:cursor-progress",
          off && "rst:cursor-not-allowed rst:opacity-50",
          className,
        )}
        ref={ref}
        {...own}
      >
        {/* The label and its icons in one row, which takes the button's
            own `gap` and `justify-content`, so an app's `gap-1.5` or
            `justify-start` still applies. Icons an app passes as children
            stay centered on the label, as before. A tile's row is a column,
            as its button is.

            A press lands on the button, never on the row or what's in it: in
            WebKit a press on an element inside a button doesn't count as the
            mouse's, so the next thing a script focused drew a focus ring. A
            child that needs its own events can take `pointer-events-auto`.

            At least one line tall (`ROW_LINE`), for a label shorter than its
            line: WebKit lays a 15.9996px line at 15, and an icon of 16px is
            the whole of what some buttons hold. */}
        <span
          className={cn(
            "rst:pointer-events-none rst:flex rst:grow rst:min-w-0 rst:items-center rst:[justify-content:inherit] rst:[gap:inherit]",
            hugs && ROW_LINE,
            tile && "rst:flex-col",
          )}
        >
          {overIcon && (
            <span className={cn(SLOT_TILE, "rst:relative")}>
              <span className="rst:invisible rst:inline-flex rst:items-center">{startIcon}</span>
              {/* An icon's box needn't be square (Font Awesome's is wider
                  than tall), and a spinner filling it would be an ellipse. So
                  it's a circle as wide as the box's shorter side (`cqmin`),
                  centered without a transform, so the spin's is the only one. */}
              <span className="rst:absolute rst:inset-0 rst:flex rst:items-center rst:justify-center rst:[container-type:size]">
                <Spinner size="sm" variant="current" label={loadingLabel} className="rst:size-[100cqmin]" />
              </span>
            </span>
          )}
          {/* Keeps the spinner's name and the label's apart wherever a name is
              computed without the row's layout. It draws nothing: a flex row
              drops text that is only a space. */}
          {overIcon && " "}

          {replaced && (
            <>
              <Spinner size="sm" variant="current" label={loadingLabel} />
              <span className="rst:sr-only">{label}</span>
            </>
          )}

          {isLoading && !overIcon && !replaced && (
            <span className={cn("rst:mr-2 rst:flex rst:shrink-0 rst:items-center", SLOT_FIRST_LINE)}>
              <Spinner size="sm" variant="current" label={loadingLabel} />
            </span>
          )}

          {!isLoading && startIcon && (
            <span className={tile ? SLOT_TILE : plain ? SLOT_PLAIN_FIRST_LINE : cn("rst:mr-2 rst:inline-flex rst:shrink-0 rst:items-center", SLOT_FIRST_LINE)}>
              {startIcon}
            </span>
          )}

          {!replaced && label}

          {!isLoading && endIcon && (
            <span className={tile ? SLOT_TILE : plain ? SLOT_PLAIN_LAST_LINE : cn("rst:ml-2 rst:inline-flex rst:shrink-0 rst:items-center", SLOT_LAST_LINE)}>
              {endIcon}
            </span>
          )}
        </span>
      </Element>
    );
  },
);
ButtonBase.displayName = "Button";

/* A link's attributes as `Button` reads them. */
type LinkRest = { href: string; as?: React.ElementType; target?: string; rel?: string } & React.HTMLAttributes<HTMLElement>;

/**
 * A `<button>`, or with `href` a link (`ButtonLinkProps`). Two signatures,
 * the link's first, so a call without `href` is checked as a button's, and
 * `React.ComponentProps<typeof Button>` is still a button's props.
 */
type ButtonComponent = {
  <C extends React.ElementType = "a">(props: ButtonLinkProps<C>): React.ReactNode;
} & React.ForwardRefExoticComponent<ButtonProps & React.RefAttributes<HTMLButtonElement>>;

const Button = ButtonBase as ButtonComponent;

export { Button };
