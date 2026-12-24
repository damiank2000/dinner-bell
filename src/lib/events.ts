import type { Kitchen, Task } from '../types';

export interface KitchenEvent {
  id: string;
  at: number;
  kind: 'heat' | 'start' | 'done' | 'serve';
  title: string;
  detail: string;
}

const PLACE = {
  none: '',
  oven: 'Oven',
  hob: 'Hob',
  airfryer: 'Air fryer drawer',
  microwave: 'Microwave',
} as const;

export function placeLabel(task: Task): string {
  const { appliance, temp } = task.step;
  if (appliance === 'none') return '';
  const unit = task.unit === undefined ? '' : ` ${task.unit + 1}`;
  return `${PLACE[appliance]}${unit}${temp ? ` · ${temp}°C` : ''}`;
}

/**
 * Every moment the cook has to do something. `minute` is one minute in the tasks' time unit.
 * `hotOvens` are already on, so need no preheating before their first use.
 */
export function buildEvents(
  tasks: Task[],
  serveAt: number,
  kitchen: Kitchen,
  minute: number,
  hotOvens: number[] = [],
): KitchenEvent[] {
  const events: KitchenEvent[] = [];

  for (let oven = 0; oven < kitchen.ovens; oven++) {
    const uses = tasks.filter((t) => t.step.appliance === 'oven' && t.unit === oven).sort((a, b) => a.start - b.start);
    let temp: number | undefined;
    let busyUntil = -Infinity;
    let lastDish = '';
    for (const task of uses) {
      if (task.step.temp !== temp) {
        const turningDown = task.dishId === lastDish && task.start <= busyUntil;
        const alreadyHot = temp === undefined && hotOvens.includes(oven);
        events.push({
          id: `${task.step.id}:heat`,
          at: turningDown || alreadyHot ? task.start : task.start - kitchen.preheatMinutes * minute,
          kind: 'heat',
          title: `Set oven ${oven + 1} to ${task.step.temp ?? '?'}°C`,
          detail: `For ${task.dishName}: ${task.step.name.toLowerCase()}`,
        });
        temp = task.step.temp;
      }
      busyUntil = Math.max(busyUntil, task.end);
      lastDish = task.dishId;
    }
  }

  for (const task of tasks) {
    events.push({
      id: `${task.step.id}:start`,
      at: task.start,
      kind: 'start',
      title: `${task.dishName}: ${task.step.name}`,
      detail: [`${task.step.minutes} min`, placeLabel(task)].filter(Boolean).join(' · '),
    });
    const followedAtOnce = tasks.some((t) => t.dishId === task.dishId && t !== task && t.start === task.end);
    if (!followedAtOnce && !task.step.handsOn && task.step.appliance !== 'none') {
      events.push({
        id: `${task.step.id}:done`,
        at: task.end,
        kind: 'done',
        title: `${task.dishName}: take off the heat`,
        detail: `${task.step.name} has finished · ${placeLabel(task)}`,
      });
    }
  }

  events.push({ id: 'serve', at: serveAt, kind: 'serve', title: 'Ring the bell: dinner is served', detail: '' });

  const order = { done: 0, heat: 1, start: 2, serve: 3 };
  return events.sort((a, b) => a.at - b.at || order[a.kind] - order[b.kind]);
}
