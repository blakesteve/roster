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
  /** Shown in the list, and announced, while `loading`: "Searching…". */
  searching: string;
  /**
   * Announced when a search ends with options to show: "5 results". One
   * that ends with none announces `emptyMessage`.
   */
  results: (count: number) => string;
}

const LABELS: ComboboxLabels = {
  showOptions: (label) => (label ? `Show options for ${label}` : "Show options"),
  searching: "Searching…",
  results: (count) => (count === 1 ? "1 result" : `${count} results`),
};

/**
 * One of Combobox's options: a `SelectOption`, with an optional `badge`.
 */
export type ComboboxItem = SelectOption & {
  /**
   * A short tag shown after the label, such as "Friend", and read as part of
   * the option's name: "alice, Friend". Matching and the input's text after
   * a pick use the label alone.
   */
  badge?: string;
};

export interface ComboboxProps
  extends
    Omit<React.HTMLAttributes<HTMLDivElement>, "onChange">,
    VariantProps<typeof inputVariants> {
  options: ComboboxItem[];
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
   * matching or matching on `value`. With `onInputChange` and no `filter`,
   * nothing is filtered here: the options are shown as given.
   */
  filter?: (options: ComboboxItem[], query: string) => ComboboxItem[];
  /**
   * Called with what's typed, on each change, so the app can search for the
   * options itself, on a server say. Called with `""` when the typed text
   * resets, as the list closes after a pick, Escape or a click away.
   *
   * Given this and no `filter`, Combobox doesn't filter: `options` are the
   * app's results and are shown as given.
   */
  onInputChange?: (query: string) => void;
  /**
   * A search for the options is under way. The list is marked busy, shows
   * "Searching…" where it would say there are no matches, and a polite
   * status says so, and then how many came back. Pass it from the start,
   * `false` until the first search, so the status is on the page before
   * its first words.
   */
  loading?: boolean;
  /** Replaces Combobox's own words; any left out stay English. */
  labels?: Partial<ComboboxLabels>;
}

const defaultFilter = (options: ComboboxItem[], query: string) => {
  const q = query.trim().toLowerCase();
  if (!q) return options;
  return options.filter((o) => o.label.toLowerCase().includes(q));
};

/**
 * Runs `run`, its latest, once the panel it's rendered in has unmounted.
 *
 * A microtask late, and only if it's still unmounted then: StrictMode
 * unmounts and remounts once in development, and that pretend unmount would
 * otherwise reset the query on the first keystroke.
 */
function OnPanelGone({ run }: { run: () => void }) {
  const latest = React.useRef(run);
  const gone = React.useRef(false);
  React.useEffect(() => {
    latest.current = run;
  });
  React.useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      queueMicrotask(() => {
        if (gone.current) latest.current();
      });
    };
  }, []);
  return null;
}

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
  filter,
  onInputChange,
  loading,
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
  /* An app listening to the query is the one filtering. */
  const match = filter ?? (onInputChange ? (all: ComboboxItem[]) => all : defaultFilter);
  const filtered = match(options, query);
  /* What the status says: the search under way, then what it found. Set as
     `loading` changes, during render, so the words land with the options
     they describe. Only a field that searches has the status at all. */
  const searches = loading !== undefined || !!onInputChange;
  const [wasLoading, setWasLoading] = React.useState(!!loading);
  const [status, setStatus] = React.useState("");
  if (!!loading !== wasLoading) {
    setWasLoading(!!loading);
    setStatus(loading ? l.searching : filtered.length ? l.results(filtered.length) : emptyMessage);
  }
  const typed = (next: string) => {
    setQuery(next);
    onInputChange?.(next);
  };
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
            onChange={(event) => typed(event.target.value)}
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
              it fades — the filter appearing to undo itself. Waiting until the
              panel is gone means the reset happens with nothing visible, and a
              reopen still starts from the full list rather than from whatever
              was typed last time.

              Gone is when the panel unmounts (`OnPanelGone`), not the
              Transition's `afterLeave`: that never came when the app
              re-rendered as the list closed, which an app keeping its picks in
              state does on every pick, so the filter stuck and the app never
              heard the query reset. */}
          <Transition
            as={Fragment}
            leave="rst:transition rst:ease-in rst:duration-100"
            leaveFrom="rst:opacity-100"
            leaveTo="rst:opacity-0"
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
              aria-busy={loading || undefined}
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
              <OnPanelGone
                run={() => {
                  if (!query) return;
                  typed("");
                  setStatus("");
                }}
              />
              {/* The empty state is a DISABLED option, not a bare `<p>`.
                    `role="listbox"` may only contain options, and Headless UI's
                    tree walker that neutralises stray children runs once when
                    the panel opens — the empty state only ever appears after
                    that, so it was never walked. A screen-reader user who typed
                    a non-matching query heard an empty listbox rather than "No
                    matches". Disabled keeps it out of the keyboard cycle while
                    leaving it announced. */}
              {filtered.length === 0 && loading ? (
                /* In the empty state's place while a search is out: "No
                   matches" before the results arrive would be wrong. The
                   same disabled option, for the same reason, and its spinner
                   only drawn, since the status already speaks. */
                <ComboboxOption
                  value=""
                  disabled
                  className={cn(
                    "rst:flex rst:items-center rst:gap-2 rst:px-4 rst:py-2.5 rst:text-sm rst:opacity-70",
                    size === "sm" && "rst:px-3 rst:py-2",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className="rst:h-3.5 rst:w-3.5 rst:shrink-0 rst:animate-spin rst:motion-reduce:animate-none rst:rounded-full rst:border-2 rst:border-current rst:border-r-transparent"
                  />
                  {l.searching}
                </ComboboxOption>
              ) : filtered.length === 0 ? (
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
                    badge={option.badge}
                  >
                    {option.label}
                  </PopupOption>
                ))
              )}
            </ComboboxOptions>
          </Transition>
        </div>
      </HeadlessCombobox>

      {/* Polite, and there before it speaks: a status added with its words
          already in it is missed by some screen readers. */}
      {searches && (
        <span role="status" className="rst:sr-only">
          {status}
        </span>
      )}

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
