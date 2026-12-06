import { type CSSProperties } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import { Button, type ButtonProps } from "./Button";
import { realInputOrSkip, type RealInput } from "../../../test/real-input";

/**
 * `Button` with `href` against `Button` without it, in Chromium and WebKit
 * with a real mouse and keys (the `storybook-real-input` project).
 *
 * - **A link is its button's box and look:** every variant, size and color
 *   scheme with icons at both ends, and each variant as a tile with and
 *   without an icon, wrapped in a row and in a column (where WebKit holds a
 *   fixed height to one line), cut on one line, on a dark surface,
 *   unavailable, and with an app's own class: 448 pairs, light and dark, at
 *   rest and with Roster's ring. Each is drawn as a `<button>` and as a
 *   link, in a panel of each that share one place on the page. At rest,
 *   every element's box to 0.01px and every computed property of every
 *   element but the root's `appearance` (Tailwind's preflight gives a
 *   `<button>` `appearance: button`, which draws nothing under a look's own
 *   background and border); ringed, the roots' (see `parity`). The panels'
 *   pixels, exactly, in both. One place, because
 *   Chromium draws a rounded edge a few levels apart at another x, a
 *   `<button>` against a `<button>` too.
 * - **Hovered by the real mouse and focused by the real keyboard,** one pair
 *   a variant and a scheme: every computed property, and where the browser
 *   draws its own outline, the pixels. Hovered in Chromium only: see
 *   `HOVER_READS`. Focused in forced colors too, where only the outline's
 *   place is read, since the system draws a link and a button in its own
 *   colors for each. A link's focus outline is where its button's is:
 *   Chromium's own stylesheet moves a link's out 1px, and `Button` puts it
 *   back.
 * - **Enter and a click follow a link; Space doesn't,** as a browser has it.
 * - **Unavailable, it goes nowhere:** the keyboard reaches it, it's a link
 *   that says it can't be used, and a click, Enter and Space do nothing.
 *
 * `Button.href.test.tsx` holds a link's classes and row to its button's,
 * character for character, but the outline's.
 *
 * Checks, not documentation: hidden from the sidebar and the docs page.
 */
