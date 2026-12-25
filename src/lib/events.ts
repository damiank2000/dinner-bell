import type { Kitchen, Task } from '../types';
import { APPLIANCE_TYPES, applianceName, placeLabel } from './kitchen';
import { ATTENTION_MINUTES, attention, isDishUp } from './schedule';

export interface KitchenEvent {
  id: string;
  at: number;
  kind: 'heat' | 'start' | 'done' | 'serve';
  title: string;
  detail: string;
  /** For a combined dishing up: each dish, to tick as it's done. */
  items?: { id: string; name: string }[];
}

/** Dishing up jobs closer together than this are announced as one. */
const DISH_UP_GAP_MINUTES = 2;
/** The furthest a preheat reminder is brought forward to give it a moment of its own. */
const HEAT_SHIFT_MINUTES = 10;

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

  const busy = tasks.flatMap((t) => {
    const followed = tasks.some((o) => o.dishId === t.dishId && o !== t && o.start === t.end);
    const inMinutes = attention({ ...t, start: t.start / minute, end: t.end / minute }, followed);
    return inMinutes.map((w) => ({ from: w.from * minute, to: w.to * minute }));
  });
  /** A preheat can happen a little early, so move it to a free moment if there's one. */
  const freeMoment = (at: number, notBefore: number) => {
    const length = ATTENTION_MINUTES * minute;
    for (let shift = 0; shift <= HEAT_SHIFT_MINUTES; shift++) {
      const from = at - shift * minute;
      if (from < notBefore) break;
      if (!busy.some((b) => from < b.to && b.from < from + length)) {
        busy.push({ from, to: from + length });
        return from;
      }
    }
    return at;
  };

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
            at:
              runningOn || alreadyHot
                ? task.start
                : freeMoment(task.start - appliance.preheatMinutes * minute, busyUntil),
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

  const dishUps: Task[][] = [];
  for (const task of tasks.filter((t) => isDishUp(t.step)).sort((a, b) => a.start - b.start)) {
    const group = dishUps[dishUps.length - 1];
    const last = group?.[group.length - 1];
    if (last && !task.justInTime === !last.justInTime && task.start - last.end <= DISH_UP_GAP_MINUTES * minute)
      group.push(task);
    else dishUps.push([task]);
  }
  for (const group of dishUps.filter((g) => g.length > 1)) {
    const minutes = group.reduce((sum, t) => sum + t.step.minutes, 0);
    events.push({
      id: `${group[0].step.id}:start`,
      at: group[0].start,
      kind: 'start',
      title: `Dish up ${group.length} dishes`,
      detail: `About ${minutes} min · ${group.map((t) => t.dishName).join(', ')}`,
      items: group.map((t) => ({ id: `${t.step.id}:plated`, name: t.dishName })),
    });
  }
  const combined = new Set(dishUps.filter((g) => g.length > 1).flat());

  for (const task of tasks) {
    if (!combined.has(task)) {
      events.push({
        id: `${task.step.id}:start`,
        at: task.start,
        kind: 'start',
        title: `${task.dishName}: ${task.step.name}`,
        detail: [`${task.step.minutes} min`, placeLabel(task, kitchen)].filter(Boolean).join(' · '),
      });
    }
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
