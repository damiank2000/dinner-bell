import { describe, expect, it } from 'vitest';
import { christmasMenu } from './christmas';
import { buildEvents } from './events';
import { buildKitchen } from './kitchen';
import { copyDish, saveDish } from './savedDishes';
import { buildPlan } from './schedule';

const [beef, potatoes] = christmasMenu().dishes;

describe('saved dishes', () => {
  it('replaces one of the same name and keeps them in name order', () => {
    const saved = saveDish(saveDish([], potatoes), beef);
    const again = saveDish(saved, { ...beef, name: ' roast BEEF ' });
    expect(again.map((d) => d.name.trim().toLowerCase())).toEqual(['roast beef', 'roast potatoes']);
  });

  it('can be added to a menu twice without the two getting mixed up', () => {
    const kitchen = buildKitchen();
    const { tasks, warnings } = buildPlan([copyDish(potatoes), copyDish(potatoes)], kitchen);
    expect(warnings.join()).not.toContain("can't be fitted");
    const ids = buildEvents(tasks, 0, kitchen, 1).map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
