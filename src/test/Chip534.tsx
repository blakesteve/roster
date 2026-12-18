import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faXmark } from "@fortawesome/free-solid-svg-icons";
import { cn } from "../lib/utils";
import { isDevelopment } from "../internal/dev";
/**
 * `Chip` as 5.34.0 drew it, for checks that compare today's Chip with it in
 * the same page, engine and fonts: `chip-variants.ts` and `Chip.tsx` at
 * 5.34.0, copied whole. Test-only: `src/test` is outside the package.
 */
const chipVariants534 = /* @__PURE__ */ cva(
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
      /* An action: one button or link that does something, rather than a
         toggle or a removable label. It wraps and takes a hover; see the
         compounds below. Everything else about it is the chip's. */
      action: {
        true: "rst:items-baseline rst:whitespace-normal rst:wrap-anywhere rst:text-left",
        false: "",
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

      /* An action's corners: half its one-line height, which is half a line
         plus the padding and the border, so one line draws exactly as
         `rounded-full` does (15px at `md`, 11px at `sm`) and two lines make a
         rounded rectangle, not a lozenge. In `lh`, so it follows the text
         size; a browser without `lh` keeps `rounded-full`. */
      { action: true, size: "sm", className: "rst:supports-[height:1lh]:rounded-[calc(0.5lh+--spacing(0.5)+var(--roster-border-width,1px))]" },
      { action: true, size: "md", className: "rst:supports-[height:1lh]:rounded-[calc(0.5lh+--spacing(1)+var(--roster-border-width,1px))]" },

      /* An action's hover, and only an action's: a span does nothing, and a
         toggle keeps the look it has. Not while disabled, since a disabled
         chip keeps its pointer events to show the refusal.

         Soft: the fill one step darker in light (`-50` to `-100`), and from
         15% to 28% in dark, where the text goes a step lighter too (`-300`
         to `-200`). In light the text stays: a step lighter there is a step
         nearer the darker fill. Outline: the fill `Button`'s outline takes.
         Solid: one step, toward more contrast with its ink, so a white ink
         goes a step darker and a dark ink a step lighter, each with the ink
         of the fill it lands on. Measured in `src/contrast.test.ts` and
         `Chip.action.checks.stories.tsx`. */
      { action: true, disabled: false, variant: "soft", colorScheme: "primary", className: "rst:hover:bg-primary-100 rst:dark:hover:bg-primary-500/28 rst:dark:hover:text-primary-200" },
      { action: true, disabled: false, variant: "soft", colorScheme: "success", className: "rst:hover:bg-success-100 rst:dark:hover:bg-success-500/28 rst:dark:hover:text-success-200" },
      { action: true, disabled: false, variant: "soft", colorScheme: "error",   className: "rst:hover:bg-error-100 rst:dark:hover:bg-error-500/28 rst:dark:hover:text-error-200" },
      { action: true, disabled: false, variant: "soft", colorScheme: "amber",   className: "rst:hover:bg-amber-100 rst:dark:hover:bg-amber-500/28 rst:dark:hover:text-amber-200" },
      { action: true, disabled: false, variant: "soft", colorScheme: "info",    className: "rst:hover:bg-info-100 rst:dark:hover:bg-info-500/28 rst:dark:hover:text-info-200" },
      { action: true, disabled: false, variant: "soft", colorScheme: "neutral", className: "rst:hover:bg-gray-200 rst:dark:hover:bg-gray-500/28 rst:dark:hover:text-gray-200" },

      { action: true, disabled: false, variant: "outline", colorScheme: "primary", className: "rst:hover:bg-primary-50 rst:dark:hover:bg-primary-500/10" },
      { action: true, disabled: false, variant: "outline", colorScheme: "success", className: "rst:hover:bg-success-50 rst:dark:hover:bg-success-500/10" },
      { action: true, disabled: false, variant: "outline", colorScheme: "error",   className: "rst:hover:bg-error-50 rst:dark:hover:bg-error-500/10" },
      { action: true, disabled: false, variant: "outline", colorScheme: "amber",   className: "rst:hover:bg-amber-50 rst:dark:hover:bg-amber-500/10" },
      { action: true, disabled: false, variant: "outline", colorScheme: "info",    className: "rst:hover:bg-info-50 rst:dark:hover:bg-info-500/10" },
      { action: true, disabled: false, variant: "outline", colorScheme: "neutral", className: "rst:hover:bg-gray-50 rst:dark:hover:bg-gray-800/50" },

      { action: true, disabled: false, variant: "solid", colorScheme: "primary", className: "rst:hover:bg-primary-600 rst:hover:text-primary-600-ink rst:dark:hover:bg-primary-600 rst:dark:hover:text-primary-600-ink" },
      { action: true, disabled: false, variant: "solid", colorScheme: "success", className: "rst:hover:bg-success-400 rst:hover:text-success-400-ink rst:dark:hover:bg-success-400 rst:dark:hover:text-success-400-ink" },
      { action: true, disabled: false, variant: "solid", colorScheme: "error",   className: "rst:hover:bg-error-600 rst:hover:text-error-600-ink rst:dark:hover:bg-error-600 rst:dark:hover:text-error-600-ink" },
      { action: true, disabled: false, variant: "solid", colorScheme: "amber",   className: "rst:hover:bg-amber-400 rst:hover:text-amber-400-ink rst:dark:hover:bg-amber-400 rst:dark:hover:text-amber-400-ink" },
      { action: true, disabled: false, variant: "solid", colorScheme: "info",    className: "rst:hover:bg-info-400 rst:hover:text-info-400-ink rst:dark:hover:bg-info-400 rst:dark:hover:text-info-400-ink" },
      { action: true, disabled: false, variant: "solid", colorScheme: "neutral", className: "rst:hover:bg-gray-700 rst:hover:text-gray-700-ink rst:dark:hover:bg-gray-600 rst:dark:hover:text-gray-600-ink" },
    ],
    defaultVariants: {
      colorScheme: "neutral",
      variant: "soft",
      size: "md",
      action: false,
      disabled: false,
    },
  },
);

