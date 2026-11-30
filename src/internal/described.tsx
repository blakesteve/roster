import { createElement, forwardRef, type ComponentPropsWithoutRef, type ForwardRefExoticComponent, type RefAttributes } from "react";

type Tag = "input" | "textarea" | "button" | "div" | "span";
type ElementOf = { input: HTMLInputElement; textarea: HTMLTextAreaElement; button: HTMLButtonElement; div: HTMLDivElement; span: HTMLSpanElement };

export type DescribedProps<T extends Tag> = ComponentPropsWithoutRef<T> & {
  /** The caller's own `aria-describedby`, added after Headless UI's. */
  callerDescribedBy?: string;
  /** Ids that name the element in place of the `aria-labelledby` Headless UI writes. */
  callerLabelledBy?: string;
  /**
   * A name for the element where there are no ids to point at. Headless UI's
   * `aria-labelledby` is left off for it, since it would win.
   */
  callerLabel?: string;
};

/**
 * An element for a Headless UI control's `as`, which adds a caller's
 * `aria-describedby` to the one Headless UI writes.
 *
 * Headless UI's controls write `aria-describedby` from the `Description`s in
 * their `Field` or group, and their own props win over a caller's, so a
 * caller's value was dropped every time, even with no `Description` to
 * replace it: the key is set to `undefined`. Rendered through one of these, a
 * control keeps both, Headless UI's first. Pass the caller's ids as
 * `callerDescribedBy`, not as `aria-describedby`, which Headless UI would
 * overwrite on the way here.
 *
 * Its name works the same way. Headless UI writes `aria-labelledby` from the
 * `Label`s around a control, or from its button for a listbox, and drops a
 * caller's. Given `callerLabelledBy`, the element is named by those ids
 * instead; given `callerLabel`, by that text, with Headless UI's ids left off.
 * Given neither, it keeps whatever Headless UI wrote.
 *
 * A button rendered through one needs its `type` said: Headless UI works one
 * out only for an `as` of "button", and otherwise not until the element is
 * there, so the first render, and a server's, would have none.
 */
type Own = { callerDescribedBy?: string; callerLabelledBy?: string; callerLabel?: string; "aria-describedby"?: string };
function described<T extends Tag>(tag: T) {
  const Described = forwardRef<ElementOf[T], Own>(({ callerDescribedBy, callerLabelledBy, callerLabel, "aria-describedby": own, ...props }, ref) => {
    /* Written over Headless UI's in place, so an element given no name of the
       caller's keeps its attributes as they were, in their order. */
    const named = callerLabelledBy
      ? { "aria-labelledby": callerLabelledBy }
      : callerLabel
        ? { "aria-labelledby": undefined, "aria-label": callerLabel }
        : {};
    return createElement(tag, {
      ...props,
      ...named,
      ref,
      "aria-describedby": [own, callerDescribedBy].filter(Boolean).join(" ") || undefined,
    });
  });
  Described.displayName = `Described.${tag}`;
  return Described as ForwardRefExoticComponent<DescribedProps<T> & RefAttributes<ElementOf[T]>>;
}

export const DescribedInput = described("input");
export const DescribedTextarea = described("textarea");
export const DescribedButton = described("button");
export const DescribedDiv = described("div");
export const DescribedSpan = described("span");
