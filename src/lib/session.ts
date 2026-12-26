import type { Kitchen, Task } from '../types';
import { buildKitchen, type OldKitchen } from './kitchen';

export interface Session {
  serveAt: number;
  kitchen: Kitchen;
  /** Start and end are epoch ms. */
  tasks: Task[];
  acked: string[];
  /** Appliances that were already on when cooking started. */
  hot?: string[];
  /** When each snoozed alert comes back, by alert id. */
  snoozed?: Record<string, number>;
}

export const MINUTE = 60_000;
export const SNOOZE_MINUTES = 5;

/** Quietens alerts for a while. Nothing in the plan moves. */
export function snooze(session: Session, ids: string[], now: number): Session {
  const until = now + SNOOZE_MINUTES * MINUTE;
  return { ...session, snoozed: { ...session.snoozed, ...Object.fromEntries(ids.map((id) => [id, until])) } };
}

export function startSession(tasks: Task[], serveAt: number, kitchen: Kitchen, hot: string[] = []): Session {
  return {
    serveAt,
    kitchen,
    acked: [],
    hot,
    tasks: tasks.map((t) => ({ ...t, start: serveAt + t.start * MINUTE, end: serveAt + t.end * MINUTE })),
  };
}

/** Pushes back everything that hasn't started yet. */
export function delayAll(session: Session, minutes: number, now: number): Session {
  const ms = minutes * MINUTE;
  return {
    ...session,
    serveAt: session.serveAt + ms,
    tasks: session.tasks.map((t) =>
      t.start > now ? { ...t, start: t.start + ms, end: t.end + ms } : t.end > now ? { ...t, end: t.end + ms } : t,
    ),
  };
}

/** Gives one step longer, and pushes back everything due after it was going to finish. */
export function extendTask(session: Session, stepId: string, minutes: number): Session {
  const target = session.tasks.find((t) => t.step.id === stepId);
  if (!target) return session;
  const ms = minutes * MINUTE;
  const tasks = session.tasks.map((t) => {
    if (t === target) return { ...t, end: t.end + ms };
    return t.start >= target.end ? { ...t, start: t.start + ms, end: t.end + ms } : t;
  });
  return { ...session, tasks, serveAt: session.serveAt + ms };
}

/** Carries a cook that was already running into the current format. */
export function upgradeSession(saved: Session | null): Session | null {
  if (!saved || Array.isArray(saved.kitchen)) return saved;
  const old = saved.kitchen as unknown as OldKitchen;
  const tasks = saved.tasks.map((t) => {
    const { unit = 0, ...task } = t as Task & { unit?: number };
    switch (task.step.appliance) {
      case 'oven':
        return { ...task, applianceId: `oven-${unit}` };
      case 'airfryer':
        return { ...task, applianceId: 'airfryer', slot: unit };
      case 'hob':
        return { ...task, applianceId: 'hob' };
      case 'microwave':
        return { ...task, applianceId: 'microwave-0' };
      default:
        return task;
    }
  });
  const hot = (saved as { hotOvens?: number[] }).hotOvens?.map((i) => `oven-${i}`);
  return { ...saved, kitchen: buildKitchen(old), tasks, hot };
}