const meta = {
  title: "Atoms/Button/Link checks",
  tags: ["!dev", "!autodocs", "real-input"],
  parameters: { layout: "fullscreen" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const chromium = () => /Chrome/.test(navigator.userAgent);
const engine = () => (chromium() ? "chromium" : "webkit");
const TAB = () => (chromium() ? "Tab" : "Alt+Tab");
const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
const STILL = "*,*::before,*::after{transition:none!important;animation-play-state:paused!important}";

const Icon = () => (
  <svg viewBox="0 0 16 16" width={16} height={16} aria-hidden="true" style={{ display: "block" }}>
    <rect width="16" height="16" fill="currentColor" />
  </svg>
);

const VARIANTS = ["solid", "soft", "outline", "ghost", "link", "tint", "tint-subtle", "plain"] as const;
const SIZES = ["xs", "sm", "default", "lg", "icon", "compact"] as const;
const SCHEMES = ["primary", "orange", "teal", "purple", "amber", "success", "error", "neutral"] as const;

/* A case: Button's props, its label, and the cell it's drawn in. */
type Case = { key: string; props: ButtonProps; label: React.ReactNode; cell: CSSProperties };
const INLINE: CSSProperties = { display: "flex", alignItems: "flex-start", width: 144, height: 52 };
const TILE: CSSProperties = { display: "grid", width: 96, height: 96 };
const both = { startIcon: <Icon />, endIcon: <Icon /> };

const LOOKS: Case[] = VARIANTS.flatMap((variant) =>
  SIZES.flatMap((size) =>
    SCHEMES.map((colorScheme) => ({
      key: `${variant} ${size} ${colorScheme}`,
      props: { variant, size, colorScheme, ...(size === "icon" ? {} : both) },
      label: size === "icon" ? <Icon /> : "Save",
      cell: INLINE,
    })),
  ),
);
const OPTIONS: Case[] = VARIANTS.flatMap((variant): Case[] => [
  { key: `${variant} tile`, props: { variant, layout: "tile", startIcon: <Icon /> }, label: "Save it", cell: TILE },
  { key: `${variant} tile, no icon`, props: { variant, layout: "tile" }, label: "Save it", cell: TILE },
  { key: `${variant} wrapped`, props: { variant, ...both }, label: "Save every change", cell: { ...INLINE, width: 110, height: 96 } },
  { key: `${variant} wrapped, in a column`, props: { variant, ...both }, label: "Save every change", cell: { ...INLINE, flexDirection: "column", width: 110, height: 96 } },
  { key: `${variant} single line`, props: { variant, singleLine: true, ...both }, label: "Save every change", cell: { ...INLINE, width: 110 } },
  { key: `${variant} dark surface`, props: { variant, surface: "dark", ...both }, label: "Save", cell: INLINE },
  { key: `${variant} unavailable`, props: { variant, unavailable: true, ...both }, label: "Save", cell: INLINE },
  { key: `${variant} own class`, props: { variant, className: "rst:px-6 rst:rounded-full" }, label: "Save", cell: INLINE },
]);

/* Sheets eight cases wide that fit the runner's window, so a shot is never
   scaled: ten rows of the looks, six of the options, which are taller. A
   story a group, theme and state, each well inside a story's time. */
const chunk = (cases: Case[], n: number) => Array.from({ length: Math.ceil(cases.length / n) }, (_, i) => cases.slice(i * n, (i + 1) * n));
const CLASSIC = chunk(LOOKS.filter((c) => ["solid", "soft", "outline", "ghost", "link"].includes(c.props.variant!)), 80);
const QUIET = chunk(LOOKS.filter((c) => ["tint", "tint-subtle", "plain"].includes(c.props.variant!)), 80);
const OPTION_SHEETS = chunk(OPTIONS, 48);

function Panel({ cases, links }: { cases: Case[]; links: boolean }) {
  return (
    <div data-panel={links ? "link" : "button"} style={{ gridArea: "1 / 1", display: "flex", flexWrap: "wrap", alignContent: "flex-start", gap: 8, width: 1240, padding: 8 }}>
      {cases.map((c) => (
        <div key={c.key} data-case={c.key} style={c.cell}>
          {links ? (
            <Button href="#parity" {...(c.props as object)}>
              {c.label}
            </Button>
          ) : (
            <Button {...c.props}>{c.label}</Button>
          )}
        </div>
      ))}
    </div>
  );
}

/* The two panels of a sheet in one place, on the page's ground. */
function Sheets({ sheets, dark, start = false }: { sheets: Case[][]; dark: boolean; start?: boolean }) {
  return (
    <div className={dark ? "dark" : undefined} style={{ background: dark ? "#111827" : "#ffffff" }}>
      <style>{STILL}</style>
      {start && (
        <button data-start type="button" style={{ margin: 8 }}>
          Start
        </button>
      )}
      {sheets.map((cases, i) => (
        <div key={i} data-sheet={i} style={{ display: "grid", alignItems: "start", width: 1240 }}>
          <Panel cases={cases} links={false} />
          <Panel cases={cases} links />
        </div>
      ))}
      {/* Where the mouse waits (`ready`): fixed, so a scroll never brings a
          cell under it, and empty, so it draws nothing in a shot. */}
      <div data-park="" style={{ position: "fixed", right: 0, bottom: 0, width: 8, height: 8 }} />
    </div>
  );
}

/* ── How a link and its button are compared ──────────────────────────── */

const walk = (el: Element): Element[] => [el, ...[...el.children].flatMap(walk)];
/* What a <button> has and an <a> doesn't, under Tailwind's preflight. */
const OWN = new Set(["appearance"]);

/** Every way a link differs from its button: the tree, each element's box
    against the root's corner, and every computed property. Or the roots'
    alone, with `roots`. */
function differences(button: Element, link: Element, roots = false): string[] {
  const bs = roots ? [button] : walk(button), ls = roots ? [link] : walk(link);
  if (bs.length !== ls.length) return [`${bs.length} elements against ${ls.length}`];
  const out: string[] = [];
  const b0 = button.getBoundingClientRect(), l0 = link.getBoundingClientRect();
  bs.forEach((b, i) => {
    const l = ls[i];
    const br = b.getBoundingClientRect(), lr = l.getBoundingClientRect();
    const box = [br.x - b0.x - (lr.x - l0.x), br.y - b0.y - (lr.y - l0.y), br.width - lr.width, br.height - lr.height];
    if (box.some((d) => Math.abs(d) > 0.01)) out.push(`${i} ${b.tagName} box ${box.map((d) => d.toFixed(2)).join(" ")}`);
    const bc = getComputedStyle(b), lc = getComputedStyle(l);
    for (let k = 0; k < bc.length; k++) {
      const p = bc[k];
      if (i === 0 && OWN.has(p)) continue;
      const bv = bc.getPropertyValue(p), lv = lc.getPropertyValue(p);
      if (bv !== lv) out.push(`${i} ${b.tagName} ${p}: ${bv} | ${lv}`);
    }
  });
  return out;
}

/* Each case's button and link, by its key. */
const pairs = () =>
  [...document.querySelectorAll<HTMLElement>("[data-panel=button] [data-case]")].map((cell) => {
    const key = cell.dataset.case!;
    const twin = cell.closest("[data-sheet]")!.querySelector<HTMLElement>(`[data-panel=link] [data-case="${CSS.escape(key)}"]`)!;
    return { key, button: cell.firstElementChild as HTMLElement, link: twin.firstElementChild as HTMLElement };
  });

/** Shows one panel of each sheet, or both. */
async function show(which: "button" | "link" | "both") {
  for (const panel of document.querySelectorAll<HTMLElement>("[data-panel]")) {
    panel.style.visibility = which === "both" || panel.dataset.panel === which ? "" : "hidden";
  }
  await frame();
}

/* One canvas for every shot: a fresh one each ran WebKit out of canvas
   memory in other checks. */
let canvas: HTMLCanvasElement | undefined;
async function pixels(real: RealInput, el: Element) {
  const shot = await (real.page as unknown as { screenshot: (o: object) => Promise<string | { base64: string }> }).screenshot({ element: el, base64: true, save: false });
  const img = new Image();
  img.src = `data:image/png;base64,${typeof shot === "string" ? shot : shot.base64}`;
  await img.decode();
  canvas ??= document.createElement("canvas");
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0);
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

/* Pixels that differ between two shots, and by how much at most. */
function apart(a: ImageData, b: ImageData) {
  if (a.width !== b.width || a.height !== b.height) return { differ: -1, most: -1 };
  let differ = 0, most = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    const d = Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]), Math.abs(a.data[i + 2] - b.data[i + 2]));
    if (d) differ++;
    most = Math.max(most, d);
  }
  return { differ, most };
}

