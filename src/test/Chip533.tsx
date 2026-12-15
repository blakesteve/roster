import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faXmark } from "@fortawesome/free-solid-svg-icons";
import { cn } from "../lib/utils";
/**
 * `Chip` as 5.33.0 drew it, for checks that compare today's Chip with it in
 * the same page, engine and fonts: `chip-variants.ts` and `Chip.tsx` at
 * 5.33.0, copied whole. Test-only: `src/test` is outside the package.
 */
const chipVariants533 = /* @__PURE__ */ cva(
  /* A border on every variant, transparent where the variant draws none, so
     every variant is one size. Only `outline` had one, so a chip that swaps
     `outline` for `solid` when selected, as a filter row and a slider's snap
     chips do, lost the border's width on both sides at the press and the row
     jumped. A transparent border costs nothing to see: the fill paints under
     it. Its width is `--roster-border-width`, like every edge. */
  "rst:font-ui rst:inline-flex rst:items-center rst:rounded-full rst:border rst:border-transparent rst:font-medium rst:whitespace-nowrap rst:align-middle rst:transition-colors",
  {
    variants: {
      colorScheme: {
        primary: "",
        success: "",
        error: "",
        amber: "",
        info: "",
        neutral: "",
      },
      variant: {
        soft: "",
        outline: "rst:bg-transparent",
        solid: "",
      },
      size: {
        sm: "rst:text-xs rst:px-2.5 rst:py-0.5 rst:gap-1.5",
        md: "rst:text-sm rst:px-3 rst:py-1 rst:gap-2",
      },
      disabled: {
        /* `cursor-not-allowed`, not `pointer-events-none`. The library has both
           patterns — Button takes pointer events away, Input and Textarea show
           the refusal — and a chip is closer to a field: it sits in a row of
           them, and silently doing nothing on click reads as a broken chip
           rather than a disabled one. Pointer events have to stay live for any
           cursor to be shown at all, which is safe here because every control
           carries the native `disabled` attribute and cannot fire regardless. */
        true: "rst:opacity-50 rst:cursor-not-allowed",
        false: "",
      },
    },
    compoundVariants: [
      { variant: "soft", colorScheme: "primary", className: "rst:bg-primary-50 rst:text-primary-700 rst:dark:bg-primary-500/15 rst:dark:text-primary-300" },
      { variant: "soft", colorScheme: "success", className: "rst:bg-success-50 rst:text-success-700 rst:dark:bg-success-500/15 rst:dark:text-success-300" },
      { variant: "soft", colorScheme: "error",   className: "rst:bg-error-50 rst:text-error-700 rst:dark:bg-error-500/15 rst:dark:text-error-300" },
      { variant: "soft", colorScheme: "amber",   className: "rst:bg-amber-50 rst:text-amber-800 rst:dark:bg-amber-500/15 rst:dark:text-amber-300" },
      { variant: "soft", colorScheme: "info",    className: "rst:bg-info-50 rst:text-info-700 rst:dark:bg-info-500/15 rst:dark:text-info-300" },
      { variant: "soft", colorScheme: "neutral", className: "rst:bg-gray-100 rst:text-gray-700 rst:dark:bg-gray-500/15 rst:dark:text-gray-300" },

      /* `-600` light and `-400` dark, not the `-300` / `-500/40` this started
         with. `outline` is `bg-transparent`, so the border is the only thing
         identifying the control, and 1.4.11 asks 3:1 for that — the first pass
         here ran 1.40 to 1.90 in light and as low as 1.37 composited in dark.
         That is the same hairline 4.8.2 had just finished removing from every
         other control, reintroduced on the newest one. `Button`'s outline uses
         `-600` for exactly this reason. Measured now: 8.71 / 5.02 / 8.31 /
         3.19 / 4.10 / 7.63 on white, and 7.31 / 11.34 / 7.14 / 11.83 / 9.22 /
         7.83 on the gray-950 page.

         This is the one place Chip does NOT match Pill step for step: Pill is
         decoration and 1.4.11 does not reach it, this is a control and it
         does. */
      { variant: "outline", colorScheme: "primary", className: "rst:border-primary-600 rst:text-primary-700 rst:dark:border-primary-400 rst:dark:text-primary-300" },
      { variant: "outline", colorScheme: "success", className: "rst:border-success-600 rst:text-success-700 rst:dark:border-success-400 rst:dark:text-success-300" },
      { variant: "outline", colorScheme: "error",   className: "rst:border-error-600 rst:text-error-700 rst:dark:border-error-400 rst:dark:text-error-300" },
      { variant: "outline", colorScheme: "amber",   className: "rst:border-amber-600 rst:text-amber-800 rst:dark:border-amber-400 rst:dark:text-amber-300" },
      { variant: "outline", colorScheme: "info",    className: "rst:border-info-600 rst:text-info-700 rst:dark:border-info-400 rst:dark:text-info-300" },
      { variant: "outline", colorScheme: "neutral", className: "rst:border-gray-600 rst:text-gray-700 rst:dark:border-gray-400 rst:dark:text-gray-300" },

      /* The same fills and the same ink tokens as Pill's solid, step for step.
         Chip and Pill are the same object at rest and differ only in whether
         they respond, so a solid Chip beside a solid Pill must not be a
         different shade of the same color. (The `outline` borders above are
         the exception, and say why.) Using `-600` here instead looked
         reasonable and asked for `amber-600-ink` and `info-600-ink`, which do
         not exist — `src/contrast.test.ts` caught it on the first run. */
      { variant: "solid", colorScheme: "primary", className: "rst:bg-primary-500 rst:text-primary-500-ink" },
      { variant: "solid", colorScheme: "success", className: "rst:bg-success-500 rst:text-success-500-ink" },
      { variant: "solid", colorScheme: "error",   className: "rst:bg-error-500 rst:text-error-500-ink" },
      { variant: "solid", colorScheme: "amber",   className: "rst:bg-amber-500 rst:text-amber-500-ink" },
      { variant: "solid", colorScheme: "info",    className: "rst:bg-info-500 rst:text-info-500-ink" },
      { variant: "solid", colorScheme: "neutral", className: "rst:bg-gray-600 rst:dark:bg-gray-500 rst:text-gray-600-ink rst:dark:text-gray-500-ink" },
    ],
    defaultVariants: {
      colorScheme: "neutral",
      variant: "soft",
      size: "md",
      disabled: false,
    },
  },
);

