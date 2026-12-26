import { describe, expect, it } from 'vitest';
import type { Dish, Kitchen, Task } from '../types';
import { christmasMenu } from './christmas';
import { buildKitchen } from './kitchen';
import { buildEvents } from './events';
import { pieMenu } from './menus';
import { buildPlan, doneSteps, prepSteps } from './schedule';
import { delayAll, extendTask, MINUTE, startSession } from './session';

const { dishes } = christmasMenu();
const kitchen = buildKitchen();
const overlap = (a: Task, b: Task) => a.start < b.end && b.start < a.end;
const pairs = (tasks: Task[]) => tasks.flatMap((a, i) => tasks.slice(i + 1).map((b) => [a, b] as const));

function check(tasks: Task[], menu: Dish[], k: Kitchen) {
  expect(tasks).toHaveLength(menu.flatMap((d) => d.steps).length);
  for (const dish of menu) {
    const own = dish.steps.map((s) => tasks.find((t) => t.step.id === s.id)!);
    own.slice(1).forEach((t, i) => {
      if (t.step.noGap) expect(t.start).toBe(own[i].end);
      else expect(t.start).toBeGreaterThanOrEqual(own[i].end);
      if (t.step.noGap && t.step.appliance === 'oven' && own[i].step.appliance === 'oven') {
        expect(t.applianceId).toBe(own[i].applianceId);
      }
    });
    expect(own[own.length - 1].end).toBeLessThanOrEqual(0);
  }
  for (const [a, b] of pairs(tasks)) {
    if (!overlap(a, b)) continue;
    expect(a.step.handsOn && b.step.handsOn).toBe(false);
    if (a.applianceId && a.applianceId === b.applianceId && a.slot === b.slot) {
      if (a.step.appliance === 'oven') expect(a.step.temp).toBe(b.step.temp);
      if (a.step.appliance === 'airfryer') throw new Error('drawer double-booked');
    }
  }
  for (const t of tasks) {
    if (!t.applianceId) continue;
    const busy = tasks.filter((o) => o.applianceId === t.applianceId && o.start <= t.start && t.start < o.end);
    expect(busy.length).toBeLessThanOrEqual(k.find((a) => a.id === t.applianceId)!.capacity);
  }
}

describe('buildPlan', () => {
  it('fits the Christmas menu with no warnings', () => {
    const plan = buildPlan(dishes, kitchen);
    expect(plan.warnings).toEqual([]);
    check(plan.tasks, dishes, kitchen);
  });

  it('copes with one oven and one burner', () => {
    const small = buildKitchen({ ovens: 1, burners: 1, drawers: 2, microwaves: 1, traysPerOven: 2, preheatMinutes: 10 });
    check(buildPlan(dishes, small).tasks, dishes, small);
  });

  it('warns when equipment is missing', () => {
    const plan = buildPlan(dishes, kitchen.filter((a) => a.type !== 'microwave'));
    expect(plan.warnings.join()).toContain('Peas');
  });
});

describe('events and delays', () => {
  const serveAt = 1_000_000 * MINUTE;
  const session = startSession(buildPlan(dishes, kitchen).tasks, serveAt, kitchen);

  it('has unique ids, preheats each oven and ends by serving', () => {
    const events = buildEvents(session.tasks, serveAt, kitchen, MINUTE);
    expect(new Set(events.map((e) => e.id)).size).toBe(events.length);
    expect(events.filter((e) => e.kind === 'heat').length).toBeGreaterThanOrEqual(2);
    expect(events[events.length - 1].kind).toBe('serve');
  });

  it('delays only what has not finished', () => {
    const now = serveAt - 60 * MINUTE;
    const later = delayAll(session, 5, now);
    later.tasks.forEach((t, i) => {
      const before = session.tasks[i];
      expect(t.end - before.end).toBe(before.end > now ? 5 * MINUTE : 0);
    });
  });

  it('extends one step and keeps its follow-on attached', () => {
    const roast = session.tasks.find((t) => t.step.name === 'Roast' && t.dishId === 'beef')!;
    const later = extendTask(session, roast.step.id, 10, roast.start);
    const newRoast = later.tasks.find((t) => t.step.id === roast.step.id)!;
    const rest = later.tasks.find((t) => t.dishId === 'beef' && t.step.name.startsWith('Lift'))!;
    expect(newRoast.end).toBe(roast.end + 10 * MINUTE);
    expect(rest.start).toBe(newRoast.end);
    expect(later.serveAt).toBe(serveAt + 10 * MINUTE);
  });
});

