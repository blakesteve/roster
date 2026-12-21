import * as React from "react";
import {
  Description,
  Dialog as HeadlessDialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
  TransitionChild,
} from "@headlessui/react";
import { cn } from "../../../lib/utils";
import { withLabels } from "../../../lib/labels";
import { useDarkScope } from "../../../internal/popup";
import { useReducedMotion } from "../../../internal/motion";
import { lockPage } from "../../../internal/page-inert";
import { useLeaveWatchdog } from "../../../internal/leave-watchdog";
import { GiveFocusBack } from "../../../internal/give-back";
import {
  exceedsSheetTapSlop,
  sheetDragOutcome,
  sheetReleaseVelocity,
  type SheetDragSample,
} from "./sheet-drag";
import { titleSignature } from "./sheet-title";
import { useKeyFocus } from "../../../internal/key-focus";

/** Every word Sheet says of its own. Pass any of them in `labels` to replace it. */
export interface SheetLabels {
  /** The close button's name. */
  close: string;
}

const LABELS: SheetLabels = { close: "Close" };

export interface SheetProps {
  isOpen: boolean;
  /** Called by Escape, a backdrop click, the close button and a dismissing drag. */
  onClose: () => void;
  /**
   * Called once the leave transition has finished and the sheet is gone,
   * once for each close, a close during the entrance included.
   *
   * Clear the sheet's content here rather than in `onClose`. Cleared in
   * `onClose`, it empties while it is still sliding out.
   *
   * Focus moved here, or anywhere outside the sheet while it closes, stays
   * where it's put, rather than going back to what opened the sheet.
   */
  onAfterClose?: () => void;
  /**
   * The sheet's accessible name, rendered as an `h2`. Required, because a
   * dialog without a name is announced as "dialog" and nothing else.
   *
   * A node rather than only a string, so a title can carry markup (a date in
   * a `<time>`, a word in another style); the name is its text either way.
   *
   * Changing its text while the sheet is open counts as a content swap: focus
   * moves to the new title so a screen reader announces it. Not while `busy`:
   * a title that changes during loading is a provisional one being refined,
   * and the reader keeps their place.
   */
  title: React.ReactNode;
  /** Hides the title visually. It stays the accessible name. */
  hideTitle?: boolean;
  /** Wired to the dialog's `aria-describedby`. */
  description?: React.ReactNode;
  /** A slot in the header, before the close button: previous and next, say. */
  actions?: React.ReactNode;
  /**
   * The sheet's width from 768px up, where it centers. A number is px. Below
   * 768px the sheet is always full width.
   */
  maxWidth?: number | string;
  /**
   * What receives focus on open. Defaults to the close button. Only on open:
   * a sheet that becomes the top one again, a sheet it opened having closed,
   * leaves focus where it is if that's inside the sheet.
   */
  initialFocus?: React.RefObject<HTMLElement | null>;
  /**
   * Where focus goes on close, over whatever opened the sheet, when nothing
   * else was focused while it closed: focus moved outside the sheet once the
   * close has rendered, or in `onAfterClose`, stays where it's put.
   *
   * A sheet opened on page load from a deep link has no opener, so without
   * this focus falls to `<body>`. A sheet whose code loads on its first open
   * can have none either: Headless UI, which keeps the record of what was
   * pressed, starts keeping it only once its code has loaded, after the press
   * that opened the sheet. Remember the press yourself and pass it here.
   */
  returnFocus?: React.RefObject<HTMLElement | null> | HTMLElement | null;
  /** Sets `aria-busy` on the content region while its content loads. */
  busy?: boolean;
  /** Drag the handle or header down to dismiss. The close button stays either way. */
  dragToDismiss?: boolean;
  /**
   * Counts as a content swap when it changes, like `title` does. For content
   * that changes under an unchanged title.
   */
  contentKey?: React.Key;
  /** The component's own words, replaced; any left out stay English. */
  labels?: Partial<SheetLabels>;
  /** Applied to the panel. */
  className?: string;
  children: React.ReactNode;
}

/* Two whole sets of transition classes rather than one set with
   `motion-reduce:` overrides, because the reduced set is not a smaller version
   of the full one: it animates a different property. Picking one is easier to
   read, and to test, than canceling five utilities in the other.

   Both leave `translate` at `--rst-sheet-drag` while open. A drag writes that
   property, and the leave transition starts from wherever it has got to: the
   slide goes from there to `translate-y-full`, the fade leaves the sheet where
   the finger put it and fades it. Neither jumps. */
