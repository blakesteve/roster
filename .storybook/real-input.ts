/**
 * Real input for the story tests: a wheel and a mouse drag that the browser
 * treats as the user's own.
 *
 * Testing Library's events are synthetic, and a synthetic wheel or pointer
 * event never scrolls anything: the browser runs no default action for an
 * event a script made. So "a vertical wheel scrolls the page, not the row"
 * and "the click that ends a drag lands where a real one would" can't be
 * tested with them. These run in the test runner's Node process and drive
 * Playwright's mouse, whose events are trusted.
 *
 * Registered as Vitest browser commands in vite.config.ts, and handed to the
 * stories by .storybook/vitest.setup.ts. Storybook's own UI has neither, so a
 * story checks for them and skips the trusted steps there.
 */
import type { BrowserCommand } from "vitest/node";

type Point = { x: number; y: number };

async function centerOf(
  context: Parameters<BrowserCommand>[0],
  selector: string,
  at: { fx?: number; fy?: number } = {},
): Promise<Point> {
  const frame = await context.frame();
  const element = await frame.waitForSelector(selector, { state: "attached" });
  await element.scrollIntoViewIfNeeded();
  /* A viewport change resizes the test frame over a few frames, and a box read
     during it puts the pointer somewhere else. Wait for two reads that agree. */
  let box = await element.boundingBox();
  for (let i = 0; i < 20; i++) {
    await context.page.waitForTimeout(50);
    const again = await element.boundingBox();
    if (box && again && box.x === again.x && box.y === again.y && box.width === again.width) break;
    box = again;
  }
  if (!box) throw new Error(`real-input: ${selector} has no box`);
  return { x: box.x + box.width * (at.fx ?? 0.5), y: box.y + box.height * (at.fy ?? 0.5) };
}

/* Fails loudly when the pointer is not over the target, rather than letting a
   wheel or a press land on the page and a test pass for the wrong reason, and
   says what is under the pointer instead. */
async function assertOver(context: Parameters<BrowserCommand>[0], selector: string, at: Point) {
  const frame = await context.frame();
  try {
    /* A string, so this Node-side file needs no DOM types: it runs in the page. */
    await frame.waitForFunction(`!!document.querySelector(${JSON.stringify(selector)})?.matches(":hover")`, undefined, {
      timeout: 1000,
    });
  } catch {
    /* The pointer's point is the top page's; the story's frame may sit
       anywhere in it, scaled. */
    const box = await frame
      .frameElement()
      .then((el) => el.boundingBox())
      .catch(() => null);
    const under = await frame
      .evaluate(
        `(() => {
          const scale = ${box ? box.width : 0} ? innerWidth / ${box ? box.width : 1} : 1;
          const x = (${at.x} - ${box ? box.x : 0}) * scale;
          const y = (${at.y} - ${box ? box.y : 0}) * scale;
          const name = (el) => el ? el.tagName.toLowerCase() + [...el.attributes].filter((a) => a.name.startsWith("data-") || a.name === "role").map((a) => "[" + a.name + (a.value ? '="' + a.value + '"' : "") + "]").join("") : "nothing";
          return "under it: " + name(document.elementFromPoint(x, y)) + "; hovered: " + name([...document.querySelectorAll(":hover")].pop());
        })()`,
      )
      .catch(() => "the page didn't answer");
    throw new Error(`real-input: the pointer is not over ${selector} (${under})`);
  }
}

/** Wheel over `selector`, at a fraction of its box: the middle by default. */
export const realWheel: BrowserCommand<[selector: string, deltaX: number, deltaY: number, at?: { fx?: number; fy?: number }]> = async (
  context,
  selector,
  deltaX,
  deltaY,
  at = {},
) => {
  const { x, y } = await centerOf(context, selector, at);
  await context.page.mouse.move(x, y);
  await assertOver(context, selector, { x, y });
  await context.page.mouse.wheel(deltaX, deltaY);
  /* A wheel scrolls asynchronously; give it a few frames to land. */
  await context.page.waitForTimeout(250);
};

/**
 * Press on `selector` (at a fraction of its box, the middle by default), move
 * by `dx` in `steps`, and release. `holdMs` waits before the release, so a
 * slow drag reads as slow.
 */
export const realDrag: BrowserCommand<
  [selector: string, dx: number, options?: { steps?: number; holdMs?: number; fx?: number; fy?: number }]
