import { describe, expect, it } from 'vitest';
import type { Dish } from '../types';
import { dishSteps, newStage } from './dishSteps';
import { buildKitchen } from './kitchen';
import { buildPlan } from './schedule';

const kitchen = buildKitchen();
const dish = (steps: Dish['steps']): Dish => ({ id: 'd', name: 'Dish', steps });

describe('dishSteps', () => {
  it('adds coming to the boil and draining', () => {
    const steps = dishSteps(8, [newStage('boil')]);
    expect(steps.map((s) => s.name)).toEqual(['Prepare', 'Bring to the boil', 'Boil', 'Drain']);
    expect(steps.map((s) => !!s.noGap)).toEqual([false, false, true, true]);
  });

  it('chains stages and rests', () => {
    const steps = dishSteps(0, [newStage('boil'), { ...newStage('roast'), rest: 5 }]);
    expect(steps.map((s) => s.name)).toEqual(['Bring to the boil', 'Boil', 'Drain', 'Roast', 'Rest']);
    expect(buildPlan([dish(steps)], kitchen).warnings).toEqual([]);
  });

  it.each(['saute', 'stirfry', 'deepfry'] as const)('keeps the cook at the hob to %s', (method) => {
    const steps = dishSteps(0, [newStage(method)]);
    expect(steps.every((s) => s.handsOn)).toBe(true);
    expect(steps[0].appliance).toBe('hob');
    expect(buildPlan([dish(steps)], kitchen).warnings).toEqual([]);
  });

  it('only prepares when there is no cooking', () => {
    expect(dishSteps(5, [newStage('none')]).map((s) => s.name)).toEqual(['Prepare']);
  });

  it('puts a dish in the chosen oven, and keeps it there while it runs on', () => {
    const [first, second] = [{ ...newStage('roast') }, { ...newStage('roast'), applianceId: 'oven-1' }];
    const steps = dishSteps(0, [first, second]);
    steps[1].noGap = true;
    const { tasks, warnings } = buildPlan([dish(steps)], kitchen);
    expect(warnings).toEqual([]);
    expect(tasks.map((t) => t.applianceId)).toEqual(['oven-1', 'oven-1']);
  });

  it('warns, and still plans, if the chosen appliance has gone', () => {
    const steps = dishSteps(0, [{ ...newStage('roast'), applianceId: 'deleted' }]);
    const { tasks, warnings } = buildPlan([dish(steps)], kitchen);
    expect(tasks).toHaveLength(1);
    expect(warnings.join()).toContain("isn't in your kitchen");
  });
});