/* The page at its size, its fonts in, and the mouse out of the way: an
   earlier story can leave it over a cell, which would read hovered. */
async function ready(real: RealInput) {
  await real.page.viewport(1280, 720);
  await document.fonts.ready;
  await real.commands.realHover("[data-park]");
  await frame();
}

/* ── A link is its button's box and look ──────────────────────────────── */

async function parity(sheets: Case[][], dark: boolean, ringed: boolean) {
  const real = realInputOrSkip();
  if (!real) return;
  await ready(real);
  const all = pairs();
  expect(all.length).toBe(sheets.flat().length);
  /* Roster's ring, drawn where its `focus-visible` variant reads the key
     focus mark, on every root at once. */
  if (ringed) for (const { button, link } of all) for (const el of [button, link]) el.setAttribute("data-key-focus", "");
  await frame();
  /* Ringed, the roots' styles are read and not what's inside them: the mark
     is on the roots, and nothing inside a Button is styled by its root's
     focus (no `group-` or `peer-` variant, held here), so what's inside can
     only inherit, which its root's own properties show. At rest reads every
     element, and the shots below are of every element either way. A third
     of the time in WebKit. */
  if (ringed) expect(document.querySelector("[data-case] > * [class*='group-'], [data-case] > * [class*='peer-']")).toBeNull();

  const faults: string[] = [];
  let elements = 0;
  for (const { key, button, link } of all) {
    elements += ringed ? 1 : walk(button).length;
    const d = differences(button, link, ringed);
    if (d.length) faults.push(`${key}: ${d.slice(0, 4).join("; ")}${d.length > 4 ? ` and ${d.length - 4} more` : ""}`);
  }

  /* Each sheet shot with its buttons, then in the same place its links. */
  const shots: string[] = [];
  for (const sheet of document.querySelectorAll<HTMLElement>("[data-sheet]")) {
    sheet.scrollIntoView({ block: "start" });
    await show("button");
    const buttons = await pixels(real, sheet);
    await show("link");
    const d = apart(buttons, await pixels(real, sheet));
    if (d.differ) shots.push(`sheet ${sheet.dataset.sheet}: ${d.differ} pixels, by ${d.most}`);
  }
  await show("both");
  window.scrollTo(0, 0);

  const row = { faults: faults.slice(0, 12), count: faults.length, shots };
  console.log(
    `BUTTON HREF parity ${sheets[0][0].props.variant} to ${sheets.at(-1)!.at(-1)!.props.variant} ${dark ? "dark" : "light"} ${ringed ? "ringed" : "at rest"} ${engine()}: ${all.length} pairs, ${elements} ${ringed ? "roots" : "elements"} a side, ${sheets.length} sheets shot`,
    JSON.stringify(row),
  );
  expect(row).toEqual({ faults: [], count: 0, shots: [] });
}

