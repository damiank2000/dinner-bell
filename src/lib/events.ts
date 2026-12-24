import type { Kitchen, Task } from '../types';
import { APPLIANCE_TYPES, applianceName, placeLabel } from './kitchen';

export interface KitchenEvent {
  id: string;
  at: number;
  kind: 'heat' | 'start' | 'done' | 'serve';
  title: string;
  detail: string;
}

/**
 * Every moment the cook has to do something. `minute` is one minute in the tasks' time unit.
 * Appliances in `hot` are already on, so need no preheating before their first use.
 */
export function buildEvents(
  tasks: Task[],
  serveAt: number,
  kitchen: Kitchen,
  minute: number,
  hot: string[] = [],
): KitchenEvent[] {
  const events: KitchenEvent[] = [];

  for (const appliance of kitchen) {
    const { hasTemp } = APPLIANCE_TYPES[appliance.type];
    // Ovens are always worth a reminder; anything else only if it takes time to heat up.
    if (appliance.type !== 'oven' && !appliance.preheatMinutes) continue;

    const slots = appliance.separate ? Array.from({ length: appliance.capacity }, (_, i) => i) : [undefined];
    for (const slot of slots) {
      const uses = tasks
        .filter((t) => t.applianceId === appliance.id && t.slot === slot)
        .sort((a, b) => a.start - b.start);
      let previous: Task | undefined;
      let busyUntil = -Infinity;
      for (const task of uses) {
        const changed = !previous || (hasTemp && task.step.temp !== previous.step.temp);
        if (changed) {
          const runningOn = previous?.dishId === task.dishId && task.start <= busyUntil;
          const alreadyHot = !previous && hot.includes(appliance.id);
          const name = applianceName(appliance, slot);
          events.push({
            id: `${task.step.id}:heat`,
            at: runningOn || alreadyHot ? task.start : task.start - appliance.preheatMinutes * minute,
            kind: 'heat',
            title: hasTemp ? `Set ${name} to ${task.step.temp ?? '?'}°C` : `Turn on ${name}`,
            detail: `For ${task.dishName}: ${task.step.name.toLowerCase()}`,
          });
        }
        previous = task;
        busyUntil = Math.max(busyUntil, task.end);
      }
    }
  }

  for (const task of tasks) {
    events.push({
      id: `${task.step.id}:start`,
      at: task.start,
      kind: 'start',
      title: `${task.dishName}: ${task.step.name}`,
      detail: [`${task.step.minutes} min`, placeLabel(task, kitchen)].filter(Boolean).join(' · '),
    });
    const followedAtOnce = tasks.some((t) => t.dishId === task.dishId && t !== task && t.start === task.end);
    if (!followedAtOnce && !task.step.handsOn && task.step.appliance !== 'none') {
      events.push({
        id: `${task.step.id}:done`,
        at: task.end,
        kind: 'done',
        title: `${task.dishName}: take off the heat`,
        detail: `${task.step.name} has finished · ${placeLabel(task, kitchen)}`,
      });
    }
  }

  events.push({ id: 'serve', at: serveAt, kind: 'serve', title: 'Ring the bell: dinner is served', detail: '' });

  const order = { done: 0, heat: 1, start: 2, serve: 3 };
  return events.sort((a, b) => a.at - b.at || order[a.kind] - order[b.kind]);
}
