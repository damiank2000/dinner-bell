import type { Menu, Step } from '../types';
import { christmasMenu } from './christmas';

export interface SavedMenu {
  id: string;
  name: string;
  menu: Menu;
}

export interface Library {
  current: string;
  menus: SavedMenu[];
}

export const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

/** A date in the form <input type="datetime-local"> uses. */
export function localDateTime(d: Date): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}T${two(d.getHours())}:${two(d.getMinutes())}`;
}

/** The next quarter hour at least two hours from now. */
export function soon(now: Date): string {
  const quarter = 15 * 60_000;
  return localDateTime(new Date(Math.ceil((now.getTime() + 8 * quarter) / quarter) * quarter));
}

const step = (id: string, name: string, minutes: number, extra: Partial<Step> = {}): Step => ({
  id,
  name,
  minutes,
  handsOn: false,
  appliance: 'none',
  ...extra,
});

export function pieMenu(now = new Date()): Menu {
  return {
    serveAt: soon(now),
    kitchen: christmasMenu().kitchen,
    dishes: [
      {
        id: 'pie',
        name: 'Pie',
        steps: [
          step('pie-bake', 'Bake', 35, { appliance: 'oven', temp: 180 }),
          step('pie-rest', 'Stand', 5, { noGap: true }),
        ],
      },
      {
        id: 'pie-veg',
        name: 'Veg',
        steps: [
          step('veg-prep', 'Prepare', 10, { handsOn: true }),
          step('veg-boil', 'Bring water to the boil', 8, { appliance: 'hob' }),
          step('veg-cook', 'Boil', 10, { appliance: 'hob', noGap: true }),
          step('veg-drain', 'Drain and serve', 3, { handsOn: true, noGap: true }),
        ],
      },
    ],
  };
}

/** `previous` is the single menu saved by the first version of the app. */
export function initialLibrary(previous: Menu | null): Library {
  return {
    current: 'christmas',
    menus: [
      { id: 'christmas', name: 'Christmas dinner', menu: previous ?? christmasMenu() },
      { id: 'pie', name: 'Pie and veg', menu: pieMenu() },
    ],
  };
}
