import { useId, type ReactNode } from "react";

/**
 * A listbox trigger's name from a field's `aria-label`, for a field with no
 * `label`.
 *
 * A field's props land on its wrapper, which has no role, so an `aria-label`
 * there named nothing, and Headless UI names a listbox's button by its `Label`s
 * and then its own content. With no `Label` that's its content alone: a trigger
 * showing "Zone 1" was called "Zone 1", not "Sport Zone 1".
 *
 * This builds the labeled case's name from the `aria-label` instead: a
 * `hidden` span holding its text, and the button named by that span and then
 * itself, the way Headless UI points a labeled button at its `Label` and
 * itself. Hidden, the span is still read as a name (`aria-labelledby` reads
 * hidden text) but never on its own, so the words aren't heard twice. Render
 * `name` inside the field, and spread `control` on the `ListboxButton`, whose
 * `as` is a `DescribedButton` (src/internal/described.tsx).
 *
 * With a `label`, or no `aria-label`, it gives nothing: the label names the
 * trigger, as before.
 */
export function useAriaLabelName(label: string | undefined, ariaLabel: string | undefined): {
  name: ReactNode;
  control: { id?: string; callerLabelledBy?: string };
} {
  const nameId = useId();
  const controlId = useId();
  if (label || !ariaLabel) return { name: null, control: {} };
  return {
    name: (
      <span id={nameId} hidden>
        {ariaLabel}
      </span>
    ),
    control: { id: controlId, callerLabelledBy: `${nameId} ${controlId}` },
  };
}