describe('pie and veg starter', () => {
  it('fits with no warnings', () => {
    const pie = pieMenu(new Date('2026-12-23T17:00:00'));
    const plan = buildPlan(pie.dishes, kitchen);
    expect(plan.warnings).toEqual([]);
    check(plan.tasks, pie.dishes, kitchen);
    expect(pie.serveAt).toBe('2026-12-23T19:00');
  });
});

describe('an oven that is already on', () => {
  const pie = pieMenu(new Date('2026-12-23T17:00:00'));
  const { tasks } = buildPlan(pie.dishes, kitchen);

  it('needs no preheating time', () => {
    expect(buildEvents(tasks, 0, kitchen, 1)[0]).toMatchObject({ kind: 'heat', at: -50 });
    const events = buildEvents(tasks, 0, kitchen, 1, ['oven-0']);
    expect(events[0]).toMatchObject({ kind: 'heat', at: -40 });
    expect(events[1]).toMatchObject({ kind: 'start', at: -40 });
  });
});

describe('configured appliances', () => {
  const tray = (id: string): Dish => ({
    id,
    name: id,
    steps: [{ id: `${id}-1`, name: 'Roast', minutes: 30, handsOn: false, appliance: 'oven', temp: 200 }],
  });
  const trays = ['a', 'b', 'c', 'd', 'e', 'f'].map(tray);

  it("respects each oven's own number of shelves", () => {
    const [first, second] = kitchen;
    const mine = [{ ...first, capacity: 2 }, { ...second, capacity: 4 }];
    const { tasks, warnings } = buildPlan(trays, mine);
    expect(warnings).toEqual([]);
    expect(tasks.filter((t) => t.applianceId === first.id)).toHaveLength(2);
    expect(tasks.filter((t) => t.applianceId === second.id)).toHaveLength(4);
    check(tasks, trays, mine);
  });

  it('uses a steamer and says when to turn it on', () => {
    const steamer: Kitchen = [
      { id: 's', name: 'Steamer', type: 'steamer', capacity: 3, preheatMinutes: 5, separate: false },
    ];
    const greens: Dish = { id: 'g', name: 'Greens', steps: [{ ...tray('g').steps[0], appliance: 'steamer' }] };
    const { tasks } = buildPlan([greens], steamer);
    expect(buildEvents(tasks, 0, steamer, 1)[0]).toMatchObject({ title: 'Turn on Steamer', at: -35 });
  });
});

describe('dishing up', () => {
  const menu = christmasMenu().dishes.map((d) => ({ ...d, dishUp: d.id === 'beef' ? 10 : 2 }));

  it('gives each dish its own slot, then time to get to the table', () => {
    const { tasks, warnings } = buildPlan(menu, kitchen, 5);
    expect(warnings).toEqual([]);
    expect(tasks.find((t) => t.step.id === 'to-table')).toMatchObject({ start: -5, end: 0 });
    const dishing = tasks.filter((t) => t.step.id.endsWith(':dishup'));
    expect(dishing).toHaveLength(menu.length);
    for (const t of dishing) {
      expect(t.end).toBeLessThanOrEqual(-5);
      const cooking = tasks.filter((o) => o.dishId === t.dishId && o !== t);
      expect(Math.max(...cooking.map((o) => o.end))).toBeLessThanOrEqual(t.start);
    }
    for (const [a, b] of pairs(tasks)) if (overlap(a, b)) expect(a.step.handsOn && b.step.handsOn).toBe(false);
  });

  it('changes nothing when no time is given', () => {
    const plain = christmasMenu().dishes;
    expect(buildPlan(plain.map((d) => ({ ...d, dishUp: 0 })), kitchen, 0).tasks).toEqual(buildPlan(plain, kitchen).tasks);
  });
});

