import { describe, expect, it } from 'vitest';
import type { Dish, Step } from '../types';
import { buildKitchen } from './kitchen';
import { buildPlan } from './schedule';
import { extendTask, startSession } from './session';

const kitchen = buildKitchen();
const step = (id: string, minutes: number, extra: Partial<Step> = {}): Step => ({
  id,
  name: id,
  minutes,
  handsOn: false,
  appliance: 'none',
  ...extra,
});
const dish = (id: string, ...steps: Step[]): Dish => ({ id, name: id, steps });
const at = (plan: ReturnType<typeof buildPlan>, id: string) => plan.tasks.find((t) => t.step.id === id)!;

describe('waiting for another dish', () => {
  const potatoes = dish(
    'potatoes',
    step('boil', 10, { appliance: 'hob' }),
    step('roast', 45, { appliance: 'oven', temp: 200 }),
  );
  const beef = dish('beef', step('beef-roast', 60, { appliance: 'oven', temp: 160 }), step('rest', 30, { noGap: true }));
  const gravy = dish(
    'gravy',
    step('saute', 5, { appliance: 'hob', after: ['beef-roast'] }),
    step('simmer', 10, { appliance: 'hob', after: ['boil'] }),
  );

  it('starts each step only once what it needs has finished', () => {
    for (const menu of [[potatoes, beef, gravy], [gravy, potatoes, beef]]) {
      const plan = buildPlan(menu, kitchen);
      expect(plan.warnings).toEqual([]);
      expect(at(plan, 'saute').start).toBeGreaterThanOrEqual(at(plan, 'beef-roast').end);
      expect(at(plan, 'simmer').start).toBeGreaterThanOrEqual(at(plan, 'boil').end);
    }
  });

  it('moves the earlier job forward when it has to', () => {
    const late = dish('late', step('needs', 90, { after: ['boil'] }));
    const plan = buildPlan([potatoes, late], kitchen);
    expect(at(plan, 'boil').end).toBeLessThanOrEqual(-90);
  });

  it('keeps the order when the first job overruns', () => {
    const session = startSession(buildPlan([potatoes, beef, gravy], kitchen).tasks, 0, kitchen);
    const later = extendTask(session, 'beef-roast', 20, session.tasks.find((t) => t.step.id === 'beef-roast')!.start);
    const get = (id: string) => later.tasks.find((t) => t.step.id === id)!;
    expect(get('saute').start).toBeGreaterThanOrEqual(get('beef-roast').end);
  });

  it('warns and carries on when two dishes wait on each other', () => {
    const a = dish('a', step('a1', 5, { after: ['b1'] }));
    const b = dish('b', step('b1', 5, { after: ['a1'] }));
    const plan = buildPlan([a, b], kitchen);
    expect(plan.tasks).toHaveLength(2);
    expect(plan.warnings.join()).toContain('waiting on each other');
  });

  it('ignores a link to a step that is done or gone', () => {
    expect(buildPlan([potatoes, gravy], kitchen).warnings).toEqual([]);
    expect(buildPlan([potatoes, beef, gravy], kitchen, 0, new Set(['beef-roast'])).tasks).toHaveLength(5);
  });
});
