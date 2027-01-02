import { describe, expect, it } from "vitest";
import { addExtensions, withExtensions } from "../scripts/dts-extensions.mjs";

/**
 * The rewrite behind scripts/dts-extensions.mjs, which the build runs over the
 * emitted declarations so a consumer on node16 or nodenext can resolve them.
 * The build's own check, scripts/check-consumer-types.mjs, type-checks the
 * real output; this pins each shape of specifier, including the ones today's
 * output doesn't happen to contain.
 */
const emitted = (...paths: string[]) => {
  const set = new Set(paths);
  return (path: string) => set.has(path);
};

describe("extensions in emitted declarations", () => {
  it("names the file a relative re-export points at", () => {
    const has = emitted("/d/components/atoms/Avatar/Avatar.d.ts");
    expect(withExtensions("/d/index.d.ts", "export * from './components/atoms/Avatar/Avatar';\n", has)).toBe(
      "export * from './components/atoms/Avatar/Avatar.js';\n",
    );
  });

  it("points a folder at its index", () => {
    const has = emitted("/d/hooks/index.d.ts", "/d/index.d.ts");
    expect(withExtensions("/d/a/b.d.ts", `export * from '../hooks';\nexport * from "../hooks/";\n`, has)).toBe(
      `export * from '../hooks/index.js';\nexport * from "../hooks/index.js";\n`,
    );
    expect(withExtensions("/d/hooks/x.d.ts", "export * from '.';\nexport * from '..';\n", has)).toBe(
      "export * from './index.js';\nexport * from '../index.js';\n",
    );
  });

  it("prefers a file to a folder of the same name, as resolution does", () => {
    const has = emitted("/d/lib/utils.d.ts", "/d/lib/utils/index.d.ts");
    expect(withExtensions("/d/utils.d.ts", "export { cn } from './lib/utils';", has)).toBe(
      "export { cn } from './lib/utils.js';",
    );
  });

  it("reaches the _virtual folder like any other", () => {
    const has = emitted("/d/_virtual/with-selector.d.ts");
    expect(withExtensions("/d/lib/x.d.ts", "import type { A } from '../_virtual/with-selector';", has)).toBe(
      "import type { A } from '../_virtual/with-selector.js';",
    );
  });

  it("covers every form a declaration imports in", () => {
    const has = emitted("/d/a.d.ts", "/d/b.d.ts", "/d/c.d.ts", "/d/e.d.ts", "/d/f.d.ts", "/d/g.d.ts");
    const before = [
      "import { A } from './a';",
      "import type { B } from './b';",
      "export { type C } from './c';",
      "import './e';",
      "export type F = import('./f').F;",
      "declare module './g' {}",
    ].join("\n");
    expect(withExtensions("/d/x.d.ts", before, has)).toBe(
      [
        "import { A } from './a.js';",
        "import type { B } from './b.js';",
        "export { type C } from './c.js';",
        "import './e.js';",
        "export type F = import('./f.js').F;",
        "declare module './g.js' {}",
      ].join("\n"),
    );
  });

  it("leaves packages, written extensions and doc comments alone", () => {
    const has = emitted();
    const text = [
      "/** import { Button } from './Button' */",
      "import { clsx } from 'clsx';",
      "import type { ColumnDef } from '@tanstack/react-table';",
      "export * from './already.js';",
      "// export * from './nowhere'",
      "export declare const s = './nowhere';",
    ].join("\n");
    expect(withExtensions("/d/x.d.ts", text, has)).toBe(text);
  });

  it("fails on a specifier that names nothing emitted, rather than ship it", () => {
    expect(() => withExtensions("/d/index.d.ts", "export * from './Gone';", emitted("/d/Other.d.ts"))).toThrow(
      "/d/index.d.ts: './Gone' names no emitted declaration",
    );
  });

  it("returns only the declarations that change, resolved against the whole set", () => {
    const files = new Map([
      ["/d/index.d.ts", "export * from './lib';\n"],
      ["/d/lib/index.d.ts", "export { cn } from './utils';\n"],
      ["/d/lib/utils.d.ts", "export declare function cn(): string;\n"],
      ["/d/index.d.ts.map", "{}"],
    ]);
    expect(addExtensions(files)).toEqual(
      new Map([
        ["/d/index.d.ts", "export * from './lib/index.js';\n"],
        ["/d/lib/index.d.ts", "export { cn } from './utils.js';\n"],
      ]),
    );
  });

  it("is a no-op the second time", () => {
    const files = new Map([
      ["/d/index.d.ts", "export * from './a.js';\n"],
      ["/d/a.d.ts", "export {};\n"],
    ]);
    expect(addExtensions(files).size).toBe(0);
  });
});
