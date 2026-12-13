import type * as React from "react";
import {
  toast as hotToast,
  type Renderable,
  type Toast,
  type ToastOptions as HotToastOptions,
  type ValueOrFunction,
} from "react-hot-toast";

/** Everything react-hot-toast accepts as a message, including a render fn. */
type Message = ValueOrFunction<Renderable, Toast>;

/**
 * One action on a toast, drawn as a Roster `Button` after the message:
 * `toast.success("Deleted Wildcats.", { action: { label: "Undo", onClick } })`.
 */
export interface ToastAction {
  /** The button's text, and its accessible name. Read with the message. */
  label: string;
  /**
   * Runs once, then the toast is dismissed. Return `false` to keep the toast
   * up and the button live, for an action that can be tried again.
   */
  onClick: (event: React.MouseEvent<HTMLButtonElement>) => unknown;
}

/** react-hot-toast's options, plus `action`. */
export interface ToastOptions extends HotToastOptions {
  /**
   * A button after the message. A toast with one stays up for
   * `ACTION_TOAST_DURATION` unless you pass `duration`.
   */
  action?: ToastAction;
}

/**
 * How long a toast with an action stays up when the call gives no `duration`:
 * long enough to read the line and reach the button. The queue's four seconds
 * are gone before a thumb gets there.
 */
export const ACTION_TOAST_DURATION = 10_000;

/**
 * The imperative handle: `toast.success("Saved")` from anywhere.
 *
 * A thin re-export of react-hot-toast's, with the gaps filled. Both consumers
 * had already written this wrapper themselves — `gameToast` and `megaToast` —
 * which is the usual sign it belongs in the library.
 *
 * The file is `toast-api.ts` rather than `toast.ts` because `Toast.tsx` sits
 * beside it and the two collide on a case-insensitive filesystem. The export
 * is still `toast`.
 *
 * `action` on any helper's options puts one button after the message, such as
 * Undo; see `ToastAction`.
 *
 * `info` and `warning` are the additions, and they are not cosmetic.
 * react-hot-toast ships `success`, `error`, `loading` and `blank` only, so an
 * app wanting an informational toast has to improvise. One improvised by
 * calling `toast.error`, so every informational message in that app rendered
 * as an error — a bug that survived because the wrapper was three lines long
 * and nobody re-read it.
 */
/* PURE for the same reason the variant tables are. Unannotated, it pins this
   module, and this module is one of the two that reach for the toast library
   (`Toaster` is the other), so an app that renders no toast still dragged the
   import in through the barrel.

   Safe because the target is the arrow function on the next line, freshly
   created here. `Object.assign` mutates its target, so this would NOT be pure
   if it were assigning onto the imported handle; it reads plain function
   properties off that handle and writes only to the new object. */
export const toast = /* @__PURE__ */ Object.assign(
  (message: Message, options?: ToastOptions) =>
    hotToast(message, tone(null, options)),
  {
    success: (message: Message, options?: ToastOptions) =>
      hotToast.success(message, tone(null, options)),
    error: (message: Message, options?: ToastOptions) =>
      hotToast.error(message, tone(null, options)),
    /* Both ride on `blank` plus an explicit tone marker, because
       react-hot-toast has no slot for them. `Toaster` reads the marker to pick
       a color scheme, so they are real tones rather than a red toast wearing a
       different word. */
    info: (message: Message, options?: ToastOptions) =>
      hotToast(message, tone("info", options)),
    warning: (message: Message, options?: ToastOptions) =>
      hotToast(message, tone("warning", options)),
    /* Untimed: a loading toast stays until it settles, action or not. */
    loading: (message: Message, options?: ToastOptions) =>
      hotToast.loading(message, tone(null, options, false)),
    custom: hotToast.custom,
    dismiss: hotToast.dismiss,
    remove: hotToast.remove,
    promise: hotToast.promise,
  },
);

export const TONE_PREFIX = "rst-toast-tone-";

/**
 * Writes the tone onto `className`, which is the only per-toast field
 * react-hot-toast carries through untouched that `Toaster` can read back.
 *
 * EVERY helper calls this, including the ones with no tone, and that is the
 * point. Updating a toast merges `{...old, ...new}` and omits `className`
 * when the caller passes none, so a marker set by an earlier call survives:
 * `toast.info("Saving…", { id })` followed by `toast.error("Failed", { id })`
 * left the info marker in place and the failure rendered blue and was
 * announced politely. Writing the marker unconditionally overwrites it.
 */
/* `action` is written on every call for the same reason: react-hot-toast
   spreads the options onto the toast, which is how `Toaster` reads it back,
   and an update by id that left it out would keep the old button. */
const tone = (name: string | null, options?: ToastOptions, timed = true): ToastOptions => {
  const kept = (options?.className ?? "")
    .split(/\s+/)
    .filter((c) => c && !c.startsWith(TONE_PREFIX));
  if (name) kept.push(`${TONE_PREFIX}${name}`);
  const action = options?.action;
  return {
    ...options,
    className: kept.join(" "),
    action,
    ...(action && timed && options?.duration === undefined
      ? { duration: ACTION_TOAST_DURATION }
      : {}),
  };
};