export const ClassicLooksMatchLightAtRest: Story = {
  render: () => <Sheets sheets={CLASSIC} dark={false} />,
  play: () => parity(CLASSIC, false, false),
};

export const ClassicLooksMatchLightRinged: Story = {
  render: () => <Sheets sheets={CLASSIC} dark={false} />,
  play: () => parity(CLASSIC, false, true),
};

export const ClassicLooksMatchDarkAtRest: Story = {
  render: () => <Sheets sheets={CLASSIC} dark />,
  play: () => parity(CLASSIC, true, false),
};

export const ClassicLooksMatchDarkRinged: Story = {
  render: () => <Sheets sheets={CLASSIC} dark />,
  play: () => parity(CLASSIC, true, true),
};

export const QuietLooksMatchLightAtRest: Story = {
  render: () => <Sheets sheets={QUIET} dark={false} />,
  play: () => parity(QUIET, false, false),
};

export const QuietLooksMatchLightRinged: Story = {
  render: () => <Sheets sheets={QUIET} dark={false} />,
  play: () => parity(QUIET, false, true),
};

export const QuietLooksMatchDarkAtRest: Story = {
  render: () => <Sheets sheets={QUIET} dark />,
  play: () => parity(QUIET, true, false),
};

export const QuietLooksMatchDarkRinged: Story = {
  render: () => <Sheets sheets={QUIET} dark />,
  play: () => parity(QUIET, true, true),
};

export const OptionsMatchLightAtRest: Story = {
  render: () => <Sheets sheets={OPTION_SHEETS} dark={false} />,
  play: () => parity(OPTION_SHEETS, false, false),
};

export const OptionsMatchLightRinged: Story = {
  render: () => <Sheets sheets={OPTION_SHEETS} dark={false} />,
  play: () => parity(OPTION_SHEETS, false, true),
};

export const OptionsMatchDarkAtRest: Story = {
  render: () => <Sheets sheets={OPTION_SHEETS} dark />,
  play: () => parity(OPTION_SHEETS, true, false),
};

export const OptionsMatchDarkRinged: Story = {
  render: () => <Sheets sheets={OPTION_SHEETS} dark />,
  play: () => parity(OPTION_SHEETS, true, true),
};

/* ── Hovered and focused, by the real mouse and keyboard ──────────────── */

/* One pair a variant in the primary scheme, and one a scheme in `solid`,
   at the default size, with room in each cell for a ring or an outline. */
const ROOMY: CSSProperties = { ...INLINE, padding: 8, height: 68 };
const LIVE: Case[] = [
  ...VARIANTS.map((variant): Case => ({ key: `${variant} primary`, props: { variant, ...both }, label: "Save", cell: ROOMY })),
  ...SCHEMES.slice(1).map((colorScheme): Case => ({ key: `solid ${colorScheme}`, props: { colorScheme, ...both }, label: "Save", cell: ROOMY })),
  { key: "tint tile", props: { variant: "tint", layout: "tile", startIcon: <Icon /> }, label: "Save it", cell: { ...TILE, width: 112, height: 112, padding: 8 } },
];
/* The looks that draw the browser's own outline, whose pixels are read
   focused; the rest draw Roster's ring, whose pixels are read above. */
const NATIVE = new Set(["tint primary", "tint-subtle primary", "plain primary", "tint tile"]);
const FORCED = ["solid primary", "tint primary", "plain primary"];
/* In forced colors the system paints a link in its link color and a button
   in its button color, which tells them apart, so there only the outline's
   place and the boxes are compared. */
const PLACE = /^(outline-(offset|style|width)|width|height|padding|margin|inset|top|left|right|bottom|display|font-size|line-height)/;

/* Playwright's WebKit drops an `@media` nested in `&:hover`, which is how the
   dev server's stylesheet keeps Tailwind's `hover:` utilities, so no hover
   style can be read there (`matchMedia("(hover: hover)")` is true). The
   built stylesheet flattens the rule, so Safari's users get the hover. */
const HOVER_READS = () => chromium();

