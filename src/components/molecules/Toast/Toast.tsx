import * as React from "react";
import { type VariantProps } from "class-variance-authority";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCircleCheck,
  faCircleExclamation,
  faCircleInfo,
  faTriangleExclamation,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import { cn } from "../../../lib/utils";
import { toastVariants } from "./toast-variants";
import { Button } from "../../atoms/Button/Button";
import type { ToastAction } from "./toast-api";

export interface ToastProps
  extends
    Omit<React.HTMLAttributes<HTMLDivElement>, "title">,
    VariantProps<typeof toastVariants> {
  /** The message itself. */
  children: React.ReactNode;
  /** Optional bolded first line above the message, as on `Alert`. */
  title?: React.ReactNode;
  /** Replaces the icon chosen for the color scheme. Pass `null` for none. */
  icon?: React.ReactNode;
  /** Presence adds a dismiss control. */
  onDismiss?: () => void;
  /** Accessible name for the dismiss control. */
  dismissLabel?: string;
  /**
   * One button after the message, such as Undo. Here it only calls
   * `onClick`; `Toaster` is what runs it once and dismisses the toast.
   */
  action?: ToastAction;
}

/* The action wears the toast's own ink: label and border in its text color,
   and a hover of that color at 10%. Outline neutral's gray was measured on
   every tone and fill: its label was 1.35:1 on a solid neutral fill, and its
   border under 3:1 against every soft toast. The toast's text is already
   held to 4.5:1 against its fill, so the label and border inherit that.
   Toast.action.checks.stories.tsx measures all 24. */
const ON_TOAST =
  "rst:border-current rst:text-current rst:hover:bg-current/10 rst:dark:border-current rst:dark:text-current rst:dark:hover:bg-current/10";

/* The same icon per scheme as `Alert`. Two components saying "this failed"
   with different icons is a worse inconsistency than either choice is a
   problem. */
const ICONS = {
  success: faCircleCheck,
  error: faCircleExclamation,
  amber: faTriangleExclamation,
  info: faCircleInfo,
  primary: faCircleInfo,
  neutral: faCircleInfo,
} as const;

/**
 * The body of a toast: icon, message, an optional action, optional dismiss.
 *
 * Presentational and controlled. It does not queue, position or time itself —
 * `Toaster` does that, and this stays renderable on its own so it can be
 * tested and viewed without a running queue.
 *
 * `role` is deliberately not set here. A toast's urgency depends on what it is
 * saying, not on how it looks, and the same body is used for all of them.
 * `Toaster` decides: `alert` / `assertive` for errors, and react-hot-toast's
 * `status` / `polite` for the rest. Rendered on its own, this sets no role at
 * all, which is correct for a component that does not know why it exists.
 */
const Toast = React.forwardRef<HTMLDivElement, ToastProps>(
  (
    {
      className,
      colorScheme = "neutral",
      variant = "soft",
      title,
      icon,
      onDismiss,
      dismissLabel = "Dismiss",
      action,
      children,
      ...props
    },
    ref,
  ) => (
    <div
      ref={ref}
      className={cn(toastVariants({ colorScheme, variant }), className)}
      {...props}
    >
      {icon !== null && (
        /* One line tall, the message's 1.25rem, with the icon centered in
           it: centered on the first line at any text size. A 2px nudge left
           it 2.3px low at 100% and 4px at 200%. */
        <span aria-hidden="true" className="rst:flex rst:h-5 rst:shrink-0 rst:items-center">
          {icon ?? (
            <FontAwesomeIcon
              icon={ICONS[colorScheme ?? "neutral"]}
              className="rst:h-4 rst:w-4"
            />
          )}
        </span>
      )}

      <div className="rst:flex rst:min-w-0 rst:flex-col rst:gap-0.5">
        {title && <p className="rst:font-semibold">{title}</p>}
        {action ? (
          /* The message and the button share a row that wraps, so where the
             two don't fit side by side the button drops under the message
             rather than squeezing it. */
          /* The button is 28px and the message's line 20, so `-my-1` lets it
             take exactly one line: the message, the icon and the dismiss
             control stay on the first line whether the button sits beside
             the message or under it. */
          <div className="rst:flex rst:min-w-0 rst:flex-wrap rst:items-start rst:gap-x-3 rst:gap-y-2">
            <div className="rst:min-w-0 rst:break-words">{children}</div>
            <Button
              type="button"
              size="xs"
              variant="outline"
              colorScheme="neutral"
              onClick={action.onClick}
              /* 28px drawn, 44px to press: the hit area is 2.75rem tall,
                 centered, and 4px wider each side, inside the toast. Sized
                 rather than inset, because an inset counts from inside the
                 border. */
              className={cn(
                "rst:-my-1 rst:relative rst:before:absolute rst:before:-inset-x-1 rst:before:top-1/2 rst:before:h-11 rst:before:-translate-y-1/2 rst:before:content-['']",
                ON_TOAST,
              )}
            >
              {action.label}
            </Button>
          </div>
        ) : (
          <div className="rst:min-w-0 rst:break-words">{children}</div>
        )}
      </div>

      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={dismissLabel}
          className={cn(
            "rst:-mr-1 rst:ml-auto rst:shrink-0 rst:cursor-pointer rst:rounded-sm rst:opacity-70 rst:hover:opacity-100",
            "rst:focus-visible:outline-hidden rst:focus-visible:ring-2 rst:focus-visible:ring-ring rst:ring-offset-background rst:focus-visible:ring-offset-2",
          )}
        >
          <FontAwesomeIcon icon={faXmark} className="rst:pointer-events-none rst:h-3.5 rst:w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  ),
);

Toast.displayName = "Toast";

export { Toast };
