<p align="center">
  <img src="https://raw.githubusercontent.com/blakesteve/roster/main/docs/assets/roster-logo.png" alt="Roster" height="112">
</p>

# @blakesteve/roster

A production-grade atomic component library built with **React 19**, **TypeScript**, **Tailwind CSS v4**, and **Vite**.

Roster ships a curated set of accessible, theme-aware components organized around the Atomic Design methodology (atoms, molecules, and organisms), each with Storybook documentation and full test coverage.

## Features

- **Atomic Design**: components organized as atoms, molecules, and organisms
- **TypeScript first**: fully typed props with exported variant types for maximum DX
- **Adaptive dark mode**: class-based toggling (`.dark`) independent of OS preferences
- **`"use client"` per component**: the directive sits on the modules that need it, not on the barrel, so a server component pays only for what it imports
- **Accessible**: interactive components powered by [`@headlessui/react`](https://headlessui.com) and [`@radix-ui`](https://radix-ui.com)
- **Tree-shakeable**: import only what you need

## Installation

```bash
npm install @blakesteve/roster
```

Roster ships pre-compiled CSS, so you do not need Tailwind installed in your host app to use it.

### Peer dependencies

```json
{
  "react": "^19.0.0",
  "react-dom": "^19.0.0"
}
```

`DataTable` additionally needs TanStack Table v9, declared as an **optional**
peer. It ships from its own entry point so that peer stays genuinely optional:
importing anything from `@blakesteve/roster` never pulls TanStack in, because a
bundler resolves imports before it tree-shakes. Install it only if you use
`DataTable`; every other component works without it.

```bash
npm install @tanstack/react-table
```

```tsx
import {
  DataTable,
  type RosterTableFeatures,
} from "@blakesteve/roster/data-table";
```

It is a peer rather than a bundled dependency because v9 types column
definitions against the feature set that built the table. Two copies of the
package would mean two incompatible sets of those types, so roster and your
app have to resolve the same one.

## Setup

Import Roster's CSS once at the root of your application (`layout.tsx`, `main.tsx`, or `App.tsx`):

```tsx
// Compiled component styles (always required)
import "@blakesteve/roster/style.css";

// Default design tokens (color palette, spacing, radius)
// Omit this if you are supplying your own --roster-* CSS variables
import "@blakesteve/roster/tokens.css";
```

### Cascade layers

Roster ships its styles inside a `roster` cascade layer and declares the full
layer order in its own stylesheet, so importing it is normally enough:

```css
/* globals.css */
@import "@blakesteve/roster/tokens.css";
@import "@blakesteve/roster/style.css";
@import "tailwindcss";
```

The order Roster declares is:

```css
@layer roster-preflight, theme, base, components, roster, utilities;
```

`roster` has to sit in that exact slot. **Above `base`**, because Tailwind's
preflight resets `*{margin:0;padding:0;border:0 solid}` — put Roster below it
and that reset outranks Roster's own spacing and border utilities, silently
stripping padding off buttons and turning `border-transparent` into a visible
1px line. **Below `utilities`**, so your app's classes and variants such as
`dark:hidden` still win.

Layers are ordered by _first registration_, so importing Roster before Tailwind
is the reliable arrangement. If you would rather not depend on import order at
all, declare the same line yourself at the top of your global stylesheet and it
holds regardless.

### The global reset is opt-in

Roster ships **no** preflight. A component library has no business resetting
its host's document, so importing Roster will not change your headings, lists,
or box sizing.

Roster's components do assume that normalization exists, though. If your app
runs Tailwind, you already have it and there is nothing to do. If it does not,
opt in, before the component styles:

```tsx
import "@blakesteve/roster/preflight.css";
import "@blakesteve/roster/style.css";
```

Skip it and components render against browser defaults: serif type, bulleted
lists, and `content-box` sizing.

One default Roster does undo itself: a `<button>`'s own border. A `link` or
`soft` Button sets its border to zero (`soft` since 5.8.0). In an app without a
reset, `link` drew the browser's 2px border, and `soft` kept it, transparent,
which took 4px of extra room and showed in forced colors. Zero is what an app
with Tailwind's reset already had, so no layout moves.

### Dark mode

Every component reads a `.dark` class on an ancestor, so dark mode is whatever
puts that class on your document root. `ThemeToggle` is the component that does
it, and it persists the choice to `localStorage`:

```tsx
import { ThemeToggle } from "@blakesteve/roster";

<ThemeToggle />;
```

A toggle alone cannot prevent a flash of the wrong theme on first paint, because
the class has to be on `<html>` before React runs. Add a blocking script to your
document head:

```html
<script>
  try {
    var s = localStorage.getItem("roster-theme");
    var dark = s
      ? s === "dark"
      : matchMedia("(prefers-color-scheme: dark)").matches;
    if (dark) document.documentElement.classList.add("dark");
  } catch (e) {}
</script>
```

If you pass a custom `storageKey`, change the script to match — a mismatch means
the script and the toggle disagree, which shows up as a flash on every reload.

**Components that render into a portal**, such as `Select`'s menu, are attached
to `<body>` rather than to the element you wrote them next to. When `.dark` is
on `<html>` — what `ThemeToggle` does, and what the script above sets up — that
makes no difference, because the portal is still a descendant. If you scope
`.dark` to a subtree instead, `Select` detects the nearest `.dark` ancestor of
the field and carries it across the portal, so the menu follows the same scope
the trigger is in.

That mechanism carries the `.dark` CLASS across the portal. It does not carry
custom properties: `--roster-popover-*` and any other variable you scope to a
container reach the trigger and stop at the portal boundary, because the panel
is not a descendant of your container. Set those at `:root`. See
[Floating surface colors](#floating-surface-colors).

`Navbar`'s `themeMode` prop is a different thing: it describes what palette the
bar paints _itself_ with. Pair them with `themeMode="auto"` and the nav follows
whatever `ThemeToggle` sets.

#### Dark mode and `:root` overrides

Several token families are declared twice by Roster, once at `:root` and once
under `.dark`, because dark needs a different value. Override those in **both**
scopes. A `:root`-only override is wrong in dark mode either way, and which way
depends on load order, because the two selectors have the same specificity:

- Your stylesheet loads **before** Roster's, or `.dark` sits below the root
  (`Select`, `Combobox` and `MultiSelect` copy it onto their portaled panels,
  the `Toaster` onto its queue): Roster's `.dark` value wins and yours is
  discarded.
- Your stylesheet loads **after** Roster's, with `.dark` on `<html>`: your
  `:root` value wins, and your light value lands on a dark page.

Tokens Roster never declares, such as the [shape tokens](#shape) and
`--roster-elevation-control`, have no such rule to lose to, so `:root` alone
covers both schemes.

#### A region with its own palette

Roster's semantic tokens, such as `--roster-tabs-indicator` and
`--roster-card-bg`, derive from the ramps at `:root`. A custom property resolves
where it's declared, so they reach the page as finished values, and a ramp
overridden on a wrapper changes nothing below it: inside that wrapper, tab
underlines and timeline rails keep the page's color. Add `data-roster-scope` and
they derive again from the ramps in force on that element:

```css
.region {
  --roster-primary-400: #a78bfa;
  --roster-primary-500: #7c3aed;
  --roster-primary-600: #6d28d9;
}
```

```tsx
<section className="region" data-roster-scope>
  <Tabs tabs={tabs} activeTab={active} onChange={setActive} />
</section>
```

A page that never sets the attribute computes exactly what it did before.

**A scope owns its state.** The attribute matches the light tokens directly, so
a scope inside a dark page, with no `.dark` of its own, resets to light while
everything around it stays dark. To stay dark, a scope sets `.dark` too: an
element with both gets the dark values, from its own ramps.

```tsx
<section className="region dark" data-roster-scope>
```

A scope that follows the page's theme has to do that itself, at two costs:

- `ThemeToggle` and the blocking script above reach `<html>` and nothing else.
  Until your code sets `.dark` on the scope, a server-rendered scope paints
  light on a dark page.
- `Select`, `Combobox`, `MultiSelect`, `Sheet` and the `Toaster` read a scoped
  `.dark` once, when they mount. Give the scope a `key` that changes with the
  theme, so they mount again and their panels follow it.

A few more things follow from the same rule:

- Scopes nest. An inner scope derives from the ramps in force at the inner
  element, its own if it sets any and the outer scope's if it doesn't.
- A semantic token you set at `:root` stops at a scope, which declares its own.
  Set it on the scope as well. `[data-roster-scope]` weighs the same as a class
  and sits outside any layer, so a class on the scope has to load after Roster's
  stylesheet, unlayered, or it's discarded, as in the rule above.
- Sheet timing and elevation read no ramp, so a scope doesn't re-declare them.
  It inherits them, so a light scope in a dark page keeps the dark shadows and
  the dark Sheet backdrop.

**One control with its own color.** Roster's color classes read their ramp
where they're used, so a ramp set on a single control reaches only that one,
with no scope needed. For a hue Roster has no scheme for, set
`--roster-primary-300`, `-400` and `-500` (and `-600`, `-700` and `-800`, which
light mode's tints and their labels read) on a `Button` and pass
`colorScheme="primary"`. Copy the ramp as your app paints it, in whatever color
space it's written: a hex copy of an oklch ramp drifts.

```tsx
<Button
  variant="tint"
  layout="tile"
  colorScheme="primary"
  style={{ "--roster-primary-300": "#c4b5fd", "--roster-primary-400": "#a78bfa", "--roster-primary-500": "#8b5cf6" }}
>
  Lavender
</Button>
```

Two things a scope doesn't do:

- **It doesn't cross a portal.** `Select`'s menu, `Menu`, `Dialog` and `Tooltip`
  render at `<body>`, outside the scope, so the scope's ramps don't reach them.
  A `.dark` on the scope is carried across by the five surfaces above and by
  `Menu`, which then open on Roster's own dark tokens rather than your page's.
  `Dialog` and `Tooltip` don't carry it, so they open in the page's scheme.
- **It doesn't stop `dark:` variants.** They fire under any `.dark` ancestor,
  and a scope can't undo one, so a light scope in a dark page gets light tokens
  and dark variants together.

### Elevation

Three levels, each a themeable box-shadow, and the only way a surface should
express depth.

| level | relationship to the page | used by |
| ----- | ------------------------ | ------- |
| `raised` | rests on it, scrolls with it | `Card` (filled variants), `Table` (`primary`), `CallToAction` |
| `anchored` | fixed to a trigger or a viewport edge | `Select`, `Combobox` and `MultiSelect` panels, `Tooltip`, the `Avatar` popover, `ActionBar`, `Navbar`'s menu and mobile panel |
| `overlay` | detached from it | `Dialog`, `Toast` |

```css
:root { --roster-elevation-raised: 0 2px 0 0 rgb(20 17 13 / 0.9); }
.dark { --roster-elevation-raised: 0 2px 0 0 rgb(0 0 0 / 0.9); }
```

Set them in **both** scopes. Roster re-declares all three under `.dark` with
the same specificity as `:root`, so a `:root`-only override either loses to
Roster's dark value or carries your light value onto a dark page, depending on
which stylesheet loads last ([Dark mode and `:root` overrides](#dark-mode-and-root-overrides)).

**Never set a level to `none`.** A ring is a box-shadow composed into the same
declaration, so `none` deletes it along with the shadow: the 1px edge of every
`Select`, `Combobox` and `MultiSelect` panel, `Tooltip` and `Navbar` menu
vanishes. On the control level below it is worse: the `Select` trigger loses
its edge, and `Button` and `Select` lose their focus ring. For no shadow, use
`0 0 #0000`.

Apply them with `rst:elevation-raised`, `rst:elevation-anchored` and
`rst:elevation-overlay`.

Before this, sixteen call sites used four Tailwind shadow steps with no rule
connecting them: `Dialog` carried both `shadow-xl` and `shadow-2xl`, `Toast`
both `shadow-lg` and `shadow-2xl`, and `Avatar` used `shadow-sm` in its variants
while its own popover used `shadow-xl`.

**Depth only, never fill.** `Card`'s `slate`, `primary` and `glass` each *name*
a surface, so a token that also set a background would mean something different
inside each name. Fill stays with `--roster-card-*`, `--roster-popover-*` and
`--roster-control-*`.

**Controls are not surfaces, so they have a level of their own.** `Button`
(`solid` and `outline`), the `Select` trigger, `Avatar` and the `Switch` thumb
carry a lighter lift, `rst:elevation-control`, and stay out of the three
surface levels. A button and a card do not have the same relationship to the
page, and giving a 32px control the depth of a card is how a scale stops
meaning anything. `src/elevation.test.ts` fails on any raw Tailwind shadow.

```css
/* Flat controls, or a hard printed edge, without touching cards. */
:root { --roster-elevation-control: 0 0 #0000; }
```

`--roster-elevation-control` is a hook: Roster never sets it, and its fallback
is Tailwind's `shadow-sm`, so nothing changes until you set it, and a `:root`
value holds in both schemes.

**Forced-colors mode gets an outline, on `anchored` only.** Those surfaces draw
their border as a `ring`, which is itself a box-shadow — and forced-colors drops
`box-shadow`, taking the edge along with the depth. `anchored` carries
`outline: 1px solid CanvasText` in that mode, as an outline rather than a border
so nothing shifts by a pixel, and again at `:focus` because those panels are
focused while open and `focus:outline-hidden` would otherwise outrank it.

`raised` and `overlay` need none: every surface at those levels draws a real
border, so an outline would paint a second edge just outside a forced one.

**Dark is the honest limit.** A black shadow on a near-black ground has almost
no range to work in — at full alpha over `gray-950` the darkest it can go is a
few units. The dark values lean much heavier and still do less than their light
counterparts. On the darkest grounds the **border** is what separates a surface;
these levels are a lift on top of it, not a replacement for it.

### Shape

Corner radius, edge width and the overlay backdrop, each one property. Every
default is the value Roster drew before these existed, so setting none of them
changes nothing.

| token | default | reshapes |
| ----- | ------- | -------- |
| `--roster-radius-sm` | `0.25rem` | `Button` `xs`, `Checkbox` `sm` and `md`, `InlineCode`, `Link`, `MultiSelect`'s chip dismiss, the dismiss and reveal buttons in `Alert`, `Toast` and `PasswordInput` |
| `--roster-radius-md` | `0.375rem` | `Button`, `Input`, `Textarea`, `Select`, `MultiSelect`, `Badge`, `Avatar` and its popover, `Checkbox` `lg`, `CheckboxGroup`'s panel, `Disclosure`, `Dialog`'s and `Sheet`'s close buttons, `Navbar`'s links and menu, popup panels, `Table`, a plain `Tabs`' focus ring |
| `--roster-radius-lg` | `0.5rem` | `Alert`, `Toast`, `Tooltip`, `CallToAction`, `EmptyState`, `ErrorState`, `Tabs`' liquid variant, `MatchupCard`, `Navbar`'s mobile panel, `Skeleton` blocks (unless `--roster-skeleton-radius` is set) |
| `--roster-radius-xl` | `0.75rem` | `Card`, the liquid `Tabs`' `pill` strip |
| `--roster-radius-2xl` | `1rem` | `Dialog`, the top of `Sheet` |
| `--roster-radius-3xl` | `1.5rem` | nothing yet; wired for the first component that uses it |
| `--roster-border-width` | `1px` | every 1px edge: borders, `divide-y`, the ring `Select`'s trigger and the anchored panels draw their edge with, and the rules in `Accordion` and `LabeledDivider` |
| `--roster-backdrop` | each component's own | the scrim behind `Dialog` (every variant) and `Sheet` |
| `--roster-backdrop-blur` | `8px` | `Dialog`'s backdrop |

```css
/* A print look: square corners and heavy keylines. */
:root {
  --roster-radius-sm: 0;
  --roster-radius-md: 0;
  --roster-radius-lg: 0;
  --roster-radius-xl: 0;
  --roster-radius-2xl: 0;
  --roster-radius-3xl: 0;
  --roster-border-width: 2px;
  --roster-backdrop: rgb(20 17 13 / 0.7);
  --roster-backdrop-blur: 0px;
}
```

All of them are hooks: Roster never declares them, so a value set at `:root`
holds in both schemes. Set one under `.dark` as well only if dark wants a
different value.

**Radius steps are independent.** Setting `--roster-radius-md` leaves `-lg`
where it was, and every component on a step moves together: there is no
per-component radius. `rounded-full` is not a step, so circles stay circles.

**Deliberate widths stay.** Only 1px edges follow `--roster-border-width`.
`Dialog`'s 4px status bar, `Alert`'s accent rule, `EmptyState`'s dashed 2px,
`Spinner`'s stroke, the `Switch` track's 2px inset and every focus ring keep
their widths. `Select`'s and `MultiSelect`'s focus ring is their edge plus a
pixel, so focus is still a heavier line at any width.

**The backdrop is shared, its defaults are not.** `Sheet` and `Dialog` never
drew the same scrim (in dark mode `Sheet` uses pure black and `Dialog` Roster's
warm `--roster-black`), so each keeps its own default until you set
`--roster-backdrop`, and then both use yours. `Dialog`'s `glass` variant reads
it too, but stays unblurred. `--roster-sheet-backdrop`, the earlier name, still
works and still moves `Sheet` alone; `--roster-backdrop` wins when both are set.

**Radius and backdrop blur moved namespace, a small breaking change like
mono's.** Corners used to resolve through `--rst-radius-sm` to `-3xl`, and
`Dialog`'s blur through `--rst-blur-sm`, Tailwind-internal variables an app
could set and Roster never promised. Nothing emits or reads them now. An app
that set one moves to the matching `--roster-*` name. Setting neither is
unaffected.

### The three font roles

Roster exposes three type roles, each settable with one custom property:

| role | variable | used by |
| ---- | -------- | ------- |
| UI | `--roster-font-ui` | controls, labels, table cells |
| Mono | `--roster-font-mono` | `Eyebrow`, `InlineCode`, `Stat`, `Pullquote`, `DescriptionList`, `MatchupCard`, `Countdown` |
| Display | `--roster-font-display` | nothing yet — yours to apply with `rst:font-display` |

```css
:root {
  --roster-font-ui: "Public Sans", ui-sans-serif, system-ui, sans-serif;
  --roster-font-mono: "JetBrains Mono", ui-monospace, monospace;
  --roster-font-display: "Space Grotesk", ui-sans-serif, system-ui, sans-serif;
}
```

Set none of them and nothing changes: UI and display fall back to a system sans
stack, mono to Tailwind's own default. That matters more than it sounds for the
UI role — without it, controls would inherit whatever your app puts on `body`,
and an app that reads in a serif would get serif buttons and serif badges.

Motion moved the same way. The two knobs a consumer is meant to set are now
`--roster-enter-duration` and `--roster-enter-easing`; they were
`--rst-enter-duration` and `--rst-enter-easing`. The rest of the `--rst-enter-*`
family is untouched on purpose — `opacity`, `scale` and the translates are
written *by* the `fade-in-*` and `zoom-in-*` utilities, so they are
implementation, not API.

**Mono moved namespace, and that is a small breaking change.** It used to
resolve through `--rst-font-mono`, a Tailwind-internal variable. That did work
if you found it — it was undocumented, and it was Roster's to rename at any
time. Nothing reads it any more, so an app that set `--rst-font-mono` must move
to `--roster-font-mono`. Setting neither is unaffected: the fallback is
Tailwind's own default stack, byte for byte.

**Display is deliberately unused by the library.** No component asks for it, so
setting it changes nothing on its own — it exists so an app can put headings,
figures and names in a face distinct from its body text, and reach them with
`rst:font-display`. Roster force-emits that one utility, because Tailwind
generates only what it finds in the source it scans, and your build has never
heard of `--roster-font-display`.

Its fallback is a copy of the UI stack rather than a reference to it, because
theme values are inlined and `var(--font-ui)` would not resolve. Setting
`--roster-font-ui` alone therefore does not change `rst:font-display`; set both
if you want them to agree.

`Card` and `Link` opt out of all of this and inherit, because they wrap your
content and that text is not Roster's to restyle.

### Solid fill contrast

`solid` is the one variant where a component picks both the background and the
text on it, so it can fail contrast on its own with no help from your app. Every
solid fill in `Badge`, `Pill`, `Chip`, `Toast` and `Button` is measured against WCAG AA
(4.5:1)
by `src/contrast.test.ts`, at rest **and** on hover, in both themes.

`Checkbox` is measured too, at 3:1 rather than 4.5:1 — its tick is a graphical
object under WCAG 1.4.11, not text. It used to be excluded from the suite
entirely, which measured it against nothing.

`CallToAction` is **not** in that suite, and its light surface changed: the
fills moved a ramp step and the borders moved four, because the old surface
measured 1.03:1 against a light page with a 1.30:1 border — a banner you could
not see. **Installing this version changes how your existing CTAs look**, the
same way the 1.4.11 pass changed every field in 4.8.2. Its `info` variant also
moves from Tailwind's stock `blue-*` to Roster's `info-*`, so it now answers to
`--roster-info-*` like every other scheme.

Worth knowing what that border step is and is not. It is a **prominence**
decision, not a 1.4.11 one: a tinted banner is not a control, so the criterion
no longer reaches it once the surface has a fill. A call to action is the one
component whose job is to be looked at first, so it is deliberately the most
defined bordered block in the library. The filled surfaces it sits beside are
much fainter — `Card` soft at 1.04:1, `ErrorState` at 1.39:1, `Toast` and
`Pill` between 1.34:1 and 1.82:1. `Alert` is the closest, and only because its
4px left stripe is already a `-500`, at 6.10:1 for primary.

`CallToAction` and `Countdown` also lay themselves out with **CSS container
queries** rather than `md:` and `sm:`. The switch is now the CARD's width, not
the window's — a 228px card on a 1200px page used to lay out as a row and
squeeze its own text until it overflowed. Three things follow:

- **The breakpoint number changed** from a 768px viewport to a 512px card. A
  CTA in a narrow page column will stack where it did not before.
- **`container-type: inline-size` collapses inside a content-sized ancestor.**
  Give any `width: fit-content`, `inline-block` or table-cell ancestor a
  definite width, or the card measures zero.
- **Container queries are required**: Chrome 105+, Safari 16+, Firefox 110+.
  `Stat` lays out with CSS subgrid, which raises its own floor to Chrome 117.
  Without them a `CallToAction` renders in its narrow form at every width.

#### Ink follows the fill

The foreground is a token per fill, not per family:

```css
/* Only after you have retinted `primary` to something light. Against Roster's
   own primary these would be 2.08:1 and 2.84:1 — the tokens do not check your
   arithmetic, they just stop you having to fight a hardcoded `text-white`. */
:root {
  --roster-primary-600-ink: #10142e;   /* the fill Button and Checkbox rest on */
  --roster-primary-500-ink: #10142e;   /* Badge and Pill's rest fill, and where
                                          Button hovers in dark mode */
}
```

Keyed by fill because the right ink flips partway up three of the nine ramps:
`orange`, `purple` and `success` all want dark ink at 500 and white at 600. A
per-family token would be wrong for those three — and it is why `Pill` and
`Button` legitimately disagreed about `success` before this existed. Pill fills
at 500 and Button at 600, so they reached opposite and equally correct answers.

Every fill carries the foreground it always had, so nothing changes until you set
one. Hover and dark mode each resolve against *their own* fill, so a scheme whose
hover moves to a lighter shade picks up that shade's ink automatically.

This matters when you retheme. Roster's own choice of white or `gray-950` was
made against Roster's colors, and `--roster-*` exists precisely so you can
replace those. Two apps remapped `primary` and got a sub-AA fill nobody noticed
until it was measured by hand: BB Blue put white at 3.66:1 on a dark-mode hover,
and a gold `primary` failed at every state, worst at 2.10:1.

They reached for opposite remedies, which is the clearest argument for the
token. One moved the *fill* so white stayed readable; the other overrode
`text-white` from its own stylesheet to darken the *ink*. Only one of those was
expressible in Roster, and neither survives an upgrade. Setting the ink token is
the supported way now.

##### Upgrading

**If you override a solid variant's foreground from your own stylesheet, that
rule stops matching.** Solid Button, Badge, Pill and Checkbox no longer carry
`rst:text-white` or `rst:text-gray-950`, so a selector naming either matches
nothing. It fails silently, and it fails *partially*: those classes are still on
`Avatar` and `Breadcrumbs`, so a themed foreground keeps working there while
reverting on every solid control. (`ActionBar`'s primary carried `text-white`
through 5.20; since 5.21.0 it reads `--roster-primary-700-ink`, as below.) The `primary` fills of `Card`,
`Dialog` and, since 5.8.0, `Navbar` read their ink token too: Navbar's bar,
brand and active link take `--roster-primary-700-ink`, and its other links and
menu button the same ink at 80%. Each keeps white in dark mode, where its fill
is a dark step the ink doesn't describe. A primary Navbar looks different even
with no ink set: its links were `gray-300` and its active link `primary-400`,
which was 4.04:1 on Roster's own primary, under the 4.5 text needs. Now they
are white at 80% and white, the active one still semibold.
Replace the rule with the token:

```css
/* before */
.rst\:bg-primary-600.rst\:text-white { color: #10142e; }

/* after — and it covers hover and dark mode, which the rule above did not */
:root { --roster-primary-600-ink: #10142e; }
```

`LiquidTabs` followed later (now `Tabs`' liquid variant): its active label
reads `--roster-lt-text-active`, which defaults to `--roster-primary-500-ink`,
the ink of the pill's default fill. A rule naming `rst:text-white` on a tab
stops matching; a rule on `[role="tab"][aria-selected="true"]` still does. If
you repaint the pill with `--roster-lt-pill`, set `--roster-lt-text-active` to
match it.

**If you pass a foreground through `className`, add the hover modifier.** Solid
variants now carry `hover:text-*`, and `tailwind-merge` resolves conflicts per
modifier, so a bare `rst:text-black` no longer holds through hover. Write
`rst:text-black rst:hover:text-black`, or set the ink tokens instead.

The `Foundations/Solid fill contrast` story measures rendered elements rather
than tokens, as painted: each text's color through its own opacity and every
ancestor's, over every background behind it. Pointing it at your palette
reports _your_ ratios.

Note also that a solid fill's contrast against the surface _behind_ it is a
separate requirement (WCAG 1.4.11, 3:1) and is not covered here. Solid amber on
a white page is 1.67:1, so it has effectively no visible edge.

Form controls **are** covered for that requirement, separately: see
`--roster-control-border` under [Control surface colors](#control-surface-colors).

### Quiet text is a quieter ink

Secondary text in Roster gets its own color, not `opacity-*` on the text's
color. A check that reads `getComputedStyle(el).color` scores faded text as if
it were solid: `SegmentBar`'s legend percent, at `opacity-60` through 5.19,
read 7.63:1 that way and painted 2.88:1 on white, under AA's 4.5:1 for its
12px.

**Upgrading to 5.20.0 changes colors, never a size.** `SegmentBar`'s percent is
`gray-500` in light (5.99:1 on white) and, in dark, `gray-400` with 30% of
`gray-500` mixed in (6.15:1 on `gray-950`, 5.45:1 on a dark `Card`; `gray-400`
where `color-mix` isn't supported). It stays a step quieter than its label,
which doesn't change. `Stat`'s source drops its `opacity-75`, so it's
`gray-500` and `gray-400` at full strength (5.99:1 and 6.93:1). Both read the
gray tokens, so a retinted ramp moves them. No element, test id or size
changes, so a rule of your own on `[data-testid="segment-bar-legend"] > span >
span:last-child` still matches; one keyed on the percent's old `rst:opacity-60`
class doesn't. If your `--roster-gray-400` sits within about 0.4 of 4.5:1 on
your dark surface, no quieter step passes there; keep your own color on the
percent.

Three more move a step: `Alert`'s and `CallToAction`'s close icons sit at 70%
opacity, not 60% (3.60:1 and 3.41:1 at their lowest, against 3:1 for an icon;
2.91 and 2.86 before), and `CollapsibleSection`'s toggle takes a stronger ink
on hover (`primary-600`, dark `primary-300`) instead of fading to 80%, which
read 4.15:1.

`src/text-opacity.checks.stories.tsx` measures every Roster text and icon that
carries an opacity or an alpha, as painted, and `src/text-opacity.test.ts`
fails on any new one until it's measured there. None falls under its bar since
5.21.0.

#### Upgrading to 5.21.0

**Five components change how they look, on purpose.** Each fell under its
contrast bar on 5.20.0, so each moves however you use it. Sizes change only
where a target was too small.

- **`AvatarStrip`'s dismiss is a 24px round button** with a drawn ✕, in the
  "+N" chip's ink: `gray-500`, `gray-400` in dark (5.99:1 on white; the text
  "✕" at half strength was 1.54). It draws Roster's ring, and with a `label`
  it's described by it, so a screen reader hears what it dismisses. The
  avatars and label move about 12px right: the glyph was 12px wide in
  Chromium and 10 in WebKit.
  `onDismiss`, `labels` and the test ids don't change. It imports nothing from
  Font Awesome.
- **Every field's icon slot takes the ink its variant gives its placeholder**:
  in `outline`, the text token at 65%, so it follows the surface you chose
  your text for; `white` is `gray-500` (dark `gray-400`); `slate` is `gray-400`
  in dark. `soft`, `ghost` and an error don't change. An icon you pass inherits
  it, so a control of your own in `endIcon` needs no fade: the slot passes 3:1
  (5.44:1 at its lowest, where `gray-400` was 2.52). On 5.21.0 an error on
  `slate` in light still read 1.61:1, its typed text 1.24; 5.22.0 fixes both
  (below). `iconVariants`, which is
  exported, carries the new classes. `PasswordInput`'s toggle drops its
  `opacity-70` (1.85:1 on 5.20.0) and takes the field's text ink on hover;
  disabled, it still dims to 40%.
- **`Footer`'s links take the variant's text at full strength**, the ink the
  copyright line beside it already passes with (5.74:1 at the lowest, from
  3.04). Hover underlines them, and focus draws Roster's ring. `primary` sets
  its own ring on its subtree, `primary-400` on its own fill, as `Dialog`'s
  `primary` does. A rule keyed on the links' `rst:opacity-70` stops matching.
- **`ActionBar`'s fills hold their text.** `primary` is `Dialog` primary's
  solid surface: `primary-700` with `--roster-primary-700-ink`, dark
  `primary-950` with white, and Dialog's ring and control tokens on its
  subtree (white on `primary-700` at 50% was 2.77:1, the subtitle 2.33).
  `default` and `soft` go from 50% to 90%: the bar is sticky, and over a dark
  photo at 50% its title read 4.43:1. The subtitle drops `opacity-80` for
  `gray-700`, `gray-300` in dark, or the bar's own ink on `primary`. A
  foreground you set on the bar through `className` no longer reaches the
  subtitle on `default`, `soft` or `transparent`; color the node you pass as
  `subtitle`. If you override the primary fill, yours still wins.
- **`MatchupCard`'s losing side fades only its logo.** Its pick count and
  score take `gray-500`, `gray-400` in dark, at full strength (the faded score
  was 3.35:1, now 5.99), and the "-" between the teams gets the dark step it
  was missing. Hover in dark is `gray-800`, on Roster's ramp, not `slate-800`.
  Focus draws Roster's ring. Each team's result is also said after its name,
  hidden ("won", "lost" or "tied"); replace the words with `labels`.

#### Upgrading to 5.22.0

**Fields in an error keep their red in every state, and every field has an
edge.** These are contrast fixes, so they move however you use the fields. No
size, element or prop changes.

- **Every chevron takes its field's slot ink**, in `Combobox`, `Select` and
  `MultiSelect`: the ink the field's icons and placeholder take, and the
  error's in an error. It was `gray-400`, dark `gray-500`, whatever the field:
  2.31:1 on a `soft` trigger, 1.71 on a hovered dark one. Now the lowest is
  4.77 in light and 4.07 in dark, both on a hovered trigger, and 3.71 in an
  error, on light `slate`. This is the one change on a field with no error, and
  it reaches every one of the three.
- **An error keeps its red at rest, hovered and focused.** Focused, an
  `outline`, `white` or `soft` field used to trade its red border for the blue
  focus border under a red ring, a `MultiSelect` showed no red at all, and a
  hovered `ghost` Select turned its chosen text gray. Now the edge and the
  typed or chosen text stay red, and focus shows by the ring, in red: a 2px
  ring on Input, PasswordInput, Combobox and Textarea, a pixel heavier edge on
  Select and MultiSelect.
- **No field changes its fill while in an error.** `soft`, `slate` and `ghost`
  fields stop tinting on focus, and `white`, `soft`, `slate` and `ghost`
  triggers stop tinting on hover. The lighter fill was what sank the red: a
  hovered dark `soft` Select's chosen text read 3.71:1.
- **In dark, an error's edge is `error-400`**, not `error-500`: the border,
  Select's and MultiSelect's edge, Textarea's focus ring and CheckboxGroup's
  `panel`. `error-500` read 2.74:1 on a dark `Card`, where it's an `outline`
  field's only edge; `error-400` reads 6.32. Light doesn't change.
- **`PasswordInput`'s toggle in an error hovers to `error-300` in dark**, a
  step lighter, as light hovers a step darker. It hovered to its own rest ink.
- **`slate` in an error takes the dark-surface reds in light too**, being dark
  in both themes: typed text `error-300`, the icon slot and chevron
  `error-400`, the toggle's hover `error-300`. Its typed text read 1.24:1 and
  1.09 focused; now 5.41, and the icon 3.71.
- **Dark `slate` draws a `gray-400` edge**, where it had none (1.00:1 on a
  dark `Card`). Light's `gray-700` fill is its own edge.
- **`white` draws its edge with the field-border tokens**, as `outline` and
  `soft` do: `--roster-control-border`, and `--roster-control-border-focus`
  for Input's, Combobox's and Textarea's focus border. By day the `gray-300`
  hairline (1.49:1 on white) becomes `gray-500`; at night `gray-700` becomes
  `gray-400`, and the focus border `primary-400`. A field-border token you set
  now reaches `white` too. Its fill, text and placeholder don't change.

`inputVariants`, `iconVariants`, `selectTriggerVariants` and
`textareaVariants`, which are exported, carry the new classes. If you build a
field from one yourself, merge the result with tailwind-merge under the `rst`
prefix, as Roster does: in an error both the variant's focus border and the
error's come out, and the merge is what drops the variant's.

### Focus

Every focusable control draws the same ring: `--roster-ring` for the ring
itself, `--roster-ring-offset` for the 2px band that separates it from the
control's own fill. Both flip with the theme — `primary-500` on white in light,
`primary-400` on `gray-950` in dark — which puts the indicator at 6.37:1 and
7.31:1 against the surface either side of it, where WCAG 1.4.11 asks for 3:1.

Both tokens follow the **page**, which is right until a component deliberately
inverts against it. `Dialog`'s `slate` and `primary` are dark whatever the page
is doing, so on a light page they were handing their contents the light-mode
ring: `primary-500` on `gray-700` is **1.61:1**, and the white offset behind it
was 10.27:1, making the gap the most visible part of the indicator. Those two
variants now set both tokens on their own subtree, so a field inside them gets
3.80:1 and 4.04:1 instead. `white` and `glass` are left alone because they
follow the page like everything else.

If you build your own inverted surface, do the same on it:

```css
.my-dark-panel {
  --roster-ring: var(--roster-primary-400);
  --roster-ring-offset: /* that panel's own background */;
}
```

Retint it for your own accent:

```css
:root {
  --roster-ring: #7c3aed;
}
.dark {
  --roster-ring: #a78bfa;
}
```

Set it in **both** scopes. Roster's own `.dark` rule has the same specificity,
so a `:root`-only override is wrong in dark mode one way or the other
([Dark mode and `:root` overrides](#dark-mode-and-root-overrides)).

**One exception: `Button`'s `tint`, `tint-subtle` and `plain` keep the browser's
own outline.** A tint's edge is a 1px box-shadow ring, and Roster's ring is a
box-shadow too, so it would replace the edge: on one tile the edge read as the
ring's own color and focus nearly vanished. The browser's outline draws outside
the box, so it doesn't. `plain` keeps it for the same look as a native text
button. Other variants on a tile keep Roster's ring, and so do the bordered
tiles of `RadioTileGroup`, which have no ring edge for it to replace.

The band matters more than it looks. Without it the ring sits directly on the
fill, and a `primary-500` ring on a `primary-600` button is 1.37:1 — which is
why the ring and its offset are a pair rather than two independent knobs.

**A row in a popup marks focus with the ring too.** The focused row in `Menu`,
`Select`, `Combobox` and `MultiSelect` keeps its soft primary tint and adds a
2px inset ring in `--roster-ring`. The tint alone was the indicator until
5.11.0, and it measured 1.17:1 against the panel in light and 1.03:1 in dark
on Roster's own defaults: a keyboard user couldn't see where they were. The
ring follows the token you already set against your own surfaces, so it holds
wherever the panel is: 6.37:1 and 5.61:1 on the defaults. If you set
`--roster-popover-bg` to a surface `--roster-ring` doesn't contrast with, set
the ring with it. In `Menu` the ring shows for keyboard focus only, because the
pointer moves focus there too. Headless UI's popups mark the keys' row and the
pointer's alike, so in theirs it shows on hover as well.

**Keyboard focus shows in Safari too.** Every ring is drawn on Roster's
`focus-visible` variant, which matches the engine's own `:focus-visible` or an
element marked `data-key-focus`. WebKit doesn't match `:focus-visible` on an
element a script focuses in answer to a key once the page has been clicked.
Escape handing focus back to a menu's or a select's trigger, or to a dialog's
opener, and a radio group's or tabs' arrows all drew no ring in Safari after
a click. A small tracker marks those elements: keyboard mode starts on a navigation key (Tab, Option+Tab, the
arrows, Escape, Enter, Space, Home, End, PageUp, PageDown) and ends on pointer
input, and it marks only what Chromium's own `:focus-visible` already matches,
so Chromium's rings are unchanged. It runs while a component that moves focus
is mounted (Menu, the select family, Dialog, Sheet, RadioGroup, Tabs,
Slider and the rest), on one set of document listeners.

**A press on a button's label or icon is the button's.** In Safari a press whose
target is an element inside a button, a span or an icon's svg, doesn't count as
the mouse's, so the next thing a script focused drew a ring: through 5.24.0 a
dialog closed with the mouse ringed what opened it. Now nothing in a `Button`
takes pointer events, so the press lands on the button, and the same goes for
`MenuButton plain`, `Disclosure`, `MatchupCard`, `PasswordInput`'s reveal, and
the dismiss or close of `Alert`, `Toast`, `AvatarStrip` and `Dialog`. The
button's own handlers, `title`, cursor and tooltip are untouched. A child of a
`Button` that needs a handler, a `title` or a `hover:` style of its own can take
`pointer-events-auto`, and a press on it then rings in Safari again. A link
draws that ring in Safari whatever it holds, `buttonVariants` on one included:
that one is the browser's (`src/press.checks.stories.tsx`).

Your own components' rings come from your Tailwind, not Roster's, so they
don't follow the mark on their own. To have them do the same, redefine the
variant in your stylesheet as Roster does:

```css
@custom-variant focus-visible (&:is(:focus-visible, [data-key-focus]));
```

The variant is enough for your rings on a page where one of Roster's
components has the tracker running. A control of your own that moves focus by
script in answer to a key, arrows around a hand-drawn wheel or a grid that
roves its own focus, shouldn't count on one: call `useKeyFocus()` in it, and
the tracker runs while it's mounted. The listeners are shared, so it costs
nothing beside Roster's own components. `KEY_FOCUS` is the attribute's name,
for a selector or a test.

```tsx
import { useKeyFocus } from "@blakesteve/roster";

function Wheel() {
  useKeyFocus();
  // arrows move focus between the stops with stop.focus(); rings on focus-visible:
}
```

### Motion

Two hand-rolled utilities, both of which stop for `prefers-reduced-motion`.

`animate-in` is the entrance, composed from modifiers the way
`tailwindcss-animate` does it — one keyframe reading four custom properties, and
each modifier setting one, so `fade-in-0 zoom-in-95 slide-in-from-top-2` combine
into a single animation rather than three fighting over `transform`. `Tooltip`
uses it, keyed off Radix's `data-side` so the panel always rises from the side it
is anchored on.

The suffixes are that plugin's, kept so anyone arriving from it keeps their
vocabulary. Each one is the value the modifier animates from: `-0` is an opacity,
`95` is a scale percentage, and `-2` is a step on Tailwind's spacing scale, so
`slide-in-from-top-2` starts `0.5rem` above its resting position. Only the steps
Roster's own components need are implemented; adding `-4` or `zoom-in-90` is one
line each.

`animate-in` on its own does nothing, by design: with no modifier the keyframe's
start values are the element's resting state. It is the engine, and a modifier is
what gives it somewhere to start. It fills `backwards`, so `animation-delay` can
stagger a group without every item flashing at rest first.

The default duration is 150ms, matching the plugin. At that speed a `-2` slide
covers 8px, which is right for a tooltip and reads as a twitch on anything
larger — `Foundations/Motion` in Storybook has controls for duration, easing,
direction and stagger to find what suits a bigger surface.

It is hand-rolled rather than a dependency: seven utilities does not justify a
package in a library that ships compiled CSS, and it keeps the stylesheet
self-contained — the same reasoning as not bundling a preflight.

`Sheet` has its own knobs, beside those: `--roster-sheet-enter-duration`
(280ms), `--roster-sheet-leave-duration` (200ms), the two matching easings, and
`--roster-sheet-fade-duration` (150ms), which is the whole of its motion under
reduced motion: a fade, with no slide. Set them at `:root`; they are the same in
both schemes, so they are not redeclared under `.dark`. Its backdrop is
`--roster-backdrop`, shared with `Dialog` ([Shape](#shape)).

`animate-shimmer` is a highlight travelling across a base, used by `Countdown`'s
`gradient` variant. Retint it with two variables:

```css
:root {
  --roster-shimmer-base: #084063;
  --roster-shimmer-highlight: #9bcce9;
}
.dark {
  /* … */
}
```

The base is what carries the text whenever the highlight is elsewhere, so it has
to be readable on its own — it is also all you get under reduced motion, where
the sweep stops and the highlight parks off-frame. The highlight is deliberately
exempt from that bar: it is a specular pass on screen for a fraction of a second
per glyph, and holding it to 3:1 would flatten the effect.

`Spinner` holds still under reduced motion: the arc still reads as loading, and
its `label` (default "loading") says so.

The loading system has its own: `--roster-skeleton` and
`--roster-skeleton-highlight` are the skeleton's fill and the light that
crosses it, and the empty part of every progress bar (gray-200 and gray-100,
gray-700 and gray-600 in dark). Four durations, unset by default, change the
pace: `--roster-skeleton-duration` (1.8s, the shimmer),
`--roster-skeleton-pulse-duration` (2s, the pulse),
`--roster-progress-travel-duration` (1.4s, the indeterminate pill) and
`--roster-dots-duration` (1.2s). `--roster-skeleton-pulse-opacity` (0.5) is
how far a pulse fades. Under reduced motion all of them stop on a resting
frame. `--roster-skeleton-radius` rounds skeleton blocks without touching the
shared radius scale (see Skeleton below).

### Scrollbars

`custom-scrollbar` gives any scrollable surface a slim themed scrollbar.
`Textarea` carries it already.

```css
:root {
  --roster-scrollbar-thumb: #0f6498;
}
.dark {
  --roster-scrollbar-thumb: #5ea3de;
}
```

Set it in both scopes, for the reason in
[Dark mode and `:root` overrides](#dark-mode-and-root-overrides).

The default sits close to what the browser already draws, on purpose: a
component library should not repaint your scrollbars merely for being installed.
Color is the part that works everywhere. The 8px width and inset-pill thumb live
in a `::-webkit-scrollbar` block that only legacy engines reach. Every current
browser honors `scrollbar-width` / `scrollbar-color`, and drops the WebKit
pseudo-elements for any element that sets either of them, so on anything modern
`thin` is the whole shape control available.

### Control surface colors

`Input`, `PasswordInput`, `Textarea` and `Select` read these variables, so a
consumer can repaint a form control without restating the class list. Both
`outline` and `soft` read the border: `soft` used to be borderless and lean on
its fill alone, which fails the moment the fill matches the surface — a `soft`
field inside a `white` Dialog in dark mode was exactly 1.00:1 and invisible
until focus.

```css
:root {
  --roster-control-border: #65635f; /* gray-500 */
  --roster-control-bg: transparent;
  --roster-control-text: #1c1917;
  --roster-control-border-focus: #0f6498;
}
.dark {
  --roster-control-border: #a8a29e; /* gray-400 */
  --roster-control-bg: transparent;
  --roster-control-text: #f5f5f4;
  --roster-control-border-focus: #5ea3de; /* primary-400 */
}
```

`--roster-control-border` is the one token here whose two scopes hold different
values, and that is deliberate. WCAG 1.4.11 asks 3:1 to identify a control, and
a border has to move opposite its surface to get there: gray-500 reaches 5.99
on white but only 2.53 on a gray-800 Dialog, while gray-400 reaches 6.01 there
and 2.52 on white. No single step of the ramp clears 3:1 both ways. The old
gray-300 / gray-700 pair was 1.49 and 1.48 — a hairline rather than a boundary.

Set them in both scopes, for the reason in
[Dark mode and `:root` overrides](#dark-mode-and-root-overrides).

Three of the four still default to what the components used to hardcode.
`--roster-control-border` does not — the 1.4.11 pass moved it two ramp steps —
so installing this version **does** change how your fields look, deliberately. The error state and the
focus ring are deliberately not on tokens — the ring is already
`--roster-ring`, and error styling should stay recognizably an error. The
placeholder has no token of its own: in `outline` it is `--roster-control-text`
at 65%, so it follows the text to whatever surface you chose it for and stays
above 4.5:1 there (5.46:1 on a white page, 7.76 on the dark one, 5.02 inside a
`slate` Dialog). An error no longer recolors it.

Not every control uses every token: `Select` takes the first three, because
focus on its trigger is the shared `--roster-ring` rather than a border color,
and it draws the border as a ring rather than a border.
One family rather than one per component is deliberate — these controls sit in
the same row of the same form and are drawn to look identical, so being able to
repaint one and not the other would be a bug, not a choice.

`outline` reads all four. `soft` reads the border, and `white` the border and
the focus border, because a boundary is the one thing a filled field cannot
supply for itself on an arbitrary surface. Their fills, text and placeholders,
and all of `slate` and `ghost`, stay opinionated: each names a concrete
surface, and a token that meant something different in each would not be a
token. `Checkbox` reads the border too, for its unchecked box, and since
5.31.1 `Switch` reads it for its off track's 2px edge. The fill alone was 1.26:1
on white, with a white thumb 1.26:1 on it; the edge is 5.99:1 there, and 6.01 on
a gray-800 surface in dark. Checked, the edge goes transparent and the track is
its fill to the edge, as before. Nothing moves: the border was always in the
box. A theme that sets `--roster-control-border` sets the Switch's edge with
it, so check that value at 3:1 against the surfaces your switches sit on.
Historically
`outline` was the only reader, and it carries no hover fill.

One caveat worth knowing before you lean on these: like `--roster-card-*`,
`--roster-nav-*` and `--roster-footer-*`, they are declared outside
`@layer roster` and resolved at `:root`. A host that declares its override
inside `@layer base` is outranked, and a ramp overridden on a subtree rather
than the document root will not reach them unless that subtree carries
[`data-roster-scope`](#a-region-with-its-own-palette).

### Floating surface colors

`Select`'s menu, `Dialog`'s `white` variant and `Tooltip`'s `themed` variant
read these, so one palette covers every panel that floats over the page.

```css
:root {
  --roster-popover-bg: #fff;
  --roster-popover-border: #e7e5e4;
  --roster-popover-text: #1c1917;
}
.dark {
  --roster-popover-bg: #292524;
  --roster-popover-border: #44403c;
  --roster-popover-text: #f5f5f4;
}
```

Separate from `--roster-control-*` on purpose, and the default is the reason:
`--roster-control-bg` is `transparent`, which is right for a field drawn on a
page and actively broken for a panel drawn over one. A control and the menu it
opens are also legitimately different surfaces in plenty of palettes.

**Set these at `:root`, not on a container.** The menu and the tooltip bubble
are portaled to `<body>`, so they are not descendants of whatever you rendered
the component inside: properties set on a wrapper reach the trigger and stop
there, and the result is a themed trigger opening an unthemed panel, which is
the exact problem this family exists to fix. Any ancestor of `<body>` works:
`:root`, `html.dark`, or inline on `<html>` all reach every panel. Set them in
both scopes too, for the same reason the control family needs both.

Where each component takes them, and why not everywhere:

- **`Select`'s menu** has no variants, so it reads all three outright — panel
  fill, hairline, and the option labels, which are `text-inherit` so the text
  token actually reaches the only text in the panel.
- **`Dialog`** takes them in `white` only. `slate`, `primary` and `glass` each
  name a specific surface, and a token that meant something different inside
  each name would not be a token. The defaults are `white`'s previous values
  exactly, in both schemes, so nothing moves.
- **`Tooltip`** has a `themed` variant that reads them. Its `dark` and `light`
  variants are untouched: `dark` is the default, an inverted bubble that
  deliberately reads the same on a light or a dark page, and pointing that at a
  token whose light default is white would not theme it, it would delete it.

One appearance change ships with this: `Select`'s menu ring moves from
`black/5` to `--roster-gray-200` in light mode, which is the hairline the rest
of the library already draws.

### Reaching the control

`className` on a field component lands on the outer `Field` wrapper. That is
right for layout — width, flex, margins — and useless for anything else: it
cannot reach the element that draws the border, the height or the font.

Every field therefore has a second prop, **named for the element it reaches**:

| Component      | Wrapper     | The control itself   | Other inner parts   |
| -------------- | ----------- | -------------------- | ------------------- |
| `Input`        | `className` | `inputClassName`     | —                   |
| `PasswordInput`| `className` | `inputClassName`     | —                   |
| `Select`       | `className` | `triggerClassName`   | `optionsClassName`  |
| `Textarea`     | `className` | `textareaClassName`  | —                   |
| `Combobox`     | `className` | `inputClassName`     | `optionsClassName`  |
| `CheckboxGroup`| `className` | —                    | `optionsClassName`  |
| `RadioGroup`   | `className` | `radioClassName`     | `optionsClassName`, `optionClassName`, `labelClassName`, `optionLabelClassName`, `descriptionClassName`, `messageClassName` |
| `Slider`       | `className` | `trackClassName`     | `thumbClassName`, `chipClassName`, `labelClassName`, `messageClassName` |
| `RangeSlider`  | `className` | `thumbClassName`     | `trackClassName`, `chipClassName`, `labelClassName`, `messageClassName` |

`CheckboxGroup` and `RadioGroup` have no single "control" to reach, since they
hold one per option, so `RadioGroup`'s `radioClassName` lands on every radio
rather than on one.

`CheckboxGroup`'s options container was `panelClassName`, which named a variant
rather than the element it reaches. Both groups now use `optionsClassName`.
`panelClassName` still works and is deprecated; pass both and the current name
wins.

`Select` is the first component with two styleable inner parts, which is the
case the naming scheme was chosen for: `optionsClassName` reaches the popup
panel. One caveat that is a property of Headless UI rather than of this prop —
the panel's `max-height` and `overflow` are written inline by its `size`
middleware, so a height passed here lands in the class list and is outranked.
To cap the menu, set the variable that inline rule reads:
`optionsClassName="rst:[--anchor-max-height:20rem]"`.

The names differ on purpose. A single `controlClassName` would name a concept
rather than an element, and it breaks the first time a component has two
styleable inner parts — a combobox has an input *and* a toggle. `triggerClassName`
also tells you something true: the thing you are styling is a `<button>`, so
`placeholder:` and `disabled:` behave differently on it than they would on an
`<input>`.

These win over the component's own classes, though not because they come
later in the attribute: CSS ignores that. How depends on the class:

- **An unprefixed class from your app wins by layer.** `cn` keeps it beside
  Roster's, and your app's utilities sit in a layer above Roster's
  ([Cascade layers](#cascade-layers)), so it outranks every Roster class for
  the same property, the component's hover, focus and dark ones included.
- **An `rst:` class wins because `cn` is tailwind-merge** under the `rst`
  prefix: it deletes the component's classes it conflicts with under the same
  variants, and no others. An `rst:bg-white` replaces the component's resting
  fill and leaves its `rst:hover:` and `rst:dark:` fills in place; an
  `rst:p-4` takes both `rst:px-4` and `rst:py-2`. It paints only if Roster's
  stylesheet ships it: an `rst:` class Roster doesn't use deletes Roster's
  and paints nothing.

### Your own `id` and `aria-describedby`

A field's label, helper text and error stay tied to its control whatever you
pass, `Checkbox` aside (below). An `aria-describedby` of yours is added to the
field's own description, never put in place of it.

| Component                              | `id` goes on  | `aria-describedby` goes on                     |
| -------------------------------------- | ------------- | ---------------------------------------------- |
| `Input`, `PasswordInput`, `Textarea`   | the control   | the control, after the helper text or error    |
| `Select`, `MultiSelect`                | the wrapper   | the trigger, after the helper text or error    |
| `Combobox`                             | the wrapper   | the input, after the helper text or error      |
| `RadioGroup`, `RadioTileGroup`         | the group     | the group, after the helper text or error      |
| `CheckboxGroup`                        | the fieldset  | the fieldset, before the helper text or error  |
| `Slider`                               | the slider    | the slider, after the helper text or error     |
| `RangeSlider`                          | the group     | each thumb, after the helper text or error     |
| `Checkbox`                             | the checkbox  | the checkbox, after its `Field`'s description  |

`Checkbox` has no label of its own: it goes in Headless UI's `Field` beside a
`Label`, and the `Field` gives it an id the `Label` points at. Give it an id of
your own only with a `Label` given the same `htmlFor`, or a click on the label
reaches nothing.

**A field given an `id` (5.19.3).** In 5.19.2 and before, an `id` passed to
`Input`, `PasswordInput` or `Textarea` went on the control while its label kept
pointing at the id the field made up. The label still named the control, but a
click on it reached nothing. A passed `aria-describedby` never reached the
control in those three, `Select`, `MultiSelect`, `Combobox`, `RadioGroup` or
`RadioTileGroup`, so it read only its own helper text or error, or nothing.
Nothing to change in your code.

### What an open list is called

An open `Select` or `MultiSelect` list is named by its field: the `label`, or
with no label, an `aria-label` you pass. A screen reader opening "Sport" hears
"Sport", whatever is chosen. Through 5.25.0 the list was named by the button
that opened it, whose text is the value, so it was announced as "Zone 1".

The button is named by its field, then its value: "Sport Zone 1", or in a
`MultiSelect`, "Sports NFL, NBA", the label then every selection. With no
`label`, an `aria-label` you pass names it the same way. Through 5.30.0 that
`aria-label` landed on the field's wrapper, which has no role, and the button
was named by its value alone, "Zone 1". Given both, the `label` names the
button and the list, and the `aria-label` is unused.

`Combobox` does the same. Given no `label`, an `aria-label` you pass
names the input, its open list and its toggle, which says "Show options
for Time zone". Through 5.31.1 that `aria-label` landed on the wrapper, so the
input was named by its placeholder, "Search...", and the toggle said "Show
options". A passed `aria-labelledby` names the input and the list over a
`label`, as it does over a `<label>` in HTML.

### Control heights

`Button`, `Input` and `Select` share one size scale, so they line up when set
side by side in a row:

| `size`    | Height on one line | `Button` padding | `Input` padding | `Select` padding |
| --------- | ------------------ | ---------------- | --------------- | ---------------- |
| `sm`      | 36px               | `px-3`           | `px-3`          | `pl-3 pr-9`      |
| `default` | 40px               | `px-4`           | `px-4`          | `pl-4 pr-10`     |
| `lg`      | 44px               | `px-8`           | `px-4`          | `pl-4 pr-10`     |

Since 5.23.0 a Button whose label wraps grows past its height
([Buttons that wrap](#buttons-that-wrap)); on one line it's the height above.

Padding diverges at `lg` on purpose. A button's label is centered and wants the
room, while a field's text is left-aligned and a wide inset only pushes the
caret toward the middle. `Select`'s right padding is clearance for the chevron,
which is a fixed 14px at every size, so it has nothing to grow for.

`Button` also takes `size="compact"`, 30px: 12px sides and the `xs` text, for a
row of small toggles. `tint` and `tint-subtle` take a size's text and padding and
none of its height, except `compact`'s; `plain` takes only its text, and a tile
takes none of it.

Unit tests assert the three components resolve to the same height at every
shared size, so they cannot drift apart. `Button` also has `xs`, `compact` and `icon`,
which neither field has an equivalent for. `Textarea` is not on this scale — it
is multi-line, so the answer there is a min-height rather than a height. Its
80px min-height holds the default two rows with either pointer. A row is 20px
with a mouse and 24px on touch
([Field text on touch screens](#field-text-on-touch-screens)), so from three
rows a `Textarea` is 4px a row taller on touch: `rows={3}` is 82px with a mouse
and 94px on touch.

#### Field text on touch screens

On a touch screen (a coarse primary pointer) the field's text and placeholder
are 16px, and 14px with a mouse or trackpad. iOS zooms the page when a field
under 16px takes focus, and doesn't zoom it back. The field's height doesn't
change. Don't set a smaller text size on a field.

- **`Input`**, at every size: 16px on a 24px line on touch, 14px on 20px with a
  mouse, at the heights in the table above.
- **`PasswordInput`** is an `Input`, so it follows the same rule.
- **`Combobox`**'s input takes `Input`'s classes, so it follows the same rule at
  every size.
- **`Textarea`**: 16px on a 24px line on touch, 14px on 20px with a mouse. It's
  the one field whose height moves: its 80px floor holds the default two rows
  either way, and from three rows it's 4px a row taller on touch (`rows={3}` is
  94px, against 82px).

An `inputClassName` or `textareaClassName` that sets a text size wins over this
with either pointer, since your app's utilities sit in a layer above Roster's
([Cascade layers](#cascade-layers)). Under 16px, iOS zooms on that field again.
An `rst:` size there is different: `cn` swaps it for the mouse size only, and
the field is still 16px on touch.

A field's label, helper and error text, `Combobox`'s options, `Select`'s and
`MultiSelect`'s buttons, and a file input's button stay as they are: none takes
typing focus, and a file input opens a picker rather than a keyboard.

#### `Input`'s icons

`startIcon` and `endIcon` are centered on the field whatever you pass: an svg,
an icon font's inline element, or a glyph. A glyph is centered by its box;
where its ink sits in that box is its font's.

### Toasts

Mount `Toaster` once near the root, then call `toast` from anywhere:

```tsx
import { Toaster, toast } from "@blakesteve/roster";

<Toaster position="bottom-right" />;

toast.success("Saved");
toast.error("That name is taken");
toast.info("Week 4 matchups are up");
toast.warning("Picks close in ten minutes");
```

It wraps [`react-hot-toast`](https://react-hot-toast.com), which is a **peer
dependency** — install it alongside Roster. It has to be external rather than
bundled: its queue lives in module scope, so a bundled copy would give you two
stores, and toasts fired from your own `import { toast } from "react-hot-toast"`
would silently never appear.

**What mounting it costs.** `Toaster` brings react-hot-toast's own
`Toaster`, Roster's `Toast` with its icons, and Font Awesome's runtime;
`toast` alone is about 3.7 KB. Measured against 5.17.0's build (esbuild,
minified, gzipped), mounting it adds about 34 KB to a page that uses nothing
else from Roster, 25 KB beside a `Button`, and under 4 KB beside a `Dialog`,
which already carries Font Awesome. Mounted in a root layout, every page pays
that for a message most visits never see.

To pay only when there's something to say, mount it on the first toast. The
queue is react-hot-toast's module-level store, so a toast raised while the
host is still loading waits there and shows when it arrives:

```tsx
// toast-host.tsx: loaded on the first toast, never before.
import { Toaster } from "@blakesteve/roster";
export default function ToastHost() {
  return <Toaster position="bottom-right" />;
}
```

```ts
// notify.ts: call these instead of `toast` directly.
import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { toast } from "@blakesteve/roster";

let host: Promise<void> | null = null;
function mountHost() {
  host ??= import("./toast-host").then(({ default: ToastHost }) => {
    const el = document.createElement("div");
    document.body.append(el);
    createRoot(el).render(createElement(ToastHost));
  });
}

export const notify = {
  success: (message: string) => (mountHost(), toast.success(message)),
  error: (message: string) => (mountHost(), toast.error(message)),
};
```

Mounted in its own root like this, it follows a `.dark` on `<html>` but not
one scoped to part of your app.

An app already using it keeps its call sites and only changes the import. What changes is
the styling: the toast body is a real `Toast` component reading `--roster-*`
rather than the inline hex each app was pinning.

Two of those four helpers are Roster's own. `react-hot-toast` ships `success`,
`error`, `loading` and `blank` — there is no `info` and no `warning`, so an app
that wants one improvises, and at least one improvised by calling `toast.error`
for `info`.

**Errors are announced assertively, everything else politely.** That is also
Roster's decision rather than the library's: `react-hot-toast` marks every
toast `status` / `polite`, and a polite live region is read when the reader
next pauses — which for a message that disappears in four seconds can mean
never.

**A toast can carry one action,** such as Undo:

```tsx
toast.success("Deleted Wildcats.", {
  action: { label: "Undo", onClick: () => restore(id) },
});
```

It's a small outlined `Button` after the message, 28px drawn and 44px to
press, the same in every app. Its label and border are the toast's own text
color, so it reads on every tone and fill: 4.5:1 or better for the label,
hovered too, and 3:1 for the border, soft and solid, light and dark. Where the message and the button don't fit on
one line, at 320px and 200% text say, the button drops under the message.

- **Pressing it** runs `onClick` once and dismisses the toast. Return `false`
  from `onClick` to keep the toast up and the button live, for an action that
  can be tried again.
- **It stays up ten seconds** (`ACTION_TOAST_DURATION`) unless you pass
  `duration`, long enough to read the line and reach the button. A
  `toast.loading` stays until it settles, as without one. While the pointer is
  over a toast or focus is inside it, it doesn't time out.
- **The label is read with the message,** in the toast's live region. A
  keyboard user reaches the button by Tab from the end of the page, since the
  queue is the last thing in `<body>`.

**A leaving toast takes no press and no focus.** A dismissed toast stays on
the page for a second, faded out over the first 200ms. From the moment it
starts leaving it's `inert`, so a second press on its button, a double click
or a tap during the fade, lands nowhere. Through 5.32.0 it ran again. If focus
was inside the toast, it goes back to where it came from, or to the page when
that's gone or inert.

**The queue renders into `<body>`, not where `Toaster` is placed.** While a
`Dialog` or `Sheet` is open, every child of `<body>` is `inert` and
`aria-hidden` except the dialog layer and anything carrying
`data-roster-toaster`, which `Toaster`'s host does. So a toast fired from an
open dialog is still announced, wherever in the app `Toaster` is mounted.

A toast host Roster does not render, such as `react-hot-toast`'s own
`Toaster`, goes silent while a dialog is open unless it opts in. Wrap it in an
element that is a direct child of `<body>` (render it through a portal if it is
mounted deeper) and carries the attribute:

```tsx
<div data-roster-toaster="" style={{ display: "contents" }}>
  <Toaster />
</div>
```

Two consequences of rendering into `<body>`:

- `--roster-*` tokens set on a wrapper inside your app do not reach the toasts.
  Set them on `:root`. A scoped `.dark` is carried across.
- Anything else another library mounts straight into `<body>` while a dialog
  is open, such as a date picker's or an autocomplete's popup, is inert too,
  so it can't be clicked. Roster's own popups render into Headless UI's portal
  root and are unaffected.

`variant` on `Toaster` sets the fill for the whole queue:

- **`soft`** (default) — the tinted fill `Alert` uses. Quiet enough that a stack
  does not shout, which is the common case.
- **`solid`** — the `-500` fill and ink token, step for step with `Pill` and
  `Chip`. The one to reach for when toasts land over photography, video, or any
  surface the app does not own: `bg-success-50` is a whisper on a white page
  and illegible over an image.
- **`glass`** — a neutral translucent surface at 60% with a backdrop blur,
  matching `Dialog`'s variant of the same name. The tone lives on the **border
  only**; the surface and the text are neutral for every scheme.

Glass is neutral for a reason, and the border-only tone is the cost. Anything
whose contrast depends on the backdrop is a guess: a colored fill measured
2.60:1, and colored text on a neutral fill measured 2.81:1 — worse. Only the
neutral ink is safe in both directions, at 17.49 over white, 6.14 over black
and 9.22 over a brand color — 60% is as far as that allows, with 4.69 the worst
case in dark. If the tone needs to be unmistakable, use `solid`.

`src/contrast.test.ts` measures the `solid` fills and deliberately does not
measure `glass` — a number there would be a number for one background.

### Anchored popups share their internals

`Select`, `Combobox` and `MultiSelect` open the same panel, and deliberately
so: a combobox that opened a different-looking menu than a select on the same
form is the bug worth preventing. The panel classes, the option rows and the dark-mode carry
live in `src/internal/`, which is **not exported** — its contract is
with those components, not with you. The escape hatch you reach for is
`optionsClassName` on the component itself.

Two things in there are worth knowing about even from outside, because both
look like oversights until you know why:

- **The panel is its control's width, as laid out.** Since 5.23.0 Roster
  measures the control's border box and sizes the panel from it, rather than
  from Headless UI's `--input-width` or `--button-width`, which are the box as
  painted and read every frame. Inside a `Dialog` still scaling in, the
  painted box grew each frame and the panel with it, and floating-ui's
  observer, repositioning it, resized it again in the same frame: a "ResizeObserver
  loop" page error on every open during the entrance, which a test that fails
  on page errors couldn't get past. A list taller than the room below its
  field can still raise floating-ui's own loop, up to a few errors an open
  in both engines; floating-ui has fixed that upstream, and Roster takes it
  with the release.
- **`Combobox`'s list doesn't lock the page.** Since 5.23.0 its options
  aren't modal: Headless UI's default made everything outside the field inert
  while the list was open, the field's own label with it, so the field had no
  name just as someone chose from it. Focus still stays in the input, Escape
  still closes, Tab still picks the active option and moves on, and a click
  outside still closes; the page can now scroll while the list is open.
  `Select` and `MultiSelect`, whose focus moves into the list, are unchanged.
- **The panel sets no `max-height` and no `overflow`.** Headless UI's `size`
  middleware writes both inline whenever `anchor` is set, so a utility would
  lose to it anyway. To cap a menu shorter than the viewport allows, set the
  variable that inline rule reads:
  `optionsClassName="rst:[--anchor-max-height:20rem]"`.
- **The panel is portaled to `<body>`**, so a `.dark` scoped to part of your
  page does not reach it. The panel carries `.dark` itself in that case, and
  only then: when `.dark` is on `<html>` or `<body>` the panel is already
  inside it, and carrying the class would re-declare Roster's palette on the
  panel over your own. Every portaled surface does the same (`Menu`, `Sheet`
  and the toasts too). Custom properties are not carried: set
  `--roster-popover-*` on an ancestor of `<body>`.
- **A row is a click target, and focus is a ring.** Every option row shows
  the pointer cursor, as `Menu`'s items do (a disabled one, `not-allowed`).
  A focused row keeps its tint and adds an inset `--roster-ring`, which is
  what reaches 3:1 against the panel ([Focus](#focus)).

### A Combobox that searches

Since 5.35.0 `Combobox` can hand what's typed to your own search, on a server
say, instead of filtering its `options` itself:

```tsx
<Combobox
  label="Invite members"
  options={results}            // your search's results, shown as given
  value={null}                 // held at null: each pick empties the field
  onChange={(value) => value !== null && addInvite(value)}
  onInputChange={setQuery}     // each change to what's typed, and "" when it resets
  loading={searching}          // false until the first search, not undefined
/>
```

- **`onInputChange` turns the built-in filter off.** An app listening to the
  query is the one filtering, so `options` are shown as given. Pass a `filter`
  too and it still applies. It's called with `""` when the typed text resets,
  once the list has closed after a pick, Escape or a click away.
- **`loading` is said, not only shown.** The list is marked busy and shows
  "Searching…" where it would say nothing matched, and a polite status
  announces the search and then how many came back, or your `emptyMessage`.
  Pass it from the start: a status that appears with its words already in it
  is missed by some screen readers. The words are `labels.searching` and
  `labels.results`.
- **An option's `badge` is part of its name.** `{ value, label, badge:
  "Friend" }` shows a short tag after the label and is announced as "alice,
  Friend". Matching and the input's text after a pick use the label alone.
- **Held at `null`, the value makes a picker of names.** Keep the picks
  yourself, as `Chip`s above the field say, and each pick empties the field
  for the next.
- **`Menu` shares the panel, not the anchoring.** Its panel takes the same
  surface, tokens and dark carry, but `Menu` places itself (see
  [Menu](#menu)), writing its own inline `max-height`. It reads the same
  `--anchor-max-height`, so the hatch above works on `MenuItems` too.
- **`variant="slate"` opens on the dark palette**, in light mode too. That
  variant paints a dark trigger, and its panel was rendering white: a dark
  control opening a white sheet, which is the mismatch `--roster-popover-*`
  exists to prevent. The token family only ever covered the variant that reads
  tokens, and the ones that name a surface were left behind. It reuses the dark
  palette rather than introducing a slate one, because every option state there
  already exists and has already been measured.

### Two ways to select more than one thing

`MultiSelect` and `CheckboxGroup` both hold a set. They are not a fallback for
each other:

- **`MultiSelect`** when the field is one row of a form and the options do not
  need to be read at a glance. It costs a click to see the list, which is what
  makes it the right control for a dialog. Note that the default trigger still
  grows as chips wrap — `maxChips` or `display="count"` is what actually pins
  it to one row.
- **`CheckboxGroup`** when scanning every option matters more than saving the
  space, or when the options arrive in labeled categories. Nothing is hidden
  and nothing needs a click to be read.

Density is the axis, not correctness. The same eight sports are a good
`MultiSelect` in a cramped creation dialog and a good `CheckboxGroup` on a
settings page.

Swapping one for the other is not free, though, and it is worth saying which
parts move. `label`, `helperText` and `errorMessage` are the same three names
in both. The value types are not: `CheckboxGroup` is `string[]`, `MultiSelect`
is `(string | number)[]`, so state typed for one does not assign to the other.
Neither do the options — `CheckboxGroupOption` carries a `description` that
`SelectOption` has no field for, and `CheckboxGroup` additionally accepts
`{ category, options }` groups that `MultiSelect` cannot take at all. Headless
UI's `Listbox` has no grouping primitive, so option groups in the dropdown
would be Roster's to build.

#### MultiSelect

The same Headless UI `Listbox` as `Select`, with `multiple` set, opening the
same panel from `src/internal/popup.ts`. The panel stays open across picks;
clicking a selected option again removes it.

```tsx
<MultiSelect
  label="Sports"
  options={SPORTS}
  value={sports}
  onChange={setSports}
  maxChips={3}
  clearable
/>
```

Selections render as chips in the trigger, and each chip is individually
dismissible without opening the menu. The open list is named by the field's
label, as `Select`'s is (see [What an open list is called](#what-an-open-list-is-called)).

Getting that required a specific structure, and it is the interesting part of
the component. A dismiss control is a `<button>` and `ListboxButton` is a
button, so the chips cannot be its children — that pair is invalid HTML, and
browsers do not rescue it either: React builds the DOM through the DOM API
rather than the parser, which leaves it nested, so it would ship as a focusable
control whose every click also opens the listbox. So the trigger is a **shell**
with the `ListboxButton` stretched `inset-0` across it, and the chips are the
button's siblings drawn on top.

That keeps the button the full-width element, which matters more than it
sounds: Headless UI anchors the panel to the button and Roster sizes it from
the button's width, and a trigger that stops being full width is how `Combobox`
once shipped a 20px unreadable menu. Measured after the change, the panel still
matches the field exactly.

Everything decorative in the shell is `pointer-events-none`, so a click on a
chip's label falls through and opens the menu like the rest of the field. Only
the dismiss controls take their events back. Each is named after its own chip —
a row of buttons all called "Remove" is a row a screen reader user cannot tell
apart — and `removeLabel` takes a function if "Remove NFL" is not the phrasing
you want. The chips are hidden from the trigger's accessible name, which
carries a punctuated summary instead: they are `inline-flex` spans, and name
computation joins them with no whitespace, so "NCAA Football" followed by "NBA"
announced as "FootballNBA".

The chips default to `outline` rather than a soft fill. The default trigger
paints `--roster-control-bg`, which is `transparent`, so a chip sits on
whatever the page is: a `soft neutral` chip is `gray-100`, which on this
library's own `gray-50` page is a 1.04:1 rectangle. It rendered, it measured
correct, and it could not be seen.

`outline`'s identity is a border rather than a fill, but that alone was not
enough either. Chip holds its border to 3:1 against a *page*, and this
component can be told to paint its own surface — `variant="slate"` paints
`gray-700`, byte-identical to the neutral chip's own `gray-700` label, which
rendered chip-shaped holes at 1.00:1. So the chips take `text-inherit` and
`border-current`, in both schemes, and cannot disagree with the surface they
were placed on. The dismiss and clear controls inherit the same way, because
the shell is what carries the trigger's color and they all sit inside it.
Measured across all five variants in both schemes: chip label 9.42 to 18.11,
chip border 4.33 to 8.99, glyphs 5.59 to 8.99.

Each dismiss control's hit area is grown to 31x28 with an invisible `::after`.
The glyph's own box is 15x12, and WCAG 2.5.8 asks 24x24 — the spacing exception
does not rescue it, because the trigger is another target sitting directly
underneath. That fix landed in `Chip` rather than here, so every dismissible
chip gets it.

`maxChips` collapses the tail into a `+N` chip and `display="count"` replaces
the chips with `N selected`, so a field with eight selections does not become
four rows tall. A selected value with no matching option renders as its own id
rather than vanishing from a field that still reports it.

#### CheckboxGroup

Three things it adds over the version one app's form hand-rolled:

- **Each option is a Headless UI `Field`**, so its label is wired to its own
  checkbox and clicking the text toggles it. The pointer cursor sits on the
  label rather than on the row, because the label *is* the hit area: at two
  columns, a short option like `NFL` fills about a quarter of its grid cell,
  and a row-wide affordance would advertise the other three quarters as
  clickable.
- **Each category is a nested fieldset**, so `Football` is the accessible name
  of the group under it rather than a styled `div` a screen reader walks past.
  The heading is still a `<span>`, not a heading element, so it does not appear
  in a screen reader's heading list — the name is reachable by entering the
  group, which is what the nesting buys.
- **`errorMessage` reaches the fieldset** as `aria-describedby`, wired by hand
  rather than through Headless UI's `Description`. `Fieldset` collects
  descendant labels but never calls `useDescriptions` and provides no
  description context, so a `Description` dropped inside one throws rather than
  degrading quietly. Per-option `description` text does go through `Field`,
  which wires it properly — the distinction is real: a group description is
  announced on entering the group, an option's on focusing that checkbox.

  Both `aria-describedby` and `aria-invalid` are set **after** `...props` is
  spread, and the describedby is merged with any the caller passes. Set before,
  a caller's own `aria-describedby` would replace the error association with no
  type error and no warning: a group rendering red text and reporting itself
  valid.

`variant="panel"` draws the enclosing box for the long-list case. It
deliberately does not read `--roster-popover-*`: that family is for surfaces
that float over the page, and this one is in the flow, so it takes `Card`'s
`soft` fill. Its border is two ramp steps heavier than that card's, and that
part is not shared: a card's hairline separates content from the page, while
this one has to read as the wall a scroll region ends at.

`maxHeight` is applied inline rather than as a class, because the useful values
are arbitrary and a Tailwind class built from a prop is a class that does not
exist at build time. A capped panel takes a tab stop of its own — Chrome and
Firefox focus scrollers by themselves now, Safari does not, and a `disabled`
group has no focusable option to tab to at all, so the region would be
unscrollable from the keyboard.

`errorMessage` repaints less here than it does on `Input` or `Select`, on
purpose. `panel` gets an error border; `plain` has no boundary to repaint, so
the message is the whole error state. A checkbox is not the thing that is
invalid — the selection is — so nothing rings the individual controls.

```tsx
<CheckboxGroup
  label="Select supported sports"
  helperText="You can always add more later."
  variant="panel"
  columns={2}
  maxHeight={240}
  options={[
    { category: "Football", options: [{ value: "nfl", label: "NFL" }] },
    { category: "Hockey", options: [{ value: "nhl", label: "NHL" }] },
  ]}
  value={sports}
  onChange={setSports}
/>
```

`onChange` appends and filters rather than rebuilding the array from `options`.
A rebuild sorts the result into declaration order, which reads tidier and
silently drops any selected value whose option has not loaded yet.

### Multi-selection is a checklist, not a menu

`CheckboxGroup` exists instead of a multi-select `Select`, and the reason is
that neither multi-selection UI in the portfolio was ever a dropdown.
One app's form picks sports from a grouped, scrollable checklist with
category headings; another's share form picks tags from a flat row of
toggles. Collapsing either into a menu would have hidden the options behind a
click to save vertical space neither screen was short of, so the component
follows the shape that already worked. A multi-select dropdown is still the
right answer for a list too long to show — when something in the portfolio has
one, that is when to build it.

Three things it adds over the hand-rolled version it replaces:

- **Each option is a Headless UI `Field`**, so its label is wired to its own
  checkbox and clicking the text toggles it. The pointer cursor sits on the
  label rather than on the row, because the label *is* the hit area: at two
  columns, a short option like `NFL` fills about a quarter of its grid cell,
  and a row-wide affordance would advertise the other three quarters as
  clickable.
- **Each category is a nested fieldset**, so `Football` is the accessible name
  of the group under it rather than a styled `div` a screen reader walks past.
  The heading is still a `<span>`, not a heading element, so it does not appear
  in a screen reader's heading list — the name is reachable by entering the
  group, which is what the nesting buys.
- **`errorMessage` reaches the fieldset** as `aria-describedby`, wired by hand
  rather than through Headless UI's `Description`. `Fieldset` collects
  descendant labels but never calls `useDescriptions` and provides no
  description context, so a `Description` dropped inside one throws rather than
  degrading quietly. Per-option `description` text does go through `Field`,
  which wires it properly — the distinction is real: a group description is
  announced on entering the group, an option's on focusing that checkbox.

  Both `aria-describedby` and `aria-invalid` are set **after** `...props` is
  spread, and the describedby is merged with any the caller passes. Set before,
  a caller's own `aria-describedby` would replace the error association with no
  type error and no warning: a group rendering red text and reporting itself
  valid.

`variant="panel"` draws the enclosing box for the long-list case. It
deliberately does not read `--roster-popover-*`: that family is for surfaces
that float over the page, and this one is in the flow, so it takes `Card`'s
`soft` fill. Its border is two ramp steps heavier than that card's, and that
part is not shared: a card's hairline separates content from the page, while
this one has to read as the wall a scroll region ends at.

`maxHeight` is applied inline rather than as a class, because the useful values
are arbitrary and a Tailwind class built from a prop is a class that does not
exist at build time. A capped panel takes a tab stop of its own — Chrome and
Firefox focus scrollers by themselves now, Safari does not, and a `disabled`
group has no focusable option to tab to at all, so the region would be
unscrollable from the keyboard.

`errorMessage` repaints less here than it does on `Input` or `Select`, on
purpose. `panel` gets an error border; `plain` has no boundary to repaint, so
the message is the whole error state. A checkbox is not the thing that is
invalid — the selection is — so nothing rings the individual controls.

```tsx
<CheckboxGroup
  label="Select supported sports"
  helperText="You can always add more later."
  variant="panel"
  columns={2}
  maxHeight={240}
  options={[
    { category: "Football", options: [{ value: "nfl", label: "NFL" }] },
    { category: "Hockey", options: [{ value: "nhl", label: "NHL" }] },
  ]}
  value={sports}
  onChange={setSports}
/>
```

`onChange` appends and filters rather than rebuilding the array from `options`.
A rebuild sorts the result into declaration order, which reads tidier and
silently drops any selected value whose option has not loaded yet.

### One answer, and when it should not be a menu

`RadioGroup` is `CheckboxGroup`'s sibling and deliberately the same component
with one difference: `value` is a `string` and `onChange` receives a `string`,
because a radio group has one answer. Label, per-option `description`, helper
text and error message are the same shape in both, so a form using both does
not read as two libraries.

What it does not carry across is the point. There is no grouped form and no
`maxHeight`:

- **`RadioGroup`** when the options are few and the reader should see all of
  them at once. Two to about six.
- **`Select`** past that. A radio group with enough options to need scrolling
  is a menu that forgot to close, and shipping a scroll cap here would invite
  exactly that.

Both hold one value of the same type, so moving between them is a prop change
rather than a rewrite.

```tsx
<RadioGroup
  label="Who can see this group"
  helperText="You can change this at any time."
  value={visibility}
  onChange={setVisibility}
  options={[
    { value: "public", label: "Public", description: "Anyone can find and join it." },
    { value: "unlisted", label: "Unlisted", description: "Only people with the link." },
    { value: "private", label: "Private", description: "Invite only." },
  ]}
/>
```

**Its name.** `label` names the group, unless you pass `aria-labelledby`: that
names it instead, and `label` still shows, as in `RadioTileGroup`. Through
5.30.0 Headless UI wrote over a passed `aria-labelledby`, with `label`'s id or,
with no `label`, with nothing. A passed `aria-describedby` joins the group's
own description, after the helper text or error.

`orientation="horizontal"` lays the options out in a wrapping row, for the
short scannable set that would otherwise spend three rows of a wide form. It
sets `aria-orientation` to match.

`disabled` dims the whole group: its label, every option and the helper text.
The dimmed text measures under 4.5:1, and a contrast checker such as axe will
say so. That's on purpose: WCAG 1.4.3 exempts text that's part of an inactive
control, and a disabled group is one. The same goes for `CheckboxGroup` and
`RadioTileGroup`.

Every radio is a 44x44 target, and the component is built so that it stays one:
each option's box is sized to contain its own target, which is why the options
can sit close together without a target ever reaching into its neighbor.

That containment is the option's own vertical padding, and `cn` is
tailwind-merge, so it is the one thing `optionClassName` should leave alone. A
background, a border, a radius and horizontal padding are all safe; a `py-*`,
a height, or a `min-h` below `44px` replaces the padding and lets the target
escape the box. Lay the options out across with `orientation` rather than
through `optionsClassName`, for the same reason: the horizontal spacing that
keeps two radios 44px apart rides on that prop.

### One answer, chosen by its picture

`RadioTileGroup` is `RadioGroup` with tiles for options: a picture, a name and
an optional description each, and no radio dot. For choosing between photos,
avatars, swatches or layouts, where people know the options by sight. It's
the same radio group to a keyboard and a screen reader: one tab stop, the
arrows move and choose (wrapping, and skipping a disabled tile), Space
chooses, and Home and End go to the first and last tile. `value`, `onChange`,
`label`, `helperText`, `errorMessage` and `disabled` work as in `RadioGroup`,
and `required` sets `aria-required`.

**Its name.** `label` names the group, unless you pass `aria-labelledby`: that
names it instead, and `label` still shows. An explicit name wins over the
visible one, as `aria-labelledby` wins over a `<label>` in HTML. Through 5.25.0
Headless UI wrote over a passed `aria-labelledby`, with `label`'s id or, with
no `label`, with nothing. A passed `aria-describedby` joins the group's own
description, after the helper text or error.

```tsx
<RadioTileGroup
  label="Cover photo"
  value={cover}
  onChange={setCover}
  options={[
    { value: "harbor", label: "Harbor at dawn", picture: <img src={harbor} alt="" /> },
    { value: "ridge", label: "Pine ridge", description: "Fog in the valley", picture: <img src={ridge} alt="" /> },
    { value: "flats", label: "Salt flats", picture: <img src={flats} alt="" /> },
  ]}
/>
```

A tile is named by its `label` alone. The picture is hidden from assistive
technology so the name isn't read twice, which is why the images above have
`alt=""`.

The arrows follow the tiles' order, not the grid's rows: Down is the next
tile, as Right is. A row is however many tiles fit the width, so moving by
row would change with the window, and the radio pattern a screen reader
announces says Down is next.

**Laying it out.** Two tiles to a row, then three from the `sm` breakpoint.
`columns` takes one count, or a count per breakpoint, where one left out takes
the count below it: `columns={{ base: 2, md: 4 }}`. `minTileWidth="9rem"`
instead fits as many tiles to a row as the group's own width holds, whatever
the viewport. In the default `outlined` look an `<img>` placed directly in the
picture is cropped square, so photos of any shape make even rows; anything
else keeps its own shape, and `pictureClassName` changes either.

**Tinted tiles.** `variant="tinted"` is a bordered tile of icon over name, each
colored by its option's `colorScheme` once chosen: border and fill from the 500
step, name and icon from the 700 step (800 for amber, teal and orange), 300 in
dark. Unchosen, the border is `--roster-tile-border` and the name is a quiet
gray. An icon keeps its own size: no square, no full width.

```tsx
<RadioTileGroup
  variant="tinted"
  label="When do you plan to come?"
  columns={{ base: 1, sm: 3 }}
  value={time}
  onChange={setTime}
  options={[
    { value: "morning", label: "Morning", colorScheme: "amber", picture: <Sun /> },
    { value: "evening", label: "Evening", colorScheme: "purple", picture: <Moon /> },
  ]}
/>
```

**Drawing your own chosen look.** Each tile, the element with `role="radio"`,
carries `data-checked`, `data-disabled`, `data-hover` and `data-focus-visible`,
and takes `tileClassName`. `variant="plain"` drops Roster's edge, fill and
padding, so there's nothing to undo before drawing a frame or a stamp of your
own. Roster's styles sit in a cascade layer below yours, so plain CSS wins
without `!important`:

```css
.cover [data-checked] .frame { box-shadow: inset 0 0 0 3px #1c1917; }
.cover [data-checked] .stamp { opacity: 1; }
```

The focus ring stays Roster's in every look, offset outside the tile, so
it's outside anything drawn on the tile or inside it.

**Tokens.** The `outlined` look reads `--roster-tile-border` and
`--roster-tile-bg` at rest, and `--roster-tile-border-checked` and
`--roster-tile-bg-checked` on the chosen tile, whose edge is drawn two pixels
wide so it differs in weight as well as color. Light and dark values ship in
`roster.css`.

### Dialog

A modal dialog. Focus moves in when it opens, Tab stays inside, Escape and its
close button close it, focus goes back to what opened it, and the page behind
is inert and hidden from assistive technology (a toast still gets through: see
[Toasts](#toasts)). `onAfterClose` runs once it has finished closing.

**A close always leaves.** A close that cuts into the entrance could, now and
then, leave the dialog mounted and invisible over the page, taking every
click: Headless UI's transition stopped waiting before the leave had ended.
Roster now removes a dialog still there after its leave and a short margin,
and `onAfterClose` still runs once. It also waits for the leave: under load,
Headless UI could report a leave over before it had run, and `onAfterClose`
came with the dialog still on screen. Nothing to change in your code; `Sheet`
gets the same. Headless UI tracks the cause in
[#3902](https://github.com/tailwindlabs/headlessui/issues/3902), and
[#3895](https://github.com/tailwindlabs/headlessui/pull/3895) would fix the
stuck dialog: Roster's removal comes out once a Headless UI release carries
that fix.

**A word too long for the title's column breaks inside it**, in the title or
the description: a long name or a link, and at 320px and 200% text most words,
since an `md` dialog's title has 86px there beside the close button. Through
5.28.0 the longest word set the column's width and pushed the close button out
of the panel, which cut it off. Titles that fit wrap where they did.

**The dialog has a box.** The element carrying `role="dialog"` is the
viewport's box, in either layout, so a test that finds the dialog by its role
and checks it's visible (Playwright's `toBeVisible`, say) finds it open. In
5.16.0 and before, the default layout's was a wrapper with no height, which
read as hidden; `Sheet`'s was too, and is fixed the same way. Nothing on
screen moves, and a click outside the panel still closes it.

**One opened as another leaves.** A `Dialog` or `Sheet` opened while another is
still leaving holds the page from its first frame, so the other one's focus
restore can't move focus out onto the page. An opener in the toast host, which
stays live, could take it through 5.19.3: one opened from a toast gave focus
back to it as it left, out of whatever opened in its place. From 5.19.4 focus
ends in the new one. On the way it passes through the opener: Headless UI's
give-back puts it there as the first one unmounts, and Roster puts it back a
microtask later, before anything paints. Nothing on screen shows it; a
`focusin`, `focus` or `blur` listener sees both moves. In 5.19.0 and before, a `Sheet` that mounted already open,
as one whose code loads on its first open does, never held the part of the page
it was written in. That part stayed live behind it, and a sheet or dialog
leaving at the same time restored focus onto it as its leave ended. A `Sheet`
now opens a render later, before anything is painted, as `Dialog` already did,
so on that first open it also slides in rather than appearing in place. Nothing
to change in your code.

Such a sheet may also have no opener to give focus back to: Headless UI keeps
the record of what was pressed only once its code has loaded, after the press
that opened the sheet. Remember the press and pass it as `returnFocus`.

**Closed and opened again during its entrance.** A `Sheet` closed while it is
still coming in and opened again a moment later comes back whole. In 5.19.1, and
in earlier releases for any open but one mounted open, a reopen that landed
after the panel's part of the close had ended and before the backdrop's could
bring back the backdrop, holding the page, and no panel, with focus on `<body>`
until Escape or a tap closed it. `Dialog` did the same on any close when a
`className` made its panel's transition end before the backdrop's, and came back
with no backdrop when one made it end after. Nothing to change in your code.

**Focus put elsewhere on close stays there (5.19.4).** Focus the page moves
while a `Dialog` or `Sheet` closes, once the close has rendered (an effect on
`isOpen`, say) or in `onAfterClose`, stays where it's put. Not inside `onClose`
itself: the page is still held behind the dialog then, and can't take focus. In
5.19.3 and before, Headless UI gave focus back to what opened the dialog as the
dialog left the page, wherever focus was by then, and took it from where the
page had put it almost every time. With nothing put anywhere, focus still goes
back to the opener, or to a `Sheet`'s `returnFocus`. One thing remains: focus is
on the opener for a moment, inside the same task and never painted, before it
goes back where it was put. So a page listening for `focusin`, `focus` or `blur`
sees it leave and come back. Nothing to change in your code.

**Opened again during its leave (5.19.4).** A `Dialog` opened again while it is
still leaving takes focus to where a first open starts it: the first element
marked `data-autofocus` that can take focus (one with `tabindex="-1"`, or
disabled, is passed over), or the dialog itself. In 5.19.3 and before, focus
stayed where the close had left it: on `<body>` after Escape, or, in Chromium,
on the close button a click focused. `Sheet` already did this. Nothing to change
in your code.

**Full screen.** `layout="fullscreen"` makes a bare dialog over the whole
viewport, for a photo viewer or a full-screen card: no box, no padding, and no
header or close button of Roster's. Everything inside is yours, a close
included; Roster keeps the focus, the keys and the page behind. `titleHidden`
keeps the title as the dialog's accessible name, announced when it opens,
without showing it.

```tsx
<Dialog isOpen={open} onClose={close} title="Photos" titleHidden layout="fullscreen">
  <div style={{ height: "100%", display: "grid", placeItems: "center" }}>
    <img src={photo.src} alt={photo.alt} />
    <p>{index + 1} of {photos.length}: {photo.caption}</p>
    <Button onClick={previous}>Previous</Button>
    <Button onClick={next}>Next</Button>
    <Button autoFocus onClick={close}>Close</Button>
  </div>
</Dialog>
```

- **The dialog is the viewport.** `className` lands on the full-viewport
  panel. A click anywhere in it doesn't close it: give it your own close.
- **The scrim stays,** retinted by `--roster-backdrop`, and it fades in and
  out without scaling.
- **`size` and `status` don't apply;** `variant` still picks the scrim.
- **A title that isn't hidden** is Roster's `h2`, first in the panel. Most
  full-screen dialogs name themselves on screen and hide it.
- **`titleHidden` works with the default layout too:** the header keeps its
  close button.

**Where focus starts.** On the element marked `data-autofocus`, or a Roster
`Button` given `autoFocus` (Headless UI reads both). With neither, on the
dialog itself. In a photo viewer that's usually Close.

**A sheet sits on a phone's keyboard.** When a field in a `Sheet` takes focus
with the keyboard up, the sheet's bottom is the top of what shows, above the
keyboard, its height is at most what's left there, and the field is scrolled
into view inside it, below the header. The page itself never scrolls. As the
browser pans, the sheet follows; once the keyboard is down it is back at the
bottom, and it moves with no transition, reduced motion or not. In 5.25.0 and
before, the sheet was capped to fit above the keyboard but stayed held to the
bottom of the page, so its bottom, and a field there, sat behind the keyboard
in Safari on iOS and Chrome on Android. Where nothing covers the page (a
desktop, no keyboard, or Chrome's `interactive-widget=resizes-content`, which
shrinks the page itself) nothing moves. A field is an `input` that takes
typing, a `textarea`, a `select` or an editable element: a checkbox or a
button opens no keyboard. Nothing to change in your code.

- **It follows the keyboard, not the focus.** Focus in a field starts it; the
  keyboard going down ends it. A field left while the keyboard is still up
  leaves the sheet where it is, so a tap on a button below the field lands on
  the first try. In 5.29.0 and before, the sheet dropped as the press took
  focus from the field, and the release, and the click, landed on whatever
  was there then, in the iOS Simulator and in both test engines.
- **A long description makes room.** When the header would leave the content
  less than half the sheet, the description moves to the top of the content
  and scrolls with it, and only the title row (the title, `actions` and the
  close button) stays. It keeps the width it had in the header, so it wraps
  the same, and it moves with nothing animating it. That covers the keyboard
  and large text alike: at 320x568 a six-line description left the content
  59px above a 300px keyboard and now leaves 175, and at 375x667 and 200%
  text, with no keyboard, the content went from 32px to 429. A sheet whose
  content fits isn't touched. The title row itself never moves, so on a
  small phone at large text it can still take most of the room: at 320x568
  and 200% it is 224px of the 268 above a 300px keyboard, and at 375x667 and
  200%, 184 of 367.
- **`data-keyboard` is on the panel while it sits on the keyboard,** a field
  left included, and gone once the keyboard is down. Key your own layout off
  it rather than copying the field rule into your CSS, which can't see the
  keyboard: `[data-keyboard] .my-actions { position: static }`.

`Dialog` didn't have this, in either layout: nothing in it changes size with
the keyboard, so the browser's own pan to the focused field lands, and a long
dialog scrolls in its own box.

**A sheet's close button stays on the screen.** When the title's longest word
and the header's `actions` can't sit beside the close button together, the
actions drop under the title, and actions too wide for one line take two. A
word too long for the whole row breaks inside itself. Through 5.31.1 they
couldn't move: at 320px and 200% text, a "Save changes" took the title's room
and pushed the close button 64px off the screen, and a long title ran its words
out over the actions or past the panel. Where everything fits, nothing moves.
Nothing to change in your code.

**A sheet keeps focus where you put it when it's top again.** A sheet opened
from another one can close while that one is still leaving: the second's
close opens the first again and turns its leave around. Through 5.31.1 the
first sheet, top again, moved focus to its Close (or your `initialFocus`)
from wherever you had put it, such as the button that opened the second sheet
in its `onAfterClose`. Now focus already inside a sheet stays there. A sheet
that opens fresh still focuses Close, or your `initialFocus`, as before.

### Disclosure's title

A title shrinks to its row: one that truncates (`truncate` on your text)
ends inside the button, before the chevron, at any width. Through 5.30.0 the
title held its full width, so a long one ran under the chevron and pushed it
past the button.

**A title built from pieces that can't shrink should wrap.** A name and a
`Badge`, an icon and a word, or a count in a row can't get narrower than
their content, so in a narrow row they run under the chevron, since 5.31.0,
instead of pushing it out. Let the row wrap, and the last piece drops under the first:

```tsx
<Disclosure
  title={
    <div className="flex flex-wrap items-center gap-2">
      <span>Subscription</span>
      <Badge size="xs">ACTIVE</Badge>
    </div>
  }
>
  …
</Disclosure>
```

A row that fits is unchanged by `flex-wrap`.

### ModerationQueue

A queue of things waiting for a decision: submissions to approve, reports to
resolve, claims to check before they publish. The app owns the data and every
request; the queue owns the layout, the states, the steps and the keyboard.
**It never fetches.** An action's `run` is the only path from a decision to
the network, and the app says an item has left by removing it from `items`.

```tsx
import { ModerationQueue, QueueEditDialog } from "@blakesteve/roster";

<ModerationQueue
  label="New recipes"
  items={recipes}
  getKey={(r) => r.id}
  itemLabel={(r) => `${r.title}, from ${r.by}`}
  renderMeta={(r) => <Badge size="xs">{r.category}</Badge>}
  renderContent={(r) => <p>{r.method}</p>}
  status={loading ? "loading" : failed ? "error" : "ready"}
  onRetry={reload}
  actions={(a) => [
    { id: "list", label: "List it", done: "Listed", tone: "success",
      run: async (r) => { await api.list(r.id); await reload(); } },
    a.edit({ id: "edit", label: "Edit and list", done: "Listed with edits",
      edit: { title: "Tidy it up", submitLabel: "List it", surface: QueueEditDialog,
              initial: (r) => ({ title: r.title }), Form: TitleForm,
              validate: (d) => (d.title.trim() ? undefined : "Give it a title.") },
      run: async (r, { draft }) => { await api.list(r.id, draft); await reload(); } }),
    { id: "send-back", label: "Send back", done: "Sent back", tone: "danger",
      reason: { prompt: "Why? The cook will see this.", required: true,
                options: [{ value: "duplicate", label: "We already have this one" }] },
      run: async (r, { reason }) => { await api.sendBack(r.id, reason); await reload(); } },
  ]}
/>;
```

**Four kinds of action.** One click (no step). `confirm` asks in place first.
`reason` asks why in place: radios, a note, or both. `edit` opens a form the
app supplies, inline by default or in a Dialog or Sheet (`QueueEditDialog`,
`QueueEditSheet`, separate exports so a queue that doesn't use them doesn't
ship them).

**A reason outranks a confirm.** An action with both asks the reason's
question, and its submit button is the confirmation. A `required` reason asks
for one of its `options`, so the types refuse `required` without them: a
reason that is only a note is `note: "required"`. That makes `QueueReasonStep`
a type rather than an interface (5.8.0), so extend it with `&`, not `extends`.

**Drafts are typed.** An edit's draft is whatever its `initial` returns, and
`validate`, the form and `run` all get that type. Inside JSX, pass `actions` as
a function and write edits with the `edit` it's handed, as above; outside it,
`editAction(…)` does the same in a list typed `QueueAction<Item>[]`. A literal
`{ edit: … }` doesn't compile, because its draft could only be `any`.

What it promises:

- **Only the clicked action is busy, and it keeps focus.** It shows a spinner
  and is `aria-disabled` rather than `disabled`, which would drop focus to the
  page. That item's other actions wait; every other item stays live.
- **A decision that lands and removes the item** is announced in a polite live
  region ("Listed: Smoky red lentil soup, from Dana Okafor. 2 left."), and
  focus moves to the next item, the previous one, or the empty state. Never to
  the page. If the app keeps the item, the announcement drops the count and
  focus stays. `run` may resolve with `{ announce }` to say something else
  ("Already decided by someone else.").
- **A decision that fails** leaves the item where it was with an Alert saying
  why, and focus where it was. Inside a step, the step stays open with its
  draft. A reviewer who moved to another item meanwhile isn't pulled back.
- **Several outcomes in one render are said in one sentence**: "Approved:
  Lentil soup. Approved: Rye crackers. 1 left."
- **Steps are per item.** A reason half-written on one item survives another
  item's decision.
- **Steps take focus and give it back.** Escape or Cancel returns focus to the
  button that opened the step.
- **A blocked step says why, plainly.** A step that can't be submitted yet (a
  reason not picked, an edit with nothing changed) says why in plain text,
  and its submit is described by it. A submit tried anyway decides nothing
  and turns the reason into an error.
- **An item that disappears** (another reviewer, a reload) with its step open
  closes the step without deciding, and is announced once as decided
  elsewhere. Without a step, it moves focus only if focus was inside it.
- **Headings follow the page.** `headingLevel` sets the queue's (2 by default),
  and items sit one below unless `itemHeadingLevel` says otherwise.
- **Phones.** Every button is 44px tall at every width, and nothing scrolls
  sideways at 320px. Nothing animates as an item leaves. In the meta row, a
  Badge too long for the card ends in an ellipsis inside it; through 5.28.0 it
  set the row's width and ran past the card at 200% text.
- **The buttons stack where their labels don't fit.** An item's action
  bar and open step stack their buttons in order, each the full width inside
  the card, with 0.75rem a side instead of `lg`'s 2rem, and still 44px tall,
  and an open step's frame becomes a rule above it. They stack below 9.25rem
  inside the card (a phone at 150% or 200% text), where Cancel and a word as
  long as "Decline" stop fitting the step's frame, and above it wherever the
  item's widest word does: a word in any label its steps can show, Cancel
  included, with a button's padding, inside the frame. A decision that runs
  at once never sits in the frame, so its label doesn't count. "Report to authorities" stacks
  below about 10.5rem at 100% text and 10.2rem at 200%. The bar and the step
  decide together, so opening a decision doesn't restack. Labels keep their
  words: no label runs past the frame or the card. Through 5.30.0 a label
  with a longer word than "Decline" crossed the step's frame a little above
  9.25rem. Above 9.25rem the stacking past "Decline"'s words is measured in
  script, so a page drawn on the server shows it once it has loaded.
- **The queue takes the width it's given,** and never sizes itself to its
  items. In a slot that sizes to its content (`w-fit`, an `auto` grid column,
  a flex item that doesn't grow), give it a width.

Counts for a tab need no API: the app holds the items, so it's
`items.length`, passed as a `Tabs` tab's `count`. `MediaPreview` is the
thumbnail to use in an item: when the image can't render (an expired link, a
format the browser can't draw), it falls back to a link to the original in the
same footprint. It's cropped to a 9rem by 7rem frame; `fit="natural"` gives a
photo its own width at that height instead, for a reviewer who needs to see
all of it, no narrower than the frame and no wider than its container. It
replaces a `w-auto min-w-36` of your own, which keeps a photo 9rem wide in a
column narrower than that: drop it. Either way a preview stays inside a
container narrower than its frame, as at 320px and 200% text.

### FileUpload

Picks files, uploads each one through the app, and shows where each stands.
**It never sends anything itself.** The app passes `upload`, which is called
once per file and returns a promise; FileUpload owns picking, the rules, the
list, each file's state, the keyboard and what a screen reader hears.

```tsx
import { FileUpload } from "@blakesteve/roster";

<FileUpload
  label="Photos"
  helperText="JPEG or PNG, up to 10 photos, 15 MB each."
  types={["image/jpeg", "image/png"]}
  maxFiles={10}
  maxSize={15 * 1024 * 1024}
  validate={(file) => (/\.hei[cf]$/i.test(file.name) ? "Export it as JPEG first." : undefined)}
  upload={async (file, { onProgress, onProcessing, signal }) => {
    const { id, url } = await api.presignPhoto(file.type, { signal });
    await putWithProgress(url, file, { onProgress, signal });
    onProcessing();
    await api.completePhoto(id, { signal });
    return id;
  }}
  onChange={(items) => setPhotoIds(items.filter((i) => i.status === "done").map((i) => i.result!))}
/>;
```

`upload(file, { onProgress, onProcessing, signal })`:

- **`onProgress(fraction)`** from 0 to 1, if the request can report it
  (`fetch` can't; an `XMLHttpRequest`'s `upload.onprogress` can). Without it the
  file reads Uploading with a bar that doesn't give a figure.
- **`onProcessing()`** once the bytes are up and the app's server is working on
  them. The file reads Finishing up until the promise settles.
- **`signal`** aborts when the person removes the file, or the field unmounts.
  Pass it to the request.
- **Resolve** with what the form needs later, an id say; it comes back as that
  file's `result` in `onChange`. **Reject** with an Error whose message says
  why; it's shown, with Try again.
- **Reject with a `FileUploadRejection`** when the file can never be added (see
  below): it's turned away rather than failed, with no Try again.

Each file is `queued`, `uploading`, `processing`, `done`, `failed` or
`rejected`. A few upload at once (`concurrency`, 3 by default) and the rest
wait.

**Rules** are checked as files arrive, picked or dropped: the same file picked
twice is turned away first; then `validate(file)`, the app's own reason; then
`types` (`image/jpeg`, `image/*`, `.png`,
defaulting to `accept`); then `maxSize` in bytes; then `maxFiles`. A file
turned away stays in the list with its reason and is never sent. A file that
arrives with no type, as some cloud-backed picks on Android do, is judged by
its extension.

**Turned away by the app.** Some files can only be judged once they're sent:
the server can't decode one, says it isn't a photo, or refuses its type.
Retrying those only repeats the answer, so `upload` can say the file will never
go up by rejecting with a `FileUploadRejection`. The file then ends `rejected`,
as a file the rules turn away does: "Not added." with its message as the
reason, no Try again, announced as not added. It stops counting toward
`maxFiles` and toward "2 of 3 uploaded", its bar goes, and its place goes to
the next file waiting. A plain `Error` still means it failed, with Try again.

```tsx
import { FileUpload, FileUploadRejection } from "@blakesteve/roster";

upload={async (file, { signal }) => {
  const response = await fetch("/photos", { method: "POST", body: file, signal });
  if (response.status === 415) throw new FileUploadRejection("That isn't a photo.");
  if (!response.ok) throw new Error("The server is busy.");
  return (await response.json()).id;
}}
```

It's recognized by a mark as well as by `instanceof`, so one made by another
copy of the library on the page still counts.

**A picture in the drop box.** For one picture, an avatar or a cover,
`preview="dropzone"` shows it big, filling the drop box, rather than as the
row's thumbnail. It takes `maxFiles={1}`; with any other `maxFiles` the
pictures stay on the rows, and a development build says so.

```tsx
<FileUpload label="Cover photo" maxFiles={1} preview="dropzone" upload={uploadCover} />
```

- **The row keeps everything else:** the name, the status, the progress,
  Remove and Try again.
- **The picture is contained,** uncropped, as it will be sent, 12px inside the
  dashed edge, so the edge never sits on the photo. A file turned away shows
  faded, as its thumbnail did; once removed, the box is empty again.
- **The box keeps its height,** with a picture or without, so nothing below it
  moves when one arrives: 13rem, or `--roster-file-preview-height`.
- **The picture takes no input.** A click or a drop on it lands on the box, as
  with no picture, and the button over it keeps its 44px target and its focus
  ring, painted above the photo.
- **Replacing it:** the button over the picture reads Replace photo
  (`strings.replace`) and opens the picker, and the box is still a drop target.
  A file that passes the rules, picked or dropped, takes the place of the one
  there, and that one's upload stops. A file the rules turn away leaves it as
  it was.
- **Its object URL is revoked** when the file is removed or replaced, and when
  the field unmounts.

**Phones first.** `accept` defaults to `"image/*"`, with `multiple` and no
`capture`. That combination is what opens Android's system photo picker, with
albums and cloud photos; a list of exact types or an extension gets a file
browser instead. Keep `accept` broad and narrow with `types`.

**Take a photo.** That picker has no camera in it, so `camera` adds a button beside
Choose, on a device whose main pointer is a finger (`pointer: coarse`). With a mouse it
isn't there. Off by default.

```tsx
<FileUpload label="Photos" camera cameraDisabled={waitingOnUploads} maxFiles={10} upload={uploadPhoto} />
```

- **Two inputs.** It opens one of its own: the same `accept`, `capture="environment"`
  (the back camera) and no `multiple`, so one shot a press. `capture` on the first
  input would take the photo library away. A browser with no camera to open may open
  its picker instead.
- **Choose and Take a photo are equals,** in that order. They fill the box: side by side
  where both fit on one line, as equal as their words allow, else one under the other.
- **A shot goes through what a picked file does:** the rules, `maxFiles`, the
  announcement, `upload`. So `types` has to allow what a camera makes, JPEG. In
  `preview="dropzone"` it takes the place of the picture there.
- **It's called by its number,** "Camera photo 1" (`strings.cameraPhoto`), wherever its
  name shows or is said, because a phone can name every shot `image.jpg`. Numbers follow
  the order taken and are never used again, and a shot turned away keeps its own. The
  File keeps its own name, and the item says its number as `shot`. Reasons
  (`tooLarge(file)` and the rest) are handed the File, so name no file in them. A picked
  file keeps its own name, `image.jpg` included.
- **While the list is full it's unavailable,** `aria-disabled` and dimmed but still
  focusable, since a shot turned away may be kept nowhere else; say why in `helperText`.
  A failed file holds its place. In `preview="dropzone"` a full list doesn't matter.
- **`cameraDisabled`** makes it unavailable and changes nothing else: for a moment when a
  shot would be lost, while a form waits for its uploads to send them.
- **Canceling changes nothing,** and neither does saying no to the camera: the page can't
  tell the two apart. While the camera is up a phone short of memory can reload the page,
  which loses the list.

What it promises:

- **Disabled, it keeps focus.** Its buttons are `aria-disabled` and ignore
  presses, so a form that disables the field while it sends doesn't drop
  whoever was on Remove to the top of the page.
- **Choosing is a button** that opens the picker. Dragging files onto the
  field is an addition where there's a pointer, and the hint for it shows only
  there. A file let go over the field never replaces the page, even while
  disabled.
- **Removing a file cancels its upload** and moves focus to the next file's
  Remove, the previous one's, or the Choose button. Never to the page. Try
  again moves focus to that file's Remove.
- **A polite live region** says what happened, one sentence per moment: "3
  photos added. big.jpg wasn't added. It's over 15 MB.", "2 of 3 uploaded.",
  "c.jpg didn't upload. The server is busy." Of several counts at once, only
  the latest is said.
- **Thumbnails** come from object URLs, revoked when the file goes. A picture
  the browser can't draw (HEIC outside Safari) shows a plain mark.
- **Every word is replaceable** through `strings`, on screen and spoken.
- **Phones.** Every button is a 44px target at 375px, and a long file name
  truncates rather than pushing Remove off its row. Where the name would be
  narrower than 5rem, as at 200% text on a phone, the row wraps in reading
  order: the picture goes above, then the buttons go under the name, at the
  row's end.

### Buttons that wrap

**Long labels wrap.** A label that can't fit on one line wraps onto more, centered,
with its lines balanced, and the button grows taller to hold them. A label that fits
keeps the button's size exactly. `startIcon` and the loading spinner sit beside the
first line and `endIcon` beside the last. An icon passed as a child stays centered on
the label, so pass icons through the props. Lines center; pass `text-left` for a button
whose content starts at the left. A Button keeps its one-line width beside a neighbor
that can wrap, so in a row that can't wrap it can still be pushed out at 200% text: let
the row wrap (`flex-wrap`). A tile doesn't: its label wraps in its cell.

**In a grid, give a Button `w-full`.** Safari works out a Button's one-line width from
the whole grid, not its column, so a label too long for its column overlaps the next
one. With `w-full` it's the column's width in every browser. The same goes for a link
wearing `buttonVariants`. A tile needs nothing: it doesn't take the one-line width.

**A Button's height is its padding and a line**, and not fixed (`height: fit-content`,
which nothing stretches). Through 5.24.0 it was fixed: in Safari a Button in a flex
column never grew for a label that wrapped, and a Button under a `min-h-11` of your own
didn't grow in any browser. Your own `h-*` replaces it, `h-auto` too, and a vertical
padding of your own makes the height with no `h-*`: a 40px Button is 46px with `py-3`,
and 30px with `py-1`, where the fixed height held it at 40. Content shorter than a line
still takes a line. A link wearing `buttonVariants` keeps the fixed height, so give one
in a flex column `h-fit`
(`src/components/atoms/Button/Button.layouts.checks.stories.tsx`), or draw it with
`Button` and `href` ([Buttons that link](#buttons-that-link)), which takes Button's.

**`singleLine`** keeps the label on one line at the size's height and cuts it with an
ellipsis when there's no room. Use it only where the label fits at 200% text or is
shown in full elsewhere: a cut label fails WCAG 1.4.10. It cuts text passed directly;
text inside an element of your own stays on one line without the ellipsis.

Through 5.22 a label stayed on one line whatever its room, and a long one spilled out
of the button and its column, most often at 200% text on a phone. Since 5.23.0, on one
line, every Button is the same box, text and icons, to the pixel, in every variant and
size, beside a wrapping heading or a growing field, and full width
(`src/components/atoms/Button/Button.wrap.checks.stories.tsx`). Two lines are 44, 56,
60 and 64px for `xs`, `sm`, `default` and `lg` (`xs` 42 in WebKit, which draws its
line at a whole 15px), in every look. Each size's vertical padding is half its height
less one line, less the border it draws. `size="icon"` keeps its square.
`buttonVariants` on a link carries the wrap, padding and width floor too;
merge the result with tailwind-merge under the `rst` prefix, as `Button` does, so
`singleLine` and your own padding replace the defaults rather than sit beside them.
Without `lh` (before Chrome 109 and Safari 16.4), the padding uses the size's line in
rem and icons center; without `text-wrap: balance`, lines wrap unbalanced.

### Buttons that load

`isLoading` shows a spinner and ignores presses, and since 5.5.0 the button
keeps focus while it does. It used to set `disabled`, and a browser drops focus
from a disabled element to the page, so a keyboard or screen reader user who
pressed Save was sent back to the top. A loading button is now `aria-disabled`
and `aria-busy` instead, and ignores presses itself (clicks, Enter, Space, and the
app's own press handlers, while hover ones still run), which also keeps a
submit button from sending its form twice. It no longer dims, since
the spinner says it's busy. `loadingLabel` names the spinner ("loading" by
default). `disabled` is unchanged and wins over `isLoading`.

On a tile with a `startIcon` the icon stays laid out, invisible, and the spinner
draws over it, so nothing moves: a circle as wide as the shorter side of the icon's
box, centered on it. A tile with no icon, and `plain`, show the spinner alone, at
16px; the label stays the accessible name.

**`unavailable`** is for a control that can't be used right now: dimmed to 50% and
`aria-disabled`, but focusable and in the Tab order, unlike `disabled`, so a
keyboard or screen reader user keeps their place while a choice sends. Presses
are ignored as they are while loading; Tab and other keys pass. `disabled` wins
over it, and so does `isLoading`, which is never dimmed: while one button's
request is on its way, make the others `unavailable`.

### Buttons that link

**Pass `href` when the control goes somewhere:** to another page, a section of
this one, a file or another site. `Button` then draws an `<a>`, which a reader can
open in a new tab, copy, or hear announced as a link. An action on this page
stays a button. Without `href`, nothing about `Button` changes.

```tsx
<Button href="/games" startIcon={<Gamepad />}>All games</Button>
```

**The same look as a button,** in every variant, size, color scheme and layout:
icons, wrapping, tiles, ring, hover and pointer. In Chromium and WebKit its box,
padding, font and ring match a `<button>`'s to the pixel
(`src/components/atoms/Button/Button.href.checks.stories.tsx`). A link takes one
class a button doesn't, `outline-offset: 0` when focused, because Chromium draws
a focused link's outline 1px further out; it shows only in the looks that keep the
browser's outline. These are the same classes as `buttonVariants` on your own
`<a>`, plus what the component adds: the row that holds the icons and wrapped
lines, and its height, which a link wearing `buttonVariants` doesn't get.
`buttonVariants` stays exported for a link drawn some other way.

**`as` takes your router's link,** which gets the `href`, the classes, the ref and
its own props, typed from that component:

```tsx
import NextLink from "next/link";

<Button href="/vote" as={NextLink} prefetch={false}>Start voting</Button>;
```

In an app with React Server Components, pass `as` from a client component.
Imported into a server file, `next/link`'s `Link` is a server function that wraps
the client one, and a function can't cross into a client component: the render
fails with _Functions cannot be passed directly to Client Components_. A small
`"use client"` file binds it once, and the pages that use it stay
server-rendered:

```tsx
"use client";
import NextLink from "next/link";
import { Button, type ButtonLinkProps } from "@blakesteve/roster";

export function LinkButton(props: ButtonLinkProps<typeof NextLink>) {
  return <Button as={NextLink} {...props} />;
}
```

A link to another site or to a part of the page needs no `as`.

**`Button` is a client component, and `buttonVariants` isn't.** On a page with no
other Button, a link drawn with `Button` brings its script to the client, about
20 kB gzipped with what it imports, where `buttonVariants` on a link in a server
component brings none. On a page that already draws a Button, it costs nothing
more.

**A new tab** (`target="_blank"`) gets `rel="noopener noreferrer"`. A `rel` of your
own replaces it, so include those two if you still want them:
`rel="noopener noreferrer sponsored"`.

**Keys are a link's:** Enter follows it and Space doesn't, as for every link on
the page.

**A link has no `type`, `disabled`, `isLoading`, `loadingLabel` or `pressed`:**
passing one with `href` is a type error. An `<a>` can't be disabled, and a link
doesn't load: going there is the browser's or the router's to show. A control
that does work first and then moves on is a button with `isLoading` that
navigates when the work is done.

**`unavailable`** on a link draws a plain `<a>` with no `href`, so it goes
nowhere, with `role="link"` and `aria-disabled="true"`. It stays in the Tab
order (`tabIndex` 0, unless you pass your own), dimmed, and ignores clicks and
Enter. It isn't drawn through `as`, since a router's link can need an `href`.

### Chips that act or link

**`onClick` alone makes a `Chip` an action:** one `<button type="button">` with
no `aria-pressed`, for a suggested question or a quick reply. It does something
rather than being on or off, so it isn't announced as a toggle. **`href` makes it
a link,** an `<a>` with the same look, and `as` takes your router's link, typed
from it, as on `Button`:

```tsx
<Chip variant="outline" onClick={() => ask(prompt)}>{prompt}</Chip>
<Chip href="/new" as={NextLink}>New this week</Chip>
```

**Both are whole-chip controls,** like a toggle chip: the pointer, the focus
ring on `:focus-visible`, and the same 44px-tall target, centered on the chip
and its own width. A wrapping row of them needs the row gap a row of toggles
does for every target to be whole: 14px at `md`, 22px at `sm`. Tab reaches
them; Enter presses both, and Space the button only, as for every link.

**They wrap.** A long label goes onto more lines, left-aligned, breaking
anywhere a word is too long for the column, so no label pushes a row past its
column, at 320px and 200% text included. The corners are half the one-line
height (11px at `sm`, 15px at `md`, in `lh` so they follow the text size), so
one line draws exactly as a toggle chip did before it wrapped, measured to
0.05px in Chromium and WebKit, and two lines make a rounded rectangle rather than a lozenge. A leading
icon sits beside the first line. An icon taller than the line, such as an
Avatar, keeps the chip as tall as it was, with the text line's corners rather
than half the taller chip.

**They take a hover,** which a toggle, a removable chip and a plain one don't.
Soft fills a step darker in light, and from 15% to 28% in dark with the label a
step lighter. Outline takes `Button`'s outline fill. Solid moves one step toward
more contrast with its ink: `primary`, `error` and `neutral` darker, `success`,
`amber` and `info` lighter, each with its own fill's ink. That last one reads a
new token, `--roster-info-400-ink`. Every label keeps 4.5:1 at rest and hovered,
light and dark, and every outline border 3:1 against the page.

**An action or a link can't also be a toggle or removable:** that would put one
control inside another. `onClick` with `onSelectedChange` or `onRemove` stays
what it was, heard on the toggle or on the wrapper. `href` with either is a type
error, and if it comes anyway the link is dropped, with a warning in
development. `disabled` on a link draws a plain `<a>` with no `href`,
`role="link"` and `aria-disabled="true"`, in the Tab order and dimmed, as
`Button`'s `unavailable` does.

**Upgrading:** a `Chip` with `onClick` and nothing else drew a `<span>` with a
click handler, which a keyboard couldn't reach. It's a button now, the same at
one line, and it wraps.

### Toggle chips wrap

A toggle `Chip` (`onSelectedChange`) breaks a label that's wider than its
container inside itself, as an action chip does: left-aligned, breaking anywhere
a word is too long, with corners of half the one-line height, so two lines make
a rounded rectangle. Its leading icon, such as a check on the selected chip,
sits beside the first line. It takes no hover, as before. Through 5.34.0 its
label stayed on one line and ran past a narrow container: a row of them at
320px, or at 200% text, ran off the side.

**A toggle that fits on one line doesn't move.** Each one, pressed or not, in
each variant and size, with and without an icon and disabled, draws as it did
in 5.34.0, measured to 0.05px in Chromium and WebKit: its box, its icon and its
label. The one difference is a toggle whose icon is taller than its line, such
as an Avatar: its box and everything in it stay put, and its corners are the
text line's (11px at `sm`, 15px at `md`) rather than half the taller chip, as
an action chip's are.

**A row that scrolls sideways still scrolls.** A wrapping chip shrinks below its
one-line width only when that's wider than its container (`min-width:
fit-content`, as `Button` has), so in a row with `overflow-x: auto` each chip
keeps one line and the row scrolls. This holds for action and link chips too,
which in 5.34.0 shrank in such a row and broke every label.

**What stays on one line:** a removable chip, a toggle with a dismiss control
(its two buttons sit in one row), and a plain chip, which is decoration like
`Pill`.

### Tiles, tints and plain actions

`Button` takes three quieter looks, in any `colorScheme`:

| `variant`     | What it draws                                                                                                        |
| ------------- | -------------------------------------------------------------------------------------------------------------------- |
| `tint`        | A fill at 10% of the 500 step and a 1px ring in it; 20% hovered, 30% pressed.                                         |
| `tint-subtle` | A fill at 5%, a 1px border and a 1px ring at 40%; 15% hovered. `pressed`, the ring goes and the border is full.       |
| `plain`       | Text only: no fill, border, radius, underline, padding or height. Icons sit 4px from the label.                       |

Labels are the 300 step in dark. In light they're the 700 step, and the 800 step
for amber, teal and orange, which clear 4.5:1 at every state (the lowest is
4.67:1, purple pressed on `gray-50`).

`layout="tile"` stacks `startIcon` over the label in a column, centered, with its
own padding and 12px radius, and no height of its own, so it fills its grid cell.
Any variant; a tile takes one icon.

```tsx
<div className="grid grid-cols-3 gap-2">
  <Button variant="tint" layout="tile" colorScheme="amber" startIcon={<Sun />}>
    Morning
  </Button>
</div>
```

`pressed` is for a toggle: it sets `aria-pressed`, left off when the prop is, and
draws it on in `tint-subtle` and `plain`. Other variants set the attribute and
draw nothing new. A 44px target is yours to add: `min-h-11 px-2` on a `plain`
Button.

These three keep the browser's own focus outline rather than Roster's ring
([Focus](#focus)), and a color outside Roster's schemes is a ramp on the Button
([A region with its own palette](#a-region-with-its-own-palette)).

### The loading system

Five components for the time between asking and having, chosen by what the
wait is:

| The wait | Use |
| --- | --- |
| Content is coming, and you know its shape | `Skeleton`, or a preset, inside `SkeletonRegion` |
| A task with a fraction (bytes, pages, items) | `ProgressField` (a `Progress` with its label and value) |
| A count of discrete things | `ProgressField` or `Progress`, `variant="segmented"` |
| Named stages of a flow | `StepProgress` |
| A model generating, before its first token | `LoadingDots` |
| A short wait with nothing to show | `Spinner` |

`SegmentBar` isn't one of these: it shows how a whole divides into parts (a
vote split, a budget), not how much of a task is done.

**Skeleton.** A placeholder in the shape of what's loading, so a page keeps
its layout and nothing moves when data lands.

```tsx
import { SkeletonRegion, SkeletonCard } from "@blakesteve/roster";

<SkeletonRegion loading={!trails} label="Loading trails" skeleton={<SkeletonCard media={140} lines={2} />}>
  {trails && <TrailCard trail={trails[0]} />}
</SkeletonRegion>;
```

- A `line` is one line box of its text size: `sm` (12/16), `md` (14/20), `lg`
  (16/24), or `inherit`. It's a no-break space set in that size with a bar
  drawn over it, so `lines={3}` is exactly the height of three lines of that
  text. A `block` takes a `height`; a `circle` takes Avatar's sizes.
- Presets draw the real component's box: `SkeletonCard` (a Card with optional
  media, a `text-base` title and `text-sm` body lines 8px under it),
  `SkeletonTableRow` (Table's own cells), `SkeletonAvatar`, `SkeletonStat`.
- `SkeletonRegion` sets `aria-busy` while loading, hides the skeleton from
  screen readers and says `label` once (a polite status beside the region,
  empty until a moment after loading starts). For a grid of cards, wrap the
  grid in one region, or pass `announce={false}` to all but one. Skeletons are
  always `aria-hidden`. `SkeletonTableRow` is a `tr`, so it can't sit in a
  region: set `aria-busy` on the table yourself.
- `SkeletonRegion` renders two siblings, the hidden status and then the
  region, so the status counts in a parent's `first:` and `nth-child`
  selectors. It takes no room.
- The fill is `--roster-skeleton` (gray-200, gray-700 in dark), with
  `--roster-skeleton-highlight` crossing it. Neutral rather than the brand
  shimmer Countdown uses, and its own pair, so retinting one never recolors the
  other.
- `animation` picks how it moves: `"shimmer"` (the default, a band of light
  crossing the fill), `"pulse"` (the fill fading and returning, nothing
  moving: quieter on a dense page) or `"none"`. Under reduced motion both
  movements stop on the flat fill, and in forced colors every shape keeps its
  outline (a pulse stops there, so the outline never fades). Pass it to
  `SkeletonRegion` and every skeleton inside takes it, presets included; a
  preset or a skeleton that names its own keeps it. A pulse runs
  `--roster-skeleton-pulse-duration` (2s) and fades to
  `--roster-skeleton-pulse-opacity` (0.5).
- A block's corners are `--roster-skeleton-radius`, the `lg` step unless
  set. Set it on `:root` or on a wrapper (`14px`, say) and skeleton blocks
  follow, and nothing else does: the shared scale and every other component
  stay as they are. A block's `radius` prop still wins, a line keeps its
  small step, and a circle stays round.

**Progress and ProgressField.** `ProgressField` is the form to reach for: the
label and value on one baseline above the bar, an optional detail line below.

```tsx
<ProgressField label="Uploading photos" value={sent} max={total} detail={`${mb(sent)} of ${mb(total)}`} />
<ProgressField label="Picks" variant="segmented" segments={["done", "done", "na", "current", "remaining"]} />
```

- Leave `value` out for indeterminate (a pill crossing the track). Set `busy`
  when a value stands but work goes on: the bar breathes in place.
- Four statuses (`default`, `success`, `warning`, `error`), solid fills only:
  each clears 3:1 against the track and the page in both themes, where a
  translucent fill would fade into whatever is behind it. Two sizes, 6px and
  10px.
- Segments take `done`, `current`, `remaining` and `na` (not part of this
  one: dashed, and not counted). They're capsules unless `rounded={false}`.
- The bar is `aria-hidden`. A status region beside it says the value as text,
  at most every 1.5 seconds and the end at once, because a changed
  `aria-label` isn't reliably announced and a `progressbar` may beep or speak
  on every update. `announce={false}` when something else already says it.
- On dark glass in the light theme, set `--roster-skeleton` on that surface to
  `var(--roster-primary-200)`: the empty cells take it and the bar keeps its
  extent (primary-600 against primary-200 is 6.4:1). Not in the dark theme,
  where the fill is primary-400 and that pair is about 2:1; there the default
  gray-700 track keeps done against remaining at 3.8:1, though its edge is
  faint on the glass.
- In forced colors the fill keeps the system highlight color, the track and
  empty cells an outline, and the current cell its border.

**StepProgress.** Named stages: `variant="stepper"` shows every step with a
numbered marker and connectors that fill behind the current one;
`"segmented"` is the compact form, always with "Step 2 of 5". The current
step is `aria-current="step"`, finished ones say "done", and the position is
said when it changes. For steps down the page with content of their own, see
[Timeline](#timeline).

**LoadingDots.** Only for a model generating before its first token. It takes
the surrounding text's size and color, rests at 1, 0.6 and 0.3 opacity (also
what reduced motion shows), and is replaced by the text once it starts: never
shown beside it.

Every string in all five is a prop with an English default.

### Timeline

Steps down the page, each with content of its own: a schedule, a history, an
onboarding list. Every step has a `title`, any `content` under it, a leading
`when` column, a trailing `actions` column, and a marker on a line that runs
through them all: its number, a check once done, `"hollow"` for an empty step,
or a mark of your own.

```tsx
<Timeline
  label="The course, week by week"
  current={3}
  nowBefore={4}
  labels={{ now: "Today" }}
  steps={[
    { id: "w1", when: "Week 1 · Sep 2", title: "Soil and compost", actions: <Button size="sm">Edit</Button> },
    { id: "w2", when: "Week 2 · Sep 9", title: "Sowing in rows", content: "Depth, spacing and labels." },
    { id: "w3", when: "Week 3 · Sep 16", title: "Water and mulch" },
    { id: "w4", when: "Week 4 · Sep 23", title: "No topic yet", marker: "hollow" },
  ]}
/>
```

`current` is the step you're on, from 1: the steps before it are done, and
past the last means every step is. `nowBefore` draws a "now" divider just
before a step, where today falls, which needn't be beside the current step.

Every column comes from one grid, so the columns line up from step to step
whatever each step holds, and a column no step uses takes no room. Below 40rem
of its own width (not the window's), the `when` moves above the body and the
actions under it.

It's an ordered list with a name (`label`, or `aria-labelledby` for a heading
on the page). The current step is `aria-current="step"`, and a finished one
says "done" after its title. The markers, the line and the divider are
decoration, hidden from assistive technology. It takes no keys: a step's
buttons and links are reached in reading order, which is the order they show.

Each `<li>` carries `data-step` (`done`, `current` or `upcoming`), and every
part takes a class of its own. A mark of your own needs a background, or the
line shows through it. The line reads `--roster-timeline-rail` ahead and
`--roster-timeline-rail-done` behind the current step, and the divider
`--roster-timeline-now`. In forced colors they become GrayText, Highlight and
CanvasText.

**Why not `StepProgress orientation="vertical"`.** A timeline isn't always
progress: a schedule doesn't advance while you watch it, so there's no "Step 3
of 5" status here, and each step carries content where `StepProgress` takes
names. The two share their markers.

### Menu

A button that opens a panel of actions: the menu button pattern. Compose it:

```tsx
import { Menu, MenuButton, MenuItems, MenuItem, MenuSeparator } from "@blakesteve/roster";

<Menu>
  <MenuButton variant="ghost" size="icon" aria-label="More for Banded agate">⋯</MenuButton>
  <MenuItems align="end">
    <MenuItem icon={<EditIcon />} shortcut="⌘E" onSelect={edit}>Edit</MenuItem>
    <MenuItem href="/rocks/agate/share">Share</MenuItem>
    <MenuSeparator />
    <MenuItem destructive onSelect={confirmDelete}>Delete</MenuItem>
  </MenuItems>
</Menu>;
```

- **Items.** `MenuItem` is an action, or a link with `href` (rendered through
  the menu's `linkComponent`; pass `next/link` from a client component, as with
  Breadcrumbs). Each takes a leading `icon`, a `shortcut` to show (display
  only: your app handles the keys; `keyshortcuts` tells assistive technology),
  a `description` line, a trailing `badge`, `destructive` and `disabled`.
  A link item takes `aria-current` too (`"page"` for the page being shown),
  which reaches the element, through your `linkComponent` as well.
  `MenuCheckboxItem` is an on/off choice, `MenuRadioGroup` with
  `MenuRadioItem` one of several, `MenuGroup` puts items under an optional
  label, `MenuSeparator` draws a rule, and `MenuSubmenu` opens a menu beside
  its item. Submenus nest.
- **Keyboard.** Enter, Space or Down open it on the first item and Up on the
  last; a click opens it on the panel. The arrows move, Home and End jump, and
  typing jumps to the next item starting with what's typed, a space included
  ("save a"). Escape closes it and returns focus to the button; Tab closes it
  and moves on from the button, to what the browser's own Tab would reach. A
  submenu opens with the arrow away from its parent, Enter, Space, a click or
  the pointer resting on it, and closes with the arrow back or Escape. A click
  only ever opens it.
- **Choosing.** A click or Enter chooses and closes, with focus back on the
  button, so a choice that opens a Dialog hands focus to it and gets it back.
  Space on a checkbox or radio item chooses and keeps the menu open, so
  several can be set in one visit. `closeOnSelect={false}` keeps it open on
  any choice. A disabled item can be reached, so it can be read, but not
  chosen. A press outside closes it without moving the page, and focus stays
  where the press put it.
- **Events.** Keys inside the panel stay there: the panel is portaled, and
  React would otherwise carry them to the components around the menu, so
  Enter on Delete would also open the row whose overflow menu it is. A key
  with Ctrl, Meta or Alt goes on, for the app's shortcuts. Clicks go on to the
  page, where analytics listen, and so React carries an item's click to that
  row too: a row with its own `onClick` checks that the click landed inside
  it (`event.currentTarget.contains(event.target as Node)`). The button is
  in your markup, and its keys and clicks reach the row like any other.
- **Placement.** Below the button, lined up with its start (`align="end"` for
  the other edge); flipped above when there's more room there, shifted to stay
  on screen, and capped at the room there is. A taller menu scrolls with
  Roster's scrollbar and a shadow at whichever edge has more. Under
  `dir="rtl"` it lines up with the right edge and submenus open to the left.
  It takes its button's direction, not the page's.
- **Inside other layers.** The panel opens in a portal, so nothing it sits in
  clips it, a card with `overflow: hidden` included. A `Dialog`, a `Sheet` or
  Navbar's mobile panel counts it as inside: choosing from it leaves them
  open.
- **Styling.** `className` on `MenuItems` and on each item merges last, so a
  fill such as `bg-gray-100` takes; the scroll shadows are drawn over it. Its
  ring and separators follow `--roster-border-width`. Items show the pointer
  cursor, a disabled one `not-allowed`. Keyboard focus adds an inset ring in
  `--roster-ring` to the item's tint, which alone doesn't reach 3:1 against
  the panel ([Focus](#focus)). In forced colors the focused item gets an
  outline, since its fill and ring are dropped.
- **Targets.** Every item is at least 44px tall, and `MenuButton` at least 44
  by 44 whatever its size. `MenuButton plain` renders a bare `<button>` for a
  trigger drawn its own way; keep its target at least 44 by 44 with a hit
  area, as Navbar's avatar does.

Built on Roster's own popup panel and on Floating UI for placement, which
Roster already ships through its other popups, rather than on Headless UI's
`Menu`: that has no submenus, and no checkbox or radio items. Navbar's user
menu is built on it since 5.9.0. It looks as it did, in every state, except
that its rows are 44px tall rather than 36, and that with neither an inbox nor
a theme row it no longer draws an empty band and rule at the top. It keeps its
own white fill, whatever `--roster-popover-bg` says.

### Navbar's slots

`navActions` sits between the links and the user menu in the bar, and above the links in the
menu. `actions` takes the place of the user menu or Log In in the bar, and of the user section
(inbox, Dark Mode, Log Out) or Log In in the menu; `userMenuItems` still list under the menu's
links. Pass either a node, drawn the same in both places, or a function. A function is called
once for each place, with `placement` (`"bar"` or `"menu"`) and `close`, so each place can have
content of its own:

```tsx
<Navbar
  …
  actions={({ close, placement }) =>
    placement === "bar" ? (
      <Menu>
        <MenuButton size="sm">Account</MenuButton>
        <MenuItems align="end">
          <MenuItem href="/profile">Profile</MenuItem>
          <MenuItem onSelect={signOut}>Sign out</MenuItem>
        </MenuItems>
      </Menu>
    ) : (
      <>
        <Link href="/profile" onClick={close}>Profile</Link>
        <Button onClick={() => { close(); signOut(); }}>Sign out</Button>
      </>
    )
  }
/>
```

- **Switch on `placement`, not on the width.** The menu takes the links' place wherever the
  bar is too tight for them, and at large text that includes wider screens
  ([Navbar at large text](#navbar-at-large-text)). A slot that switches at 768px on its own
  shows its wide form inside the menu there; one that switches on `placement` can't. The type
  is `NavbarSlotPlacement`.
- **Each place makes its own copy, in every render:** the bar's first, then the menu's,
  whether the menu is open or not. So the function runs twice per render. A hook called inside
  it runs twice too, in the same order each time, so each copy has its own state, its own
  effects and its own `useId`. State both places should share belongs above `Navbar`, passed
  into the slot.
- **The server calls it for both places and draws the bar's copy.** The menu isn't open there,
  so its copy isn't drawn, and the browser's first render matches the server's. The menu's copy
  is still made on the server, so keep `window` out of it as you would anywhere else.
- **Return `null` or `undefined` for one place and that place draws what it would without the
  slot,** while the other keeps the slot's copy. For `actions`, that's the user menu in the bar
  and the user section in the menu, with a `user`; otherwise Log In. The bar draws Log In even
  without `onLogin`, and the menu only with it: with neither, the menu draws no section for it
  at all. For `navActions`, it's nothing. `false` isn't the same: the bar draws it as nothing,
  and the menu falls back, as both did before. So `placement === "menu" && …` leaves the bar
  empty; return `null` where you want the fallback.
- **`close` shuts the menu.** Call it from anything in the menu's copy that navigates or
  changes the page under it. The menu also closes on its own when `activePath` changes.

### The current page

`activePath` marks the link to it with `aria-current="page"`, in the bar, the
menu, and the user menu and its section in the menu, so a screen reader says
which link is the page you're on rather than only coloring it. Only a link
whose `path` is `activePath` is marked; with no `activePath`, none. Through
5.30.0 the color was the only sign. Given a `routerElement`, the attribute
goes to it as a prop: `next/link` puts it on its anchor, and React Router's
`NavLink` uses it as the value it sets when its own route matches.

### Navbar at large text

At 320px and 200% text the menu button stays on the bar, and the menu's close button on
the menu. The brand gives way instead:

- **The name** wraps where it can, at its spaces, and leaves the bar whole once its
  longest word can't fit beside the logo, rather than be cut to a fragment. The link keeps
  it as its name. The menu shows it beside the logo, or on a line of its own under the
  logo and the close button.
- **A name breaks only where you allow.** Pass `brandElement={<span>Tide<wbr />water</span>}`
  to let one long word become two lines; the accessible name doesn't change. A word with no
  such point that can't fit a full line of the menu breaks rather than run off it.
- **The logo** keeps its size, unless you gave it `logoWidth` or `logoHeight`: then it shrinks
  by what's missing, fitted and never stretched, to 2rem wide.
- **`brandElement`** follows the same rules with nothing to pass. A fragment's children
  keep 12px between them, and each gives way on its own.
- **The side margins** of the bar and the menu stop growing on a phone (`min(1rem, 5vw)` for
  the bar): at 100% text and 320px or wider they're what they were.
- **The bar stays 4rem tall,** so the page padding you set by it holds. It fits two lines of
  the default name.

The links and the menu switch where the brand gives way: below 48 of the root's rem, which is
768px at 16px text. When a page's own text is larger, the menu shows on wider screens too,
below 1,152px at 150% and 1,536px at 200%, so a row drawn to fit at 768px always fits where it
shows. It's read with a style query; a browser without one switches at 768px. A logo never
draws narrower than its floor: its own size if it's square, and 2rem (or its width, if smaller)
if you gave it `logoWidth` or `logoHeight`.

A menu taller than the screen scrolls, close button and all, so its last item can be reached
under a sticky or fixed bar, and a swipe or a wheel at its end stays in it. A menu that fits
is as it was. What a slot draws with absolute position against an element of its own, such as
a search's suggestions under its field, stays inside the menu and scrolls with it; a popup that
opens in a portal, as `Menu`'s does, is drawn over the page.

### Slider

A value picked along a track: tapped, dragged, stepped with the keys, or set
from a named snap point.

```tsx
import { Slider } from "@blakesteve/roster";

<Slider
  label="How sure are you?"
  value={sure}
  onChange={setSure}
  snapPoints={[{ value: 100, label: "Certain" }, { value: 75, label: "Likely" }, { value: 50, label: "Toss-up" }]}
  formatValue={(v) => `${v}%`}
/>;
```

- **It starts with a thumb**, in the middle of the range by default.
  `startValue` moves where it starts, and `defaultValue` sets it outright:
  `defaultValue={0}` starts it at the low end.
- **Not set** is opt-in: `defaultValue={null}`, or `value={null}` when
  controlled, leaves the track empty with no thumb until the first input. A
  form takes it as a valid answer: under `name` it submits an empty string.
  Controlled, `value` can go back to `null`, which is how a consumer offers a
  clear.
- **Snap points** are named stops, any values and labels: a selectable
  `Chip` under the track for each, in the track's order, moves the thumb
  there, and a bead on the rail shows where. They're shortcuts, so dragging
  still lands anywhere between them. A chip shows as pressed (solid rather
  than outline) while the value is exactly its value, and pressing it again
  leaves it there. A point outside `min` to `max` is left out.
- **The label** is a string or a node, so it can carry markup; the slider is
  named by reference to it, so what's read is its text. A consumer's own
  `aria-labelledby` names it instead, as when the visible label is shared and
  each slider needs its own name.
- **The number** shows beside the label (`formatValue` writes it). A screen
  reader hears it with the nearest snap point's name, "72%, Likely", and
  "Not set" while there's no value, never a number. Every string is in
  `labels`.
- **In range.** A value outside `min` to `max` shows, and is said, at the
  end it's past. A controlled owner that turns a change down (a clamp, say)
  leaves the next key stepping from the value it kept.
- **Pointer.** A tap on the track sets the value there; a press on the thumb
  takes it without a jump, and commits only if the drag moved it. On touch
  the track waits to see which way a finger goes: across is a drag, down the
  page scrolls it and sets nothing (and takes no focus), and a tap sets on
  lift. A pointermove with no press, which WebKit sends when content scrolls
  under a resting pointer, sets nothing. A second finger is left alone.
- **Keys.** The arrows step by `step`, PageUp and PageDown by `pageStep` (a
  tenth of the range by default), Home and End go to the ends. **On an empty
  slider an arrow or Page key places the thumb at `startValue`, the middle
  by default**; it doesn't step from anywhere. A key at an end does nothing.
  From a value between steps, a key goes to the next step that way. Keys
  always step from the value last set, never from where the thumb is drawn
  while it eases there, so a burst of presses counts every one. A key the
  consumer's own `onKeyDown` handled (`preventDefault`) is left to it.
- **Focus.** By keyboard, the ring is round the thumb; an empty slider rings
  the track. A disabled slider takes no focus at all.
- **Form.** Under `name` it submits its value, or an empty string while not
  set; disabled, nothing, as a disabled input submits nothing. A form's
  reset puts an uncontrolled slider back where it started.
- **Targets.** The track is 44px tall and its rail stops 22px short of each
  end, so the thumb's 44 by 44 target stays on it at every value. Each chip
  has Chip's 44px-tall target and is at least 44 wide, and the chip row sits
  8px under the track so its targets never take the thumb's. Under reduced
  motion the thumb moves without easing. Under `dir="rtl"` the track runs
  from the right.
- **Look.** The rail is a light surface edged in `--roster-control-border`,
  which carries a control edge's 3:1 when there's no thumb to show the
  slider. Snap points are beads set in the rail, the edge's color on the bare
  rail and the page's on the fill.

One thumb. Two, for a range, is [RangeSlider](#rangeslider), on the same
track, so `value` here stays a number.

### RangeSlider

A low and a high along one track: `Slider`'s track, with two thumbs.

```tsx
import { RangeSlider } from "@blakesteve/roster";

<RangeSlider
  label="Price"
  min={0}
  max={500}
  step={5}
  value={price}
  onChange={setPrice}
  formatValue={(v) => `$${v}`}
/>;
```

- **It starts at the whole range**, `[min, max]`, unless `defaultValue`
  says otherwise. `value` is `[low, high]`, always low first: a pair given
  the wrong way round is shown the right way. There's no not-set state; the
  whole range is what "any" looks like.
- **Each thumb is a slider** to the keyboard and a screen reader: its own
  tab stop, named for the slider and its end ("Price Minimum", "Price
  Maximum", both in `labels`), whose `aria-valuemin` and `aria-valuemax`
  run to the other thumb. The thumbs meet and never cross: End on the low
  thumb takes it to the high one. The whole is a group named by the label.
- **Pointer.** A press takes the nearer thumb: a tap on the track moves it
  there, a drag carries it. Two thumbs on one spot part by the way the drag
  first moves, up the range taking the high one. Touch, the resting
  pointer, the second finger and the keys work as `Slider`'s do.
- **Snap points** put a bead on the rail and a `Chip` under it, which does
  what a tap on its mark does: moves the nearer thumb there (halfway, the
  low one). A chip shows as pressed while either thumb is on it.
- **The label** takes a node too, and names the group and each thumb by
  reference; a consumer's `aria-labelledby` names them instead.
- **The number** beside the label shows both, "$120 – $340"
  (`labels.range`). Each thumb says its own value with the nearest snap
  point's name.
- **Form.** Under `name` both values are submitted, low then high, as a
  multiple select's are: read them with `formData.getAll(name)`.
- **Focus, targets, motion, RTL and look** as `Slider`'s: the ring is round
  the focused thumb, each thumb's 44 by 44 target stays on the track at
  every value.

### Pagination

Moves through pages of a list, built for a long list browsed on a phone.
Controlled: you hold `page` and `pageCount`.

```tsx
import { Pagination } from "@blakesteve/roster";

// Pages in your own state: every control is a button.
<Pagination page={page} pageCount={79} onPageChange={setPage} />

// Pages that are URLs: every control is a real link.
<Pagination
  page={page}
  pageCount={79}
  getPageHref={(p) => `/catalog?page=${p}`}
  linkComponent={NextLink}   // from a "use client" wrapper
  navigate={router.push}     // for the compact form's page picker
/>
```

**Buttons or links.** Without `getPageHref`, controls are buttons and
`onPageChange(page)` is the only thing that changes the page. With it, every
control is an `<a href>` (crawlable, shareable, openable in a new tab) rendered
through `linkComponent` (a plain `<a>` by default; it gets `href` and `to`, so
`next/link` and React Router's `Link` both work). `onPageChange` is then called
on a plain click before the link is followed. The compact form's page picker
has no link to follow, so it calls `navigate(href)`, or loads the page.

**Two forms, chosen by the pager's own width** (a container query, so it's
right in a sidebar and needs no measuring):

- **448px and up:** previous, the first page, the current page with a
  neighbor each side, the last page, gaps between, and next. That's always
  seven equal slots, so the buttons don't shift under the pointer as you page.
  The words "Previous" and "Next" join the arrows from 576px.
- **Under 448px:** previous, a page picker ("Page 40 of 79"), and next, with
  the first and last pages joining from 384px. Any page is two taps away, and
  on a phone the picker is the system's own list.

`layout` picks one form (`"pages"`, `"compact"`), or `"arrows"` for first,
previous, next and last beside a count the app shows itself, which is what
DataTable uses.

What it promises:

- **Every control is a 44px target,** at every width.
- **The current page is `aria-current="page"`,** the pager is a `nav` named by
  `labels.nav`, and every control's name says the page it goes to ("Next page
  (41)"). A new page is said in a polite live region ("Page 41 of 79").
- **Focus stays on the control that was pressed.** A page number is the same
  element afterwards, and an arrow that reaches the end stays focusable,
  `aria-disabled` rather than `disabled`. To take a reader to the top of the
  new page, focus your list's heading in `onPageChange`.
- **Every word is a `labels` entry,** page numbers included (`labels.number`).
- **No Font Awesome:** the chevrons are inline SVG.
- **The picker waits for the keyboard.** A pick from its list goes at once.
  Arrow keys on the closed picker (which step it on Windows and Linux) hold the
  choice until Enter or leaving it; Escape puts it back.

Things to know:

- **Give the pager a width.** It sizes its form by the width it's given, so in
  a slot that sizes to its content (an `ml-auto` box beside a heading, an `auto`
  grid column) it falls back to 18rem, the compact form. For numbers there,
  give the slot a width (`flex-1`, a `1fr` column) or pass `layout="pages"`.
- **`siblings` above 1** needs more room than the 448px switch allows for;
  force `layout` if you widen it.
- **When you move focus yourself,** pass `announce={false}`: the heading you
  focus says the new page, and the live region would say it again.
- **In jsdom tests,** where no CSS applies, `layout="auto"` renders both forms;
  pass a `layout`, or query inside `[data-pagination-layout="pages"]`.
- **Wire it fully.** With neither `onPageChange` nor `getPageHref` nothing
  pages, and in link mode without `navigate` the picker does a full page load.

### Carousel

A sideways row: a row of cards, a selection strip (`selectable`, below), or a
gallery of one per view. It is a real scroll container with CSS scroll snap, so touch, trackpad,
Shift with the wheel and keyboard focus all scroll it without script, and every
item is in the server render. No clones, no virtualization, no loop, and
nothing moves on its own.

```tsx
<Carousel aria-label="Songs" itemWidth={240} gap={12} gutter={16}>
  {songs.map((song) => <SongCard key={song.id} song={song} />)}
</Carousel>
```

Each child is one item, wrapped in the `li` the row snaps to. Size the items
with `itemWidth` (fixed) or `perView` (fluid: `{ base: 1.3, md: 2.5 }`, where
the fraction is the peek of the next item). `gutter` is both the inline padding
and the scroll padding, so a snapped item lines up with the text above it, and
`bleed` pulls the row out by one gutter to run edge to edge.

Script adds what a mouse is missing:

- **Drag.** A mouse drags the row one to one and it settles on the nearest
  item. A drag past 6px drops the one click that ends it, and nothing else.
  Touch and pen keep native scrolling.
- **Arrows.** Previous and next page by as many items as are wholly in view,
  measured each time, and land on an item's edge. At an end the arrow is
  `disabled`, out of the tab order. They show where a pointer can hover, on a
  line above the row by default (`arrowPlacement="overlay"` floats them over
  the ends; `renderArrows` puts them anywhere, such as a heading line). They
  are 44px, drawn with inline SVG, and named "Next" plus the row's label.
- **Keyboard focus** snaps its item into place at once. If no item can take
  focus, the list itself is the tab stop.

A vertical wheel over the row scrolls the page, and sideways overscroll is
contained. Under reduced motion every scroll the component makes is instant.
`ref` gives `scrollToIndex(i)`, `scrollPrev()`, `scrollNext()` and `focus()`;
`onIndexChange` reports the first item wholly in view. For a gallery,
`showPosition` shows "2 of 5", which is also each item's name and is announced
politely when it changes.

#### Selection mode

For a strip of choices, one of which is picked, pass `selectable`. The row
becomes a horizontal listbox: one tab stop, the keys moving focus between
options, and one option selected. A row of buttons with `aria-pressed` is a tab
stop per button (300 options, 300 Tab presses), and a screen reader hears a
list of unrelated buttons. Without `selectable` nothing changes.

```tsx
<Carousel
  aria-label="Choose a record"
  aria-describedby="how"
  selectable
  selectedKey={chosen}
  onSelectionChange={setChosen}
  onActivate={play}
  clearable
  itemWidth={150}
>
  {records.map((r) => <RecordCell key={r.id} record={r} selected={r.id === chosen} />)}
</Carousel>
```

- **Tab** lands on the selected option, or the first when nothing is. Leaving
  the row hands the tab stop back to the selected option.
- **Left and Right** move by one, without wrapping; **Home and End** go to the
  ends; **Page Up and Page Down** move by as many options as are wholly in
  view.
- **Type-ahead:** typing jumps to the next option whose name starts with what
  was typed. A pause of 700ms starts over, and the same letter again steps on
  to the next option starting with it.
- **Enter or Space selects. Selection doesn't follow focus:** arrowing only
  moves focus, so whatever a selection sets off (a pan, a fetch, an
  announcement) happens once, on purpose.
- **Enter, a click or a tap on the selected option** calls `onActivate`, the
  step after choosing: open it, read it, play it. A click or tap on any other
  option selects it.
- **Escape** clears the selection when `clearable` is set, and calls
  `onSelectionChange(null)`.

Moving focus with the keys scrolls the option into view, smoothly, or at once
under reduced motion; a click doesn't move the row. A selection doesn't scroll
the row at all, so a `scrollToIndex` of your own (centering the choice, say)
isn't undone. The keyboard-mode tracker is mounted, so the ring shows in Safari
after a click too (see [Focus](#focus)).

**Identity is the child's `key`.** `selectedKey`, `defaultSelectedKey` and both
callbacks deal in it, as React stores it: a string. Keys, not positions,
because a consumer that filters the row changes every position after the first
option it hides. A development build warns about a child without a key.
Controlled (`selectedKey` with `onSelectionChange`) or uncontrolled
(`defaultSelectedKey`); where focus is stays internal, and `focus()` on the
`ref` moves focus onto the tab stop, from a find field's Down Arrow, say.

**Names.** An option is named by its content, or by `getOptionLabel(key,
index)`, which is also the text type-ahead matches. Name the listbox with
`aria-label` or `aria-labelledby`, and put a sentence saying how it works in
`aria-describedby`.

**Nothing interactive inside an option.** An option is one choice, reached with
the arrow keys; a link or a button inside it is a tab stop the keys skip, and
a screen reader can't reach it as anything but text. Put actions outside the
row, or behind `onActivate`. A development build warns when an option holds
something that takes focus.

**Filtering.** Render fewer children and `aria-setsize` and `aria-posinset`
describe what's shown. The tab stop stays on its option if that's still shown;
otherwise it moves to the nearest option still shown, in the order before the
change, after it if there is one, else before it. A selection made elsewhere
moves the tab stop to the selected option while focus is outside the row, and
leaves it where the keys put it while focus is inside.

**The selected look is yours.** Roster draws the focus ring, an outline 2px out,
so a selected look drawn with a ring or a border sits inside it. Draw the
selection in the child, from `selectedKey`, or on the option with
`itemClassName` and the `aria-selected:` variant.

**Scale.** Every option is in the DOM, for the keys and for screen readers;
draw expensive content lazily inside it. Options are memoized and the keys,
clicks and focus are one listener each on the row. Measured at 1,000 options
in Chromium: mounting takes about 30ms longer than the default mode, a key
moves focus within a millisecond, and the frame after it lands in about 7ms.

### Tabs

A controlled tab strip, on the WAI tabs pattern in every variant: one tab
stop, arrows that wrap, Home and End, and `activation="manual"` for tabs that
are costly to switch. Every tab is `type="button"`, so a strip inside a form
never submits it.

```tsx
import { Tabs } from "@blakesteve/roster";

<Tabs aria-label="Project" tabs={[{ id: "overview", label: "Overview" }, …]} activeTab={tab} onChange={setTab} />
```

**Plain, by default.** The selected tab is underlined, 2px, on a 1px rule
that runs the strip's width. The other tabs are muted and darken under the
pointer, with a lighter underline as a hint. The weight never changes, so
selecting a tab never moves the row. Keyboard focus is Roster's ring. The
underline is a border, so it stays in forced colors, and only the selected
tab draws one there. Its colors are tokens, each set in light and dark:

| token | light | dark | paints |
| ----- | ----- | ---- | ------ |
| `--roster-tabs-indicator` | `primary-500` | `primary-400` | the selected tab's underline |
| `--roster-tabs-indicator-hover` | `gray-300` | `gray-600` | the underline under the pointer |
| `--roster-tabs-border` | `gray-200` | `gray-800` | the rule along the strip |
| `--roster-tabs-text` | `gray-500` | `gray-400` | a tab at rest |
| `--roster-tabs-text-hover` | `gray-900` | `gray-100` | a tab under the pointer |
| `--roster-tabs-text-active` | `gray-900` | `gray-100` | the selected tab |

On Roster's own surfaces the underline clears 3:1 against the page (6.37:1 in
light, 7.31:1 in dark), a label at rest 4.5:1 (5.99:1 and 7.83:1), and a
count's number 4.5:1 against its mark (5.07:1 at the least). `fullWidth` gives
every tab an equal share of the row, and `size="lg"` makes each at least 44px
tall.

**Liquid.** `variant="liquid"` draws the sliding pill instead:
`liquidStyle="pill"` (the default), a floating pill in a padded strip, or
`"filled"`, where the selected tab fills its cell. The pill follows
`activeTab`, never the click, and moves in two phases, a stretch and a
settle, or not at all under reduced motion. Its colors are the
`--roster-lt-*` tokens. `liquidStyle` is a type error without
`variant="liquid"`. In forced colors, where the pill isn't drawn, the selected
tab carries a bar along its bottom edge, as `plain`'s does.

**When it doesn't fit.** A strip that fits is as it always was, its labels
wrapping inside their tabs before anything else happens. Once its tabs'
longest words can't sit side by side, it scrolls inside itself rather than
push the page, in every variant and in `LiquidNav`:

- Its tabs stop shrinking and sit on one line, each at most the strip less
  32px, where a longer label wraps. `fullWidth` and `filled` stay full width,
  with equal shares only while it fits, and liquid tabs take the pill's 1rem
  of side padding.
- A chevron shows on each side with more, in a 32px zone the tabs fade into
  (16px when the tab in view leaves no more room), in a resting tab's ink and
  in `CanvasText` in forced colors. A press pages the strip, for a mouse. It's
  hidden from assistive technology, takes no focus and selects nothing.
- The selected tab, or the focused one, is kept clear of the chevrons: at once
  on mount and when the strip's width changes, smoothly when the selection or
  focus moves, and at once under reduced motion. Only the strip scrolls, never
  the page, and a strip someone has scrolled stays put until one of those
  happens.
- A plain strip that scrolls draws its focus ring inside the tab, and its
  underline on the rule's inner edge.
- Right to left, it starts at the right. On a touch screen a swipe at an end
  can't go back a page, and there's no scrollbar.
- Before script has run, as on a server-rendered page, the strip is already a
  scroll container, so it can't push the page.

The tabs (and the pill) sit in a box of their own inside the strip, which is
what scrolls; the strip keeps every class, style and test id it had.

**A limit:** in a grid column or a flex child with an automatic minimum (`1fr`,
or `flex: 1` alone), that box widens to the tabs' longest words instead, so the
strip fits in it and never learns the page is narrower. Give it
`minmax(0, 1fr)` or `min-w-0`.

**Counts.** A tab takes `count`, in every variant, and so does a `LiquidNav` link, shown
in a small mark after its label:

```tsx
<Tabs tabs={[{ id: "queue", label: "Queue", count: queue.length }, …]} … />
```

The count is part of the name, "Queue, 12 items" rather than "Queue12" or
"Queue (12)", and its words come from `labels`, English by default with a
plural. Name your own noun, and use `Intl.PluralRules` for a language with
more than two forms:

```tsx
labels={{ count: (n) => (n === 1 ? "1 game" : `${n.toLocaleString()} games`) }}
```

- **Zero shows,** as "0" and "Queue, 0 items": an empty queue is worth
  saying. To show no count, pass `undefined`.
- **A count that isn't a whole number from zero** (negative, a fraction,
  `NaN`) shows nothing, as if there were none, rather than being rounded or
  clamped into a number nobody passed.
- **Large counts are written whole,** "12,345", in the mark and the name. To
  shorten the mark, pass `labels.countMark` (`(n) => "12K"`); the name stays
  whole, since a screen reader has no width to save.
- **The mark is drawn from the tab's own text color:** its number in that
  color on a 12% tint of it. So it follows the tab through every state, every
  variant and both themes, and through any palette set on the tabs' tokens,
  and its number clears 4.5:1 in every state on Roster's own (4.88:1 at the
  least, on the liquid pill). `Badge` and `Pill` each draw from a fixed
  palette, which on the selected tab would be a second chip sitting on the
  pill.
- **The liquid pill follows,** re-measuring when a count widens its tab or
  one before it.

**The panel.** `TabPanel` is the `role="tabpanel"` a tab controls, in every
variant, paired with it by construction: its `id` is the tab's `panelId`, and
its `aria-labelledby` points at the tab through `tabId`, so the panel takes the
tab's name, count included. Give the `Tabs` an `id` to pair it with. One panel
that swaps its content, or a panel per tab:

```tsx
// One panel: every tab carries the same panelId, and `tab` is the selected one.
<Tabs id="lists" tabs={tabs.map((t) => ({ ...t, panelId: "lists-panel" }))} activeTab={list} onChange={setList} />
<TabPanel tabsId="lists" id="lists-panel" tab={list}>…</TabPanel>

// A panel per tab: each its own panelId, and every panel gets activeTab.
<TabPanel tabsId="views" id="views-board" tab="board" activeTab={view}>…</TabPanel>
<TabPanel tabsId="views" id="views-list" tab="list" activeTab={view} keepMounted>…</TabPanel>
```

Per tab, a panel that isn't selected stays in the page, hidden, so every tab's
`aria-controls` points at something, and renders no content. `keepMounted`
keeps its content mounted, so a half-filled form or a scroll position survives
a switch away and back. A panel with nothing inside it to Tab to is itself in
the tab order (`tabIndex={0}`), as the WAI pattern asks, so a keyboard user
can reach what they just selected; it leaves the tab order once its content
holds a link, a button or a field, rechecked as the content changes. Pass
`tabIndex` to decide it yourself.

**From `LiquidTabs`.** `LiquidTabs` is deprecated, and keeps working,
unchanged: it renders `Tabs` with the liquid variant, the same markup, styles
and test ids it always has. To move, rename it and add the variant; a
`variant="filled"` moves to `liquidStyle`:

```tsx
<LiquidTabs … />                    →  <Tabs variant="liquid" … />
<LiquidTabs variant="filled" … />   →  <Tabs variant="liquid" liquidStyle="filled" … />
<LiquidTabPanel … />                →  <TabPanel … />
liquidTabId(id, tab)                →  tabId(id, tab)
```

Nothing else changes: the props, ids, keys, pill and `data-testid` hooks are
the same. `LiquidTabsLabels` is now `TabsLabels`, and the old name still works.
`LiquidNav`, the liquid strip as a `nav` of links, is unchanged.

### Components that render links

`Breadcrumbs` renders a plain `<a>` by default, which is right for a static
page and wrong inside a router — every hop becomes a full page load. Pass your
router's link component instead:

```tsx
import NextLink from "next/link";

<Breadcrumbs linkComponent={NextLink} items={items} />;
```

In an app with React Server Components, do that from a client component.
`linkComponent` is a function, and functions do not cross the RSC boundary —
passing it from a server component fails the render with _Functions cannot be
passed directly to Client Components_. A small `"use client"` wrapper binds it
once, and the pages that use the wrapper stay server-rendered.

`LiquidNav` takes a `linkComponent` too, with a wider contract: each link
receives `href` and `to` with the same value, so React Router's `Link` works as
well as `next/link`, plus `className`, `children`, `aria-current`, `onClick` and
`data-tab-id`, which it must forward to the DOM, and `aria-label` when the
link has a count (forward it too; a component that doesn't still gets a name
with the count in it). The props type is exported as `LiquidNavLinkProps`. The
same client-component rule applies.

`Eyebrow` takes the other approach: `as` accepts any element and the props
follow it, so `<Eyebrow as="a" href="/work">` works, as does `as={NextLink}`.

### Every built-in word is replaceable

Where a component writes words of its own (a close button's name, a menu
button's, "Log In", a sentence a screen reader hears), each can be replaced
and defaults to English. Most components take a `labels` prop; pass any entry
and the rest stay:

```tsx
<Navbar labels={{ openMainMenu: t("nav.open"), closeMainMenu: t("nav.close") }} … />
<Sheet labels={{ close: t("common.close") }} … />
<Countdown labels={{ days: (n) => t("units.days", { count: n }) }} … />
```

Since 5.8.0 that covers `Navbar`, `Sheet`, `Dialog`, `Breadcrumbs`, `Footer`,
`CallToAction`, `AvatarStrip`, `ErrorState`, `Countdown`, `Carousel` and
`ModerationQueue` (whose `labels.close` names the close button of its edit
Dialog or Sheet), since 5.21.0 `MatchupCard` (the "won", "lost" and "tied"
it says after each team's name), and since 5.23.0 `Combobox` (its toggle's
name, "Show options for" the field's label, given the label, and since 5.35.0
what it says while searching), alongside `Pagination`, the loading system and DataTable's
`paginationLabels`. A few components name their words with single props
instead, and 5.8.0 adds the ones that were missing: MultiSelect's
`countLabel`, DataTable's `emptyMessage` and MediaPreview's `newTabLabel`, next
to the existing `dismissLabel`, `placeholder`, `removeLabel`, `prevLabel` and
the like. `Tabs`, `LiquidTabs` and `LiquidNav` take `labels` for the words a
count says. Words that take a number or a name are functions, so a language
whose word changes with the count can say so. An entry passed as `undefined`
(a catalog missing a key) keeps its English rather than leaving a control
unnamed.

`src/labels.test.tsx` renders each of these, in the states where its words
appear, with every word pseudo-localized, and fails on any English left. A
default it can't reach: `Avatar`'s alt is "Avatar" unless you pass one (`""`
marks it decorative, since 5.8.0), and a team without a name in
`MatchupCard` is "Team" and its id.

**From a server component, pass only strings.** Every component is a client
component, and functions can't cross the React Server Component boundary, so a
function label (Footer's `copyright`, Countdown's units) has to be passed from
a `"use client"` wrapper, as `linkComponent` does above.

### Eyebrow and Stat line height

An `Eyebrow`'s line is as tall as its letters, and so is a `Stat`'s figure and
its label. One line of an `xs` Eyebrow takes 10px, `sm` 11 and `md` 12, as a
flex or grid item or rendered as a block. Inline in running text it sits on its
parent's line.

**A label that wraps has air between its lines.** An Eyebrow whose children are
words (strings and numbers, so `{count} squads` too) sets its lines 14, 15 and
16px apart for `xs`, `sm` and `md`: its size and 0.2em more each side, rounded
to a whole pixel. Block margins of `(1em - 1lh) / 2` take the extra back from a
one-line label, so it keeps the box it had and its letters stay where they
were, in Chromium and WebKit. An Eyebrow holding an element keeps a line as
tall as its size, and so does an Eyebrow nested in another one, such as a
`LabeledDivider` label that is itself an Eyebrow. A `Stat`'s label wraps the
same way, and so does its source (12.5px apart; 12 in WebKit, which draws its
8.5px line at 8). `eyebrowVariants` on an element of your own keeps the solid
line: the spacing is the component's.

It needs `round()` and the `lh` unit (Chrome 125, Safari 16.4, Firefox 120). A
browser without either keeps the solid line and no margins, the box 5.19 drew.

**Upgrading to 5.20.0 moves a few layouts.** A one-line Eyebrow of words keeps
its footprint, but:

- **Its own box grows to its line,** 14, 15 and 16px rather than 10, 11 and 12,
  2px out top and bottom, and a Stat source's from 8.5 to 12.5. Whatever is
  drawn on that box follows it: a focus ring (`as="a"`, or anything focusable),
  a background or border, and a clip (`truncate`, `overflow-hidden`). So does a
  test that measures it: measure the space it takes, margins counted. Nothing
  around it moves.
- **A margin of your own replaces Roster's on that side,** since your utilities
  sit in a layer above Roster's: `mb-2` on one adds 2px below it, at every
  size. That's a `space-y-*` parent too, and global CSS outside a layer. Take
  the 2px off your margin to keep the layout.
- **A `leading-*` of your own sets the line,** and Roster's margins still trim
  one line to 1em. A block Eyebrow that took 1.5 times its size takes its size.
- **Inline in a line tighter than its own,** such as a parent at `leading-none`
  and the same size, it makes that line taller: 10px to 14 at `xs`. Nested in
  another Eyebrow it doesn't.

Through 5.7.0 the line was taller than the letters: `leading-none` sat before
the font size in Eyebrow's and Stat's variant tables, and `cn()`'s
tailwind-merge drops a line height that comes before a size. An Eyebrow drew a
line 1.5 times its size (15px for the default `xs`, not 10), and a Stat's
figure and label drew lines taller than their type.

**Upgrading to 5.8.0 moved layouts.** An Eyebrow that makes its own line, as a
flex or grid item or rendered as a block (`as="p"`, `as="h2"`), became a third
shorter: 10px for `xs`, not 15. One inline in running text sits on its parent's
line and didn't change. A Stat in its default markup lost more: its figure's
line was the size's own (28px for `sm`'s 20px figure) or the page's 1.5 (`md`,
`lg`), and its label sat on the page's line (24px on a 16px, 1.5 body). So a
`sm` Stat went from 55px tall to 33, and an `lg` one at 48px from 99 to 61. In
the `standalone` markup only the label moved, 15px to 10. `LabeledDivider` sets
its label in an Eyebrow of its own, so every rule became 5px shorter whatever
label it's given.

## Quick start

```tsx
import { Button, Spinner } from "@blakesteve/roster";

function App() {
  return (
    <div className="flex flex-col gap-4 p-4">
      <Button colorScheme="primary" onClick={() => alert("Saved!")}>
        Save changes
      </Button>

      <Button colorScheme="error" variant="outline">
        Delete account
      </Button>

      <Button isLoading>Processing…</Button>

      <Spinner size="lg" />
    </div>
  );
}
```

## Component catalog

### Atoms

| Component            | Description                                                                                                  |
| -------------------- | ------------------------------------------------------------------------------------------------------------ |
| `Avatar`             | User avatar with image, initials fallback, and optional popover                                              |
| `Badge`              | Status label with semantic color schemes and fill variants                                                   |
| `Button`             | Primary interactive element: solid, soft, outline, ghost, link, tint, tint-subtle and plain variants, and a tile layout |
| `Card`               | Bordered surface container                                                                                   |
| `Checkbox`           | Accessible checkbox with label support                                                                       |
| `Combobox`           | A `Select` you can type into: filters as you type, or hands the typing to your search; same panel and sizes |
| `Chip`               | The interactive one of Badge / Pill / Chip: an action, a link, removable, selectable, or both                |
| `Disclosure`         | Show/hide toggle using HeadlessUI                                                                            |
| `Eyebrow`            | Small tracked-out uppercase label above a heading or beside a rule; polymorphic via `as`                     |
| `InlineCode`         | Inline `<code>` for identifiers in running prose                                                             |
| `Input`              | Text input with label, error state, icon slots, and a size scale matching `Button`; keeps a passed `aria-invalid` |
| `LabeledDivider`     | Horizontal rule carrying a label, with an optional trailing count                                            |
| `Link`               | Styled anchor with variant support                                                                           |
| `MultiSelect`        | A `Select` that holds more than one value: dismissible chips, same panel                                     |
| `PasswordInput`      | Password field with a show/hide reveal toggle                                                                |
| `Pill`               | Inline phrase chrome: social proof, live state, applied filters                                              |
| `AvatarStrip`        | Stacked avatar row with overflow chip, dismiss button, trailing slot, and label area                         |
| `CollapsibleSection` | Clamps any content (prose, chips, image grids) to a fixed height with a fade and expand/collapse toggle      |
| `Select`             | Dropdown selector, on the same size scale as `Button` and `Input`                                            |
| `SegmentBar`         | Proportional horizontal bar divided into colored segments with optional legend (a split, not progress)       |
| `Skeleton`           | Line, block or circle placeholder at the content's exact size, shimmering, pulsing or still; `SkeletonRegion` sets `aria-busy` |
| `Progress`           | Continuous or segmented progress bar: determinate, indeterminate or busy; per-segment state                   |
| `LoadingDots`        | Three dots for a model generating before its first token; replaced by the text                                |
| `Stat`               | A figure with its label and, optionally, its source; a valid `<dl>` group, or `semantics="standalone"`       |
| `Spinner`            | Loading indicator                                                                                            |
| `Switch`             | Toggle switch; its label toggles it, and every size is a 44px target                                         |
| `Textarea`           | Multi-line text input                                                                                        |
| `ThemeToggle`        | Flips class-based dark mode on the document root and remembers the choice; labels and icons are configurable |
| `Tooltip`            | Radix-powered tooltip: hover/focus on desktop, tap-to-toggle on mobile                                       |

### Molecules

| Component         | Description                                                                 |
| ----------------- | --------------------------------------------------------------------------- |
| `Accordion`       | Collapsible content sections (single or multi-expand)                       |
| `Alert`           | Inline notice strip with optional title and dismiss                         |
| `Breadcrumbs`     | Navigation trail; pass `linkComponent` to keep navigation client-side       |
| `CheckboxGroup`   | Checkbox set reporting one `string[]`; groups, columns, scroll, error       |
| `CallToAction`    | Prominent hero-style CTA block                                              |
| `Carousel`        | Sideways row of items on native scroll snap; mouse drag, paging arrows, no autoplay; a selection mode for a strip of choices (see [Selection mode](#selection-mode)) |
| `DescriptionList` | Label and value pairs as a real `<dl>`: inline, stacked, or split           |
| `EmptyState`      | Zero-data placeholder with icon and action slot; `headingLevel` sets its title's `h1` to `h6` |
| `ErrorState`      | Error display with retry action                                             |
| `LiquidNav`       | The liquid tab strip as a `nav` of links; takes a router's link component   |
| `LiquidTabs`      | Deprecated: `Tabs` with `variant="liquid"`, which it renders (see [Tabs](#tabs)) |
| `LiquidTabPanel`  | Deprecated: the old name of `TabPanel`                                      |
| `MatchupCard`     | Head-to-head comparison card                                                |
| `MediaPreview`    | Thumbnail that falls back to "Preview unavailable, open original" when it can't render |
| `Menu`            | A button's menu of actions: icons, shortcuts, checkbox and radio items, links, groups, submenus; the full keyboard pattern, 44px targets (see [Menu](#menu)) |
| `FileUpload`      | Picks files and uploads each through the app's `upload`, with per-file progress, retry and rules; one picture can fill the drop box, and a phone can take one (see [FileUpload](#fileupload)) |
| `Pagination`      | Page numbers with gaps, or a compact page picker on narrow screens; buttons or real links, 44px targets |
| `SkeletonCard`, `SkeletonTableRow`, `SkeletonAvatar`, `SkeletonStat` | Skeleton presets in the real component's box |
| `ProgressField`   | Progress with a label and value on one baseline and a detail line: the form to reach for |
| `StepProgress`    | Named steps: a stepper with markers and connectors, or a compact segmented "Step x of y" |
| `Timeline`        | Steps down the page with content of their own: a when column, a marker on a line, the body and actions in one grid; a "now" divider (see [Timeline](#timeline)) |
| `Pullquote`       | A line lifted out of prose, as `<figure>` + `<blockquote>` + `<figcaption>` |
| `RadioGroup`      | Radio set reporting one `string`; descriptions, error, 44px targets         |
| `RadioTileGroup`  | A radio group of picture tiles: one tab stop, the arrows, Home and End; `data-checked` for a chosen look of your own (see [One answer, chosen by its picture](#one-answer-chosen-by-its-picture)) |
| `Slider`          | A value along a track, starting in the middle or not set on request; named snap-point chips, a visible number, the full keyboard, 44px targets (see [Slider](#slider)) |
| `RangeSlider`     | A low and a high on one track: two thumbs that meet and never cross, each its own slider to the keyboard (see [RangeSlider](#rangeslider)) |
| `Tabs`            | Tab strip, plain (an underline) or liquid (a sliding pill); arrow keys, one tab stop, counts, 44px `lg` size (see [Tabs](#tabs)) |
| `TabPanel`        | The panel a `Tabs` tab controls, named for its tab by construction; one swapping panel or one per tab |
| `Toast`           | Transient floating notice; `Toaster` + the imperative `toast` handle        |

### Organisms

| Component   | Description                                                                                                                                                        |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ActionBar` | Sticky bottom action strip                                                                                                                                         |
| `Countdown` | Live countdown timer                                                                                                                                               |
| `DataTable` | Table with sorting and paging via TanStack Table v9. Its pager is built on `Pagination` (since 5.6.0, the arrows layout), worded through `paginationLabels`; the page size is fixed at 10, with no prop to change it yet. Imported from `@blakesteve/roster/data-table` (see [DataTable columns](#datatable-columns)) |
| `Dialog`    | Modal dialog; `onAfterClose` runs once it has finished closing; a bare full-screen layout with a hidden title (see [Dialog](#dialog))                              |
| `Footer`    | Site footer                                                                                                                                                        |
| `ModerationQueue` | Items waiting for a decision: busy per action, confirm, reason and edit steps, focus after an item leaves, a live region. Never fetches (see [ModerationQueue](#moderationqueue)) |
| `QueueEditDialog` | A ModerationQueue edit step in a Dialog: pass it as an edit's `surface`. A separate export, so a queue that never uses it doesn't ship it |
| `QueueEditSheet` | A ModerationQueue edit step in a Sheet, for a long form: pass it as an edit's `surface`. A separate export, like `QueueEditDialog` |
| `Navbar`    | Responsive navigation bar with mobile slide-out; its user menu is a `Menu`. A wide logo keeps its own proportions through `logoHeight` and `logoWidth`; its built-in words are in `labels`. Its slots can draw one thing in the bar and another in the menu ([Navbar's slots](#navbars-slots)). Its brand gives way at large text ([Navbar at large text](#navbar-at-large-text)) |
| `Sheet`     | Bottom sheet: drag, Escape or backdrop to dismiss; only its content scrolls; returns focus, even from a deep link; the title may be a node |
| `Table`     | Static data table                                                                                                                                                  |

### DataTable columns

TanStack Table v9 types column definitions against the feature set that built
the table. `DataTable` registers sorting and pagination and exports that set as
`RosterTableFeatures`, so your columns name it:

```tsx
import {
  DataTable,
  type RosterTableFeatures,
} from "@blakesteve/roster/data-table";
import { createColumnHelper, type ColumnDef } from "@tanstack/react-table";

type Player = { name: string; points: number };

const columns: ColumnDef<RosterTableFeatures, Player>[] = [
  { accessorKey: "name", header: "Player" },
  { accessorKey: "points", header: "Points" },
];

// Or, to keep each column's value type:
const helper = createColumnHelper<RosterTableFeatures, Player>();
```

Upgrading from roster 2.x: `ColumnDef<Player, unknown>` becomes
`ColumnDef<RosterTableFeatures, Player>`, and `DataTableProps` takes one type
argument instead of two. A columns array is heterogeneous, so v9 types each
entry's value as `unknown` and recovers the real type per column through
`createColumnHelper`.

### Server components

The `"use client"` directive sits on each module that needs it, not on the
package entry. A component carries it; a variant table, a token map and `cn` do
not. That is what lets a server component import `Button` from the root and get
a client reference for `Button` alone, rather than for all 105 exports.

It changed in 5.0.0, and the difference is worth knowing if you are upgrading.
Before, the entry itself carried the directive, so importing anything from the
root pulled the whole namespace across the boundary. Now only the name you
import crosses.

```tsx
import { cn } from "@blakesteve/roster/utils";
```

`cn` is still worth importing from `/utils`, but no longer because the root
version breaks: the root resolves through a bare barrel to the same unstamped
module and works in a server component. The subpath is the narrower import and
the one that can not be affected by a future change to the barrel.

### Hooks

| Hook             | Description                                                                     |
| ---------------- | ------------------------------------------------------------------------------- |
| `useCountdown`   | Countdown timer logic without the UI; `days` counts the whole remaining total   |
| `useKeyFocus`    | Keeps keyboard focus ringed in Safari for your own control that moves focus by script (see [Focus](#focus)). Ships `KEY_FOCUS` |
| `useKeySequence` | Fires a callback when a sequence of keys is typed in order. Ships `KONAMI_CODE` |

## Authoring components: the `rst:` prefix

Every class Roster emits carries an `rst:` prefix — `rst:flex`, `rst:bg-white`,
`rst:dark:bg-gray-950`, `rst:group-data-[checked]:translate-x-5`. **Consumers do
not write the prefix and never see it.** It exists to stop a host app from
overriding Roster by accident.

Roster's stylesheet deliberately sits in a layer _below_ the host's `utilities`
so a consumer's `className` can override a component. Without a prefix that also
means the host wins any class-name _collision_ — including on Roster's own
internal elements, which the consumer never touches:

- an app that used `bg-white` anywhere defeated the Textarea's
  `dark:bg-gray-950`, rendering a white field on a dark page
- an app that used `translate-x-0` defeated the Switch's
  `group-data-[checked]:translate-x-5`, so the thumb never moved

Neither app referenced those elements. Both bugs are invisible in this repo,
because Storybook is the only consumer here and it cannot collide with itself.

When adding or editing a component, write classes with the prefix. The codemod
that performed the original migration can also fix a file you forget:

```bash
node scripts/prefix-classes.mjs src/components/atoms/Thing/Thing.tsx    # dry run
APPLY=1 node scripts/prefix-classes.mjs src/components/atoms/Thing/Thing.tsx
```

Two things are deliberately never prefixed. `dark` is the _consuming document's_
theme class, which Roster's own `@custom-variant dark` matches by name — Button
applies it directly for `surface="dark"`. And any class a consumer passes in,
such as `AvatarStrip`'s `ringClass`, stays exactly as they wrote it.

`npm run build` fails if any unprefixed class reaches `dist/roster.css`.

## Authoring components: cursors

**If it's clickable, it's the pointer.** Every element that does something
when it's clicked shows `cursor: pointer`, and says so in its classes. A
browser gives a button the arrow; Tailwind v3's preflight gave it the pointer
and v4's doesn't, so a `<button>` with no cursor class shows the arrow. Until 5.11.0 the option rows
in `Select`, `Combobox` and `MultiSelect` showed the arrow while `Menu`'s
showed the pointer, and `PasswordInput`'s reveal button showed the arrow too.
Until 5.24.0 so did `MenuButton plain`, with it Navbar's avatar, and Navbar's
menu button and the menu's close button. Through 5.24.0 so did `Alert`'s
dismiss button and `MatchupCard`.

- A disabled control shows `not-allowed`.
- A busy one may say so: `Button`'s `loading` shows `progress`.
- A text field's label keeps the arrow, as a native one does: clicking it puts
  the caret in the field rather than doing something.

Three things keep another cursor, because they aren't click targets:

- **`Breadcrumbs`' current crumb** is the page you're on, not a link:
  `default`.
- **`Tooltip`'s trigger wrapper** isn't necessarily clickable: `default`. A
  control inside it brings its own pointer.
- **A drag surface** says what it does: `Carousel`'s track and `Sheet`'s drag
  handle show `grab`, then `grabbing`.

After every story in the docs, the test runner reads the cursor of every
control on the page, popups included, and of every part of one a pointer can
land on (`src/test/cursors.ts`, set up in `.storybook/vitest.setup.ts`). An
enabled control that isn't the pointer fails that story, and so does a disabled
one that is. Text fields and their labels are left out. What the sweep reads
and calls wrong is pinned in `src/cursors.checks.stories.tsx`, with a twin for
each fault. `src/internal/popups.checks.stories.tsx` reads a row in each popup,
with a disabled row as its twin, and
`src/components/organisms/Navbar/Navbar.checks.stories.tsx` every control in
Navbar's bar and menu.

## Development

Storybook is the component playground. Each component has dedicated stories covering all variants, props, and light/dark mode.

```bash
npm install
npm run storybook
# → http://localhost:6006
```

## Testing

```bash
# Unit tests (Vitest + jsdom)
npm run test:run

# Unit tests in watch mode
npm run test

# Storybook interaction tests (Vitest + Playwright)
npx vitest run --project storybook

# Every emitted class carries the rst: prefix (runs as part of the build)
npm run check:prefix
npm run check:classes-emit
```

In CI the Storybook projects run inside Playwright's own image for the locked
version (`mcr.microsoft.com/playwright:v<version>-noble` in `ci.yml`), so no
browser or system library is installed from Ubuntu's mirrors. Bumping
`playwright` means bumping that tag too: `src/ci-workflow.test.ts` fails until
they match. Every job and test step has a time limit, so a stall fails with
GitHub's "has timed out" message instead of running for hours.

A pull request that changes only the version, as a release PR does, skips the
Storybook suite: `scripts/release-only.mjs` compares `package.json` and
`package-lock.json` as JSON with their root `version` and the lockfile's
`packages[""].version` taken out, and any other change, in those files or any
other, runs everything. The job still runs and reports success, since it is a
required check, and its log says which way it went and why. Pushes to `main`
always run the whole suite.

Three guards are worth knowing about, because the bugs they catch cannot be
reproduced from inside this repo.

`check:prefix` reads `dist/roster.css` and fails on any unprefixed class
selector. The collision it prevents only appears in an app with its own Tailwind
build, so asserting on a rendered component here would never see it — the check
has to be on the artifact.

`check:classes-emit` reads the same artifact and fails when a component
references a utility Tailwind never generated. Tailwind v4 builds utilities from
theme tokens, so a class naming a token that does not exist is not an error —
it simply produces no CSS, and the class sits in the component looking correct
while doing nothing. That is how the focus ring was inert: `Button` asked for
`ring-ring` and `ring-offset-background`, neither `--color-ring` nor
`--color-background` existed, and the ring fell back to `currentColor` — a
white ring on a white page. Nothing caught it, because typecheck cannot read a
class name and the unit tests assert a class is _present_ rather than that it
does anything.

It compares whole class names, variants included, so a misspelled variant fails
as readily as a misspelled utility. It reads component source only — `*.test.*`
and `*.stories.*` are skipped, because docs blurbs carry CSS code fences that
would false-positive, so a dead class in a story is not covered. Its
`KNOWN_DEAD` map is empty — the ten classes it was written to catch have all
been fixed. The map stays for the case
where a dead class cannot be fixed in the same sitting: add it there with a
reason and the build goes green on the state it inherited while still failing on
anything new. It also fails when a listed class starts emitting, so a fix cannot
leave a stale entry behind. Run it with `--verbose` to print the list.

Story tests that need the user's own input, a wheel, a mouse drag or a pointer
resting on something, get it from `.storybook/real-input.ts`: Vitest browser
commands that drive Playwright's mouse, whose events are trusted. They run in
Chromium and in WebKit, where pointer and scroll events differ: WebKit sends a
pointermove when content scrolls under a resting pointer, and Chromium doesn't.
A synthetic wheel or pointer event never scrolls anything, so "a vertical wheel
scrolls the page, not the row" can't be tested without them. The commands fail
loudly when the pointer isn't over their target, rather than letting a wheel
land on the page and a test pass for the wrong reason. Storybook's own UI has
no such input, so those steps are skipped there. What only a finger gets is checked
in the `storybook-touch` project, whose browsers have a touch screen: stories tagged
`touch`, in files named `*.touch.checks.stories.tsx`.

Contrast checks that read rendered elements go through `src/test/painted.ts`.
`textOn(el)` composites the way the browser paints: every background from the
page up, each element's `opacity` applied to everything it holds as one layer,
and the text on top. It's checked against hand-worked colors in
`src/painted.checks.stories.tsx`. Reading `getComputedStyle(el).color` alone
misses opacity on the text and on any ancestor; a placeholder check in a
`Dialog` passed on the panel's first frame, at opacity 0. Text positioned over
an element it isn't inside, as a field's icon sits over its input, takes that
element as `under` (`textOn(icon, undefined, input)`): the walk up from the icon
never meets the input's fill, so without it a filled field's icon reads against
the page.

`src/lib/utils.test.ts` pins `cn`. `tailwind-merge` has to be configured with the
prefix or it stops recognising Roster's classes as utilities and silently
degrades to concatenation: conflicting classes both survive and the winner falls
back to stylesheet order. The class string still _contains_ what you asked for,
so a snapshot passes while the browser is wrong.

## Building

```bash
npm run build
```

Output in `dist/`:

| File               | Description                                                         |
| ------------------ | ------------------------------------------------------------------- |
| `roster.js`        | ES entry. Re-exports the module tree beside it, rather than bundling it |
| `roster.cjs`       | The same entry in CommonJS                                          |
| `data-table.js`    | DataTable entry, keeping the TanStack import out of the main graph  |
| `roster.css`       | Compiled component styles, in the `roster` cascade layer            |
| `tokens.css`       | Design token CSS variables                                          |
| `preflight.css`    | Optional global reset (see Setup)                                   |
| `index.d.ts`       | TypeScript definitions                                              |
| `meta.json`        | Test count and version, written when the tarball is built           |

### What `meta.json` is for

Consumers read this package to describe it. A portfolio site's case study takes
the version from `package.json` and counts components by parsing the exports
out of `dist/*.d.ts`, so both stay correct on their own.

The test count has no such source. `files` is `["dist"]`, so the suite never
leaves this repo, and the number on that page was a hand-typed literal that
drifted two minor versions behind while sitting next to a live one.

`scripts/write-meta.mjs` writes it from `vitest list`, wired to `prepack`
rather than `build`: the only moment the number has to be right is when the
tarball is built. The list collects every test in every project and browser,
each `it.each` case included, and runs none of them. A static count of `it(`
wouldn't work, because `it.each` expands as the file is collected. A test is
counted once for each project and browser that runs it, as a run counts it,
and a file once. On 5.30.0's commit the list gives 3,555 tests in 273 files,
the number that release's full run published.

**The publish counts the tests; it doesn't run them.** Through 5.30.0,
`prepack` ran the whole suite, with a retry, for this one number, on a commit
the release PR's CI had just tested. Whether the tests pass is CI's question,
on the release PR as on every pull request: it runs every project on the
commit being published.

`prepack` and not `prepublishOnly`, which was the first attempt. The latter
fires only on `npm publish`, so its output cannot be inspected without
publishing — and 4.6.1 went out with the script committed, the hook wired, and
`meta.json` nowhere in the tarball. Under `prepack`, `npm pack` produces the
real artifact and the question is answerable in a second:

```bash
npm pack --pack-destination /tmp
tar -tzf /tmp/blakesteve-roster-*.tgz | grep meta.json
```

It refuses to write a zero. A list that collected nothing is still a list, and
"live · 0 tests" would look authoritative while being the worst possible
answer. It never writes from a list that failed: a file that throws as it
loads, or a collection that throws, makes vitest print the error and write no
list, and any exit but 0 refuses too. Then `prepack` exits non-zero, vitest's
errors are printed, and no `meta.json` is written. `src/write-meta.test.ts`
pins the count, the file count and each refusal.

## Discord notices

`.github/workflows/discord.yml` posts to Roster's channel on Blake's Discord,
through the webhook in the `DISCORD_WEBHOOK_URL` repository secret. It's a
separate workflow, so nothing it does can fail or delay CI or a deploy. Without
the secret, as in a fork, it skips cleanly and posts nothing.

| Event | Posts when | Which copy of the file runs |
| --- | --- | --- |
| Storybook deployed, or its deploy failed | `deployment_status`, environment `Production`, state `success`, `failure` or `error` | The one in the deployed commit |
| A release | `release: published` | The one in the tagged commit |
| CI red | `workflow_run` on `CI`, `failure`, on `main`, from a push | The one on `main` |

A deploy here is Storybook, at `https://roster-tan.vercel.app`, so the post
says Storybook was deployed. The package itself ships on `npm publish`, which
isn't a GitHub event, so nothing posts it; the GitHub release made beside it
does. Previews and pull requests don't post, and neither does a fork's: CI on a
pull request isn't a push. Nor does a CI run that ends canceled, which is how a
job stopped at its own time limit ends it. The Storybook job's steps have their
own limits, so a stalled step there fails and posts, but Unit Tests and Build
have only the job's, so a hung step in either is silent.

Each post has the version, the commit and a link. With `DETAILS: "on"`, a
deploy lists the PRs merged since the last good deploy (not the `release/`
PRs), a release carries its notes without the authors and links, and red CI
names each failed job and its failed step, such as "Storybook Tests: Run
Storybook tests with real input". All of that text is escaped, so a title can't
ping anyone or draw a link.

`src/discord-workflow.test.ts` runs the job's real condition and its real
script, with stand-ins for `curl` and `gh`, in the `unit` project. To send each
message as a test, from `main`:

```bash
gh workflow run discord.yml --repo blakesteve/roster -f message=deploy
```

The other three are `deploy-failed`, `release` and `ci-failed`. A `ci-failed`
test names the steps of CI's latest failed push to `main`.

## Contributing

Pull requests are welcome. Please:

1. Open an issue or discussion first for significant changes
2. Follow the existing code style (CVA variants, forwardRef, Storybook stories, unit tests) and the authoring rules above: the `rst:` prefix and cursors
3. Fill out the pull request template checklist before requesting review

## License

MIT © [Blake Ball](https://github.com/blakesteve)
