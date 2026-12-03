/* For checks of how an overlay leaves: Dialog's, Sheet's, and Navbar's menu panel's. */

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/**
 * Stalls Headless UI's transition on `el`, as if it had never ended: it hands
 * Headless UI one transition whose end never comes, so Headless UI waits on it
 * forever. Applied once `el` is open, the leave never ends and `afterLeave`
 * never comes: the end state a close cut into the entrance can leave behind,
 * made certain. Applied as `el` mounts, the entrance never ends, so a close
 * takes Headless UI's turned-around path.
 *
 * Anything that asks `el` with no options gets the stall, as Headless UI does:
 * so do `transitionRunsOn` below and the waits in `end-states.ts`, which see
 * nothing running. Asked with `{ subtree: true }`, `el` or an ancestor answers
 * with the element's real transitions, which run and finish as usual; Roster's
 * own watch on a closed overlay asks that way. A check that wants `el`'s own
 * real transitions reads them from `document.getAnimations()`.
 */
export function stallLeave(el: HTMLElement) {
  const never = Object.create(CSSTransition.prototype) as CSSTransition;
  Object.defineProperties(never, {
    finished: { value: new Promise(() => {}) },
    playState: { value: "paused" },
  });
  const own = el.getAnimations.bind(el);
  el.getAnimations = (options?: GetAnimationsOptions) => (options?.subtree ? own(options) : [never]);
}

/**
 * Whether a CSS transition runs on the element `find` returns, in any frame
 * from now until the element leaves the page or `ms` pass. A check made in a
 * single frame can land before a transition starts: Headless UI starts a
 * leave two frames after it decides to.
 */
export async function transitionRunsOn(find: () => Element | null, ms = 300): Promise<boolean> {
  const end = performance.now() + ms;
  while (performance.now() < end) {
    const el = find();
    if (!el) return false;
    if (el.getAnimations().some((a) => "transitionProperty" in a && a.playState === "running")) return true;
    await frame();
  }
  return false;
}