interface ChipProps
  extends
    Omit<React.HTMLAttributes<HTMLSpanElement>, "onSelect">,
    Omit<VariantProps<typeof chipVariants533>, "disabled"> {
  children: React.ReactNode;
  /** Leading icon or avatar. */
  leadingIcon?: React.ReactNode;
  /**
   * Presence makes the chip removable, adding a dismiss control.
   *
   * This is what Multi-select consumes for its selected values, and the reason
   * Chip exists as a component rather than a prop on Badge.
   */
  onRemove?: () => void;
  /**
   * Accessible name for the dismiss control.
   *
   * Defaults to `Remove {children}` when `children` is a string, because eight
   * chips in a row all named "Remove" is a list a screen reader user cannot
   * navigate. Pass this explicitly whenever the label is not plain text.
   */
  removeLabel?: string;
  /** Presence makes the body of the chip a toggle. */
  onSelectedChange?: (selected: boolean) => void;
  /**
   * Pressed state for a selectable chip.
   *
   * Requires `onSelectedChange`. On its own it does nothing at all — the chip
   * stays a plain span with no `aria-pressed` — because a chip that reports a
   * pressed state and cannot be pressed is worse than one that reports
   * nothing. Chip never styles this itself either; color is the consumer's
   * call, as in the `Selectable` story.
   */
  selected?: boolean;
  disabled?: boolean;
}

