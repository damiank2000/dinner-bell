import type { Task } from '../types';
import type { KitchenEvent } from './events';
import { MINUTE } from './session';

export interface Job {
  from: number;
  to: number;
  title: string;
}

export interface Slot {
  from: number;
  to: number;
  /** Everything wanting the cook at some point in the slot, earliest first. */
  jobs: Job[];
}

/** The most bars that stay readable across a phone. */
const MAX_SLOTS = 30;

/**
 * Each thing the cook has to do. Hands-on work lasts as long as its step, and a combined
 * dishing up is one job however many dishes it covers. Anything else takes a moment.
 */
export function cookJobs(events: KitchenEvent[], tasks: Task[]): Job[] {
  return events
    .filter((e) => e.kind !== 'serve')
    .map((e) => {
      const covered = e.items?.map((i) => i.id.replace(/:plated$/, '')) ?? (e.kind === 'start' ? [e.id.replace(/:start$/, '')] : []);
      const ends = tasks.filter((t) => t.step.handsOn && covered.includes(t.step.id)).map((t) => t.end);
      return { from: e.at, to: Math.max(e.at + MINUTE, ...ends), title: e.title };
    });
}

/** Splits the cook into equal slots on round clock times, with the jobs in each. */
export function busySlots(jobs: Job[]): { minutes: number; slots: Slot[] } {
  if (!jobs.length) return { minutes: 10, slots: [] };
  const first = Math.min(...jobs.map((j) => j.from));
  const last = Math.max(...jobs.map((j) => j.to));
  const minutes = [10, 15, 30].find((m) => (last - first) / (m * MINUTE) <= MAX_SLOTS) ?? 60;
  const size = minutes * MINUTE;
  const start = Math.floor(first / size) * size;
  const slots = Array.from({ length: Math.ceil((last - start) / size) }, (_, i) => {
    const from = start + i * size;
    const to = from + size;
    return { from, to, jobs: jobs.filter((j) => j.from < to && from < j.to).sort((a, b) => a.from - b.from) };
  });
  return { minutes, slots };
}
