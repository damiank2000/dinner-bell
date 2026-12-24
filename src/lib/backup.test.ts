import { describe, expect, it } from 'vitest';
import { makeBackup, parseBackup } from './backup';
import { christmasMenu } from './christmas';
import { dishSteps, newStage } from './dishSteps';
import { buildKitchen } from './kitchen';
import { initialLibrary } from './menus';

const data = {
  library: initialLibrary(null),
  kitchen: buildKitchen(),
  savedDishes: [...christmasMenu().dishes, { id: 'd', name: 'Chosen oven', steps: dishSteps(5, [{ ...newStage('roast'), applianceId: 'oven-1' }]) }],
  theme: 'sage',
};

describe('backup', () => {
  it('reads back what it wrote', () => {
    const made = makeBackup(data);
    expect(parseBackup(JSON.stringify(made))).toEqual(JSON.parse(JSON.stringify(made)));
  });

  it('refuses other files', () => {
    for (const contents of ['', 'hello', 'null', '[]', '{"name":"x"}']) {
      expect(() => parseBackup(contents)).toThrow("isn't a Dinner Bell backup");
    }
  });

  it('refuses a damaged or newer backup', () => {
    const broken = { ...makeBackup(data), kitchen: [{ id: 'x' }] };
    expect(() => parseBackup(JSON.stringify(broken))).toThrow('damaged');
    expect(() => parseBackup(JSON.stringify({ ...makeBackup(data), format: 2 }))).toThrow('newer version');
  });
});
