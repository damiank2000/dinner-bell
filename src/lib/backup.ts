import type { Appliance, Dish, Kitchen, Step } from '../types';
import { APPLIANCE_TYPES } from './kitchen';
import type { Library } from './menus';

export interface Backup {
  app: 'dinner-bell';
  format: 1;
  exportedAt: string;
  library: Library;
  kitchen: Kitchen;
  savedDishes: Dish[];
  theme: string;
}

export type BackupData = Pick<Backup, 'library' | 'kitchen' | 'savedDishes' | 'theme'>;

export const makeBackup = (data: BackupData, now = new Date()): Backup => ({
  app: 'dinner-bell',
  format: 1,
  exportedAt: now.toISOString(),
  ...data,
});

type Check = (value: unknown) => boolean;

const text: Check = (v) => typeof v === 'string';
const flag: Check = (v) => typeof v === 'boolean';
const whole =
  (min: number): Check =>
  (v) =>
    Number.isInteger(v) && (v as number) >= min;
const optional =
  (check: Check): Check =>
  (v) =>
    v === undefined || check(v);
const oneOf =
  (options: string[]): Check =>
  (v) =>
    options.includes(v as string);
const list =
  (check: Check): Check =>
  (v) =>
    Array.isArray(v) && v.every(check);
const shape =
  (fields: Record<string, Check>): Check =>
  (v) =>
    typeof v === 'object' &&
    v !== null &&
    Object.entries(fields).every(([key, check]) => check((v as Record<string, unknown>)[key]));

const types = Object.keys(APPLIANCE_TYPES);

const step = shape({
  id: text,
  name: text,
  minutes: whole(1),
  handsOn: flag,
  appliance: oneOf(['none', ...types]),
  temp: optional(whole(1)),
  noGap: optional(flag),
  first: optional(flag),
  applianceId: optional(text),
  after: optional(list(text)),
} satisfies Record<keyof Step, Check>);

const dish = shape({
  id: text,
  name: text,
  steps: list(step),
  dishUp: optional(whole(0)),
  justInTime: optional(flag),
  ingredients: optional(list(text)),
} satisfies Record<keyof Dish, Check>);

const appliance = shape({
  id: text,
  name: text,
  type: oneOf(types),
  capacity: whole(1),
  preheatMinutes: whole(0),
  separate: flag,
} satisfies Record<keyof Appliance, Check>);

const menu = shape({ id: text, name: text, menu: shape({ serveAt: text, dishes: list(dish), toTable: optional(whole(0)), prepFirst: optional(flag), done: optional(shape({ serveAt: text, ids: list(text) })) }) });

const backup = shape({
  library: shape({ current: text, menus: (v) => list(menu)(v) && (v as unknown[]).length > 0 }),
  kitchen: list(appliance),
  savedDishes: list(dish),
  theme: text,
});

/** Reads a backup file, throwing a message fit to show if it can't be used. */
export function parseBackup(contents: string): Backup {
  let data: unknown;
  try {
    data = JSON.parse(contents);
  } catch {
    throw new Error("That file isn't a Dinner Bell backup.");
  }
  const { app, format } = (data ?? {}) as Partial<Backup>;
  if (app !== 'dinner-bell') throw new Error("That file isn't a Dinner Bell backup.");
  if (format !== 1) throw new Error('That backup is from a newer version of Dinner Bell. Update the app first.');
  if (!backup(data)) throw new Error('That backup is damaged, so nothing has been changed.');
  return data as Backup;
}
