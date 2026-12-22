import * as React from "react";
import { Fragment } from "react";
import {
  Combobox as HeadlessCombobox,
  ComboboxButton,
  ComboboxInput,
  ComboboxOption,
  ComboboxOptions,
  Description,
  Field,
  Label,
  Transition,
} from "@headlessui/react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronDown } from "@fortawesome/free-solid-svg-icons";
import { type VariantProps } from "class-variance-authority";
import { cn } from "../../../lib/utils";
import { isFieldInvalid, withoutInvalidProps } from "../../../internal/field-invalid";
import { inputVariants } from "../Input/input-variants";
import { slotInkVariants } from "../../../internal/slot-ink";
import type { SelectOption } from "../Select/Select";
import { PopupOption } from "../../../internal/PopupOption";
import {
  POPUP_ANCHOR,
  popupInDarkPalette,
  POPUP_PANEL,
  POPUP_WIDTH_OF_INPUT,
  useDarkScope,
  usePopupWidth,
} from "../../../internal/popup";
import { withLabels } from "../../../lib/labels";
import { useKeyFocus } from "../../../internal/key-focus";
import { DescribedDiv, DescribedInput } from "../../../internal/described";

/** Combobox's own words, each replaceable through `labels`. */
export interface ComboboxLabels {
  /**
   * The toggle's name, given the field's name: its `label`, or with none an
   * `aria-label` passed to Combobox (undefined when it has neither): "Show
   * options for Time zone", or "Show options".
   */
  showOptions: (label: string | undefined) => string;
}

const LABELS: ComboboxLabels = {
  showOptions: (label) => (label ? `Show options for ${label}` : "Show options"),
};

export interface ComboboxProps
  extends
    Omit<React.HTMLAttributes<HTMLDivElement>, "onChange">,
    VariantProps<typeof inputVariants> {
  options: SelectOption[];
  value: string | number | null;
  /**
   * Receives `null` when the field is cleared.
   *
   * Headless UI reports a cleared input as `null`, and swallowing that made
   * the selection unclearable: emptying the input fired nothing and Escape
   * silently restored the old label.
   */
  onChange: (value: string | number | null) => void;
  placeholder?: string;
  disabled?: boolean;
  /**
   * The field's visible name. With none, pass `aria-label`: it names the
   * input, and the toggle as "Show options for" it. A passed
   * `aria-labelledby` names the input over either.
   */
  label?: string;
  helperText?: string;
  errorMessage?: string;
  /** Classes for the text input itself. `className` lands on the wrapper. */
  inputClassName?: string;
  /** Classes for the popup panel. */
  optionsClassName?: string;
  /** Shown in the panel when the query matches nothing. */
  emptyMessage?: string;
  /**
   * Replaces the match rule.
   *
   * The default is a case-insensitive substring on `label`, which is what
   * every hand-rolled version in the portfolio did. Pass this for fuzzy
   * matching, matching on `value`, or filtering server-side by ignoring the
   * query here entirely.
   */
  filter?: (options: SelectOption[], query: string) => SelectOption[];
  /** Replaces Combobox's own words; any left out stay English. */
  labels?: Partial<ComboboxLabels>;
}

const defaultFilter = (options: SelectOption[], query: string) => {
  const q = query.trim().toLowerCase();
  if (!q) return options;
  return options.filter((o) => o.label.toLowerCase().includes(q));
};

/**
 * A `Select` you can type into.
 *
 * Built on Headless UI's `Combobox` rather than on a Roster primitive, for the
 * same reason `Select` is built on its `Listbox`: that IS the primitive, and
 * it already handles the parts worth not rewriting — active-option tracking,
 * the keyboard model, and the input's `aria-activedescendant` wiring.
 *
 * What Roster adds is the presentation, and it is deliberately the SAME
 * presentation `Select` uses: the panel, its surface tokens, the `.dark` carry
 * across the portal, and the option rows all come from shared internals. A
 * combobox that opened a different-looking menu than a select on the same form
 * would be the bug this component is meant to prevent.
 */
