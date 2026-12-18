/**
 * The trusted input the story test runner hands over (see
 * .storybook/real-input.ts), or `undefined` in Storybook's own UI, where a
 * story skips the steps that need it.
 */
/** A file for realSetFiles and realDropFiles: its bytes as base64, or `size` zero bytes. */
export type RealFile = { name: string; mimeType: string; base64?: string; size?: number };

export interface RealInput {
  commands: {
    realWheel: (selector: string, deltaX: number, deltaY: number, at?: { fx?: number; fy?: number }) => Promise<void>;
    realDrag: (
      selector: string,
      dx: number,
      options?: { steps?: number; holdMs?: number; fx?: number; fy?: number },
    ) => Promise<void>;
    /** `count: 2` double-clicks; `blind` skips the check that the pointer is over it (.storybook/real-input.ts). */
    realClick: (selector: string, at?: { fx?: number; fy?: number; count?: number; blind?: boolean }) => Promise<void>;
    /** Rests the real mouse on an element, without pressing (.storybook/real-input.ts). */
    realHover: (selector: string, at?: { fx?: number; fy?: number; steps?: number }) => Promise<void>;
    /** Picks files in a file input through the browser's own chooser path (.storybook/real-input.ts). */
    realSetFiles: (selector: string, files: RealFile[]) => Promise<void>;
    /** Drops files on an element: dispatched drag events carrying real Files. */
    realDropFiles: (selector: string, files: RealFile[]) => Promise<void>;
    /** Emulates media features for the page, such as forced colors; `null` clears one. */
    realEmulateMedia: (features: { forcedColors?: "active" | "none" | null }) => Promise<void>;
    /** Presses keys on the real keyboard, one after another, to the focused element. */
    realPress: (keys: string[]) => Promise<void>;
    /** A finger's tap, in the project with a touch screen (.storybook/real-input.ts). */
    realTap: (selector: string) => Promise<void>;
    /** A real finger's swipe, through Chromium's DevTools protocol; false where there's none (WebKit). */
    realTouchSwipe: (selector: string, dx: number, dy: number, options?: { fx?: number; fy?: number; steps?: number }) => Promise<boolean>;
    /** The browser's own text size, a percent of 16px, through Chromium's DevTools protocol; false where there's none (WebKit). */
    realTextSize: (percent: number) => Promise<boolean>;
    /** An element's role and accessible name as Playwright computes them in the page, in either engine (.storybook/real-input.ts). */
    realAriaName: (selector: string) => Promise<{ role: string; name: string }>;
    /** The accessibility tree's role, name, description and states for each element (.storybook/ax-tree.ts). */
    axStates: (selectors: string[]) => Promise<
      {
        role: string;
        name: string;
        description: string;
        invalid: string | null;
        ignored: boolean;
        disabled: boolean;
        busy: boolean;
        checked: string | null;
        expanded: boolean | null;
        hasPopup: string | null;
        value: string | null;
        valueText: string | null;
        selected: boolean | null;
        required: boolean;
      }[]
    >;
  };
  page: { viewport: (width: number, height: number) => Promise<void> };
  userEvent: { keyboard: (text: string) => Promise<void>; tab: (options?: { shift?: boolean }) => Promise<void> };
}

export function realInput(): RealInput | undefined {
  return (globalThis as { __rosterRealInput?: RealInput }).__rosterRealInput;
}

/**
 * For a story whose point is real input: the input, or `undefined` in
 * Storybook's UI. Under the test runner (a browser driven by automation) it
 * throws instead, so a setup that stopped handing input over fails loudly
 * rather than letting the story pass without running its steps.
 */
export function realInputOrSkip(): RealInput | undefined {
  const input = realInput();
  if (!input && typeof navigator !== "undefined" && navigator.webdriver) {
    throw new Error("real input is missing: .storybook/vitest.setup.ts did not hand it over");
  }
  return input;
}