/* Every computed property of each element, the root's `appearance` aside. */
const styleOf = (el: Element) =>
  walk(el).map((e) => {
    const s = getComputedStyle(e);
    return Array.from({ length: s.length }, (_, k) => s[k])
      .filter((p) => !(e === el && OWN.has(p)))
      .map((p) => `${p}: ${s.getPropertyValue(p)}`);
  });
/* The first properties that differ, element by element. */
const unlike = (a: string[][], b: string[][]) =>
  a
    .flatMap((props, i) =>
      props
        .map((p, k) => [p, b[i][k]])
        .filter(([p, q]) => p !== q)
        .map(([p, q]) => `${i} ${p} | ${q}`),
    )
    .slice(0, 3);

async function hovered(dark: boolean) {
  const real = realInputOrSkip();
  if (!real) return;
  if (!HOVER_READS()) {
    console.log(`BUTTON HREF hovered ${dark ? "dark" : "light"} ${engine()}: not read here (HOVER_READS)`);
    return;
  }
  await ready(real);
  const all = pairs();
  expect(all.length).toBe(LIVE.length);
  all.forEach(({ button, link }, i) => {
    button.setAttribute("data-live", `b${i}`);
    link.setAttribute("data-live", `l${i}`);
  });
  const faults: string[] = [];
  for (const { key, button, link } of all) {
    const seen: string[][][] = [];
    for (const el of [button, link]) {
      await show(el === button ? "button" : "link");
      /* The link a little off its button's middle: drawn where its button
         was, it would be under a mouse that hasn't moved. Every look changes
         something hovered, so the read waits for it. */
      const rest = styleOf(el).join();
      await real.commands.realHover(`[data-live=${el.dataset.live}]`, el === link ? { fx: 0.4, fy: 0.6 } : undefined);
      await waitFor(() => expect(el.matches(":hover") && styleOf(el).join() !== rest).toBe(true));
      seen.push(styleOf(el));
    }
    const d = unlike(seen[0], seen[1]);
    if (d.length) faults.push(`${key}: ${d.join("; ")}`);
  }
  await show("both");
  console.log(`BUTTON HREF hovered ${dark ? "dark" : "light"} ${engine()}: ${all.length} pairs`, JSON.stringify(faults));
  expect(faults).toEqual([]);
}

async function focused(dark: boolean) {
  const real = realInputOrSkip();
  if (!real) return;
  await ready(real);
  const all = pairs();
  expect(all.length).toBe(LIVE.length);
  const faults: string[] = [];
  let shot = 0;
  const pass = async (label: string, which: typeof all) => {
    for (const { key, button, link } of which) {
      const seen: { style: string[][]; shot?: ImageData; visible: boolean }[] = [];
      for (const el of [button, link]) {
        await show(el === button ? "button" : "link");
        const stops = [...document.querySelectorAll<HTMLElement>("[data-start], [data-panel] [data-case] > *")].filter((e) => getComputedStyle(e).visibility === "visible");
        stops[stops.indexOf(el) - 1].focus();
        await real.commands.realPress([TAB()]);
        await waitFor(() => expect(document.activeElement).toBe(el));
        await frame();
        seen.push({ style: styleOf(el), shot: NATIVE.has(key) && !label ? await pixels(real, el.parentElement!) : undefined, visible: el.matches(":focus-visible") });
      }
      const keep = (style: string[][]) => (label ? style.map((props) => props.filter((p) => PLACE.test(p))) : style);
      const d = unlike(keep(seen[0].style), keep(seen[1].style));
      const px = seen[0].shot && apart(seen[0].shot, seen[1].shot!);
      if (px) shot++;
      if (d.length || px?.differ) faults.push(`${label}${key}: ${[...d, px?.differ ? `${px.differ} pixels by ${px.most}` : ""].filter(Boolean).join("; ")}`);
      if (!seen[0].visible || !seen[1].visible) faults.push(`${label}${key}: :focus-visible ${seen[0].visible} | ${seen[1].visible}`);
    }
  };
  await real.commands.realHover("[data-start]");
  await pass("", all);
  /* In forced colors, where an outline is all the focus there is. */
  await real.commands.realEmulateMedia({ forcedColors: "active" });
  const forced = matchMedia("(forced-colors: active)").matches;
  try {
    await pass("forced colors, ", all.filter(({ key }) => FORCED.includes(key)));
  } finally {
    await real.commands.realEmulateMedia({ forcedColors: null });
  }
  (document.activeElement as HTMLElement | null)?.blur();
  await show("both");
  console.log(`BUTTON HREF focused ${dark ? "dark" : "light"} ${engine()}: ${all.length} pairs and ${FORCED.length} in forced colors (${forced ? "emulated" : "not emulated here"}), ${shot} shot`, JSON.stringify(faults));
  expect(faults).toEqual([]);
}

