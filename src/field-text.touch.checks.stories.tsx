import type { ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor } from "storybook/test";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faSearch } from "@fortawesome/free-solid-svg-icons";
import { Input } from "./components/atoms/Input/Input";
import { PasswordInput } from "./components/atoms/PasswordInput/PasswordInput";
import { Combobox } from "./components/atoms/Combobox/Combobox";
import { Textarea } from "./components/atoms/Textarea/Textarea";
import { realInputOrSkip, type RealInput } from "./test/real-input";

/**
 * The size of a field's text, by the pointer: 16px on a 24px line where the
 * primary pointer is coarse, 14px on 20px where it's fine. iOS zooms the page
 * when a field under 16px takes focus. Input at every size, PasswordInput,
 * Combobox at every size, and Textarea, in Chromium and WebKit.
 *
 * The stories tagged `touch` run in a browser whose primary pointer is coarse
 * (the `storybook-touch` project); the ones tagged `real-input` run with a
 * mouse, where nothing may move. Each field is read twice, once showing its
 * placeholder and once showing the same string as its value:
 *
 * - **The typed text's size and line,** as computed on the field.
 * - **The placeholder's size, as painted.** WebKit's computed style for
 *   `::placeholder` answers with the field's own values, so it can't tell
 *   a placeholder that has a size of its own. The placeholder's ink is
 *   measured against the value's in the same field instead: the same
 *   string at 14px is an eighth narrower than at 16.
 * - **The heights hold:** 36, 40 and 44px at `sm`, `default` and `lg`,
 *   with either pointer, at rest and focused. A Textarea is as tall as its
 *   rows: the default is 80px with either pointer, and `rows={3}` is 94px on
 *   touch and 82 with a mouse.
 * - **The icons stay centered** on the field, at rest and focused: a start
 *   icon, PasswordInput's toggle and Combobox's chevron, and the box that
 *   places each one.
 * - **The text keeps its inset:** the field's left padding is the one it
 *   has with a mouse, at rest and focused.
 *
 * **Every kind of icon is centered in Input's slots,** with each pointer: a
 * block svg, Font Awesome's inline-block one, an inline-block stand-in for an
 * icon font's element, and a glyph, in the start and end slots at every size,
 * under the page's font and two that put an inline icon off on a plain block,
 * at 100% and 200% text. Each is read twice on the same element: as the slot
 * is, a flex row, and with that row's two classes taken off, the plain block
 * it was. The block svg's box is the same both ways and its ink holds still,
 * its center within a tenth of a pixel and its weight within 1%; the
 * inline-block stand-in is off center on the plain block, so each font tests
 * something; a glyph is held by its box, never its ink.
 *
 * Checks, not documentation: hidden from the sidebar and the docs page.
 */
