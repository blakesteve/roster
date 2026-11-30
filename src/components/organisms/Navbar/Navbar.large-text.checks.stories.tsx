import type { CSSProperties } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import { Navbar, type NavbarProps } from "./Navbar";
import { ThemeToggle } from "../../atoms/ThemeToggle/ThemeToggle";
import { realInputOrSkip, type RealInput } from "../../../test/real-input";

/**
 * Navbar between a phone and a desktop when the page's own text is larger,
 * measured as rendered in Chromium and WebKit.
 *
 * - **The links give way to the menu where the brand does:** below 48 of the
 *   root's rem, so 1,152px at 150% text and 1,536px at 200%. There the links
 *   row is hidden, the menu button is on the screen, the page doesn't scroll
 *   sideways, and the menu opens over the page with every link and every row
 *   of the user's menu, its logo at or above its floor. Through 5.26 the row
 *   stayed until 768px and ran 315px past a 768px screen at 200%, with the
 *   menu button and its panel hidden. Each of the four is read on its own: the
 *   panel is opened by script where its button isn't shown.
 * - **Either side of the band** the row shows and the menu button doesn't: at
 *   100% text from 768px, and from 48 root rem up.
 * - **A logo keeps its floor** in a bar squeezed past it: a square one its own
 *   size, one given only a height 2rem, and the brand link holds the floor, so
 *   the menu button after it doesn't land on it. Through 5.26 those two went to
 *   4px there, and a logo given a width kept its floor but was drawn under the
 *   menu button; at 768px and 200% text, the row took a square logo to 0px.
 * - **Without style queries** the bar switches at 768px, as `md` does.
 *
 * Checks, not documentation: hidden from the sidebar and the docs page.
 */
const meta = {
  title: "Organisms/Navbar/Large text checks",
  tags: ["!dev", "!autodocs", "real-input"],
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const STILL = "*,*::before,*::after{transition:none!important;animation:none!important}";
const SQUARE = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='20' fill='%230a4f7a'/%3E%3C/svg%3E";
const LOCKUP = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='241' height='32' viewBox='0 0 241 32'%3E%3Crect width='241' height='32' fill='%230a4f7a'/%3E%3C/svg%3E";
const LINKS = ["Charts", "Tide tables", "Harbor notes", "Gallery", "Share a sighting"];
const USER_ROWS = ["Under the pier", "Settings"];

/* A square 2rem logo, a short name, five links, the avatar's menu and a theme
   toggle: a full row, which fits at 768px at 100% text. */
const FULL: NavbarProps = {
  logoSrc: SQUARE,
  brandName: "Tidewater",
  items: LINKS.map((label) => ({ label, path: `/${label.toLowerCase().replace(/\W+/g, "-")}` })),
  user: { initials: "TW" },
  userMenuItems: USER_ROWS.map((label) => ({ label, path: `/${label.toLowerCase().replace(/\W+/g, "-")}` })),
  onLogout: () => {},
  navActions: <ThemeToggle size="sm" storageKey="roster-large-text-checks" />,
};

const r2 = (n: number) => Math.round(n * 100) / 100;
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const q = <T extends HTMLElement = HTMLElement>(root: ParentNode, s: string) => root.querySelector<T>(s)!;
const shown = (el: HTMLElement | null) => !!el && el.offsetWidth > 0 && el.offsetHeight > 0;
const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize);

async function at(real: RealInput, width: number, percent: number) {
  await real.page.viewport(width, 900);
  await waitFor(() => expect(window.innerWidth).toBe(width));
  document.documentElement.style.fontSize = percent === 100 ? "" : `${percent}%`;
  await frame();
  await frame();
}
async function restore(real: RealInput) {
  document.documentElement.style.fontSize = "";
  await real.page.viewport(1280, 720);
}

const row = (nav: HTMLElement) => q(nav, "a[href='/charts']").closest<HTMLElement>("nav > div > div")!;
const burger = (nav: HTMLElement) => q<HTMLButtonElement>(nav, "[data-roster-hamburger] button");
const card = (nav: HTMLElement) => nav.querySelector<HTMLElement>("[data-roster-mobile-panel]");

/* The menu opened by script, so its panel is read whether or not its button
   shows; what it holds, and where; then shut by its own close button. A panel
   that never stays open reads as hidden. */
async function menuOf(nav: HTMLElement) {
  burger(nav).click();
  let c: HTMLElement;
  try {
    c = await waitFor(() => {
      const found = card(nav);
      expect(found).not.toBeNull();
      expect(found!.parentElement!.hasAttribute("data-closed")).toBe(false);
      return found!;
    });
  } catch {
    return { shown: false, over: false, rows: 0 };
  }
  await frame();
  const width = window.innerWidth;
  const box = c.getBoundingClientRect();
  const rows = [...LINKS, ...USER_ROWS].filter((label) => {
    const a = [...c.querySelectorAll<HTMLElement>("a")].find((e) => e.textContent?.trim() === label);
    if (!a || !shown(a)) return false;
    const b = a.getBoundingClientRect();
    return b.left >= -0.5 && b.right <= width + 0.5;
  });
  const read = { shown: shown(c), over: box.left >= -0.5 && box.right <= width + 0.5, rows: rows.length };
  [...c.querySelectorAll<HTMLElement>("button")].find((b) => b.textContent === "Close menu")?.click();
  await waitFor(() => expect(card(nav)).toBeNull());
  return read;
}

/* ── In the band, and either side of it ───────────────────────────────── */

