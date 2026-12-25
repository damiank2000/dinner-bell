import { describe, expect, it } from 'vitest';
import type { Dish } from '../types';
import { christmasMenu } from './christmas';
import { buildEvents } from './events';
import { buildKitchen } from './kitchen';
import { attention, buildPlan } from './schedule';

const kitchen = buildKitchen();

const plated = (name: string): Dish => ({
  id: name,
  name,
  dishUp: 1,
  steps: [{ id: `${name}-boil`, name: 'Boil', minutes: 10, handsOn: false, appliance: 'hob' }],
});

describe('dishing up', () => {
  const { tasks } = buildPlan([plated('Carrots'), plated('Peas'), plated('Beans')], kitchen);
  const events = buildEvents(tasks, 0, kitchen, 1);

  it('announces jobs that run together as one, with each dish to tick', () => {
    const combined = events.filter((e) => e.items);
    expect(combined).toHaveLength(1);
    expect(combined[0].title).toBe('Dish up 3 dishes');
    expect(combined[0].items!.map((i) => i.name).sort()).toEqual(['Beans', 'Carrots', 'Peas']);
    expect(events.filter((e) => e.kind === 'start' && e.title.endsWith('Dish up'))).toHaveLength(0);
  });

  it('leaves a single dish as it was', () => {
    const one = buildEvents(buildPlan([plated('Peas')], kitchen).tasks, 0, kitchen, 1);
    expect(one.map((e) => e.title)).toContain('Peas: Dish up');
  });
});

describe('one thing at a time', () => {
  const boil = (name: string): Dish => ({
    id: name,
    name,
    steps: [{ id: `${name}-boil`, name: 'Boil', minutes: 10, handsOn: false, appliance: 'hob' }],
  });

  it('staggers two pans that would otherwise go on together', () => {
    const { tasks, warnings } = buildPlan([boil('Carrots'), boil('Peas')], kitchen);
    expect(warnings).toEqual([]);
    const moments = tasks.flatMap((t) => attention(t, false)).sort((a, b) => a.from - b.from);
    moments.slice(1).forEach((m, i) => expect(m.from).toBeGreaterThanOrEqual(moments[i].to));
  });

  it('gives each preheat its own moment where there is one', () => {
    const { tasks } = buildPlan(christmasMenu().dishes, kitchen);
    const events = buildEvents(tasks, 0, kitchen, 1);
    for (const heat of events.filter((e) => e.kind === 'heat')) {
      const step = heat.id.replace(':heat', ':start');
      // A change of setting as one step runs into the next is a single moment.
      if (events.find((e) => e.id === step)!.at === heat.at) continue;
      expect(events.filter((e) => e.kind === 'start' && e.at === heat.at)).toEqual([]);
    }
  });
});

describe('dishing up at the end', () => {
  const meat: Dish = {
    id: 'meat',
    name: 'Meat',
    dishUp: 2,
    steps: [
      { id: 'meat-roast', name: 'Roast', minutes: 60, handsOn: false, appliance: 'oven', temp: 180 },
      { id: 'meat-carve', name: 'Carve', minutes: 10, handsOn: true, appliance: 'none' },
    ],
  };
  const { tasks } = buildPlan([meat, plated('Peas'), plated('Beans')], kitchen);
  const dishUps = tasks.filter((t) => t.step.id.endsWith(':dishup')).sort((a, b) => a.start - b.start);

  it('runs as one job that ends at serving, after the carving', () => {
    expect(dishUps.map((t) => [t.start + 0, t.end + 0])).toEqual([[-4, -2], [-2, -1], [-1, 0]]);
    expect(dishUps[0].dishId).toBe('meat');
    expect(tasks.find((t) => t.step.id === 'meat-carve')!.end).toBeLessThanOrEqual(-4);
  });
});

describe('dishes served straight away', () => {
  const gravy: Dish = {
    id: 'gravy',
    name: 'Gravy',
    dishUp: 1,
    justInTime: true,
    steps: [{ id: 'gravy-make', name: 'Make', minutes: 5, handsOn: true, appliance: 'none' }],
  };
  const { tasks, warnings } = buildPlan([gravy, plated('Peas'), plated('Beans')], kitchen);
  const get = (id: string) => tasks.find((t) => t.step.id === id)!;

  it('are made after the rest is dished up, and finished as it is served', () => {
    expect(warnings).toEqual([]);
    expect(get('gravy:dishup').end).toBeCloseTo(0);
    expect(get('gravy-make').end).toBe(get('gravy:dishup').start);
    for (const id of ['Peas:dishup', 'Beans:dishup']) expect(get(id).end).toBeLessThanOrEqual(get('gravy-make').start);
  });

  it('are announced apart from the others', () => {
    const titles = buildEvents(tasks, 0, kitchen, 1).map((e) => e.title);
    expect(titles).toContain('Dish up 2 dishes');
    expect(titles).toContain('Gravy: Dish up');
  });
});