const meta = {
  title: "Internal/Field text/Touch checks",
  tags: ["!dev", "!autodocs"],
  parameters: { layout: "padded" },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

type Pointer = "coarse" | "fine";

/* Ten capitals: no descenders and no side bearing worth the name, so the
   ink's width is the string's. */
const SAMPLE = "HHHHHHHHHH";

const TEXT: Record<Pointer, { size: string; line: string }> = {
  coarse: { size: "16px", line: "24px" },
  fine: { size: "14px", line: "20px" },
};

/* A three-row Textarea's height: three lines, 20px of padding, 2 of border. */
const THREE_ROWS: Record<Pointer, number> = { coarse: 94, fine: 82 };

const q = <E extends Element = HTMLElement>(s: string, root: ParentNode = document) => {
  const el = root.querySelector<E>(s);
  if (!el) throw new Error(`no ${s}`);
  return el;
};
const coarse = () => matchMedia("(pointer: coarse)").matches;
const frames = async (n = 2) => {
  for (let i = 0; i < n; i++) await new Promise<void>((r) => requestAnimationFrame(() => r()));
};

/* The pointer the check is for, or nothing in Storybook's own UI. Under the
   test runner the other pointer throws, so a project that lost or gained a
   touch screen fails rather than checking the wrong rule. */
function on(want: Pointer): RealInput | undefined {
  const real = realInputOrSkip();
  if (real && coarse() !== (want === "coarse")) {
    const project = want === "coarse" ? "storybook-touch" : "storybook-real-input";
    throw new Error(`this check is for a ${want} pointer and ran with the other: run it in ${project}`);
  }
  return real;
}

/* ── The fields ─────────────────────────────────────────────────────────── */

const icon = <FontAwesomeIcon icon={faSearch} className="rst:h-4 rst:w-4" />;
const options = [{ value: "h", label: SAMPLE }];
const noop = () => {};

/* While `data-ink` is on the page, only the field's text paints: its edge
   goes transparent at once, with no fade a shot could catch, and its icons
   and a Textarea's resize grabber are hidden. None of that moves anything. */
const INK_ONLY = `[data-ink] [data-sample] :is(input, textarea) { border-color: transparent; caret-color: transparent; resize: none; transition: none }
[data-ink] [data-sample] :is(svg, button) { visibility: hidden }`;

function Sample({ id, height, children }: { id: string; height?: number; children: ReactNode }) {
  return (
    <div data-sample={id} data-height={height} style={{ width: 360, marginBottom: 12 }}>
      {children}
    </div>
  );
}

/* Each field twice: `<id>` shows the placeholder, `<id>=` the value. */
const INPUTS = (
  <>
    {(["sm", "default", "lg"] as const).map((size) => (
      <div key={size}>
        <Sample id={`input-${size}`} height={{ sm: 36, default: 40, lg: 44 }[size]}>
          <Input size={size} startIcon={icon} placeholder={SAMPLE} label={`Input ${size}`} />
        </Sample>
        <Sample id={`input-${size}=`} height={{ sm: 36, default: 40, lg: 44 }[size]}>
          <Input size={size} startIcon={icon} defaultValue={SAMPLE} label={`Input ${size}, filled`} />
        </Sample>
      </div>
    ))}
  </>
);

const PASSWORDS = (
  <>
    <Sample id="password" height={40}>
      <PasswordInput placeholder={SAMPLE} label="Password" />
    </Sample>
    <Sample id="password=" height={40}>
      <PasswordInput defaultValue={SAMPLE} label="Password, filled" />
    </Sample>
  </>
);

const COMBOBOXES = (
  <>
    {(["sm", "default", "lg"] as const).map((size) => (
      <div key={size}>
        <Sample id={`combobox-${size}`} height={{ sm: 36, default: 40, lg: 44 }[size]}>
          <Combobox size={size} options={options} value={null} onChange={noop} placeholder={SAMPLE} label={`Combobox ${size}`} />
        </Sample>
        <Sample id={`combobox-${size}=`} height={{ sm: 36, default: 40, lg: 44 }[size]}>
          <Combobox size={size} options={options} value="h" onChange={noop} label={`Combobox ${size}, filled`} />
        </Sample>
      </div>
    ))}
  </>
);

const TEXTAREAS = (
  <>
    <Sample id="textarea" height={80}>
      <Textarea placeholder={SAMPLE} label="Textarea" />
    </Sample>
    <Sample id="textarea=" height={80}>
      <Textarea defaultValue={SAMPLE} label="Textarea, filled" />
    </Sample>
    <Sample id="textarea-3">
      <Textarea rows={3} placeholder={SAMPLE} label="Textarea, three rows" />
    </Sample>
  </>
);

const page = (fields: ReactNode) => () => (
  <div data-fields="">
    <style>{INK_ONLY}</style>
    {fields}
  </div>
);

/* ── Reading them ───────────────────────────────────────────────────────── */

const control = (id: string) => q<HTMLInputElement | HTMLTextAreaElement>(`[data-sample="${id}"] :is(input, textarea)`);
const center = (el: Element) => {
  const r = el.getBoundingClientRect();
  return r.top + r.height / 2;
};

/* The box that places an icon over the field: its nearest absolutely
   positioned ancestor. */
const slotOf = (svg: Element) => {
  let at: Element | null = svg;
  while (at && getComputedStyle(at).position !== "absolute") at = at.parentElement;
  if (!at) throw new Error("an icon with no absolutely placed box over the field");
  return at;
};

/* Each field's left padding, the same with either pointer: the size's own,
   or the clearance for a start icon. */
const INSET: Record<string, number> = {
  "input-sm": 36,
  "input-default": 40,
  "input-lg": 40,
  password: 16,
  "combobox-sm": 12,
  "combobox-default": 16,
  "combobox-lg": 16,
  textarea: 16,
  "textarea-3": 16,
};

/* `el` as the browser painted it. */
async function pixels(real: RealInput, el: Element): Promise<ImageData> {
  const shooter = real.page as unknown as { screenshot: (o: object) => Promise<string | { base64: string }> };
  const shot = await shooter.screenshot({ element: el, base64: true, save: false });
  const img = new Image();
  img.src = `data:image/png;base64,${typeof shot === "string" ? shot : shot.base64}`;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0);
  return ctx.getImageData(0, 0, c.width, c.height);
}

