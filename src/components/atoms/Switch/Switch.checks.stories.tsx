import { useState, type CSSProperties } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect } from "storybook/test";
import { Switch, type SwitchProps } from "./Switch";
import { paint, rgba, contrast } from "../../../test/painted";

/**
 * Switch's off track, checked in Chromium: its edge clears 1.4.11's 3:1
 * against every surface it's likely to sit on, in each of Roster's two schemes
 * and in a theme that sets `--roster-control-border` and the gray ramp for
 * itself, and the on track looks as it did. The edge's color is read from the
 * page and composited as the browser paints it, so a token or class that stops
 * reaching the track fails here.
 *
 * - **The edge clears 3:1** for every variant, off, on each surface. The twin:
 *   the fill alone, which is what an off track showed before it had an edge,
 *   doesn't, on a light surface.
 * - **On is as it was:** a checked track's border is transparent, so the fill
 *   shows through it edge to edge.
 * - **The edge changes with the fill:** sampled every frame through both
 *   transitions, its color stays the token's, only its alpha moving, and that
 *   only one way. No frame goes through black.
 *
 * Checks, not documentation: hidden from the sidebar and the docs page.
 */
const meta = {
  title: "Atoms/Switch/Checks",
  tags: ["!dev", "!autodocs"],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const off = () => {};
const VARIANTS = ["primary", "success", "danger", "neutral"] as const;

/* A theme that brings its own colors: a green-gray ramp, a lighter control
   border than Roster's, off-white paper. Its night look maps tokens rather
   than setting `.dark`, so the day classes serve it. */
const THEMED_DAY = {
  "--roster-gray-200": "#d3dfd5",
  "--roster-control-border": "#558a6f",
  "--roster-white": "#ffffff",
} as CSSProperties;
const THEMED_NIGHT = {
  "--roster-gray-200": "#355a4a",
  "--roster-control-border": "#93bba8",
  "--roster-white": "#1b3229",
} as CSSProperties;

/* Each scheme with the surfaces a Switch sits on: the page, a card, a dialog
   or a menu. */
const THEMES: { id: string; dark?: boolean; style?: CSSProperties; surfaces: string[] }[] = [
  { id: "light", surfaces: ["#ffffff", "#fafaf9", "#f5f5f4"] },
  { id: "dark", dark: true, surfaces: ["#0c0a09", "#1c1917", "#292524"] },
  { id: "themed-day", style: THEMED_DAY, surfaces: ["#ffffff", "#fdfdf8", "#f4f8f2"] },
  { id: "themed-night", style: THEMED_NIGHT, surfaces: ["#1b3229", "#1f3a2f", "#162a21"] },
];

function Tracks({ checked }: Pick<SwitchProps, "checked">) {
  return (
    <div style={{ display: "grid", gap: 8 }}>
      {THEMES.map(({ id, dark, style, surfaces }) => (
        <div key={id} data-theme-test={id} className={dark ? "dark" : undefined} style={style}>
          {surfaces.map((surface) => (
            <div key={surface} data-surface={surface} style={{ background: surface, padding: 12, display: "flex", gap: 12 }}>
              {VARIANTS.map((variant) => (
                <Switch key={variant} checked={checked} onChange={off} variant={variant} ariaLabel={variant} />
              ))}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const tracks = () => [...document.querySelectorAll<HTMLElement>('[data-surface] [role="switch"]')];
const where = (track: HTMLElement) => ({
  theme: track.closest<HTMLElement>("[data-theme-test]")!.dataset.themeTest!,
  surface: track.closest<HTMLElement>("[data-surface]")!.dataset.surface!,
  variant: track.getAttribute("aria-label")!,
});

export const TheOffEdgeClearsThreeToOne: Story = {
  render: () => <Tracks checked={false} />,
  play: async () => {
    const read = tracks().map((track) => {
      const { theme, surface, variant } = where(track);
      const st = getComputedStyle(track);
      const ground = paint([surface]);
      const fill = paint([surface, st.backgroundColor]);
      const edge = paint([surface, st.backgroundColor, st.borderTopColor]);
      const thumb = paint([surface, st.backgroundColor, getComputedStyle(track.firstElementChild!).backgroundColor]);
      return {
        theme,
        surface,
        variant,
        edge: r2(contrast(edge, ground)),
        fillAlone: r2(contrast(fill, ground)),
        thumbOnFill: r2(contrast(thumb, fill)),
      };
    });
    const log = JSON.stringify(read);
    await expect(read, log).toHaveLength(THEMES.length * 3 * VARIANTS.length);
    /* Every off edge, every variant, every surface, every theme. */
    await expect(read.filter((r) => r.edge < 3), log).toEqual([]);
    /* The twin: the fill alone, an off track as it was, is under 3:1 on every
       light surface. */
    const light = read.filter((r) => r.theme === "light");
    await expect(light.length > 0 && light.every((r) => r.fillAlone < 3), log).toBe(true);
  },
};

export const OnLooksAsItDid: Story = {
  render: () => <Tracks checked />,
  play: async () => {
    const read = tracks().map((track) => {
      const st = getComputedStyle(track);
      return { ...where(track), border: rgba(st.borderTopColor)[3], fill: rgba(st.backgroundColor)[3] };
    });
    const log = JSON.stringify(read);
    await expect(read, log).toHaveLength(THEMES.length * 3 * VARIANTS.length);
    /* A transparent border over an opaque fill: the fill to the edge. */
    await expect(read.filter((r) => r.border !== 0 || r.fill !== 1), log).toEqual([]);
  },
};

const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
/* A computed `rgb()` or `rgba()` as written, not through a canvas, whose
   8-bit premultiplied readback scrambles the channels of a nearly clear color. */
const channels = (color: string) => {
  const [r, g, b, a = 1] = (color.match(/^rgba?\(([^)]*)\)$/)?.[1] ?? "").split(/[\s,/]+/).filter(Boolean).map(Number);
  return [r, g, b, a];
};

export const TheEdgeChangesWithTheFill: Story = {
  render: function Render() {
    return (
      <div data-surface="#ffffff" style={{ background: "#ffffff", padding: 12 }}>
        <Toggling />
      </div>
    );
  },
  play: async () => {
    const track = document.querySelector<HTMLElement>('[role="switch"]')!;
    const token = rgba(getComputedStyle(track).getPropertyValue("--roster-control-border").trim());
    const sample = async (to: boolean) => {
      track.click();
      const seen: number[][] = [];
      /* 200ms at 60fps, with room. */
      for (let i = 0; i < 30; i++) {
        await frame();
        seen.push(channels(getComputedStyle(track).borderTopColor));
      }
      await expect(track.getAttribute("aria-checked")).toBe(String(to));
      return seen;
    };
    for (const to of [true, false]) {
      const seen = await sample(to);
      const log = JSON.stringify(seen);
      /* Every frame is the token's color, no channel off by more than
         rounding, so nothing goes through black on the way. */
      const offColor = seen.filter(([r, g, b, a]) => a > 0 && [r, g, b].some((c, i) => !(Math.abs(c - token[i]) <= 1)));
      await expect(offColor, log).toEqual([]);
      /* Its alpha moves one way, and ends where it should. */
      const alphas = seen.map((s) => s[3]);
      const oneWay = alphas.every((a, i) => i === 0 || (to ? a <= alphas[i - 1] + 0.01 : a >= alphas[i - 1] - 0.01));
      await expect(oneWay, log).toBe(true);
      await expect(alphas.at(-1), log).toBe(to ? 0 : 1);
      /* And it moved through the middle rather than jumping: the transition
         reaches the border at all. */
      await expect(alphas.some((a) => a > 0.05 && a < 0.95), log).toBe(true);
    }
  },
};

function Toggling() {
  const [on, setOn] = useState(false);
  return <Switch checked={on} onChange={setOn} ariaLabel="Toggling" />;
}