const Combobox = ({
  options,
  value,
  onChange,
  placeholder = "Search...",
  disabled = false,
  variant,
  size,
  error,
  label,
  helperText,
  errorMessage,
  className,
  inputClassName,
  optionsClassName,
  emptyMessage = "No matches",
  filter = defaultFilter,
  labels,
  "aria-describedby": ariaDescribedBy,
  ...props
}: ComboboxProps) => {
  useKeyFocus();
  const [query, setQuery] = React.useState("");
  const { ref: fieldRef, inDarkScope } = useDarkScope<HTMLDivElement>();
  const { measure: measurePopupWidth, style: popupWidthStyle } = usePopupWidth<HTMLInputElement>();
  const l = withLabels(LABELS, labels);
  const hasError = !!errorMessage || error;
  /* By the rule every Roster field follows. The consumer's `aria-invalid` and
     Headless UI's `invalid` are taken off `props`, which land on the wrapper,
     where they would do nothing, and said on the control. */
  const invalid = isFieldInvalid(hasError, props);
  /* `aria-label` and `aria-labelledby` are taken off too: they name the
     input, and the toggle after it, where on the wrapper they named a div
     with no role and left the input to its placeholder. A caller's
     `aria-labelledby` wins over `label`, as it does over a `<label>` in HTML;
     `aria-label` names it only where there's no `label`. */
  const { "aria-label": ariaLabel, "aria-labelledby": ariaLabelledBy, ...fieldProps } = withoutInvalidProps(props);
  const name = label ?? ariaLabel;
  /* The list's name points here. Headless UI names an open list by its
     toggle, and the toggle's name is "Show options for" the field's. */
  const labelId = React.useId();
  const filtered = filter(options, query);
  const selected = options.find((o) => o.value === value) ?? null;

  return (
    <Field
      disabled={disabled}
      className={cn("rst:flex rst:flex-col rst:gap-1.5", className)}
      {...fieldProps}
    >
      {label && (
        <Label id={labelId} className="rst:block rst:text-sm rst:font-medium rst:text-[var(--roster-control-text)] rst:text-left">
          {label}
        </Label>
      )}

      <HeadlessCombobox<string | number | null>
        value={value ?? null}
        onChange={onChange}
        disabled={disabled}
      >
        <div ref={fieldRef} className="rst:relative">
          <ComboboxInput
            /* A caller's `aria-describedby` goes here, after the helper
               text's, not on the wrapper, which has no role, as in Select. */
            as={DescribedInput}
            ref={measurePopupWidth}
            callerDescribedBy={ariaDescribedBy}
            callerLabelledBy={ariaLabelledBy}
            callerLabel={label ? undefined : ariaLabel}
            aria-invalid={invalid || undefined}
            /* `pr-9` AFTER `inputClassName`, unlike every other escape hatch
               in the library. It is structural rather than decorative: it is
               the room the chevron occupies, and a consumer passing
               `inputClassName="rst:px-2"` was silently deleting it and typing
               underneath the icon. */
            className={cn(
              inputVariants({ variant, size, error: hasError }),
              inputClassName,
              "rst:pr-9",
            )}
            placeholder={placeholder}
            displayValue={() => selected?.label ?? ""}
            onChange={(event) => setQuery(event.target.value)}
          />
          <ComboboxButton
            /* `inset-y-0` already makes this the full height of the field, so
               the target failed on width alone: the glyph plus its right
               padding came to 30px at `sm` and 32px otherwise. `w-11` is the
               fix, with `justify-end` so the glyph keeps sitting against the
               right padding and does not move.

               A width rather than left padding, because padding measures the
               glyph and the glyph does not measure what its classes say. Font
               Awesome injects `.svg-inline--fa { width: var(--fa-width,
               1.25em) }` unlayered at runtime, so `w-3.5` here renders 20px
               rather than 14 and padding computed against 14 overshoots to 50.

               Height stays the field's, deliberately. Forcing 44 would make
               the button taller than the control it sits inside and overflow
               it, so this reaches 44 on width and inherits 36 / 40 / 44 on
               height from `sm` / `default` / `lg`.

               44 is wider than the `pr-9` the input reserves, so the button
               sits over the tail of the text box: scanning from the field's
               right edge, the button owns through 45px and the input starts at
               46, so a click or a drag-select at the end of a long value opens
               the panel instead of placing the caret. That is the cost of the
               target. The alternative is capping the button at the clearance,
               which is 36px and misses the rule. */
            /* Named, so a screen reader meeting it doesn't hear a bare
               "button": it had no name and no way to give it one. Headless UI
               keeps it out of the tab order and says whether it's open. */
            aria-label={l.showOptions(name)}
            className={cn(
              "rst:absolute rst:inset-y-0 rst:right-0 rst:flex rst:w-11 rst:cursor-pointer rst:items-center rst:justify-end",
              size === "sm" ? "rst:pr-2.5" : "rst:pr-3",
            )}
          >
            <FontAwesomeIcon
              icon={faChevronDown}
              /* The field's slot ink, as its icons take (src/internal/slot-ink.ts):
                 the only sign it opens a list, so it needs 3:1. */
              className={cn("rst:h-3.5 rst:w-3.5", slotInkVariants({ variant, error: hasError }))}
              aria-hidden="true"
            />
          </ComboboxButton>

          {/* The query is cleared AFTER the panel has finished leaving, not on
              close. Clearing it on close repopulates the list while the panel
              is still on screen, so you watch it flash back to the full set as
              it fades — the filter appearing to undo itself. Waiting for
              `afterLeave` means the reset happens with nothing visible, and a
              reopen still starts from the full list rather than from whatever
              was typed last time. */}
          <Transition
            as={Fragment}
            leave="rst:transition rst:ease-in rst:duration-100"
            leaveFrom="rst:opacity-100"
            leaveTo="rst:opacity-0"
            afterLeave={() => setQuery("")}
          >
            <ComboboxOptions
              /* Named by the field, as Select's list is: by a caller's
                 `aria-labelledby`, then the `label`, then the `aria-label`.
                 Left to Headless UI it was named by the toggle, "Show options
                 for Time zone", where the field's name is "Time zone". */
              as={DescribedDiv}
              callerLabelledBy={ariaLabelledBy ?? (label ? labelId : undefined)}
              callerLabel={label ? undefined : ariaLabel}
              anchor={POPUP_ANCHOR}
              /* Not modal. Headless UI's default makes the rest of the page
                 inert while the list is open, the field's own label with it,
                 so the field had no name just as someone chose from it.
                 Without it, focus still stays in the input, Escape still
                 closes, Tab still picks and moves on, and a click outside
                 still closes. What changes: the page can scroll while the
                 list is open. */
              modal={false}
              style={popupWidthStyle}
              className={cn(
                popupInDarkPalette(inDarkScope, variant) && "dark",
                POPUP_PANEL,
                /* The input's width, not the button's: the button here is the
                   chevron, so matching it renders a 20px sliver. */
                POPUP_WIDTH_OF_INPUT,
                optionsClassName,
              )}
            >
              {/* The empty state is a DISABLED option, not a bare `<p>`.
                    `role="listbox"` may only contain options, and Headless UI's
                    tree walker that neutralises stray children runs once when
                    the panel opens — the empty state only ever appears after
                    that, so it was never walked. A screen-reader user who typed
                    a non-matching query heard an empty listbox rather than "No
                    matches". Disabled keeps it out of the keyboard cycle while
                    leaving it announced. */}
              {filtered.length === 0 ? (
                <ComboboxOption
                  value=""
                  disabled
                  className={cn(
                    "rst:px-4 rst:py-2.5 rst:text-sm rst:opacity-70",
                    size === "sm" && "rst:px-3 rst:py-2",
                  )}
                >
                  {emptyMessage}
                </ComboboxOption>
              ) : (
                filtered.map((option) => (
                  <PopupOption
                    key={option.value}
                    as={ComboboxOption}
                    value={option.value}
                    disabled={option.disabled}
                    size={size}
                  >
                    {option.label}
                  </PopupOption>
                ))
              )}
            </ComboboxOptions>
          </Transition>
        </div>
      </HeadlessCombobox>

      {(helperText || errorMessage) && (
        <Description
          className={cn(
            "rst:text-xs rst:text-left",
            hasError
              ? "rst:text-error-600 rst:dark:text-error-400 rst:font-medium"
              : "rst:text-gray-500 rst:dark:text-gray-400",
          )}
        >
          {errorMessage || helperText}
        </Description>
      )}
    </Field>
  );
};

export { Combobox };