/* The width of the text's ink in `el`, in CSS pixels: every pixel at least
   half as far from the field's fill as the darkest one. The runner scales
   its frame, so the shot is divided back by its scale. */
async function inkOf(real: RealInput, el: HTMLElement): Promise<number> {
  const { data, width, height } = await pixels(real, el);
  const scale = width / el.getBoundingClientRect().width;
  /* The fill: a pixel in the left padding, halfway down the first line. */
  const at = (x: number, y: number) => (y * width + x) * 4;
  const fill = at(Math.round(3 * scale), Math.round(Math.min(height / 2, 20 * scale)));
  const far = (i: number) => Math.max(...[0, 1, 2].map((k) => Math.abs(data[i + k] - data[fill + k])));
  let darkest = 0;
  for (let i = 0; i < data.length; i += 4) darkest = Math.max(darkest, far(i));
  if (darkest < 64) throw new Error(`${el.closest("[data-sample]")?.getAttribute("data-sample")}: no text painted`);
  let min = width;
  let max = -1;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (far(at(x, y)) >= darkest / 2) {
        min = Math.min(min, x);
        max = Math.max(max, x);
      }
  return (max - min + 1) / scale;
}

async function inks(real: RealInput, ids: string[]) {
  const root = q("[data-fields]");
  root.setAttribute("data-ink", "");
  await frames();
  try {
    const out: Record<string, number> = {};
    for (const id of ids) out[id] = await inkOf(real, control(id));
    return out;
  } finally {
    root.removeAttribute("data-ink");
    await frames();
  }
}

/* Everything in the file's opening note, for the fields on the page, at the
   pointer the story is for. `twins` are the ids shown twice. Every fault is
   gathered, so a failure names each field that's off and by how much. */
async function check(real: RealInput, pointer: Pointer, twins: string[]) {
  /* PasswordInput's value is dots until it's revealed. */
  const reveal = document.querySelector<HTMLButtonElement>('[data-sample="password="] button');
  if (reveal) {
    reveal.click();
    await waitFor(() => expect(control("password=").type).toBe("text"));
  }
  await frames();
  const want = TEXT[pointer];
  const faults: string[] = [];
  const ids = [...document.querySelectorAll<HTMLElement>("[data-sample]")].map((el) => el.dataset.sample!);

  /* At rest, then focused: a focused field mustn't change size either. */
  for (const id of ids) {
    const el = control(id);
    for (const state of ["at rest", "focused"]) {
      if (state === "focused") {
        el.focus({ preventScroll: true });
        await frames();
      }
      const style = getComputedStyle(el);
      if (style.fontSize !== want.size || style.lineHeight !== want.line) {
        faults.push(`${id} ${state}: the text is ${style.fontSize} on ${style.lineHeight}, not ${want.size} on ${want.line}`);
      }
      const pad = parseFloat(style.paddingLeft);
      const inset = INSET[id.replace(/=$/, "")];
      if (pad !== inset) faults.push(`${id} ${state}: the text is inset ${pad}px, not ${inset}`);
      const tall = el.getBoundingClientRect().height;
      const height = Number(q(`[data-sample="${id}"]`).dataset.height ?? THREE_ROWS[pointer]);
      if (tall !== height) faults.push(`${id} ${state}: ${tall}px tall, not ${height}`);
      /* A start icon, PasswordInput's toggle, Combobox's chevron, and the
         box that places each. */
      for (const svg of q(`[data-sample="${id}"]`).querySelectorAll("svg")) {
        const slot = center(slotOf(svg)) - center(el);
        if (Math.abs(slot) > 0.5) faults.push(`${id} ${state}: an icon's slot is ${slot.toFixed(2)}px off center`);
        const off = center(svg) - center(el);
        if (Math.abs(off) > 0.5) faults.push(`${id} ${state}: an icon is ${off.toFixed(2)}px off center`);
      }
    }
    el.blur();
  }
  await frames();

  const read = await inks(real, twins.flatMap((id) => [id, `${id}=`]));
  for (const id of twins) {
    const placeholder = read[id];
    const value = read[`${id}=`];
    const ratio = placeholder / value;
    console.info(`FIELD TEXT ${pointer} ${id}: placeholder ${placeholder.toFixed(1)}px wide, value ${value.toFixed(1)}`);
    /* An eighth apart at 14 against 16; a few percent covers the edge
       pixels a lighter ink loses to the threshold. */
    if (Math.abs(ratio - 1) > 0.04) faults.push(`${id}: the placeholder paints ${ratio.toFixed(3)} of the value's width: it has a size of its own`);
  }
  await expect(faults).toEqual([]);
}