describe('steps done ahead', () => {
  const menu = christmasMenu();
  const peeled = menu.dishes.flatMap((d) => d.steps).filter((s) => s.name.startsWith('Peel'));

  it('leaves them out of the plan', () => {
    const done = new Set(peeled.map((s) => s.id));
    const { tasks, warnings } = buildPlan(menu.dishes, kitchen, 0, done);
    expect(warnings).toEqual([]);
    expect(tasks).toHaveLength(menu.dishes.flatMap((d) => d.steps).length - peeled.length);
    expect(tasks.some((t) => done.has(t.step.id))).toBe(false);
  });

  it('only counts ticks made for this serving time', () => {
    const ticked = { ...menu, done: { serveAt: menu.serveAt, ids: [peeled[0].id] } };
    expect(doneSteps(ticked).size).toBe(1);
    expect(doneSteps({ ...ticked, serveAt: '2027-12-25T14:00' }).size).toBe(0);
  });
});

describe('using a second oven', () => {
  it('does not cook the beef early when another oven is free', () => {
    const { tasks } = buildPlan(dishes, kitchen);
    const get = (name: string) => tasks.find((t) => t.dishId === 'beef' && t.step.name.startsWith(name))!;
    // Nothing should separate resting from carving but a few minutes of other hands-on jobs.
    expect(get('Carve').start - get('Lift').end).toBeLessThanOrEqual(10);
    expect(get('Sear').applianceId).toBe(get('Roast').applianceId);
  });
});

describe('doing all prep first', () => {
  const plan = buildPlan(dishes, kitchen, 0, new Set(), true);
  const usual = buildPlan(dishes, kitchen);
  const prep = ['Take out', 'Peel', 'Mix', 'Trim'];
  const isPrep = (t: Task) => prep.some((p) => t.step.name.startsWith(p));

  it('finishes the chopping and mixing before anything is cooked', () => {
    expect(plan.warnings).toEqual(usual.warnings);
    check(plan.tasks, dishes, kitchen);
    const firstCooking = Math.min(...plan.tasks.filter((t) => t.step.appliance !== 'none').map((t) => t.start));
    const prepTasks = plan.tasks.filter(isPrep);
    expect(prepTasks).toHaveLength(6);
    for (const t of prepTasks) expect(t.end).toBeLessThanOrEqual(firstCooking);
  });

  it('leaves the cooking where it was', () => {
    const cooking = (p: typeof plan) =>
      p.tasks.filter((t) => t.step.appliance !== 'none').map((t) => [t.step.id, t.start]);
    expect(cooking(plan)).toEqual(cooking(usual));
  });
});

describe('choosing what to prep first', () => {
  const marked = dishes.map((d) => ({
    ...d,
    steps: d.steps.map((s) => (s.name.startsWith('Peel and slice') ? { ...s, first: true } : s)),
  }));

  it('moves only the chosen job ahead of the cooking', () => {
    const { tasks } = buildPlan(marked, kitchen);
    check(tasks, marked, kitchen);
    const firstCooking = Math.min(...tasks.filter((t) => t.step.appliance !== 'none').map((t) => t.start));
    const get = (dishId: string, name: string) => tasks.find((t) => t.dishId === dishId && t.step.name.startsWith(name))!;
    expect(get('carrots', 'Peel').end).toBeLessThanOrEqual(firstCooking);
    expect(get('potatoes', 'Peel').start).toBeGreaterThan(firstCooking);
  });

  it('offers only the jobs that open a dish', () => {
    const yorkshires = dishes.find((d) => d.id === 'yorkshires')!;
    expect(prepSteps(yorkshires).map((s) => s.name)).toEqual(['Mix the batter']);
  });
});