export const HoveredLight: Story = {
  render: () => <Sheets sheets={[LIVE]} dark={false} />,
  play: () => hovered(false),
};

export const HoveredDark: Story = {
  render: () => <Sheets sheets={[LIVE]} dark />,
  play: () => hovered(true),
};

export const FocusedLight: Story = {
  render: () => <Sheets sheets={[LIVE]} dark={false} start />,
  play: () => focused(false),
};

export const FocusedDark: Story = {
  render: () => <Sheets sheets={[LIVE]} dark start />,
  play: () => focused(true),
};

/* ── Following it ─────────────────────────────────────────────────────── */

let presses = 0;
const press = () => {
  presses++;
};

/* The link goes into a frame of its own: WebKit's runner loses the page if
   the page under test navigates, even to a fragment. */
function Following() {
  return (
    <div style={{ padding: 16, display: "flex", gap: 12 }}>
      <iframe name="sink" title="Where the link goes" src="about:blank" style={{ width: 1, height: 1, border: 0 }} />
      <button data-start type="button">
        Start
      </button>
      <Button href="about:blank#followed" target="sink" data-to="link" variant="outline" onClick={press}>
        Saved games
      </Button>
      <Button href="about:blank#nowhere" target="sink" data-to="unavailable" unavailable startIcon={<Icon />} onClick={press}>
        Archived games
      </Button>
      <button data-end type="button">
        End
      </button>
    </div>
  );
}

const sink = () => document.querySelector<HTMLIFrameElement>("iframe[name=sink]")!.contentWindow!;
const went = () => sink().location.hash;
const reset = () => sink().history.replaceState(null, "", "about:blank");

export const EnterAndAClickFollowItSpaceDoesnt: Story = {
  render: () => <Following />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    presses = 0;
    const link = document.querySelector<HTMLElement>("[data-to=link]")!;
    const name = await real.commands.realAriaName("[data-to=link]");

    document.querySelector<HTMLElement>("[data-start]")!.focus();
    await real.commands.realPress([TAB()]);
    await waitFor(() => expect(document.activeElement).toBe(link));
    await real.commands.realPress(["Space"]);
    await frame();
    await frame();
    const afterSpace = went();
    await real.commands.realPress(["Enter"]);
    await waitFor(() => expect(went()).toBe("#followed"));
    const afterEnter = went();
    reset();
    await real.commands.realClick("[data-to=link]");
    await waitFor(() => expect(went()).toBe("#followed"));
    const afterClick = went();
    reset();

    const row = { name, afterSpace, afterEnter, afterClick, presses };
    console.log(`BUTTON HREF follow ${engine()}`, JSON.stringify(row));
    expect(row).toEqual({ name: { role: "link", name: "Saved games" }, afterSpace: "", afterEnter: "#followed", afterClick: "#followed", presses: 2 });
  },
};

export const AnUnavailableLinkIsReachedAndGoesNowhere: Story = {
  render: () => <Following />,
  play: async () => {
    const real = realInputOrSkip();
    if (!real) return;
    presses = 0;
    const off = document.querySelector<HTMLElement>("[data-to=unavailable]")!;
    const name = await real.commands.realAriaName("[data-to=unavailable]");

    document.querySelector<HTMLElement>("[data-to=link]")!.focus();
    await real.commands.realPress([TAB()]);
    await waitFor(() => expect(document.activeElement).toBe(off));
    await real.commands.realPress(["Enter"]);
    await real.commands.realPress(["Space"]);
    await real.commands.realClick("[data-to=unavailable]");
    await frame();
    const focusStayed = document.activeElement === off;
    await real.commands.realPress([TAB()]);
    const tabPasses = document.activeElement === document.querySelector("[data-end]");

    const row = {
      name,
      href: off.hasAttribute("href"),
      ariaDisabled: off.getAttribute("aria-disabled"),
      went: went(),
      presses,
      focusStayed,
      tabPasses,
    };
    console.log(`BUTTON HREF unavailable ${engine()}`, JSON.stringify(row));
    expect(row).toEqual({
      name: { role: "link", name: "Archived games" },
      href: false,
      ariaDisabled: "true",
      went: "",
      presses: 0,
      focusStayed: true,
      tabPasses: true,
    });
  },
};