/* ── Icons in a field ───────────────────────────────────────────────────── */

/* What an app passes as `startIcon` or `endIcon`, by how it lays out. */
const KINDS = {
  /* A block: the preflight makes an svg one, so it's its own box. */
  svg: (
    <svg viewBox="0 0 20 20" className="rst:h-4 rst:w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
      <circle cx="8.5" cy="8.5" r="5.5" />
      <path d="m13 13 4 4" />
    </svg>
  ),
  /* Font Awesome's: inline-block, an eighth of an em under the baseline. */
  "font-awesome": icon,
  /* An icon font's element: inline-block, on the baseline. */
  "inline-block": <span aria-hidden="true" style={{ display: "inline-block", width: "1rem", height: "1rem", background: "currentColor" }} />,
  /* A glyph, held by its box: where its ink sits in the box is its font's. */
  glyph: <span aria-hidden="true">@</span>,
};
type Kind = keyof typeof KINDS;

/* The page's own font, then two that put an inline icon off on a plain
   block, each followed by its metric twin on Linux. */
const FONTS = ["", 'Arial, "Liberation Sans", sans-serif', '"Courier New", "Liberation Mono", monospace'];

/* The two classes that make the slot a flex row. Taken off, it's the plain
   block it was: the same element, read the way it used to lay out. */
const FLEX_ROW = ["rst:flex", "rst:items-center"];

/* No pointer reaches the fields, so nothing is hovered between two shots. */
const ICONS = (
  <div data-icons="" style={{ pointerEvents: "none" }}>
    {(Object.keys(KINDS) as Kind[]).map((kind) => (
      <div key={kind} data-kind={kind}>
        {(["start", "end"] as const).flatMap((slot) =>
          (["sm", "default", "lg"] as const).map((size) => (
            <div key={`${slot} ${size}`} data-icon-sample={`${kind} ${slot} ${size}`} style={{ width: 240, paddingBottom: 8 }}>
              <Input
                size={size}
                label={`${kind}, ${slot}, ${size}`}
                placeholder="Search"
                startIcon={slot === "start" ? KINDS[kind] : undefined}
                endIcon={slot === "end" ? KINDS[kind] : undefined}
              />
            </div>
          )),
        )}
      </div>
    ))}
  </div>
);

type Reading = { id: string; kind: Kind; field: Element; slot: Element; mark: Element };

const readings = (): Reading[] =>
  [...document.querySelectorAll<HTMLElement>("[data-icon-sample]")].map((sample) => {
    const id = sample.dataset.iconSample!;
    const slot = [...sample.querySelectorAll("div")].find((el) => getComputedStyle(el).position === "absolute");
    const mark = slot?.firstElementChild;
    if (!slot || !mark) throw new Error(`${id}: no icon in a slot`);
    return { id, kind: id.split(" ")[0] as Kind, field: q("input", sample), slot, mark };
  });

/* Two frames, then every transition the last change started, to its end: a
   field's `transition-all` takes a new text size over its duration. */
const settle = async () => {
  await frames();
  await Promise.all(document.getAnimations().map((a) => a.finished.catch(() => undefined)));
  await frames(1);
};

/* A block svg's ink in a shot of `frame`, inside the svg's box and a pixel
   around it: how much there is in each channel against the field's fill, and
   where its center is, in CSS pixels. */
