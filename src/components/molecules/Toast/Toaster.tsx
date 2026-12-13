import {
  Toaster as HotToaster,
  toast as hotToast,
  resolveValue,
  useToaster,
  type ToasterProps as HotToasterProps,
  type Toast as HotToast,
} from "react-hot-toast";
import * as React from "react";
import { useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Toast } from "./Toast";
import { useDarkScope } from "../../../internal/popup";
import { TOASTER_MARKER } from "../../../internal/page-inert";
import { Spinner } from "../../atoms/Spinner/Spinner";
import { TONE_PREFIX, type ToastAction } from "./toast-api";
import type { ToastProps } from "./Toast";

export interface ToasterProps
  extends Pick<HotToasterProps, "position" | "gutter" | "reverseOrder" | "containerClassName"> {
  /** Milliseconds a toast stays up. */
  duration?: number;
  /** Adds a dismiss control to every toast. */
  dismissible?: boolean;
  /**
   * Fill treatment for every toast in the queue.
   *
   * `soft` is the default and is quiet enough that a stack does not shout.
   * Reach for `solid` when toasts land over photography, video or any surface
   * the app does not control, where a tint is a gamble.
   */
  variant?: ToastProps["variant"];
}

/**
 * Mount once, near the root. Everything else goes through `toast`.
 *
 * This wraps react-hot-toast rather than replacing it, because both consumers
 * already depend on it at the same version and already write
 * `toast.success(...)`. Wrapping means their call sites do not move; what
 * changes is that the toast stops being styled with hardcoded hex in each app
 * — one app pinned `#1a1f2e` and `#10b981`, the other `#413f3c` and
 * `#f3eee3`, neither of which is in either app's palette any more.
 *
 * The `children` render prop is used rather than `toastOptions`, so the body
 * is a real Roster component instead of a set of inline styles handed to
 * someone else's markup. That is what lets `Toast` be tested and viewed on its
 * own, and what lets a toast carry a title, a dismiss control and the popover
 * tokens.
 *
 * Rendered into `<body>` rather than where it is placed, carrying
 * `data-roster-toaster`. An open `Dialog` or `Sheet` makes every other child of
 * `<body>` inert and hidden from assistive technology, and a toast host inside
 * one of them would go silent with it: a "Saved" or a failure fired from the
 * dialog would be shown and never announced. Where it is placed, it leaves an
 * empty `<span hidden>`, which is how it carries a scoped `.dark` across.
 */
