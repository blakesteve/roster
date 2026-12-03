import type { ReactElement } from "react";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import * as ts from "typescript";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { Input } from "./components/atoms/Input/Input";
import { PasswordInput } from "./components/atoms/PasswordInput/PasswordInput";
import { Combobox } from "./components/atoms/Combobox/Combobox";
import { Textarea } from "./components/atoms/Textarea/Textarea";
import { Pagination } from "./components/molecules/Pagination/Pagination";
import { ModerationQueue } from "./components/organisms/ModerationQueue/ModerationQueue";

/**
 * Every field iOS zooms into is 16px on touch: its classes carry
 * `rst:pointer-coarse:text-base` beside the size it has with a mouse (or are
 * 16px already), and its placeholder has no size of its own. iOS zooms the
 * page when a field under 16px takes focus (README, "Field text on touch
 * screens"). What the browser paints is checked in
 * field-text.touch.checks.stories.tsx; this reaches every field.
 *
 * - **The sweep:** every source file that makes an input, a textarea, a
 *   select or an editable element, renders one of Roster's fields, or
 *   imports one or its classes, is named below with what it is. A file that
 *   isn't named fails, so a new field can't slip by.
 * - **The reach:** each field named is rendered in every variant and error
 *   state, at every size it takes (PasswordInput at its default: it's an
 *   Input), and every element on the page iOS zooms into is read. Each must
 *   read at least one.
 */

const ROOT = join(__dirname, "..");

/* The files that make or render a field, and the cases below that read it. */
const FIELDS: Record<string, { what: string; read: string[] }> = {
  "src/internal/described.tsx": { what: "the `<input>` and `<textarea>` that Input, Combobox and Textarea render", read: ["Input", "Combobox", "Textarea"] },
  "src/components/atoms/Input/Input.tsx": { what: "Input", read: ["Input"] },
  "src/components/atoms/PasswordInput/PasswordInput.tsx": { what: "an Input", read: ["PasswordInput"] },
  "src/components/atoms/Combobox/Combobox.tsx": { what: "Combobox's input", read: ["Combobox"] },
  "src/components/atoms/Textarea/Textarea.tsx": { what: "Textarea", read: ["Textarea"] },
  "src/components/molecules/Pagination/Pagination.tsx": { what: "the page picker, a native select", read: ["Pagination"] },
  "src/components/organisms/ModerationQueue/ModerationQueue.tsx": { what: "a reason's note, a Textarea", read: ["ModerationQueue"] },
};

/* Inputs no one types into: each must be hidden or a file input. */
const NOT_TYPED_INTO: Record<string, string> = {
  "src/components/molecules/FileUpload/FileUpload.tsx": "two file inputs, hidden: each opens a picker, not a keyboard",
  "src/components/molecules/Slider/Slider.tsx": "a hidden input that carries the value to a form",
  "src/components/molecules/RangeSlider/RangeSlider.tsx": "two hidden inputs that carry the values to a form",
};

/* What makes a field: in JSX, by name, by tag string, or by importing a
   field or its classes, an alias included. Selector strings that list
   `textarea` or `[contenteditable]` to find focusable things aren't fields. */
const MAKES_A_FIELD = new RegExp(
  [
    String.raw`<(?:input|textarea|select)\b`,
    String.raw`\bcontentEditable\b`,
    String.raw`\b(?:Headless(?:Input|Textarea|Select)|ComboboxInput)\b`,
    String.raw`\b(?:described|createElement)\(\s*["'](?:input|textarea|select)["']`,
    String.raw`\bas=[{"']*(?:input|textarea|select)["']`,
    String.raw`<(?:Input|PasswordInput|Combobox|Textarea)\b`,
    String.raw`^import[^;]*from\s+["'][^"']*(?:input-variants|textarea-variants|/(?:Input|PasswordInput|Combobox|Textarea)/(?:Input|PasswordInput|Combobox|Textarea))["']`,
  ].join("|"),
  "m",
);

/* A file as TypeScript reads it, without its comments: a string such as
   `"image/*"` stays a string. */
const printer = ts.createPrinter({ removeComments: true });
const code = (file: string) =>
  printer.printFile(ts.createSourceFile(file, readFileSync(join(ROOT, file), "utf8"), ts.ScriptTarget.Latest, false, file.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS));

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "test" ? [] : sources(path);
    return /\.tsx?$/.test(entry.name) && !/\.(test|stories)\.tsx?$/.test(entry.name) ? [relative(ROOT, path)] : [];
  });
}

/* ── Reading a field's classes ──────────────────────────────────────────── */

/* Tailwind's font sizes up to 4xl, in px, with or without a `/` line height;
   anything else after `text-` isn't one. */
const SIZES: Record<string, number> = { xs: 12, sm: 14, base: 16, lg: 18, xl: 20, "2xl": 24, "3xl": 30, "4xl": 36 };
const sizeOf = (utility: string): number | undefined => {
  const m = /^text-(?:(xs|sm|base|lg|[2-4]?xl)|\[(\d*\.?\d+)(px|rem)\])(?:\/\S+)?$/.exec(utility);
  if (!m) return undefined;
  return m[1] ? SIZES[m[1]] : Number(m[2]) * (m[3] === "rem" ? 16 : 1);
};

