export interface Colours {
  bg: string;
  card: string;
  text: string;
  muted: string;
  line: string;
  /** Button fill, and the text on it. */
  accent: string;
  onAccent: string;
  /** Accent used for text and borders against the background. */
  strong: string;
  ok: string;
  warn: string;
  alarm: string;
}

export interface Theme {
  id: string;
  name: string;
  dark?: boolean;
  colours: Colours;
}

const light = { ok: '#2b6b41', warn: '#8a4b08' };

/** The first theme is the default. */
export const THEMES: Theme[] = [
  {
    id: 'oat',
    name: 'Oat',
    colours: {
      ...light,
      bg: '#f4ebdc', card: '#fcf8f0', text: '#3d3227', muted: '#6d5f4e', line: '#e4d5bc',
      accent: '#e3c599', onAccent: '#3a2a14', strong: '#8a5a2b', alarm: '#fadfc8',
    },
  },
  {
    id: 'sage',
    name: 'Sage',
    colours: {
      ...light,
      bg: '#e9efe3', card: '#f8faf4', text: '#2d362b', muted: '#56634f', line: '#d0dcc5',
      accent: '#bcd3ac', onAccent: '#1f2e18', strong: '#47693a', alarm: '#fbe0cc',
    },
  },
  {
    id: 'duck-egg',
    name: 'Duck egg',
    colours: {
      ...light,
      bg: '#e3f0ee', card: '#f6fbfa', text: '#26353a', muted: '#4f646a', line: '#c6dedb',
      accent: '#b3d8d5', onAccent: '#10302f', strong: '#2a6a69', alarm: '#fbe0cc',
    },
  },
  {
    id: 'blush',
    name: 'Blush',
    colours: {
      ...light,
      bg: '#f8e9e6', card: '#fdf7f5', text: '#3e2d2c', muted: '#735755', line: '#ebd1cd',
      accent: '#efc0ba', onAccent: '#421c19', strong: '#9c4a44', alarm: '#fbd5cc',
    },
  },
  {
    id: 'slate',
    name: 'Slate (dark)',
    dark: true,
    colours: {
      bg: '#1d2024', card: '#292d33', text: '#f1ede6', muted: '#b8b2a8', line: '#40454d',
      accent: '#e3c599', onAccent: '#2b1f0e', strong: '#e3c599', ok: '#8fd6a6', warn: '#f0b96a', alarm: '#4d3426',
    },
  },
];

export const findTheme = (id: string) => THEMES.find((t) => t.id === id) ?? THEMES[0];

export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  for (const [key, value] of Object.entries(theme.colours)) {
    root.style.setProperty(`--${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`, value);
  }
  root.style.colorScheme = theme.dark ? 'dark' : 'light';
  root.toggleAttribute('data-dark', !!theme.dark);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.colours.bg);
}