/* At 200% text the band is 768 to 1,535px; at 150%, 768 to 1,151px. */
const BAND: [number, number][] = [
  [768, 200],
  [1024, 200],
  [1280, 200],
  [1535, 200],
  [768, 150],
  [1151, 150],
];
const OUTSIDE: [number, number][] = [
  [1536, 200],
  [1600, 200],
  [1152, 150],
  [768, 100],
  [1280, 100],
];

export const TheMenuTakesOverInTheBand: Story = {
  render: () => (
    <div>
      <style>{STILL}</style>
      <div style={{ position: "relative" }}>
        <Navbar {...FULL} position="static" />
      </div>
    </div>
  ),
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    const nav = q(document, "nav");
    const wrong: string[] = [];
    const reads: string[] = [];
    try {
      for (const [width, percent] of BAND) {
        await at(real, width, percent);
        const where = `${width}, ${percent}%`;
        const b = burger(nav).getBoundingClientRect();
        const logo = q(nav, "img").getBoundingClientRect().width;
        const scroll = document.documentElement.scrollWidth - window.innerWidth;
        const menu = await menuOf(nav);
        reads.push(`${where}: row ${shown(row(nav)) ? "shown" : "hidden"}, button ${shown(burger(nav)) ? r2(b.right) : "hidden"}, sideways ${scroll}, logo ${r2(logo)}, menu ${menu.shown ? `${menu.rows} rows` : "hidden"}`);
        if (shown(row(nav))) wrong.push(`${where}: the links row shows`);
        if (!shown(burger(nav)) || b.left < -0.5 || b.right > width + 0.5) wrong.push(`${where}: the menu button isn't on the screen`);
        if (!menu.shown || !menu.over || menu.rows !== LINKS.length + USER_ROWS.length) wrong.push(`${where}: the menu ${menu.shown ? `holds ${menu.rows} rows${menu.over ? "" : ", past the page"}` : "is hidden"}`);
        if (scroll > 0) wrong.push(`${where}: the page scrolls ${scroll}px sideways`);
        if (logo < 2 * rem() - 0.05) wrong.push(`${where}: the logo is ${r2(logo)}px`);
      }
      for (const [width, percent] of OUTSIDE) {
        await at(real, width, percent);
        const where = `${width}, ${percent}%`;
        reads.push(`${where}: row ${shown(row(nav)) ? "shown" : "hidden"}, button ${shown(burger(nav)) ? "shown" : "hidden"}`);
        if (!shown(row(nav)) || shown(burger(nav))) wrong.push(`${where}: the menu shows outside the band`);
        if (document.documentElement.scrollWidth > window.innerWidth) wrong.push(`${where}: the page scrolls sideways`);
      }
    } finally {
      await restore(real);
    }
    console.info(`NAVBAR LARGE TEXT ${JSON.stringify(reads)}`);
    await expect(wrong).toEqual([]);
  },
};

/* ── The logo's floor ─────────────────────────────────────────────────── */

const FLOORS: Record<string, Pick<NavbarProps, "logoSrc" | "logoSize" | "logoWidth" | "logoHeight">> = {
  square: { logoSrc: SQUARE },
  "a height alone": { logoSrc: LOCKUP, logoHeight: 32 },
  "a width": { logoSrc: LOCKUP, logoWidth: 241, logoHeight: 32 },
};

/* At 320px and 100% text a bar 72px wide has 40px inside its margins, and the
   menu button takes nearly all of it: only a floor keeps a logo. */
export const ALogoKeepsItsFloorInASqueezedBar: Story = {
  render: () => (
    <div>
      <style>{STILL}</style>
      {Object.entries(FLOORS).map(([id, logo]) => (
        <div key={id} data-floor={id} style={{ width: 72, position: "relative" }}>
          <Navbar {...logo} brandName="Tidewater" items={FULL.items} position="static" />
        </div>
      ))}
    </div>
  ),
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    const reads: string[] = [];
    try {
      await at(real, 320, 100);
      for (const id of Object.keys(FLOORS)) {
        const nav = q(document, `[data-floor="${id}"] nav`);
        const logo = q(nav, "img").getBoundingClientRect();
        const link = q(nav, "a").getBoundingClientRect();
        const b = burger(nav).getBoundingClientRect();
        const holds = link.right >= logo.right - 0.5 && b.left >= logo.right - 0.5;
        reads.push(`${id}: ${r2(logo.width)}px, ${holds ? "held" : "overlapped"}`);
      }
    } finally {
      await restore(real);
    }
    console.info(`NAVBAR FLOORS ${JSON.stringify(reads)}`);
    await expect(reads).toEqual(["square: 32px, held", "a height alone: 32px, held", "a width: 32px, held"]);
  },
};

/* ── Without style queries ────────────────────────────────────────────── */

/* The property that answers the style query held at 0, as in a browser
   without style queries: the bar is the 768px one, as `md` draws it. */
export const WithoutStyleQueriesTheBarSwitchesAt768: Story = {
  render: () => (
    <div>
      <style>{STILL}</style>
      <div style={{ position: "relative" }}>
        <Navbar {...FULL} position="static" style={{ "--rst-nav-tight": "0px" } as CSSProperties} />
      </div>
    </div>
  ),
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    const nav = q(document, "nav");
    const reads: string[] = [];
    try {
      for (const [width, percent] of [[767, 200], [768, 200], [1024, 200], [767, 100], [768, 100]] as const) {
        await at(real, width, percent);
        reads.push(`${width}, ${percent}%: ${shown(row(nav)) ? "row" : "menu"}`);
      }
    } finally {
      await restore(real);
    }
    console.info(`NAVBAR WITHOUT STYLE QUERIES ${JSON.stringify(reads)}`);
    await expect(reads).toEqual(["767, 200%: menu", "768, 200%: row", "1024, 200%: row", "767, 100%: menu", "768, 100%: row"]);
  },
};