const PANEL_SLIDE =
  "rst:transition-transform rst:duration-(--roster-sheet-enter-duration) rst:ease-(--roster-sheet-enter-easing) rst:data-leave:duration-(--roster-sheet-leave-duration) rst:data-leave:ease-(--roster-sheet-leave-easing) rst:data-closed:translate-y-full";
const PANEL_FADE =
  "rst:transition-opacity rst:duration-(--roster-sheet-fade-duration) rst:ease-out rst:data-closed:opacity-0";
const BACKDROP_SLIDE =
  "rst:transition-opacity rst:duration-(--roster-sheet-enter-duration) rst:ease-out rst:data-leave:duration-(--roster-sheet-leave-duration) rst:data-closed:opacity-0";
const BACKDROP_FADE =
  "rst:transition-opacity rst:duration-(--roster-sheet-fade-duration) rst:ease-out rst:data-closed:opacity-0";

/* The leave's default length for each set: `--roster-sheet-leave-duration`
   and `--roster-sheet-fade-duration` in src/index.css. A consumer who makes
   it longer is still waited for: the watchdog waits while a transition runs. */
const LEAVE_MS = { slide: 200, fade: 150 };

/* The same in the header and in the content, so it measures the same in both. */
const DESCRIPTION = "rst:mt-1 rst:text-sm rst:text-inherit rst:opacity-75";

const FIELD_SELECTOR = [
  "input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=reset]):not([type=range]):not([type=color]):not([type=file]):not([type=image])",
  "textarea",
  "select",
  "[contenteditable]:not([contenteditable=false])",
].join(",");

/**
 * The close glyph, drawn inline. Not Font Awesome: importing `faXmark` here
 * would bring the Font Awesome runtime to every route that opens a sheet and
 * does not already pay for it.
 */
function CloseGlyph() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 20 20"
      className="rst:h-5 rst:w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    >
      <path d="M5 5l10 10M15 5L5 15" />
    </svg>
  );
}

/**
 * The layout viewport and the visual viewport inside it, in the coordinates
 * `getBoundingClientRect` gives. `root` is a `fixed inset-0` box, so it is
 * the layout viewport as fixed boxes see it. Measured rather than read from
 * `innerHeight`, which isn't that height in every browser: Safari on iOS
 * gives the visible part's with the keyboard up. And its top places the
 * visual viewport, whichever viewport a browser's rects are measured from.
 */
function viewports(root: HTMLElement, viewport: VisualViewport) {
  const layout = root.getBoundingClientRect();
  const top = layout.top + (viewport.offsetTop || 0);
  return { layout, visible: { top, bottom: top + viewport.height } };
}

/**
 * Scrolls `content` so `field` sits inside the part of it that shows: below
 * the header and above the keyboard, 8px clear of either edge. Only while
 * something covers the page: with no keyboard, the browser has already
 * brought the field into view, and nothing more moves.
 */
function revealField(content: HTMLElement | null, field: HTMLElement, root: HTMLElement | null, viewport: VisualViewport) {
  if (!content || !root || !content.contains(field)) return;
  const { layout, visible } = viewports(root, viewport);
  if (layout.height - viewport.height < 1) return;
  const box = content.getBoundingClientRect();
  const top = Math.max(box.top, visible.top) + 8;
  const bottom = Math.min(box.bottom, visible.bottom) - 8;
  const r = field.getBoundingClientRect();
  if (r.top < top) content.scrollTop -= top - r.top;
  else if (r.bottom > bottom) content.scrollTop += Math.min(r.bottom - bottom, r.top - top);
}

/** A box's height, unrounded. */
const tall = (el: Element) => el.getBoundingClientRect().height;

/**
 * The width the description keeps once it scrolls with the content, or
 * `null` while it belongs in the header.
 *
 * It leaves the header when the panel is at its full height with something
 * cut, and the header, description and all, would leave the content less
 * than half the panel. Measured the same way wherever the description is:
 * the header as it is with the description in it, and the content without
 * it. In the content it keeps the header's width, so it wraps to the same
 * height, and the header it left is worked out from that. So the answer is
 * the same before and after the move, and never flips back.
 *
 * `moved` is the description's box in the content, while it is there.
 */