export function Toaster({
  position = "bottom-right",
  duration = 4000,
  dismissible = true,
  variant = "soft",
  gutter,
  reverseOrder,
  containerClassName,
}: ToasterProps) {
  const { ref: scopeRef, inDarkScope } = useDarkScope<HTMLSpanElement>();
  /* Nothing on the server or during hydration, which has no `<body>` to
     render into and must match the server; the host mounts right after. */
  const onClient = useSyncExternalStore(noSubscribe, isClient, isServer);

  const toastOptions = {
    success: { duration },
    error: { duration },
    blank: { duration },
    custom: { duration },
  };
  /* The queue's own pause handlers. react-hot-toast pauses the timer while
     the pointer is over a toast and never while focus is inside one, so a
     keyboard user who tabbed to Undo could watch it go. These handlers are
     the same store's, so a pause here is the one the queue reads.

     This instance runs its own timers too, from the same options, and they
     agree with the queue's: dismissing or removing a toast twice is a no-op. */
  const { handlers } = useToaster(toastOptions);
  const hostRef = useRef<HTMLDivElement>(null);
  /* The queue's container is `:hover` while the pointer is over a toast in
     it, which is when react-hot-toast has already paused. */
  const hovered = () =>
    !!hostRef.current?.querySelector("[data-rht-toaster]")?.matches(":hover");
  const focusInside = () =>
    !!hostRef.current?.contains(document.activeElement);
  /* A pause starts once, from either cause, and ends when neither holds.
     Starting it again while paused would restart the clock and drop the
     time already paused, so focus arriving under the pointer leaves it. */
  const pauseOnFocus = (event: React.FocusEvent<HTMLDivElement>) => {
    const from = event.relatedTarget;
    if (from instanceof Node && event.currentTarget.contains(from)) return;
    if (!hovered()) handlers.startPause();
  };
  const resumeOnBlur = (event: React.FocusEvent<HTMLDivElement>) => {
    const to = event.relatedTarget;
    if (to instanceof Node && event.currentTarget.contains(to)) return;
    if (!hovered()) handlers.endPause();
  };
  /* The pointer leaving ends react-hot-toast's pause whatever focus is
     doing. Its handler runs first, on the container inside this host, so
     the pause is taken up again here, fresh, if focus is still inside. */
  const holdForFocus = () => {
    if (focusInside()) handlers.startPause();
  };
  /* Toasts whose action has run, by id and the time the toast was raised,
     so an update by id with a new action gets a live button again. */
  const used = useRef(new Set<string>()).current;

  const queue = (
    <HotToaster
      position={position}
      gutter={gutter}
      reverseOrder={reverseOrder}
      containerClassName={containerClassName}
      /* Per-type, and never for `loading`. react-hot-toast resolves duration
         as `toast.duration || toastOptions[type].duration ||
         toastOptions.duration || defaultTimeouts[type]`, so a blanket
         `duration` beats `defaultTimeouts.loading`, which is `Infinity`. A
         `toast.loading("Uploading…")` was disappearing after four seconds
         mid-request, and `toast.promise` lost its loading state before the
         promise settled. */
      toastOptions={toastOptions}
    >
      {(t) => (
        <QueuedToast t={t} variant={variant} dismissible={dismissible} used={used} />
      )}
    </HotToaster>
  );

  return (
    <>
      <span ref={scopeRef} hidden />
      {onClient &&
        createPortal(
          /* `display: contents`, so the wrapper adds no box to `<body>`: the
             queue inside is `position: fixed` and lays itself out. */
          <div
            {...TOASTER_MARKER}
            ref={hostRef}
            className={inDarkScope ? "dark" : undefined}
            style={{ display: "contents" }}
            onFocus={pauseOnFocus}
            onBlur={resumeOnBlur}
            onMouseLeave={holdForFocus}
          >
            {queue}
          </div>,
          document.body,
        )}
    </>
  );
}

type QueuedHotToast = HotToast & { action?: ToastAction };

/**
 * One toast in the queue: Roster's `Toast`, plus what a toast does while it
 * leaves.
 *
 * A dismissed toast stays mounted until react-hot-toast removes it, a second
 * later, faded to nothing over the first 200ms. Through 5.32.0 it took
 * presses all that time, so a second press on an Undo that had already run
 * ran it again. From the moment it starts leaving it is `inert`: no press,
 * tap or focus lands on it, in any engine.
 *
 * If focus was inside it, focus goes back to where it came from: the element
 * it left to enter the toast, if that is still on the page and not inert.
 * Otherwise it is let go, to the page itself, which is where the browser puts
 * focus from an element that turns inert.
 */