/**
 * Everything that makes an element read as a control, applied to each button
 * Chip renders and to none of the spans.
 *
 * `cursor-pointer` is in here rather than in the variants, because the variants
 * are shared with the non-interactive case — a chip with no handlers is a
 * `<span>`, and a pointer cursor over something that does nothing when clicked
 * is a lie. Tailwind v4's preflight dropped the UA default `cursor: pointer`
 * on buttons, so every control in this library states it: `Button` does, and
 * these do now.
 *
 * `disabled:cursor-not-allowed` is here rather than only on the shell because
 * a button sets its own cursor, so the shell's would never reach it. Pointer
 * events stay live on a disabled chip so the refusal is visible at all; the
 * native `disabled` attribute is what actually stops the click.
 */
const CONTROL =
  "rst:cursor-pointer rst:disabled:cursor-not-allowed rst:rounded-full rst:focus-visible:outline-hidden rst:focus-visible:ring-2 rst:focus-visible:ring-ring rst:ring-offset-background rst:focus-visible:ring-offset-2";

/**
 * A 44px-tall hit area for a chip that is one whole button.
 *
 * Vertical only, and the constraint is what shapes it. Chips sit in rows, and
 * an overhanging pseudo-element can not resolve an overlap by nearest: between
 * two chips the later one wins, and against anything not positioned the
 * target wins, before or after it. A target that reached sideways would take
 * clicks off the visible box of the chip beside it, which is the one thing a
 * larger target must never do. Above and below there is only the row gap.
 *
 * So the target is the chip's own width and 44px tall, centered: 7px of
 * overhang each side at `md` (30px with its border), 11px at `sm` (22px).
 * Centered with a translate rather than inset, because an absolutely
 * positioned pseudo-element resolves `inset` against the padding box and the
 * border every variant carries would take a pixel off each side.
 *
 * What the layout owes it, shown in the stories, and the same clearance
 * applies to any other control above or below a row of chips:
 * - a wrapping row needs a row gap of twice the overhang for every chip to keep
 *   its full 44px (14px at `md`, 22px at `sm`; `gap-y-4` and `gap-y-6` clear
 *   them). Any gap of at least the
 *   overhang keeps each chip's visible box its own; below that, a lower chip's
 *   target covers the bottom of the chip above it.
 * - a horizontally scrolling row needs block padding of the overhang, because
 *   `overflow-x: auto` clips the vertical overflow too, and clipping applies
 *   to hit testing.
 */
const SELECTABLE_TARGET =
  "rst:relative rst:before:absolute rst:before:inset-x-0 rst:before:top-1/2 rst:before:h-11 rst:before:-translate-y-1/2 rst:before:content-['']";

/**
 * A chip: a label that does something. Removable, selectable, or both.
 *
 * The element it renders depends on what it can do, because that is what
 * decides how it is announced and whether it can be reached:
 *
 * - neither  -> `<span>`, and you probably wanted `Pill`
 * - select   -> the whole chip is a `<button aria-pressed>`
 * - remove   -> a `<span>` wrapping the label and a dismiss `<button>`
 * - both     -> a `<span>` wrapping TWO sibling buttons
 *
 * The last case is why the body is not simply made clickable when a dismiss
 * button is present: a button inside a button is invalid HTML. Browsers do not
 * rescue it either — measured, the HTML parser splits the pair into siblings,
 * while the DOM API that React uses leaves it nested, so what actually ships is
 * a focusable control whose every click also fires the button around it. Two
 * siblings in a styled wrapper is the only structure that gives both actions a
 * name, a focus ring and a tab stop.
 */