interface ChipProps
  extends
    Omit<React.HTMLAttributes<HTMLSpanElement>, "onSelect">,
    Omit<VariantProps<typeof chipVariants534>, "disabled"> {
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
  /** A Chip with `href` is a link: see `ChipLinkProps`. */
  href?: never;
  /** Only a link takes `as`: see `ChipLinkProps`. */
  as?: never;
}

/* What a link keeps of Chip's own props: its look and its label, and not
   what only a toggle or a removable chip does. */
type ChipLinkLook = Pick<ChipProps, "children" | "leadingIcon" | "colorScheme" | "variant" | "size" | "disabled" | "className">;

/**
 * A Chip that's a link: `href` makes it render an `<a>`, or the component
 * passed as `as`, with the look of an action chip, as `Button` does with
 * `href`. `as` takes the element's or component's own props, so a
 * framework's link gets client navigation.
 *
 * A link goes somewhere, so it isn't a toggle and has no dismiss control.
 * `disabled` renders it with no `href`: a plain `<a>` with `role="link"` and
 * `aria-disabled`, focusable and dimmed, that goes nowhere.
 */
type ChipLinkProps<C extends React.ElementType = "a"> = ChipLinkLook & {
  /** Where the link goes. */
  href: string;
  /**
   * What draws the link: an `<a>` by default, or a component, such as a
   * framework's link for client navigation. It's given `href`, the classes
   * and every other prop.
   */
  as?: C;
  /** A link isn't a toggle. */
  onSelectedChange?: never;
  /** A link isn't a toggle. */
  selected?: never;
  /** A link has no dismiss control. */
  onRemove?: never;
  /** A link has no dismiss control. */
  removeLabel?: never;
  ref?: React.Ref<React.ComponentRef<C>>;
} & Omit<React.ComponentPropsWithoutRef<C>, keyof ChipLinkLook | "href" | "as" | "onSelectedChange" | "selected" | "onRemove" | "removeLabel">;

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

/* An action's leading icon sits beside the first line of a wrapped label.
   The chip aligns by baseline, and the icon's slot holds a zero-width space,
   which gives the slot a line of the label's own font and height with the
   icon centered on it. So the slot's line meets the label's first line, as
   the engine lays it: no length to round, and WebKit lays a 16px line at
   15. An icon taller than the line (an Avatar) makes the slot taller, and the
   label's first line centers on it, as it does today. */
const LINE = "\u200B";