function yieldedWidth(
  panel: HTMLElement,
  zone: HTMLElement,
  row: HTMLElement,
  column: HTMLElement,
  text: HTMLElement,
  content: HTMLElement,
  moved: HTMLElement | null,
): number | null {
  const style = getComputedStyle(panel);
  const max = parseFloat(style.maxHeight);
  if (!(max > 0)) return null;
  const frame =
    style.boxSizing === "border-box"
      ? parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth) + parseFloat(style.paddingTop) + parseFloat(style.paddingBottom)
      : 0;
  /* The title's line is as tall as its tallest item: the title column, or
     the close button and actions beside it. So beside a one-line title the
     description adds less than its own height. With actions, the column sits
     in a wrapping row of its own inside this one, and actions that dropped
     under it are below the line, not beside it. */
  const line = column.parentElement && column.parentElement !== row ? column.parentElement : row;
  const top = column.getBoundingClientRect().top;
  const beside = [
    ...[...line.children].filter((el) => el !== column && Math.abs(el.getBoundingClientRect().top - top) < 1),
    ...(line === row ? [] : [...row.children].filter((el) => el !== line)),
  ];
  const others = Math.max(0, ...beside.map(tall));
  const withIt = tall(column) + (moved ? tall(text) + parseFloat(getComputedStyle(text).marginTop) : 0);
  const header = tall(zone) - Math.max(tall(column), others) + Math.max(withIt, others);
  const rest = content.scrollHeight - (moved ? tall(moved) : 0);
  const room = max - frame;
  const cut = header + rest > room + 1;
  return cut && room - header < max / 2 ? column.getBoundingClientRect().width : null;
}

type DragState = {
  pointerId: number;
  x0: number;
  y0: number;
  dy: number;
  phase: "pending" | "dragging" | "ignored";
  samples: SheetDragSample[];
};

/**
 * A panel anchored to the bottom of the screen, for detail that should not
 * take the reader off the page: full width on a phone, centered at `maxWidth`
 * from 768px.
 *
 * Three stacked parts, and only the last scrolls: a drag handle, a header with
 * the title, the `actions` slot and a close button, and the content. The header
 * is a sibling of the scroller rather than sticky inside it, so it can never
 * cover the element that has focus.
 *
 * Built on Headless UI's `Dialog`, so the focus trap, Escape and the scroll
 * lock are its. The rest of the page is made `inert` and `aria-hidden` by
 * Headless UI and Roster together, every child of `<body>` but the dialog
 * layer and the toast host. The scroll lock pads `<html>`
 * for the scrollbar it hides; a fixed element elsewhere on the page can still
 * shift by that width.
 *
 * Renders an empty `<span hidden>` where it is placed, to find out whether it
 * sits inside a scoped `.dark` subtree and which part of the page it was
 * opened from. The sheet itself is portaled to `<body>`, so it could not tell
 * otherwise.
 *
 * The bottom padding includes `env(safe-area-inset-bottom)`, which is 0 unless
 * the page's viewport meta sets `viewport-fit=cover`.
 */
