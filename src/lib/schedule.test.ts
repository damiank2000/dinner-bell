import { describe, expect, it } from 'vitest';
import type { Dish, Kitchen, Task } from '../types';
import { christmasMenu } from './christmas';
import { buildEvents } from './events';
import { pieMenu } from './menus';
import { buildPlan } from './schedule';
import { delayAll, extendTask, MINUTE, startSession } from './session';

const { dishes, kitchen } = christmasMenu();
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
        expect(t.unit).toBe(own[i].unit);
      }
    });
    expect(own[own.length - 1].end).toBeLessThanOrEqual(0);
  }
  for (const [a, b] of pairs(tasks)) {
    if (!overlap(a, b)) continue;
    expect(a.step.handsOn && b.step.handsOn).toBe(false);
    if (a.step.appliance === b.step.appliance && a.unit === b.unit) {
      if (a.step.appliance === 'oven') expect(a.step.temp).toBe(b.step.temp);
      if (a.step.appliance === 'airfryer') throw new Error('drawer double-booked');
    }
  }
  for (const t of tasks) {
    const busy = tasks.filter((o) => o.step.appliance === 'hob' && o.start <= t.start && t.start < o.end);
    expect(busy.length).toBeLessThanOrEqual(k.burners);
  }
}

describe('buildPlan', () => {
  it('fits the Christmas menu with no warnings', () => {
    const plan = buildPlan(dishes, kitchen);
    expect(plan.warnings).toEqual([]);
    check(plan.tasks, dishes, kitchen);
  });

  it('copes with one oven and one burner', () => {
    const small = { ...kitchen, ovens: 1, burners: 1 };
    check(buildPlan(dishes, small).tasks, dishes, small);
  });

  it('warns when equipment is missing', () => {
    const plan = buildPlan(dishes, { ...kitchen, microwaves: 0 });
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
    const later = extendTask(session, roast.step.id, 10);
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
    const plan = buildPlan(pie.dishes, pie.kitchen);
    expect(plan.warnings).toEqual([]);
    check(plan.tasks, pie.dishes, pie.kitchen);
    expect(pie.serveAt).toBe('2026-12-23T19:00');
  });
});

describe('an oven that is already on', () => {
  const pie = pieMenu(new Date('2026-12-23T17:00:00'));
  const { tasks } = buildPlan(pie.dishes, pie.kitchen);

  it('needs no preheating time', () => {
    expect(buildEvents(tasks, 0, pie.kitchen, 1)[0]).toMatchObject({ kind: 'heat', at: -50 });
    const events = buildEvents(tasks, 0, pie.kitchen, 1, [0]);
    expect(events[0]).toMatchObject({ kind: 'heat', at: -40 });
    expect(events[1]).toMatchObject({ kind: 'start', at: -40 });
  });
});
