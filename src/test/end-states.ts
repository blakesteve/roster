/**
 * Waits for an end state, for the checks in a real browser: an overlay that
 * has finished entering, one that has left the page.
 *
 * Headless UI moves on frames. It starts a transition two frames after it
 * decides to and ends it a frame after the browser says it ended, and the
 * transition's own length is drawn frame by frame. A runner that holds frames
 * (Linux's headless WebKit on a busy machine) stretches all of that, so a wait
 * bounded at `waitFor`'s one second fails a check whose page is only slow.
 *
 * These wait for as long as a transition is running toward the end state, and
 * give up only after the page has drawn `IDLE_FRAMES` frames in a row with
 * none running: counted in frames, not milliseconds, so a slow runner gives
 * them more time and a stuck page still fails. A page that draws no frames at
 * all is left to the test's own timeout.
 */

const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/* Frames in a row with no transition running before a wait gives up. Headless
   UI's own steps between transitions take four at most. */
const IDLE_FRAMES = 30;

/** Whether a CSS transition is running on any of `elements`, each its own and not its children's. */
const transitionRuns = (elements: Iterable<Element>) =>
  [...elements].some((el) => el.getAnimations().some((a) => a instanceof CSSTransition && a.playState === "running"));

/**
 * Until `done()`, for as long as `onItsWay()` says a transition is taking the
 * page there. Throws once IDLE_FRAMES frames in a row have neither.
 */
async function until(done: () => boolean, onItsWay: () => boolean, what: string) {
  for (let idle = 0; !done(); idle = onItsWay() ? 0 : idle + 1) {
    if (idle > IDLE_FRAMES) throw new Error(`${what}, with no transition running for ${IDLE_FRAMES} frames`);
    await frame();
  }
}

/**
 * Until no element matches `selector`: marks a transition carries while it
 * runs, such as `#headlessui-portal-root [data-enter]` for a dialog's
 * entrance. Waits while a transition runs on one of them.
 */
export function transitionsEnd(selector: string, what: string) {
  return until(
    () => !document.querySelector(selector),
    () => transitionRuns(document.querySelectorAll(selector)),
    `${what} hasn't finished`,
  );
}

/**
 * Until the element `find` returns has left the page, as an overlay does once
 * its leave has run. Waits while a transition runs on the part of it that's
 * moving: Headless UI's `data-transition`, on the element, around it or
 * inside it. Not `data-leave` alone: a close that cuts into the entrance runs
 * the entrance back, marked `data-enter` and `data-closed`.
 */
export function left(find: () => Element | null, what: string) {
  const leaving = (el: Element) => [el.closest("[data-transition]"), ...el.querySelectorAll("[data-transition]")].filter((e) => e !== null);
  return until(
    () => !find(),
    () => {
      const el = find();
      return el !== null && transitionRuns(leaving(el));
    },
    `${what} is still on the page`,
  );
}