const Sheet = ({
  isOpen,
  onClose,
  onAfterClose,
  title,
  hideTitle = false,
  description,
  actions,
  maxWidth = 560,
  initialFocus,
  returnFocus,
  busy = false,
  dragToDismiss = true,
  contentKey,
  labels,
  className,
  children,
}: SheetProps) => {
  useKeyFocus();
  const l = withLabels(LABELS, labels);
  const { ref: scopeRef, inDarkScope } = useDarkScope<HTMLSpanElement>();
  const reducedMotion = useReducedMotion();

  /* `mounted` keeps a sheet that is open on its first render closed for that
     one render, and opens it in a layout effect, before anything is painted,
     as `Dialog` does. To Headless UI that is an ordinary open. Mounted open
     instead, as a sheet whose code loads on its first open is, Headless UI
     never marks the part of the page the sheet is written in: it stayed live
     behind the sheet, and a sheet still leaving restored focus into it, out
     of this one, as its leave ended. Held, the page is inert, so that restore
     can't land there and focus stays here. An opener in the toast host, which
     stays live, would take it; the closing one's give-back puts focus back
     here (src/internal/give-back.tsx). */
  const [mounted, setMounted] = React.useState(false);
  React.useLayoutEffect(() => {
    setMounted(true);
  }, []);
  const open = isOpen && mounted;

  /* Removes a sheet Headless UI leaves mounted after a close cut into its
     entrance, and calls `onAfterClose` once either way (the module says how). */
  const dialogRef = React.useRef<HTMLDivElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const leave = useLeaveWatchdog(dialogRef, panelRef, open, reducedMotion ? LEAVE_MS.fade : LEAVE_MS.slide, onAfterClose);

  /* Headless UI marks only the part of the page the sheet is written in;
     `lockPage` marks the rest, the header and footer beside it, and leaves the
     toast host live. The scope span is where the sheet is written, which is
     how it finds the part to leave to Headless UI. */
  React.useLayoutEffect(() => {
    if (!open) return;
    return lockPage(scopeRef.current);
  }, [open, scopeRef]);

  const handleRef = React.useRef<HTMLDivElement>(null);
  const titleRef = React.useRef<HTMLHeadingElement>(null);
  const closeRef = React.useRef<HTMLButtonElement>(null);
  const contentRef = React.useRef<HTMLDivElement>(null);
  const titleId = React.useId();

  /* ── Content swap ─────────────────────────────────────────────────────────
     Only a change seen while the sheet was ALREADY open is a swap. A consumer
     that sets new content and opens in the same render is opening, and focus
     belongs on the close button then, not the title. */
  /* The title is compared by its signature, not as the prop: a node is a new
     object on every render, and a title whose words did not change is not new
     content. A string is its own signature. */
  const signature = titleSignature(title);
  const seen = React.useRef({ signature, contentKey, open, busy });
  React.useEffect(() => {
    const previous = seen.current;
    seen.current = { signature, contentKey, open, busy };
    if (!previous.open || !open) return;
    const keyChanged = previous.contentKey !== contentKey;
    /* A title that changes while the content was loading is the provisional
       title being refined, not new content. */
    const titleChanged = previous.signature !== signature && !previous.busy;
    if (!keyChanged && !titleChanged) return;
    titleRef.current?.focus();
    if (contentRef.current) contentRef.current.scrollTop = 0;
  }, [signature, contentKey, open, busy]);

  /* ── Becoming top again ───────────────────────────────────────────────────
     Headless UI runs a dialog's initial focus whenever it becomes the top
     dialog, not only when it opens: a sheet opened from this one closes, and
     this one is top again. Handed a target, it moves focus there unless focus
     is already on it; handed none, it leaves focus that's already inside.
     Through 5.31.1 this always handed it one (Close, by default), so a sheet
     whose leave was turned around by the one it opened closing took focus
     back to Close from wherever the app had put it inside (the opener of the
     second sheet, given back in its `onAfterClose`).

     So the target is read when Headless UI asks for it. Focus already inside
     the panel means the sheet had it and still does: there's no target, and
     Headless UI keeps it. Focus anywhere else means the sheet is taking focus,
     as on a fresh open, which always starts outside it: `initialFocus`, or
     Close. */
  const firstFocus = React.useMemo<React.RefObject<HTMLElement | null>>(
    () => ({
      get current() {
        const active = document.activeElement;
        if (active && panelRef.current?.contains(active)) return null;
        return initialFocus?.current ?? closeRef.current;
      },
      set current(_: HTMLElement | null) {},
    }),
    [initialFocus],
  );

  /* ── Touch devices ────────────────────────────────────────────────────────
     Headless UI skips `initialFocus` on a coarse pointer and focuses the dialog
     element instead, so the keyboard does not pop up over a sheet the reader
     has not touched yet. That is right for a text field and wrong for the close
     button, which opens no keyboard, so land where a mouse user lands. An
     explicit `initialFocus` is the consumer's call either way.

     It is also all that puts focus back in a sheet opened again before its
     leave ended: Headless UI counts the dialog open through the leave, so its
     own initial focus doesn't run again. Keep it for every pointer.

     Tried each frame until focus is inside, for up to a second, not once.
     Opened again after its leave, the panel is hidden until Headless UI
     shows it, and a hidden button takes no focus: tried once and too soon,
     nothing else brought focus in, and it stayed on `<body>`. */
  React.useEffect(() => {
    if (!open) return;
    const until = performance.now() + 1000;
    let frame = 0;
    const tryFocus = () => {
      const panel = panelRef.current;
      const active = document.activeElement;
      if (panel && active && panel.contains(active)) return;
      (initialFocus?.current ?? closeRef.current)?.focus();
      const now = document.activeElement;
      if (panel && now && panel.contains(now)) return;
      if (performance.now() < until) frame = requestAnimationFrame(tryFocus);
    };
    frame = requestAnimationFrame(tryFocus);
    return () => cancelAnimationFrame(frame);
  }, [open, initialFocus]);

  /* ── On-screen keyboard ───────────────────────────────────────────────────
     On iOS, and in Chrome on Android by default, the keyboard shrinks the
     visual viewport and leaves the layout viewport, which this fixed box is
     anchored to, as it was: a sheet held to the layout's bottom sits behind
     the keyboard. While a field inside has focus, the box's bottom is the
     visual viewport's (the space under it is the keyboard's), and the panel
     is capped at the visual viewport's height, so it fits above and scrolls
     inside. Where the browser shrinks the layout viewport itself, the two
     bottoms are one and nothing moves.

     Focus starts it and the keyboard ends it. A field left while the
     keyboard is still up keeps the panel where it is until the visual
     viewport grows back: a press on a button takes focus from the field
     before the release, and a panel that dropped then would put something
     else under the finger, and the click there. `up` is whether anything
     covers the page, which is when the panel is marked `data-keyboard`. */
  type Keyboard = { cap: number; inset: number; up: boolean };
  const [keyboard, setKeyboard] = React.useState<Keyboard | null>(null);
  React.useEffect(() => {
    if (!open) return;
    const viewport = window.visualViewport;
    if (!viewport) return;
    let frame = 0;
    let held = false;
    const update = () => {
      const active = document.activeElement;
      const root = dialogRef.current;
      const inField = !!active && !!panelRef.current?.contains(active) && active.matches(FIELD_SELECTOR);
      const place = root && viewports(root, viewport);
      const up = !!place && place.layout.height - viewport.height >= 1;
      if (!place || (!inField && !(held && up))) {
        held = false;
        setKeyboard(null);
        return;
      }
      held = true;
      const below = place.layout.bottom - place.visible.bottom;
      const next = { cap: Math.round(viewport.height), inset: below >= 1 ? Math.round(below) : 0, up };
      setKeyboard((now) => (now && now.cap === next.cap && now.inset === next.inset && now.up === next.up ? now : next));
      if (!inField) return;
      /* Once the sheet has moved: the field in view, by the content's own
         scroll, never the page's. */
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => revealField(contentRef.current, active as HTMLElement, dialogRef.current, viewport));
    };
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    document.addEventListener("focusin", update);
    document.addEventListener("focusout", update);
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      document.removeEventListener("focusin", update);
      document.removeEventListener("focusout", update);
      setKeyboard(null);
    };
  }, [open]);

  /* ── The header's room ────────────────────────────────────────────────────
     The keyboard, or large text, can leave a header with a long description
     taller than the room under it. When the header would leave the content
     less than half the panel, the description moves to the top of the
     content and scrolls with it, at the width it had, and only the title row
     stays. Decided after every render, before paint, so the keyboard's
     render moves it in the same frame, and again whenever a box it is
     measured from changes size. Nothing animates it.

     Headless UI mounts the panel a render after this component's own, so
     the panel's arrival is a render here too: until then there is nothing
     to measure or observe. */
  const [panelNode, setPanelNode] = React.useState<HTMLDivElement | null>(null);
  const panelCallback = React.useCallback((node: HTMLDivElement | null) => {
    panelRef.current = node;
    setPanelNode(node);
  }, []);
  const zoneRef = React.useRef<HTMLDivElement>(null);
  const rowRef = React.useRef<HTMLDivElement>(null);
  const columnRef = React.useRef<HTMLDivElement>(null);
  const descriptionRef = React.useRef<HTMLParagraphElement>(null);
  const movedRef = React.useRef<HTMLDivElement>(null);
  const [movedWidth, setMovedWidth] = React.useState<number | null>(null);
  const placeDescription = React.useCallback(() => {
    const panel = panelRef.current;
    const zone = zoneRef.current;
    const row = rowRef.current;
    const column = columnRef.current;
    const text = descriptionRef.current;
    const content = contentRef.current;
    const next =
      panel && zone && row && column && text && content
        ? yieldedWidth(panel, zone, row, column, text, content, movedRef.current)
        : null;
    setMovedWidth((now) => (now !== null && next !== null && Math.abs(now - next) < 0.5 ? now : next));
  }, []);
  React.useLayoutEffect(() => {
    if (open) placeDescription();
  });
  const isMoved = movedWidth !== null;
  const described = !!description;
  React.useEffect(() => {
    if (!open || !described || !panelNode || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => placeDescription());
    for (const el of [panelNode, zoneRef.current, columnRef.current, movedRef.current]) {
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [open, described, isMoved, panelNode, placeDescription]);

  /* ── Drag to dismiss ──────────────────────────────────────────────────────
     Starts only on the handle and the header, never the content, so reading
     never turns into dismissing and the scroll lock never fights the gesture.
     The offset goes to a custom property rather than to `transform`, so the
     class-based leave transition can take over from it. */
  const drag = React.useRef<DragState | null>(null);
  const suppressClick = React.useRef(false);
  const openRef = React.useRef(open);
  React.useEffect(() => {
    openRef.current = open;
  }, [open]);

  const setOffset = (px: number) => {
    panelRef.current?.style.setProperty("--rst-sheet-drag", `${px}px`);
  };

  const endDrag = (outcome: "close" | "stay") => {
    const panel = panelRef.current;
    drag.current = null;
    if (!panel) return;
    delete panel.dataset.dragging;
    if (outcome === "close") {
      onClose();
      /* The offset stays for the leave to start from. If the consumer
         refused the close (unsaved changes, say), the sheet is still open a
         frame later and goes back up. */
      requestAnimationFrame(() => {
        if (openRef.current && !drag.current) setOffset(0);
      });
    } else {
      setOffset(0);
    }
  };

  /* Closed by something else mid-drag, going back in history for instance:
     let go, so the leave starts from wherever the sheet is. */
  React.useEffect(() => {
    if (!open && drag.current) {
      drag.current = null;
      if (panelRef.current) delete panelRef.current.dataset.dragging;
    }
    /* Reopened while still leaving: Headless UI keeps the same panel, and it
       must not open where the last drag left it. */
    if (open && !drag.current) setOffset(0);
  }, [open]);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    /* One drag at a time. A second finger would otherwise replace the first
       drag's state and strand the sheet part-way down. */
    if (drag.current) return;
    suppressClick.current = false;
    if (!dragToDismiss || !open) return;
    /* A mouse drags from the handle only. The header's title is text someone
       may want to select, and a mouse has no other way to do that. */
    if (event.pointerType === "mouse") {
      if (event.button !== 0) return;
      if (!handleRef.current?.contains(event.target as Node)) return;
    }
    drag.current = {
      pointerId: event.pointerId,
      x0: event.clientX,
      y0: event.clientY,
      dy: 0,
      phase: "pending",
      samples: [{ t: event.timeStamp, y: event.clientY }],
    };
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state || event.pointerId !== state.pointerId) return;
    const dx = event.clientX - state.x0;
    const dy = event.clientY - state.y0;

    if (state.phase === "pending") {
      if (!exceedsSheetTapSlop(dx, dy)) return;
      /* Axis lock: mostly sideways by the time it stopped being a tap, so it
         is a swipe meant for something else. */
      if (Math.abs(dx) > Math.abs(dy)) {
        state.phase = "ignored";
        return;
      }
      state.phase = "dragging";
      /* Past the slop, whatever button the drag started on must not click. */
      suppressClick.current = true;
      /* Captured from here, not from pointerdown: captured earlier, a tap's
         click would land on the drag zone rather than the button under it.
         It throws for a pointer the browser no longer considers active, and
         the drag works without it, only less well off the zone's edge. */
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        /* keep dragging uncaptured */
      }
      if (panelRef.current) panelRef.current.dataset.dragging = "";
    }
    if (state.phase !== "dragging") return;

    state.dy = dy;
    state.samples.push({ t: event.timeStamp, y: event.clientY });
    if (state.samples.length > 32) state.samples.shift();
    setOffset(Math.max(0, dy));
  };

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state || event.pointerId !== state.pointerId) return;
    if (state.phase !== "dragging") {
      drag.current = null;
      return;
    }
    state.samples.push({ t: event.timeStamp, y: event.clientY });
    const dy = event.clientY - state.y0;
    const height = panelRef.current?.getBoundingClientRect().height ?? 0;
    endDrag(sheetDragOutcome(dy, height, sheetReleaseVelocity(state.samples)));
  };

  const onPointerCancel = (event: React.PointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state || event.pointerId !== state.pointerId) return;
    if (state.phase === "dragging") endDrag("stay");
    else drag.current = null;
  };

  const onClickCapture = (event: React.MouseEvent<HTMLDivElement>) => {
    /* `detail` is 0 for a click from the keyboard or assistive technology,
       which no drag produced. A touch drag fires no click after it, so the
       flag can still be set when one of those arrives. */
    if (!suppressClick.current || event.detail === 0) return;
    suppressClick.current = false;
    event.preventDefault();
    event.stopPropagation();
  };

  const panelStyle = {
    "--rst-sheet-max-width":
      typeof maxWidth === "number" ? `${maxWidth}px` : maxWidth,
    ...(keyboard && { "--rst-sheet-keyboard-cap": `${keyboard.cap}px` }),
    /* On the keyboard, the home indicator's room is the keyboard's. */
    ...(keyboard?.inset && { paddingBottom: 0 }),
  } as React.CSSProperties;

  /* pt-2 plus text-lg's own 28px line puts the first line's middle at 22px,
     level with the 44px close button's.

     Its basis is its longest word, and it grows into whatever the row has
     left. So beside actions, a title whose longest word doesn't fit sends the
     actions under it rather than running its words out over them, as it did
     through 5.31.1. A word too long for the whole row, a name or a link,
     breaks inside itself rather than running past the panel; `break-word`,
     not `anywhere`, so it still counts at its full length when the row decides
     whether the actions fit. Where everything fits, the column is as wide as
     it was. */
  const titleColumn = (
    <div ref={columnRef} className="rst:min-w-0 rst:grow rst:basis-[min-content] rst:pt-2 rst:wrap-break-word">
      <DialogTitle
        as="h2"
        id={titleId}
        ref={titleRef}
        tabIndex={-1}
        className={cn(
          "rst:text-lg rst:font-semibold rst:text-inherit rst:focus:outline-hidden",
          hideTitle && "rst:sr-only",
        )}
      >
        {title}
      </DialogTitle>
      {description && !isMoved && (
        <Description as="p" ref={descriptionRef} className={DESCRIPTION}>
          {description}
        </Description>
      )}
    </div>
  );

  return (
    <>
      <span ref={scopeRef} hidden />
      {/* `open` goes to the Dialog itself, not to an outer `<Transition show>`.
          Wrapped in one, which is how `Dialog` is built, Headless UI 2.2.9
          loses track of the page behind it and marks nothing `inert`: the
          focus trap holds, but a screen reader's virtual cursor walks out of
          the sheet into the page. Measured in Chromium both ways. The
          `TransitionChild` below is where the leave is observed instead.

          Headless UI puts `role="dialog"` on this element, so it's the
          viewport's box: a role on a box-less wrapper reads as hidden (to
          Playwright's `toBeVisible`, for one). It draws nothing of its own.
          The backdrop and the panel's container cover it, so a click above
          the sheet lands on them and closes it, as it always has. */}
      <HeadlessDialog
        key={leave.key}
        ref={dialogRef}
        open={open}
        as="div"
        onClose={onClose}
        initialFocus={firstFocus}
        className={cn(
          "rst:font-ui rst:fixed rst:inset-0 rst:z-50 rst:focus:outline-hidden",
          inDarkScope && "dark",
        )}
      >
        <DialogBackdrop
          transition
          data-testid="sheet-backdrop"
          className={cn(
            "rst:fixed rst:inset-0 rst:bg-[var(--roster-backdrop,var(--roster-sheet-backdrop))]",
            reducedMotion ? BACKDROP_FADE : BACKDROP_SLIDE,
          )}
        />
        <div
          className="rst:fixed rst:inset-0 rst:flex rst:items-end rst:justify-center"
          /* Set only while the keyboard is up, and with no transition. */
          style={keyboard?.inset ? { bottom: keyboard.inset } : undefined}
        >
          {/* `unmount={false}`, as the backdrop's transition has from Headless
              UI's Dialog. Unmounted, a child whose leave has ended can't come
              back while the dialog is still there. Closed early in its
              entrance, both turn around, and the panel's turnaround ends
              first: the backdrop's ease-out has gone further, and a
              turnaround lasts as long as the way back. A sheet opened again
              between the two ends came back with its backdrop, holding the
              page, and no panel, focus on `<body>`. Hidden instead, it shows
              again. The whole dialog still leaves the page once both have
              ended. */}
          <TransitionChild unmount={false} afterLeave={leave.afterLeave}>
            <DialogPanel
              ref={panelCallback}
              style={panelStyle}
              data-testid="sheet-panel"
              data-keyboard={keyboard?.up ? "" : undefined}
              className={cn(
                /* 92dvh, or the visual viewport while the keyboard is up,
                   whichever is shorter. */
                "rst:relative rst:flex rst:max-h-[min(92dvh,var(--rst-sheet-keyboard-cap,92dvh))] rst:w-full rst:flex-col",
                "rst:md:max-w-(--rst-sheet-max-width)",
                "rst:rounded-t-2xl rst:border rst:border-b-0 rst:elevation-overlay",
                "rst:bg-[var(--roster-popover-bg)] rst:border-[var(--roster-popover-border)] rst:text-[var(--roster-popover-text)]",
                /* The ring offset paints the gap between a focused control and
                   its ring, so it has to be this surface, not the page. */
                "rst:[--roster-ring-offset:var(--roster-popover-bg)]",
                "rst:pb-[env(safe-area-inset-bottom)]",
                "rst:translate-y-[var(--rst-sheet-drag,0px)]",
                reducedMotion ? PANEL_FADE : PANEL_SLIDE,
                "rst:data-dragging:transition-none",
                className,
              )}
            >
              <div
                ref={zoneRef}
                data-testid="sheet-drag-zone"
                className={cn("rst:shrink-0", dragToDismiss && "rst:touch-none")}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerCancel}
                onClickCapture={onClickCapture}
              >
                <div
                  ref={handleRef}
                  aria-hidden="true"
                  data-testid="sheet-handle"
                  className={cn(
                    /* The grip sits near the top edge, where a sheet's grabber
                       is expected, inside a 44px strip. The header below pulls
                       up over the strip's lower part, so a touch there drags
                       too (the header is a drag zone) and a mouse drags from
                       the 32px above it, the full width of the sheet. */
                    "rst:flex rst:h-11 rst:items-start rst:justify-center rst:pt-2",
                    dragToDismiss && "rst:cursor-grab rst:active:cursor-grabbing",
                  )}
                >
                  <span className="rst:h-1 rst:w-10 rst:rounded-full rst:bg-current rst:opacity-30" />
                </div>
                <div ref={rowRef} className="rst:-mt-3 rst:flex rst:items-start rst:gap-2 rst:px-5 rst:pb-4">
                  {/* With actions, the title's column and the actions share a
                      row that wraps. They break when the title's longest word
                      and the actions don't fit beside the close button
                      together: the actions drop under the title, and the
                      close button stays at the end of the first line.
                      Through 5.31.1 they couldn't break, and at 320px and
                      200% text a "Save changes" took the title's room and
                      pushed the close button 34px off the screen. Where they
                      fit, every box is where it was. */}
                  {actions ? (
                    <div className="rst:flex rst:min-w-0 rst:flex-1 rst:flex-wrap rst:items-start rst:gap-2">
                      {titleColumn}
                      {/* 44px tall like the close button, so actions of any
                          height center on the same line as it. No wider than
                          the row, and wrapping: actions that don't fit on one
                          line take two, rather than running past the panel. */}
                      <div className="rst:flex rst:min-h-11 rst:max-w-full rst:shrink-0 rst:flex-wrap rst:items-center rst:gap-1">
                        {actions}
                      </div>
                    </div>
                  ) : (
                    titleColumn
                  )}
                  <button
                    ref={closeRef}
                    type="button"
                    onClick={onClose}
                    aria-label={l.close}
                    className="rst:inline-flex rst:size-11 rst:shrink-0 rst:-mr-2 rst:cursor-pointer rst:items-center rst:justify-center rst:rounded-md rst:bg-transparent rst:text-inherit rst:opacity-60 rst:transition-opacity rst:hover:opacity-100 rst:focus:outline-hidden rst:focus-visible:opacity-100 rst:focus-visible:ring-2 rst:focus-visible:ring-ring rst:focus-visible:ring-offset-2 rst:ring-offset-background"
                  >
                    <CloseGlyph />
                  </button>
                </div>
              </div>
              {/* A tab stop and a named region, so its content can be scrolled
                  from the keyboard: focus starts in the header, outside this
                  scroller, and Safari does not make a scroller focusable on
                  its own. */}
              <div
                ref={contentRef}
                role="region"
                aria-labelledby={titleId}
                tabIndex={0}
                data-testid="sheet-content"
                aria-busy={busy || undefined}
                className="rst:min-h-0 rst:flex-1 rst:overflow-y-auto rst:overscroll-contain rst:px-5 rst:pb-4 rst:focus:outline-hidden rst:ring-inset rst:focus-visible:ring-2 rst:focus-visible:ring-ring"
              >
                {description && isMoved && (
                  /* At the header's width, so it wraps as it did there, and
                     a block of its own, so its margin is inside the box it's
                     measured by. */
                  <div ref={movedRef} className="rst:pb-4" style={{ width: movedWidth ?? undefined, display: "flow-root" }}>
                    <Description as="p" ref={descriptionRef} className={DESCRIPTION}>
                      {description}
                    </Description>
                  </div>
                )}
                {children}
              </div>
              <GiveFocusBack fallback={returnFocus} />
            </DialogPanel>
          </TransitionChild>
        </div>
      </HeadlessDialog>
    </>
  );
};

export { Sheet };
