import { addons } from 'storybook/manager-api';
import { create } from 'storybook/theming/create';

/* Roster's mark and name in the sidebar. The base follows the system's color
   scheme when the manager loads, as Storybook's own default theme does, so
   the manager keeps its light and dark. The mark's strokes are see-through,
   so they take the sidebar's color in either. */
const dark =
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;

addons.setConfig({
  theme: create({
    base: dark ? 'dark' : 'light',
    brandTitle: 'Roster',
    brandUrl: 'https://github.com/blakesteve/roster',
    brandImage: './roster-logo.png',
    brandTarget: '_blank',
  }),
});
