// @vitest-environment node
import { describe, expect, it } from "vitest";
import { join } from "node:path";
import { loadConfigFromFile, type PluginOption } from "vite";
import storybook from "../.storybook/main";

/**
 * Storybook's build reuses vite.config.ts, so without a filter it ran
 * vite-plugin-dts into storybook-static. The extension rewrite after it threw
 * on paths that only make sense in `dist`, and the Storybook deploy failed
 * while CI, which never builds Storybook, was green. This reads the real
 * config as Storybook loads it, then through Storybook's own hook, as its
 * build does. In Node, because esbuild, which loads the config, can't run
 * under jsdom.
 */
const names = (plugins: PluginOption[] = []): string[] =>
  plugins.flatMap((plugin) =>
    Array.isArray(plugin) ? names(plugin) : plugin && typeof plugin === "object" && "name" in plugin ? [plugin.name] : [],
  );

describe("the Storybook build", () => {
  it("drops the declarations plugin from the library's config, and only that", async () => {
    const root = join(__dirname, "..");
    const loaded = await loadConfigFromFile({ command: "build", mode: "production" }, join(root, "vite.config.ts"), root);
    const library = loaded!.config;
    expect(names(library.plugins)).toContain("vite:dts");

    const built = storybook.viteFinal ? await storybook.viteFinal(library, { configType: "PRODUCTION" } as never) : library;
    expect(names(built.plugins)).not.toContain("vite:dts");
    expect(names(built.plugins)).toEqual(names(library.plugins).filter((name) => name !== "vite:dts"));
  });
});