function QueuedToast({
  t,
  variant,
  dismissible,
  used,
}: {
  t: QueuedHotToast;
  variant: ToastProps["variant"];
  dismissible: boolean;
  used: Set<string>;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const origin = useRef<HTMLElement | null>(null);

  /* Before `inert`, not after: an element that turns inert drops focus to
     the page, and by then there is nothing to send back. So the attribute is
     set here, once focus has moved, rather than rendered. */
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (t.visible) {
      el.removeAttribute("inert");
      return;
    }
    giveFocusBack(el, origin.current);
    el.setAttribute("inert", "");
  }, [t.visible]);

  /* `toast.remove` takes a toast out with no leave at all. */
  useLayoutEffect(() => {
    const el = ref.current;
    return () => {
      if (el) giveFocusBack(el, origin.current);
    };
  }, []);

  /* `info` and `warning` have no slot in react-hot-toast, so `toast` marks
     them on `className` and they are read back here. Without this they would
     arrive as `blank` and render neutral, which is what an app improvising
     them ends up with. */
  /* Exact token, not `includes`. A substring test let any consumer class
     containing the marker hijack the tone — `toast.success("Ok", {
     className: "rst-toast-tone-info" })` rendered as info. */
  const classes = t.className?.split(/\s+/) ?? [];
  const marked = TONES.find((tone) => classes.includes(`${TONE_PREFIX}${tone}`));
  const scheme = marked ? MARKED_SCHEME[marked] : (SCHEME_FOR[t.type] ?? "neutral");

  /* Runs once and dismisses, unless the handler returns `false`. `inert`
     lands on the next render, and two presses in one frame (a double click
     a browser delivers together, a held Enter) both arrive before it, so
     the guard is what makes it once. */
  const key = `${t.id}:${t.createdAt}`;
  const action = t.action && {
    label: t.action.label,
    onClick: (event: React.MouseEvent<HTMLButtonElement>) => {
      if (used.has(key)) return;
      used.add(key);
      if (t.action!.onClick(event) === false) {
        used.delete(key);
        return;
      }
      hotToast.dismiss(t.id);
    },
  };

  return (
    <Toast
      ref={ref}
      colorScheme={scheme}
      variant={variant}
      /* The `children` render prop replaces `ToastBar`, which is where
         react-hot-toast would otherwise apply a per-toast `icon` — so
         `toast.success("Done", { icon: "🎉" })` was silently ignored.
         `loading` gets a spinner rather than the scheme's icon, which made it
         identical to an info toast. */
      icon={t.icon ?? (t.type === "loading" ? <Spinner size="sm" /> : undefined)}
      onDismiss={dismissible ? () => hotToast.dismiss(t.id) : undefined}
      action={action || undefined}
      onFocus={(event) => {
        const from = event.relatedTarget;
        if (from instanceof HTMLElement && !event.currentTarget.contains(from)) {
          origin.current = from;
        }
      }}
      /* Urgency by tone, which react-hot-toast does not do: it marks EVERY
         toast `status` / `polite`, errors included. A polite live region is
         announced when the reader next pauses, which for a message that
         disappears in four seconds can mean never. An error that vanishes
         unannounced is the failure mode worth avoiding, so errors are `alert`
         / `assertive` and everything else keeps the library's default.

         Checked rather than assumed — the comment here previously said
         react-hot-toast made this distinction, and a test written to confirm
         it found `status` / `polite` on an error. */
      {...(scheme === "error"
        ? { role: "alert" as const, "aria-live": "assertive" as const }
        : t.ariaProps)}
      className={ANIMATION[t.visible ? "in" : "out"]}
    >
      {resolveValue(t.message, t)}
    </Toast>
  );
}

/* Only when focus is inside the toast. */
function giveFocusBack(toast: HTMLElement, origin: HTMLElement | null) {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || !toast.contains(active)) return;
  if (origin?.isConnected && !origin.closest("[inert]")) origin.focus();
  else active.blur();
}

const noSubscribe = () => () => {};
const isClient = () => true;
const isServer = () => false;

const TONES = ["info", "warning"] as const;
const MARKED_SCHEME = {
  info: "info",
  /* `amber` is the library's warning color; Alert names it the same way. */
  warning: "amber",
} as const satisfies Record<(typeof TONES)[number], ToastProps["colorScheme"]>;

/* `blank` is what `toast("...")` produces, and `custom` never reaches here. */
const SCHEME_FOR: Record<HotToast["type"], ToastProps["colorScheme"]> = {
  success: "success",
  error: "error",
  loading: "neutral",
  blank: "neutral",
  custom: "neutral",
};

/* Enter and leave, honoring reduced motion. A toast that slides is the one
   piece of chrome a vestibular-sensitive reader cannot look away from, since
   it arrives unbidden. */
const ANIMATION = {
  in: "rst:motion-safe:animate-in rst:motion-safe:fade-in-0 rst:motion-safe:slide-in-from-bottom-2",
  /* Leaving is a transition rather than an `animate-out`: this build ships the
     enter half of the animation utilities and not the exit half, which
     `scripts/check-classes-emit.mjs` caught by failing the build on classes
     that produce no CSS. A fade on opacity needs no plugin and is honest about
     what it does. */
  out: "rst:opacity-0 rst:transition-opacity rst:duration-200",
} as const;
