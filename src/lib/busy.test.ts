import { describe, expect, it } from 'vitest';
import type { Dish } from '../types';
import { busySlots, cookJobs } from './busy';
import { buildEvents } from './events';
import { buildKitchen } from './kitchen';
import { buildPlan } from './schedule';
import { MINUTE } from './session';

const job = (from: number, to: number) => ({ from: from * MINUTE, to: to * MINUTE, title: `${from}` });

describe('busy times', () => {
  it('counts a job in every slot it runs into', () => {
    const { minutes, slots } = busySlots([job(62, 63), job(65, 85)]);
    expect(minutes).toBe(10);
    expect(slots.map((s) => [s.from / MINUTE, s.jobs.length])).toEqual([[60, 2], [70, 1], [80, 1]]);
  });

  it('uses wider slots for a long cook', () => {
    expect(busySlots([job(0, 1), job(599, 600)]).minutes).toBe(30);
    expect(busySlots([]).slots).toEqual([]);
  });

  it('treats dishing up several dishes as one job', () => {
    const dish = (name: string): Dish => ({
      id: name,
      name,
      dishUp: 6,
      steps: [{ id: `${name}-boil`, name: 'Boil', minutes: 10, handsOn: false, appliance: 'hob' }],
    });
    const kitchen = buildKitchen();
    const { tasks } = buildPlan([dish('a'), dish('b')], kitchen);
    const ms = tasks.map((t) => ({ ...t, start: t.start * MINUTE, end: t.end * MINUTE }));
    const jobs = cookJobs(buildEvents(ms, 0, kitchen, MINUTE), ms)
      .filter((j) => j.title.startsWith('Dish up'))
      .map((j) => ({ ...j, to: j.to + 0 }));
    expect(jobs).toEqual([{ from: -12 * MINUTE, to: 0, title: 'Dish up 2 dishes' }]);
  });
});