type Ink = { weight: number[]; x: number; y: number };
const svgInk = (shot: ImageData, frame: Element, mark: Element): Ink => {
  const at = frame.getBoundingClientRect();
  const scale = shot.width / at.width;
  const r = mark.getBoundingClientRect();
  const [x0, y0] = [r.left - at.left - 1, r.top - at.top - 1].map((v) => Math.max(0, Math.floor(v * scale)));
  const x1 = Math.min(shot.width, Math.ceil((r.right - at.left + 1) * scale));
  const y1 = Math.min(shot.height, Math.ceil((r.bottom - at.top + 1) * scale));
  const fill = (y0 * shot.width + x0) * 4;
  const weight = [0, 0, 0];
  let total = 0;
  let sx = 0;
  let sy = 0;
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const i = (y * shot.width + x) * 4;
      for (let k = 0; k < 3; k++) {
        const d = Math.abs(shot.data[i + k] - shot.data[fill + k]);
        weight[k] += d;
        total += d;
        sx += d * x;
        sy += d * y;
      }
    }
  return { weight, x: sx / total / scale, y: sy / total / scale };
};

/* How far a block svg's ink moved between two shots, in CSS pixels, and how
   much its weight changed in the channel that changed most, as a fraction.
   The ink, not each pixel: at 200% text Chromium can draw the same svg with
   a few of its pixels a shade off. Painted again after the slot changed, in
   Linux, 23 pixels differed with no box moved. Drawn 200px along, on a Mac, about 20
   did, by at most 17 levels of 255, which moved its center at most 0.02px
   and its weight 0.16%. A recolor changes the weight, and a quarter pixel's
   move moves the center. */
const STILL = { moved: 0.1, reweighed: 0.01 };
const inkChange = (a: Ink, b: Ink) => ({
  moved: Math.hypot(a.x - b.x, a.y - b.y),
  reweighed: Math.max(...a.weight.map((w, k) => Math.abs(w - b.weight[k]) / Math.max(w, b.weight[k], 1))),
});

/* Every icon's box within half a pixel of its field's center, under each
   font and text size, with the slot's box too. Then the same element as a
   plain block: the block svg's box mustn't move, nor its ink by a tenth of a
   pixel or its weight by 1%, and the inline-block stand-in must be off, or
   the font tests nothing. What the plain block did to each kind is logged,
   with the most the block svgs' ink changed. */
async function centersIcons(real: RealInput, pointer: Pointer) {
  const faults: string[] = [];
  const html = document.documentElement;
  const fields = q("[data-icons]");
  const svgs = q('[data-kind="svg"]');
  const all = readings();
  const had = all.map(({ slot }) => FLEX_ROW.filter((c) => slot.classList.contains(c)));
  const off = ({ mark, field }: Reading) => center(mark) - center(field);
  try {
    for (const scale of [1, 2]) {
      html.style.fontSize = `${16 * scale}px`;
      for (const font of FONTS) {
        fields.style.fontFamily = font;
        await settle();
        const where = `${font ? font.split(",")[0].replace(/"/g, "") : "the page font"} at ${scale * 100}%`;

        /* As the slot is. */
        const now = all.map(off);
        all.forEach(({ id, slot, field }, i) => {
          const slotOff = center(slot) - center(field);
          if (Math.abs(slotOff) > 0.5) faults.push(`${id}, ${where}: the slot is ${slotOff.toFixed(2)}px off center`);
          if (Math.abs(now[i]) > 0.5) faults.push(`${id}, ${where}: the icon's box is ${now[i].toFixed(2)}px off center`);
        });
        svgs.scrollIntoView({ block: "start" });
        await settle();
        const painted = await pixels(real, svgs);

        /* The same elements as a plain block, then back. */
        all.forEach(({ slot }, i) => slot.classList.remove(...had[i]));
        await settle();
        const was = all.map(off);
        const plainPainted = await pixels(real, svgs);
        all.forEach(({ slot }, i) => slot.classList.add(...had[i]));

        const most = { moved: 0, reweighed: 0 };
        for (const { id, mark } of all.filter((r) => r.kind === "svg")) {
          const { moved, reweighed } = inkChange(svgInk(painted, svgs, mark), svgInk(plainPainted, svgs, mark));
          if (!(moved <= STILL.moved) || !(reweighed <= STILL.reweighed))
            faults.push(`${id}, ${where}: on a plain block the block svg's ink moved ${moved.toFixed(3)}px and its weight changed ${(reweighed * 100).toFixed(2)}%`);
          most.moved = Math.max(most.moved, moved);
          most.reweighed = Math.max(most.reweighed, reweighed);
        }
        all.forEach(({ id, kind }, i) => {
          if (kind === "svg" && was[i] !== now[i]) faults.push(`${id}, ${where}: the block svg's box is ${now[i].toFixed(2)}px off center, and ${was[i].toFixed(2)} on a plain block`);
          if (kind === "inline-block" && Math.abs(was[i]) < 1) faults.push(`${id}, ${where}: a plain block put the stand-in only ${was[i].toFixed(2)}px off, so this font tests nothing`);
        });
        const span = (kind: Kind) => {
          const v = was.filter((_, i) => all[i].kind === kind);
          return `${kind} ${Math.min(...v).toFixed(2)} to ${Math.max(...v).toFixed(2)}`;
        };
        console.info(
          `FIELD ICONS ${pointer} ${where}: on a plain block, ${(Object.keys(KINDS) as Kind[]).map(span).join(", ")}; the block svgs' ink moved up to ${most.moved.toFixed(3)}px and reweighed up to ${(most.reweighed * 100).toFixed(2)}%`,
        );
      }
    }
  } finally {
    html.style.fontSize = "";
    fields.style.fontFamily = "";
    all.forEach(({ slot }, i) => slot.classList.add(...had[i]));
  }
  await expect(faults).toEqual([]);
}