/**
 * A chip: a label that does something. An action, a link, removable,
 * selectable, or both of the last two.
 *
 * The element it renders depends on what it can do, because that is what
 * decides how it is announced and whether it can be reached:
 *
 * - neither  -> `<span>`, and you probably wanted `Pill`
 * - action   -> `onClick` alone: the whole chip is a `<button type="button">`,
 *               with no `aria-pressed`, since it does something rather than
 *               being on or off
 * - link     -> `href`: the whole chip is an `<a>`, or `as` (`ChipLinkProps`)
 * - select   -> the whole chip is a `<button aria-pressed>`
 * - remove   -> a `<span>` wrapping the label and a dismiss `<button>`
 * - both     -> a `<span>` wrapping TWO sibling buttons
 *
 * An action or a link wraps a long label onto more lines, left-aligned, with
 * corners of half its one-line height, and takes a hover. At one line it
 * draws exactly as a toggle chip does. A toggle, a removable chip and a span
 * are as they were: one line, no hover.
 *
 * An action or a link can't also be a toggle or removable: that would nest
 * one control in another. `onClick` with `onSelectedChange` or `onRemove`
 * stays what it always was (heard on the toggle, or on the wrapper), and
 * `href` with either is dropped, with a warning in development, and the
 * toggle or the dismiss control is drawn.
 *
 * The last case is why the body is not simply made clickable when a dismiss
 * button is present: a button inside a button is invalid HTML. Browsers do not
 * rescue it either — measured, the HTML parser splits the pair into siblings,
 * while the DOM API that React uses leaves it nested, so what actually ships is
 * a focusable control whose every click also fires the button around it. Two
 * siblings in a styled wrapper is the only structure that gives both actions a
 * name, a focus ring and a tab stop.
 */
const Chip534Base = React.forwardRef<HTMLElement, ChipProps>(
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
      ...props
    },
    ref,
  ) => {
    const selectable = !!onSelectedChange;
    const removable = !!onRemove;
    const { href, as: As, ...rest } = props as typeof props & { href?: string; as?: React.ElementType };
    const mixed = href !== undefined && (selectable || removable);
    React.useEffect(() => {
      if (mixed && isDevelopment()) {
        console.warn(
          "Roster Chip: href can't go with onSelectedChange or onRemove: it would nest one control in another. The link is dropped; the toggle or the dismiss control is drawn.",
        );
      }
    }, [mixed]);
    const link = href !== undefined && !selectable && !removable;
    const action = link || (!!onClick && !selectable && !removable);
    const shell = cn(
      chipVariants534({ colorScheme, variant, size, disabled, action }),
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
            {action && LINE}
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

    /* A link. Disabled, it goes nowhere: a plain `<a>` with no `href`, still
       a link to assistive tech, in the Tab order and dimmed, as `Button`'s
       `unavailable` link is. Not `as`, which can need an `href`. */
    if (link) {
      const { target, rel, ...linkRest } = rest as React.AnchorHTMLAttributes<HTMLAnchorElement>;
      const Element: React.ElementType = disabled ? "a" : (As ?? "a");
      const own = disabled
        ? { role: "link", tabIndex: 0, ...linkRest, "aria-disabled": true }
        : { href, target, rel: rel ?? (target === "_blank" ? "noopener noreferrer" : undefined), onClick, ...linkRest };
      return (
        <Element {...own} ref={ref as React.Ref<HTMLAnchorElement>} className={cn(shell, CONTROL, SELECTABLE_TARGET)}>
          {label}
        </Element>
      );
    }

    /* An action: one button, no pressed state. `...rest` first, then what
       this component owns, as the toggle does. */
    if (action) {
      return (
        <button
          {...(rest as React.ButtonHTMLAttributes<HTMLButtonElement>)}
          ref={ref as React.Ref<HTMLButtonElement>}
          type="button"
          disabled={disabled}
          onClick={onClick as React.MouseEventHandler<HTMLButtonElement>}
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

Chip534Base.displayName = "Chip534";

/**
 * A chip, or with `href` a link (`ChipLinkProps`). Two signatures, the
 * link's first, so a call without `href` is checked as a chip's, and
 * `React.ComponentProps<typeof Chip>` is still a chip's props.
 */
type ChipComponent = {
  <C extends React.ElementType = "a">(props: ChipLinkProps<C>): React.ReactNode;
} & React.ForwardRefExoticComponent<ChipProps & React.RefAttributes<HTMLElement>>;

const Chip534 = Chip534Base as ChipComponent;

export { Chip534 };