> = async (context, selector, dx, options = {}) => {
  const start = await centerOf(context, selector, options);
  const mouse = context.page.mouse;
  await mouse.move(start.x, start.y);
  await assertOver(context, selector, start);
  await mouse.down();
  await mouse.move(start.x + dx, start.y, { steps: options.steps ?? 12 });
  if (options.holdMs) await context.page.waitForTimeout(options.holdMs);
  await mouse.up();
};

/**
 * A plain click on `selector`, at a fraction of its box (the middle by
 * default). `count: 2` is a double click, its two presses back to back.
 * `blind` presses where `selector` is drawn without first checking the pointer
 * is over it, for a check that something drawn there takes no press: an
 * `inert` element never matches `:hover`.
 */
export const realClick: BrowserCommand<
  [selector: string, at?: { fx?: number; fy?: number; count?: number; blind?: boolean }]
> = async (context, selector, at = {}) => {
  const { x, y } = await centerOf(context, selector, at);
  await context.page.mouse.move(x, y);
  if (!at.blind) await assertOver(context, selector, { x, y });
  await context.page.mouse.click(x, y, { clickCount: at.count ?? 1 });
};

/**
 * Moves the real mouse onto `selector` in `steps` moves, and leaves it there:
 * hover, as a person rests the pointer on something, without pressing.
 */
export const realHover: BrowserCommand<[selector: string, at?: { fx?: number; fy?: number; steps?: number }]> = async (
  context,
  selector,
  at = {},
) => {
  const { x, y } = await centerOf(context, selector, at);
  await context.page.mouse.move(x, y, { steps: at.steps ?? 4 });
  await assertOver(context, selector, { x, y });
};

/** A file for the commands below: its bytes as base64, or `size` zero bytes. */
export type RealFile = { name: string; mimeType: string; base64?: string; size?: number };
const buffers = (files: RealFile[]) =>
  files.map((f) => ({
    name: f.name,
    mimeType: f.mimeType,
    buffer: f.base64 ? Buffer.from(f.base64, "base64") : Buffer.alloc(f.size ?? 0),
  }));

/**
 * Picks `files` in the file input at `selector`, as the person would through
 * the system's file chooser: Playwright hands them to the browser, which fires
 * the input's own `input` and `change`. A script can't do that; it can only
 * pretend with a DataTransfer.
 */
export const realSetFiles: BrowserCommand<[selector: string, files: RealFile[]]> = async (context, selector, files) => {
  const frame = await context.frame();
  await frame.setInputFiles(selector, buffers(files));
};

/**
 * Drags `files` onto `selector` and drops them: dragenter, dragover and drop,
 * carrying a DataTransfer that holds real File objects. No automation can
 * drag a file in from the operating system, so these events are dispatched
 * rather than trusted; what they test is the page's handling of a drop.
 */
export const realDropFiles: BrowserCommand<[selector: string, files: RealFile[]]> = async (context, selector, files) => {
  const frame = await context.frame();
  const payload = files.map((f) => ({ name: f.name, type: f.mimeType, base64: f.base64 ?? "", size: f.size ?? 0 }));
  /* A string, so this Node-side file needs no DOM types: it runs in the page. */
  const dataTransfer = await frame.evaluateHandle(`(() => {
    const dt = new DataTransfer();
    for (const f of ${JSON.stringify(payload)}) {
      const bytes = f.base64 ? Uint8Array.from(atob(f.base64), (c) => c.charCodeAt(0)) : new Uint8Array(f.size);
      dt.items.add(new File([bytes], f.name, { type: f.type }));
    }
    return dt;
  })()`);
  for (const type of ["dragenter", "dragover", "drop"]) await frame.dispatchEvent(selector, type, { dataTransfer });
};

/** Emulates media features for the page, such as forced colors; `null` clears one. */
export const realEmulateMedia: BrowserCommand<[features: { forcedColors?: "active" | "none" | null }]> = async (context, features) => {
  await context.page.emulateMedia(features);
};

/**
 * Presses keys on the real keyboard, one after another with no pause between,
 * to the focused element: trusted events, as fast as the browser takes them.
 */
export const realPress: BrowserCommand<[keys: string[]]> = async (context, keys) => {
  for (const key of keys) await context.page.keyboard.press(key);
};

/**
 * A real finger: touches `selector` at a fraction of its box, moves `dx` and
 * `dy` page pixels in `steps`, and lifts. Chromium only, through its DevTools
 * protocol, which feeds the touch to the same input pipeline a touchscreen
 * does, so the browser decides on scrolling and captures the pointer as it
 * would for a person. Returns false, touching nothing, where the browser has
 * no such protocol (WebKit), so a check can say what it skipped.
 */
