import type { Dish } from '../types';
import { newId } from './menus';

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export const findSaved = (saved: Dish[], name: string) => saved.find((d) => same(d.name, name));

/**
 * A separate copy with its own ids, so one dish can be in several menus, or in one twice.
 * Links to other dishes are dropped, as those dishes may not be there.
 */
export function copyDish(dish: Dish): Dish {
  return { ...dish, id: newId(), steps: dish.steps.map(({ after: _, ...s }) => ({ ...s, id: newId() })) };
}

/** Saves a dish, replacing any saved under the same name. Kept in name order. */
export function saveDish(saved: Dish[], dish: Dish): Dish[] {
  return [...saved.filter((d) => !same(d.name, dish.name)), copyDish(dish)].sort((a, b) =>
    a.name.localeCompare(b.name),
  );
}