/* `rst:pointer-coarse:text-base` → variants `pointer-coarse`, utility
   `text-base`. Colons inside brackets belong to the value. */
function parse(cls: string): { variants: string; utility: string } {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < cls.length; i++) {
    if (cls[i] === "[") depth++;
    else if (cls[i] === "]") depth--;
    else if (cls[i] === ":" && depth === 0) {
      parts.push(cls.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(cls.slice(start));
  const utility = parts.pop()!;
  return { variants: parts.filter((p) => p !== "rst").join(":"), utility };
}

type Size = { cls: string; variants: string; px: number; important: boolean };
const sizesIn = (el: Element): Size[] =>
  [...el.classList].flatMap((cls) => {
    const { variants, utility } = parse(cls);
    const px = sizeOf(utility.replace(/^!|!$/g, ""));
    return px === undefined ? [] : [{ cls, variants, px, important: /^!|!$/.test(utility) }];
  });

/* What's wrong with one field's classes, if anything. With a mouse it may
   be any size; under 16px it needs the touch step, and an important size
   would beat that. `file:` sizes a file input's button, which opens a
   picker. Any other size fails: a placeholder's, a breakpoint's, or one set
   on an element around the field for the field (`[&_input]:`, `*:`), which
   outranks the field's own. */
function faultsOf(el: Element): string[] {
  const sizes = sizesIn(el);
  const faults: string[] = [];
  const base = sizes.find((s) => s.variants === "");
  const touch = sizes.find((s) => s.variants === "pointer-coarse");
  if (!base) faults.push("no text size of its own: it takes the page's, which may be under 16px");
  else if (base.px < 16 && !(touch && touch.px >= 16)) faults.push(`${base.cls} with no 16px on touch`);
  else if (base.px < 16 && base.important && !touch?.important) faults.push(`${base.cls}: important, so it beats the touch step`);
  for (const s of sizes) if (!["", "pointer-coarse", "file"].includes(s.variants)) faults.push(`${s.cls}: a size of its own`);
  for (let up = el.parentElement; up; up = up.parentElement) {
    for (const s of sizesIn(up)) {
      if (/[&*]/.test(s.variants) && /input|textarea|select|\*/.test(s.variants)) {
        faults.push(`${s.cls}: a size set on the ${up.tagName.toLowerCase()} around it`);
      }
    }
  }
  return faults;
}

/* Everything on the page iOS zooms into when it takes focus. */
const TYPED = ["", "text", "password", "email", "search", "tel", "url", "number"];
const zoomedInto = () =>
  [...document.querySelectorAll("input, textarea, select, [contenteditable]")].filter((el) =>
    el instanceof HTMLInputElement
      ? TYPED.includes(el.getAttribute("type") ?? "")
      : el.getAttribute("contenteditable") !== "false",
  );

/* ── The fields, in every state ─────────────────────────────────────────── */

const INPUT_VARIANTS = ["white", "soft", "slate", "outline", "ghost"] as const;
const TEXTAREA_VARIANTS = ["outline", "soft", "ghost", "white"] as const;
const SIZES_SCALE = ["sm", "default", "lg"] as const;
const ERRORS = [false, true];
const options = [{ value: "a", label: "A" }];
const noop = () => {};

const every = <T,>(variants: readonly T[], f: (variant: T, error: boolean) => ReactElement[]) =>
  variants.flatMap((v) => ERRORS.flatMap((e) => f(v, e)));
const named = (field: string, variant: string, size: string, error: boolean) => `${field} ${variant}${size ? ` ${size}` : ""}${error ? " error" : ""}`;

const CASES: Record<string, () => ReactElement[] | Promise<void>> = {
  Input: () =>
    every(INPUT_VARIANTS, (variant, error) =>
      SIZES_SCALE.map((size) => (
        <Input key={`${variant}${error}${size}`} label="Name" variant={variant} size={size} error={error} placeholder={named("Input", variant, size, error)} />
      )),
    ),
  PasswordInput: () =>
    every(INPUT_VARIANTS, (variant, error) => [
      <PasswordInput key={`${variant}${error}`} label="Password" variant={variant} error={error} placeholder={named("PasswordInput", variant, "", error)} />,
    ]),
  Combobox: () =>
    every(INPUT_VARIANTS, (variant, error) =>
      SIZES_SCALE.map((size) => (
        <Combobox
          key={`${variant}${error}${size}`}
          label="Pick"
          options={options}
          value={null}
          onChange={noop}
          variant={variant}
          size={size}
          error={error}
          placeholder={named("Combobox", variant, size, error)}
        />
      )),
    ),
  Textarea: () =>
    every(TEXTAREA_VARIANTS, (variant, error) => [
      <Textarea key={`${variant}${error}`} label="Notes" variant={variant} error={error} placeholder={named("Textarea", variant, "", error)} />,
    ]),
  /* The compact layout is the one with the page picker. */
  Pagination: () => [<Pagination key="compact" layout="compact" page={40} pageCount={79} onPageChange={noop} />],
  /* The note shows once an action that asks a reason is chosen. */
  ModerationQueue: async () => {
    render(
      <ModerationQueue<{ id: string }>
        label="Queue"
        items={[{ id: "a" }]}
        getKey={(r) => r.id}
        itemLabel={(r) => r.id}
        renderContent={(r) => <p>{r.id}</p>}
        actions={[{ id: "back", label: "Send back", reason: { prompt: "Why?", note: "optional" }, run: async () => {} }]}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Send back" }));
  },
};

describe("field text on touch screens", () => {
  it("names every file that makes a field, and only those", () => {
    const found = sources(join(ROOT, "src")).filter((f) => MAKES_A_FIELD.test(code(f)));
    expect(
      found.sort(),
      "a file makes a field the sweep doesn't name: add it to FIELDS with a case that renders it, or to NOT_TYPED_INTO",
    ).toEqual([...Object.keys(FIELDS), ...Object.keys(NOT_TYPED_INTO)].sort());
  });

  it("finds only hidden and file inputs where no one types", () => {
    for (const file of Object.keys(NOT_TYPED_INTO)) {
      const inputs = code(file).match(/<input\b[\s\S]*?\/>/g) ?? [];
      expect(inputs.length, file).toBeGreaterThan(0);
      for (const input of inputs) expect(input, file).toMatch(/type="(?:hidden|file)"/);
    }
  });

  it.each(Object.keys(CASES))("%s: every field's classes step to 16px on touch, with no other size", async (name) => {
    const made = await CASES[name]();
    if (made) render(<>{made}</>);
    const fields = zoomedInto();
    expect(fields.length, `${name}: fields read`).toBeGreaterThan(0);
    const faults = fields.flatMap((el) => faultsOf(el).map((f) => `${el.getAttribute("placeholder") || el.tagName}: ${f}`));
    expect(faults).toEqual([]);
  });

  it("reads every field the sweep names", () => {
    for (const [file, { read }] of Object.entries(FIELDS)) {
      expect(read.length, file).toBeGreaterThan(0);
      for (const name of read) expect(Object.keys(CASES), file).toContain(name);
    }
  });

  /* The rule's own cases, so it can't pass by reading nothing. */
  it("tells a field that zooms from one that doesn't", () => {
    const field = (cls: string) => Object.assign(document.createElement("input"), { className: cls });
    expect(faultsOf(field("rst:text-sm rst:pointer-coarse:text-base rst:file:text-sm"))).toEqual([]);
    expect(faultsOf(field("rst:text-base"))).toEqual([]);
    expect(faultsOf(field("rst:text-sm rst:pointer-coarse:text-base rst:text-[color-mix(in_srgb,var(--x)_65%,transparent)]"))).toEqual([]);
    expect(faultsOf(field("rst:text-sm"))).toEqual(["rst:text-sm with no 16px on touch"]);
    expect(faultsOf(field("rst:text-[15px] rst:pointer-coarse:text-[15px]"))).toEqual(["rst:text-[15px] with no 16px on touch"]);
    expect(faultsOf(field("rst:text-gray-900"))).toEqual(["no text size of its own: it takes the page's, which may be under 16px"]);
    expect(faultsOf(field("rst:text-xs! rst:pointer-coarse:text-base"))).toEqual(["rst:text-xs!: important, so it beats the touch step"]);
    expect(faultsOf(field("rst:!text-xs rst:pointer-coarse:text-base"))).toEqual(["rst:!text-xs: important, so it beats the touch step"]);
    expect(faultsOf(field("rst:text-sm rst:pointer-coarse:text-base rst:placeholder:text-sm"))).toEqual(["rst:placeholder:text-sm: a size of its own"]);
    expect(faultsOf(field("rst:text-sm rst:pointer-coarse:text-base rst:placeholder:text-xs/4"))).toEqual(["rst:placeholder:text-xs/4: a size of its own"]);
    expect(faultsOf(field("rst:text-sm rst:pointer-coarse:text-base rst:md:text-xs"))).toEqual(["rst:md:text-xs: a size of its own"]);
    const wrapped = (cls: string) => {
      const div = Object.assign(document.createElement("div"), { className: cls });
      return div.appendChild(field("rst:text-sm rst:pointer-coarse:text-base"));
    };
    expect(faultsOf(wrapped("rst:[&_input]:text-xs"))).toEqual(["rst:[&_input]:text-xs: a size set on the div around it"]);
    expect(faultsOf(wrapped("rst:*:text-xs"))).toEqual(["rst:*:text-xs: a size set on the div around it"]);
    expect(faultsOf(wrapped("rst:text-xs rst:[&_svg]:text-xs"))).toEqual([]);
  });
});
