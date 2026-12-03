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
 * - **The icons stay centered** on the field: the box that places a start
 *   icon, PasswordInput's toggle and Combobox's chevron. A bare icon in
 *   Input's slot sits on the page font's baseline, so where it lands in
 *   the slot is the font's, with either pointer; it's logged, not held.
 * - **The text keeps its inset:** the field's left padding is the one it
 *   has with a mouse, at rest and focused.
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
   positioned ancestor. That box is what a field's size could move. A bare
   icon inside Input's slot sits on the page font's baseline, so its place
   inside the slot is the page font's and the same with either pointer:
   centered under one system font, a pixel high under another. */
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

/* The width of the text's ink in `el`, in CSS pixels: every pixel at least
   half as far from the field's fill as the darkest one. The runner scales
   its frame, so the shot is divided back by its scale. */
async function inkOf(real: RealInput, el: HTMLElement): Promise<number> {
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
  const { data, width, height } = ctx.getImageData(0, 0, c.width, c.height);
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
  const icons: Record<string, number> = {};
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
      /* A start icon, PasswordInput's toggle, Combobox's chevron. */
      for (const svg of q(`[data-sample="${id}"]`).querySelectorAll("svg")) {
        const off = center(slotOf(svg)) - center(el);
        if (Math.abs(off) > 0.5) faults.push(`${id} ${state}: an icon's slot is ${off.toFixed(2)}px off center`);
        if (state === "at rest") icons[id] = Number((center(svg) - center(el)).toFixed(2));
      }
    }
    el.blur();
  }
  await frames();
  /* Where each bare icon sits against the field's center, read, not held. */
  if (Object.keys(icons).length) console.info(`FIELD TEXT ${pointer} icons off center: ${JSON.stringify(icons)}`);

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
