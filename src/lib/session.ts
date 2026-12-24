import type { Kitchen, Task } from '../types';

export interface Session {
  serveAt: number;
  kitchen: Kitchen;
  /** Start and end are epoch ms. */
  tasks: Task[];
  acked: string[];
  /** Ovens that were already on when cooking started. */
  hotOvens?: number[];
}

export const MINUTE = 60_000;

export function startSession(tasks: Task[], serveAt: number, kitchen: Kitchen, hotOvens: number[] = []): Session {
  return {
    serveAt,
    kitchen,
    acked: [],
    hotOvens,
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