export const realTouchSwipe: BrowserCommand<
  [selector: string, dx: number, dy: number, options?: { fx?: number; fy?: number; steps?: number }]
> = async (context, selector, dx, dy, options = {}) => {
  let session;
  try {
    session = await context.page.context().newCDPSession(context.page);
  } catch {
    return false;
  }
  const start = await centerOf(context, selector, options);
  const steps = options.steps ?? 15;
  const at = (i: number) => [{ x: start.x + (dx * i) / steps, y: start.y + (dy * i) / steps, id: 1 }];
  try {
    await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0) });
    for (let i = 1; i <= steps; i++) {
      await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(i) });
      await context.page.waitForTimeout(16);
    }
    await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  } finally {
    await session.detach();
  }
  return true;
};

/**
 * The browser's own text size, as a person sets it in Chromium's settings:
 * `percent` of the default 16px (and 13px monospace), through its DevTools
 * protocol. Not a bigger `html { font-size }`: this one moves `rem` and the
 * `em` in media queries alike, as the setting does. Returns false, changing
 * nothing, where the browser has no such protocol (WebKit), so a check can
 * say what it skipped. 100 puts the default back. The size holds only until
 * the page next navigates, since the session that set it detaches: a check
 * that navigates after setting it reads 100% again.
 */
export const realTextSize: BrowserCommand<[percent: number]> = async (context, percent) => {
  let session;
  try {
    session = await context.page.context().newCDPSession(context.page);
  } catch {
    return false;
  }
  try {
    const k = percent / 100;
    await session.send("Page.setFontSizes", { fontSizes: { standard: Math.round(16 * k), fixed: Math.round(13 * k) } });
  } finally {
    await session.detach();
  }
  return true;
};

/**
 * A finger's tap on the middle of `selector`. Needs a browser with a touch
 * screen: the `storybook-touch` project's.
 */
export const realTap: BrowserCommand<[selector: string]> = async (context, selector) => {
  const { x, y } = await centerOf(context, selector);
  await context.page.touchscreen.tap(x, y);
};

/**
 * The role and accessible name of `selector`, as Playwright's accessibility
 * snapshot computes them in the page (its own implementation of the
 * accessible-name rules, run in whichever engine the page is). Chromium's own
 * tree is `axStates` (./ax-tree.ts); this is what reaches WebKit too.
 */
export const realAriaName: BrowserCommand<[selector: string]> = async (context, selector) => {
  const frame = await context.frame();
  const first = (await frame.locator(selector).ariaSnapshot()).split("\n")[0];
  const match = /^- ([\w-]+)(?: "((?:[^"\\]|\\.)*)")?/.exec(first);
  if (!match) throw new Error(`real-input: no role for ${selector} in ${first}`);
  return { role: match[1], name: (match[2] ?? "").replace(/\\(.)/g, "$1") };
};

export const realInputCommands = { realWheel, realDrag, realClick, realHover, realSetFiles, realDropFiles, realEmulateMedia, realPress, realTouchSwipe, realTextSize, realTap, realAriaName };

declare module "vitest/browser" {
  interface BrowserCommands {
    realWheel: (selector: string, deltaX: number, deltaY: number, at?: { fx?: number; fy?: number }) => Promise<void>;
    realDrag: (
      selector: string,
      dx: number,
      options?: { steps?: number; holdMs?: number; fx?: number; fy?: number },
    ) => Promise<void>;
    realClick: (selector: string, at?: { fx?: number; fy?: number; count?: number; blind?: boolean }) => Promise<void>;
    realHover: (selector: string, at?: { fx?: number; fy?: number; steps?: number }) => Promise<void>;
    realSetFiles: (selector: string, files: RealFile[]) => Promise<void>;
    realDropFiles: (selector: string, files: RealFile[]) => Promise<void>;
    realEmulateMedia: (features: { forcedColors?: "active" | "none" | null }) => Promise<void>;
    realPress: (keys: string[]) => Promise<void>;
    realTap: (selector: string) => Promise<void>;
    realTouchSwipe: (selector: string, dx: number, dy: number, options?: { fx?: number; fy?: number; steps?: number }) => Promise<boolean>;
    realAriaName: (selector: string) => Promise<{ role: string; name: string }>;
    realTextSize: (percent: number) => Promise<boolean>;
  }
}
