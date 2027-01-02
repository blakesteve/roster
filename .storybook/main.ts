import type { StorybookConfig } from '@storybook/react-vite';
import { withoutDeclarations } from './without-declarations.ts';

const config: StorybookConfig = {
  "stories": [
    "../src/**/*.mdx",
    "../src/**/*.stories.@(js|jsx|mjs|ts|tsx)"
  ],
  "addons": [
    "@chromatic-com/storybook",
    "@storybook/addon-vitest",
    "@storybook/addon-a11y",
    "@storybook/addon-docs"
  ],
  "framework": "@storybook/react-vite",
  /* The logo, and the favicon Storybook finds there by name: `favicon.ico`,
     the mark at 16, 32 and 48px. Served by Storybook only: they live outside
     `src`, and the package ships `dist` alone. */
  "staticDirs": ["../docs/assets"],
  viteFinal: (config) => ({ ...config, plugins: withoutDeclarations(config.plugins) }),
};
export default config;