/* ── On touch ───────────────────────────────────────────────────────────── */

export const AnInputIs16pxOnTouch: Story = {
  tags: ["touch"],
  render: page(INPUTS),
  play: async () => {
    const real = on("coarse");
    if (real) await check(real, "coarse", ["input-sm", "input-default", "input-lg"]);
  },
};

export const APasswordInputIs16pxOnTouch: Story = {
  tags: ["touch"],
  render: page(PASSWORDS),
  play: async () => {
    const real = on("coarse");
    if (real) await check(real, "coarse", ["password"]);
  },
};

export const AComboboxIs16pxOnTouch: Story = {
  tags: ["touch"],
  render: page(COMBOBOXES),
  play: async () => {
    const real = on("coarse");
    if (real) await check(real, "coarse", ["combobox-sm", "combobox-default", "combobox-lg"]);
  },
};

export const ATextareaIs16pxOnTouch: Story = {
  tags: ["touch"],
  render: page(TEXTAREAS),
  play: async () => {
    const real = on("coarse");
    if (real) await check(real, "coarse", ["textarea"]);
  },
};

export const AnInputCentersEveryIconOnTouch: Story = {
  tags: ["touch"],
  render: () => ICONS,
  play: async () => {
    const real = on("coarse");
    if (real) await centersIcons(real, "coarse");
  },
};

/* ── With a mouse ───────────────────────────────────────────────────────── */

export const AnInputIs14pxWithAMouse: Story = {
  tags: ["real-input"],
  render: page(INPUTS),
  play: async () => {
    const real = on("fine");
    if (real) await check(real, "fine", ["input-sm", "input-default", "input-lg"]);
  },
};

export const APasswordInputIs14pxWithAMouse: Story = {
  tags: ["real-input"],
  render: page(PASSWORDS),
  play: async () => {
    const real = on("fine");
    if (real) await check(real, "fine", ["password"]);
  },
};

export const AComboboxIs14pxWithAMouse: Story = {
  tags: ["real-input"],
  render: page(COMBOBOXES),
  play: async () => {
    const real = on("fine");
    if (real) await check(real, "fine", ["combobox-sm", "combobox-default", "combobox-lg"]);
  },
};

export const ATextareaIs14pxWithAMouse: Story = {
  tags: ["real-input"],
  render: page(TEXTAREAS),
  play: async () => {
    const real = on("fine");
    if (real) await check(real, "fine", ["textarea"]);
  },
};

export const AnInputCentersEveryIconWithAMouse: Story = {
  tags: ["real-input"],
  render: () => ICONS,
  play: async () => {
    const real = on("fine");
    if (real) await centersIcons(real, "fine");
  },
};