const Chip533 = React.forwardRef<HTMLElement, ChipProps>(
  (
    {
      className,
      colorScheme,
      variant,
      size,
      leadingIcon,
      onRemove,
      removeLabel,
      onSelectedChange,
      selected,
      disabled = false,
      children,
      onClick,
      ...rest
    },
    ref,
  ) => {
    const selectable = !!onSelectedChange;
    const removable = !!onRemove;
    const shell = cn(
      chipVariants533({ colorScheme, variant, size, disabled }),
      className,
    );

    const label = (
      <>
        {leadingIcon && (
          /* `aria-hidden`, like Pill's leading slot. Without it a
             non-decorative icon — an Avatar, an `<img alt>` — joins the
             toggle's accessible name and not the dismiss button's, so the two
             halves of one chip disagree about what the chip is called and a
             filter list stops being navigable by name. */
          <span
            aria-hidden="true"
            className="rst:flex rst:shrink-0 rst:items-center rst:justify-center"
          >
            {leadingIcon}
          </span>
        )}
        {children}
      </>
    );

    const dismiss = removable && (
      <button
        type="button"
        disabled={disabled}
        onClick={onRemove}
        aria-label={
          removeLabel ??
          (typeof children === "string" ? `Remove ${children}` : "Remove")
        }
        className={cn(
          "rst:-mr-1 rst:relative rst:flex rst:shrink-0 rst:items-center rst:justify-center rst:opacity-70 rst:hover:opacity-100 rst:disabled:hover:opacity-70",
          /* WCAG 2.5.8 asks 24x24 CSS px for a pointer target, and the glyph
             plus its box measured 15x12. Growing the button itself would grow
             the chip with it, so the hit area is an invisible `::after`
             instead — the standard way to keep a 12px icon and a 28px target.
             The spacing exception does not rescue the small box: a dismissible
             chip usually sits inside or beside another target (in
             `MultiSelect` the trigger is directly underneath it), so a 24px
             circle around this one always intersects another. */
          "rst:after:absolute rst:after:-inset-2 rst:after:content-['']",
          CONTROL,
        )}
      >
        <FontAwesomeIcon icon={faXmark} className="rst:h-3 rst:w-3" aria-hidden="true" />
      </button>
    );

    /* Selectable and removable: two sibling buttons in a non-interactive
       wrapper. The wrapper carries the chip's shape so the pair reads as one
       object. */
    if (selectable && removable) {
      return (
        <span
          {...rest}
          onClick={onClick}
          ref={ref as React.Ref<HTMLSpanElement>}
          className={shell}
        >
          <button
            type="button"
            disabled={disabled}
            aria-pressed={!!selected}
            onClick={() => onSelectedChange(!selected)}
            className={cn("rst:inline-flex rst:items-center rst:gap-1.5", CONTROL)}
          >
            {label}
          </button>
          {dismiss}
        </span>
      );
    }

    if (selectable) {
      /* `...rest` FIRST, then everything this component owns.
      
         Spread last, a consumer's `onClick` replaced the toggle outright and
         the chip silently stopped selecting — and `role`, `aria-pressed` and
         `tabIndex` went the same way, so `role="switch"` produced a switch
         still reporting `aria-pressed`, which is announced wrong. It also made
         identical props behave differently depending on which capability flags
         were set, because the other two branches spread onto a wrapper where a
         consumer `onClick` merely coexists.
      
         `onClick` is composed rather than dropped: a consumer who wants to
         know about the click still hears about it, and the toggle still
         happens. */
      return (
        <button
          {...(rest as React.ButtonHTMLAttributes<HTMLButtonElement>)}
          ref={ref as React.Ref<HTMLButtonElement>}
          type="button"
          disabled={disabled}
          aria-pressed={!!selected}
          onClick={(event) => {
            onClick?.(event as React.MouseEvent<HTMLSpanElement>);
            onSelectedChange(!selected);
          }}
          className={cn(shell, CONTROL, SELECTABLE_TARGET)}
        >
          {label}
        </button>
      );
    }

    return (
      <span
        {...rest}
        onClick={onClick}
        ref={ref as React.Ref<HTMLSpanElement>}
        className={shell}
      >
        {label}
        {dismiss}
      </span>
    );
  },
);

Chip533.displayName = "Chip533";

export { Chip533 };
