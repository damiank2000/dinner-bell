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

/**
 * Gives one step longer: 5 minutes from when it was due to finish, or from now if that has
 * passed. What follows it moves to match, along with everything else not yet started.
 */
export function extendTask(session: Session, stepId: string, minutes: number, now: number): Session {
  const target = session.tasks.find((t) => t.step.id === stepId);
  if (!target) return session;
  const end = Math.max(target.end, now) + minutes * MINUTE;
  const ms = end - target.end;
  const tasks = session.tasks.map((t) => {
    if (t === target) return { ...t, end };
    const follows = t.start >= target.end && (t.start > now || t.dishId === target.dishId);
    return follows ? { ...t, start: t.start + ms, end: t.end + ms } : t;
  });
  // Any snooze on its alerts no longer applies.
  const snoozed = { ...session.snoozed };
  delete snoozed[`${stepId}:done`];
  for (const t of session.tasks) if (t.dishId === target.dishId && t.start >= target.end) delete snoozed[`${t.step.id}:start`];
  return { ...session, tasks, serveAt: session.serveAt + ms, snoozed };
}

/**
 * The cooking that an alert brings to an end, if it does: the step to take off the heat, or
 * the one that runs straight into the job being announced.
 */
export function cookingEndedBy(session: Session, eventId: string): Task | undefined {
  const [stepId, kind] = [eventId.slice(0, eventId.lastIndexOf(':')), eventId.slice(eventId.lastIndexOf(':') + 1)];
  const task = session.tasks.find((t) => t.step.id === stepId);
  if (!task || (kind !== 'done' && kind !== 'start')) return undefined;
  const cooking =
    kind === 'done' ? task : session.tasks.find((t) => t !== task && t.dishId === task.dishId && t.end === task.start);
  return cooking && !cooking.step.handsOn && cooking.step.appliance !== 'none' ? cooking : undefined;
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
