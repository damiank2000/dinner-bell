import { describe, expect, it } from 'vitest';
import type { Task } from '../types';
import { cookingEndedBy, extendTask, MINUTE, snooze, type Session } from './session';

const session: Session = { serveAt: 0, kitchen: [], tasks: [], acked: [] };

describe('snoozing', () => {
  it('brings each alert back five minutes later, without moving the meal', () => {
    const next = snooze(snooze(session, ['a'], 1000), ['b', 'c'], 2000);
    expect(next.snoozed).toEqual({ a: 1000 + 5 * MINUTE, b: 2000 + 5 * MINUTE, c: 2000 + 5 * MINUTE });
    expect(next.serveAt).toBe(session.serveAt);
  });
});

describe('cooking longer', () => {
  const task = (id: string, dishId: string, start: number, end: number, cooks = false): Task => ({
    step: { id, name: id, minutes: end - start, handsOn: !cooks, appliance: cooks ? 'hob' : 'none' },
    dishId,
    dishName: dishId,
    start: start * MINUTE,
    end: end * MINUTE,
  });
  const cooking: Session = {
    ...session,
    serveAt: 40 * MINUTE,
    tasks: [task('boil', 'carrots', 0, 10, true), task('drain', 'carrots', 10, 12), task('trim', 'peas', 10, 15), task('mash', 'potatoes', 20, 30)],
    snoozed: { 'drain:start': 99 * MINUTE },
  };
  const times = (s: Session) => s.tasks.map((t) => [t.start / MINUTE, t.end / MINUTE]);

  it('finds the cooking that an alert ends', () => {
    expect(cookingEndedBy(cooking, 'drain:start')?.step.id).toBe('boil');
    expect(cookingEndedBy(cooking, 'boil:done')?.step.id).toBe('boil');
    expect(cookingEndedBy(cooking, 'trim:start')).toBeUndefined();
    expect(cookingEndedBy(cooking, 'serve')).toBeUndefined();
  });

  it('gives 5 minutes from now and moves what follows and what has not started', () => {
    const next = extendTask(cooking, 'boil', 5, 12 * MINUTE);
    expect(times(next)).toEqual([[0, 17], [17, 19], [10, 15], [27, 37]]);
    expect(next.serveAt).toBe(47 * MINUTE);
    expect(next.snoozed).toEqual({});
  });

  it('adds to the planned finish while still cooking', () => {
    expect(times(extendTask(cooking, 'boil', 5, 4 * MINUTE))[0]).toEqual([0, 15]);
  });
});
