import { expect, waitFor } from "storybook/test";
import type { RealInput } from "./real-input";

/* Navbar's menu, taller than the screen or one that fits, and the steps for
   opening and scrolling it, for the checks in Navbar.scroll.checks and
   Navbar.touch.checks. The page they open it on is `NavbarScrollPage.tsx`.
   Test-only. */

const link = (label: string) => ({ label, path: `/${label.toLowerCase().replace(/ /g, "-")}` });
/** Enough for a menu taller than a 664px screen at 100% text. */
export const MANY = ["Schedule", "Standings", "My Leagues", "Results", "Rules", "Members", "Settings", "Help"].map(link);
export const ADMIN = ["Admin", "Reports", "Billing", "Audit log"].map(link);
/** A menu that fits a 568px screen at 100% text and a 720px one at 200%. */
export const ONE = [link("Schedule")];

let loggedOut = 0;
/** How many times Log Out has been pressed, in any story on the page. */
export const logOuts = () => loggedOut;
export const countLogOut = () => {
  loggedOut += 1;
};

/** The sizes these checks read, each at 100% and 200% text. */
export const SIZES = [
  [320, 568],
  [390, 664],
] as const;

export const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
export const q = <E extends Element = HTMLElement>(s: string, root: ParentNode = document) => {
  const el = root.querySelector<E>(s);
  if (!el) throw new Error(`no ${s}`);
  return el;
};
export const CARD = "[data-roster-mobile-panel]";
const cardOrNull = () => document.querySelector<HTMLElement>(CARD);
/** A control in the card by its words. */
export const control = (words: string) => {
  const found = [...q(CARD).querySelectorAll<HTMLElement>("a, button, [role=switch]")].find((el) => el.textContent?.trim() === words);
  if (!found) throw new Error(`no ${words} in the menu`);
  return found;
};
/** Marks an element so the real mouse or finger can find it by a plain selector. */
export const tag = (el: Element, name: string) => {
  el.setAttribute("data-check", name);
  return `[data-check="${name}"]`;
};

/** The screen at `width` by `height`, with text at `percent`. */
export async function at(real: RealInput, width: number, height: number, percent: number) {
  await real.page.viewport(width, height);
  await waitFor(() => expect([innerWidth, innerHeight]).toEqual([width, height]));
  document.documentElement.style.fontSize = percent === 100 ? "" : `${percent}%`;
  await frame();
  await frame();
}
export async function restore(real: RealInput) {
  document.documentElement.style.fontSize = "";
  document.documentElement.dir = "ltr";
  document.documentElement.classList.remove("dark");
  window.scrollTo(0, 0);
  await real.page.viewport(1280, 720);
}

/** The menu open, its entrance over. */
export async function open(): Promise<HTMLElement> {
  await waitFor(() => expect(cardOrNull()).toBeNull());
  q("[data-roster-hamburger] button").click();
  const card = await waitFor(() => {
    const c = cardOrNull();
    expect(c).toBeTruthy();
    const marks = ["data-closed", "data-enter", "data-transition"].filter((m) => c!.parentElement!.hasAttribute(m));
    expect([marks, c!.parentElement!.getAnimations({ subtree: true }).length]).toEqual([[], 0]);
    return c!;
  });
  await frame();
  await frame();
  return card;
}
export const shut = () => waitFor(() => expect(cardOrNull()).toBeNull());

/** Until the card's scroll has stopped: three reads in a row the same. */
export async function still(card: HTMLElement) {
  let same = 0;
  let last = card.scrollTop;
  for (let i = 0; i < 60 && same < 3; i++) {
    await sleep(40);
    same = card.scrollTop === last ? same + 1 : 0;
    last = card.scrollTop;
  }
}
export const end = (card: HTMLElement) => card.scrollHeight - card.clientHeight;

/** Whole on the screen and inside the card's box. */
export const whole = (el: Element, card: Element) => {
  const r = el.getBoundingClientRect();
  const b = card.getBoundingClientRect();
  return r.top >= b.top - 0.01 && r.bottom <= b.bottom + 0.01 && r.top >= -0.01 && r.bottom <= innerHeight + 0.01;
};
/** Where a wheel or a finger goes: the middle of the card's part on the
    screen. Through 5.28 the card's own middle could be past the screen's end. */
export const shown = (card: Element) => {
  const r = card.getBoundingClientRect();
  return { fy: ((Math.max(r.top, 0) + Math.min(r.bottom, innerHeight)) / 2 - r.top) / r.height };
};
