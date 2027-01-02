import type { PluginOption } from 'vite';

/**
 * The plugins with vite-plugin-dts taken out, at any depth.
 *
 * Storybook's build reuses vite.config.ts, and the declarations are the
 * library's alone: written into storybook-static they were wasted work, and
 * the extension rewrite that runs after them (scripts/dts-extensions.mjs)
 * rightly throws on paths that only make sense in `dist`. That failed the
 * Storybook deploy. Taken out here rather than in vite.config.ts, because
 * both builds run as `vite build` and the config has no sound way to tell
 * them apart. Vitest never reaches the plugin: it runs Vite as a dev server,
 * and the plugin applies to builds only.
 */
export const withoutDeclarations = (plugins: PluginOption[] = []): PluginOption[] =>
  plugins
    .filter((plugin) => !(plugin && typeof plugin === 'object' && 'name' in plugin && plugin.name === 'vite:dts'))
    .map((plugin) => (Array.isArray(plugin) ? withoutDeclarations(plugin) : plugin));
