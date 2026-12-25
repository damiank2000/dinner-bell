import type { Appliance, Dish, Kitchen, Menu, Step, Task } from '../types';

export interface Plan {
  tasks: Task[];
  warnings: string[];
}

/** A run of steps that must follow each other with no gap. */
interface Block {
  steps: Step[];
  minutes: number;
  /** Hands-on work that opens a dish, so it could be done at any time beforehand. */
  prep?: boolean;
}

const SEARCH_LIMIT = 36 * 60;
const EARLY_WARNING_MINUTES = 15;
/** Dishes wanted just in time are worth mentioning much sooner. */
const JUST_IN_TIME_WARNING_MINUTES = 5;
/** How long putting something in, taking it off or changing a setting occupies the cook. */
export const ATTENTION_MINUTES = 2;
/** The furthest a job is brought forward to keep it apart from another. */
const SPACING_LIMIT = 8;
/** Chopping and mixing does no harm done early, so it can move a lot further. */
const PREP_SPACING_LIMIT = 90;

const handsOnStep = (id: string, name: string, minutes: number): Step => ({
  id,
  name,
  minutes,
  handsOn: true,
  appliance: 'none',
});

/** A dish's own steps, followed by dishing it up if that takes any time. */
export function allSteps(dish: Dish): Step[] {
  return dish.dishUp ? [...dish.steps, handsOnStep(`${dish.id}:dishup`, 'Dish up', dish.dishUp)] : dish.steps;
}

/** Ticks only count for the meal they were made for, so a reused menu starts clean. */
export const doneSteps = (menu: Menu): Set<string> =>
  new Set(menu.done?.serveAt === menu.serveAt ? menu.done.ids : []);

function toBlocks(dish: Dish, done: Set<string>): Block[] {
  const blocks: Block[] = [];
  for (const step of allSteps(dish).filter((s) => !done.has(s.id))) {
    const last = blocks[blocks.length - 1];
    if (last && step.noGap) {
      last.steps.push(step);
      last.minutes += step.minutes;
    } else {
      blocks.push({ steps: [step], minutes: step.minutes });
    }
  }
  // A dish with nothing but preparation, such as a salad, is left to be made at the end.
  const firstOther = blocks.findIndex(({ steps }) =>
    steps.some((s) => !s.handsOn || s.appliance !== 'none' || s.after?.length),
  );
  for (let i = 0; i < firstOther; i++) blocks[i].prep = true;
  return blocks;
}

/** The steps of a dish that are preparation, so can be chosen to be done before cooking. */
export const prepSteps = (dish: Dish): Step[] =>
  toBlocks(dish, new Set())
    .filter((b) => b.prep)
    .flatMap((b) => b.steps);

const overlaps = (a: Task, start: number, end: number) => a.start < end && start < a.end;

export const isDishUp = (step: Step) => step.id.endsWith(':dishup');

/**
 * When a task needs the cook: all of a hands-on job, otherwise a moment to start it and,
 * unless the dish carries straight on, another to take it off the heat.
 */
export function attention(task: Task, followed: boolean): { from: number; to: number }[] {
  const { start, end, step } = task;
  if (step.handsOn) return [{ from: start, to: end }];
  const windows = [{ from: start, to: start + ATTENTION_MINUTES }];
  if (!followed && step.appliance !== 'none') windows.push({ from: end, to: end + ATTENTION_MINUTES });
  return windows;
}

/**
 * Whether these tasks would want the cook at the same moment as another dish does. Dishing up
 * is left out: it's one long job that there's room to step away from.
 */
function clashes(booked: Task[], placed: Task[]): boolean {
  const all = [...booked, ...placed];
  const windows = (t: Task) =>
    isDishUp(t.step)
      ? []
      : attention(t, all.some((o) => o.dishId === t.dishId && o !== t && o.start === t.end));
  const others = booked.filter((t) => t.dishId !== placed[0].dishId).flatMap(windows);
  return placed.flatMap(windows).some((w) => others.some((o) => w.from < o.to && o.from < w.to));
}

/** Highest number of tasks running at once within [start, end). */
function peak(tasks: Task[], start: number, end: number): number {
  const inRange = tasks.filter((t) => overlaps(t, start, end));
  const points = [start, ...inRange.map((t) => t.start).filter((s) => s > start)];
  return Math.max(0, ...points.map((p) => inRange.filter((t) => t.start <= p && p < t.end).length));
}

/** Whether an appliance, or one drawer of it, can take a task alongside what's booked there. */
function fits(used: Task[], task: Task, capacity: number, preheatMinutes: number): boolean {
  const { start, end, step, dishId } = task;
  for (const other of used) {
    const sameTemp = other.step.temp === step.temp;
    if (overlaps(other, start, end)) {
      if (!sameTemp) return false;
    } else if (!sameTemp && other.dishId !== dishId) {
      // Time to reach a different temperature between dishes.
      const gap = other.start >= end ? other.start - end : start - other.end;
      if (gap < preheatMinutes) return false;
    }
  }
  return peak(used, start, end) < capacity;
}

function bookAppliance(booked: Task[], task: Task, appliance: Appliance, slot?: number): Task | null {
  const used = booked.filter((t) => t.applianceId === appliance.id);
  // Temperature only matters where there's a dial to set.
  const timed = appliance.type === 'oven' || appliance.type === 'airfryer';
  const probe = timed ? task : { ...task, step: { ...task.step, temp: undefined } };
  const others = timed ? used : used.map((t) => ({ ...t, step: { ...t.step, temp: undefined } }));
  const placed = { ...task, applianceId: appliance.id };

  if (!appliance.separate) {
    return fits(others, probe, appliance.capacity, appliance.preheatMinutes) ? placed : null;
  }
  for (let i = 0; i < appliance.capacity; i++) {
    if (slot !== undefined && i !== slot) continue;
    if (fits(others.filter((t) => t.slot === i), probe, 1, appliance.preheatMinutes)) return { ...placed, slot: i };
  }
  return null;
}

/** Every way of booking one task: one per appliance with room for it. None if the cook is busy. */
function options(booked: Task[], task: Task, kitchen: Kitchen, keep?: Task, wanted?: string): Task[] {
  const { start, end, step } = task;
  if (step.handsOn && booked.some((t) => t.step.handsOn && overlaps(t, start, end))) return [];
  if (step.appliance === 'none') return [task];

  const only = wanted ?? keep?.applianceId;
  return kitchen
    .filter((a) => a.type === step.appliance && (!only || a.id === only))
    .map((a) => bookAppliance(booked, task, a, keep?.applianceId === a.id ? keep.slot : undefined))
    .filter((t) => t !== null);
}

/**
 * The appliance a step is tied to, either itself or through a step it runs on from.
 * A choice that's no longer in the kitchen is ignored.
 */
function wantedAppliance(step: Step, block: Step[], kitchen: Kitchen): string | undefined {
  const exists = (s: Step) => kitchen.some((a) => a.id === s.applianceId && a.type === s.appliance);
  if (exists(step)) return step.applianceId;
  return block.find((s) => s.appliance === step.appliance && exists(s))?.applianceId;
}

/**
 * Books a block's steps from `start`, trying another oven or drawer for an earlier step
 * if a later one can't stay where it was put.
 */
function fill(booked: Task[], dish: Dish, block: Block, kitchen: Kitchen, start: number, placed: Task[]): Task[] | null {
  const step = block.steps[placed.length];
  if (!step) return placed;
  const candidates = options(
    [...booked, ...placed],
    { step, dishId: dish.id, dishName: dish.name, start, end: start + step.minutes },
    kitchen,
    // Food stays in the same oven or drawer for steps that run on from each other.
    [...placed].reverse().find((t) => t.step.appliance === step.appliance),
    wantedAppliance(step, block.steps, kitchen),
  );
  for (const task of candidates) {
    const result = fill(booked, dish, block, kitchen, task.end, [...placed, task]);
    if (result) return result;
  }
  return null;
}

/**
 * Finds the latest slot for a block that ends no later than the deadline, moving it a bit
 * earlier if that gives the cook one thing to do at a time.
 */
function place(booked: Task[], dish: Dish, block: Block, deadline: number, kitchen: Kitchen): Task[] | null {
  let latest: Task[] | null = null;
  for (let end = deadline; end >= deadline - SEARCH_LIMIT; end--) {
    if (latest && end < latest[latest.length - 1].end - (block.prep ? PREP_SPACING_LIMIT : SPACING_LIMIT)) break;
    const tasks = fill(booked, dish, block, kitchen, end - block.minutes, []);
    if (!tasks) continue;
    if (!clashes(booked, tasks)) return tasks;
    latest ??= tasks;
  }
  // Too crowded to have a moment to itself, so keep the food hot rather than cook it early.
  return latest;
}

/**
 * Schedules backwards from serving time (minute 0). Each round books whichever
 * remaining block can finish latest, longest dish first on a tie.
 */
export function buildPlan(
  dishes: Dish[],
  kitchen: Kitchen,
  toTable = 0,
  done: Set<string> = new Set(),
  prepFirst = false,
): Plan {
  const booked: Task[] = [];
  const warnings: string[] = [];
  const queue = dishes
    .map((dish) => ({ dish, blocks: toBlocks(dish, done), deadline: -toTable }))
    .filter((q) => q.blocks.length > 0);

  if (toTable && queue.length) {
    const step = handsOnStep('to-table', 'Get it to the table', toTable);
    booked.push({ step, dishId: 'to-table', dishName: 'Dinner', start: -toTable, end: 0 });
  }

  /** Dishes with dishing up still to book, the ones that cook quickest last in line. */
  const cooking = (dish: Dish) => dish.steps.reduce((sum, s) => sum + s.minutes, 0);
  const plating = (justInTime: boolean) =>
    queue
      .filter((q) => !!q.dish.justInTime === justInTime && q.blocks.length && isDishUp(q.blocks[q.blocks.length - 1].steps[0]))
      .sort((a, b) => cooking(a.dish) - cooking(b.dish));

  /** Books their dishing up as one run ending at `end`, and returns when it starts. */
  const plate = (justInTime: boolean, end: number) => {
    for (const item of plating(justInTime)) {
      const step = item.blocks.pop()!.steps[0];
      const task = { step, dishId: item.dish.id, dishName: item.dish.name, start: end - step.minutes, end };
      booked.push(justInTime ? { ...task, justInTime } : task);
      end = item.deadline = task.start;
    }
    return end;
  };

  // For each step, the steps of other dishes that are waiting for it.
  const waiting = new Map<string, string[]>();
  for (const { dish, blocks } of queue) {
    for (const step of blocks.flatMap((b) => b.steps)) {
      for (const id of step.after ?? []) {
        if (!allSteps(dish).some((s) => s.id === id)) waiting.set(id, [...(waiting.get(id) ?? []), step.id]);
      }
    }
  }

  /**
   * The latest a block can end so that whatever waits for it can still start, or null if
   * something waiting for it hasn't been scheduled yet.
   */
  const latestEnd = (block: Block, deadline: number): number | null => {
    const unscheduled = new Set(queue.flatMap((q) => q.blocks.flatMap((b) => b.steps.map((s) => s.id))));
    let limit = deadline;
    if (block.prep && (prepFirst || block.steps.some((s) => s.first))) {
      // Wait until all the cooking is placed, then finish before the first of it starts.
      const usesAppliance = (s: Step) => s.appliance !== 'none';
      if (queue.some((q) => q.blocks.some((b) => b.steps.some(usesAppliance)))) return null;
      limit = Math.min(limit, ...booked.filter((t) => usesAppliance(t.step)).map((t) => t.start));
    }
    let after = block.minutes;
    for (const step of block.steps) {
      after -= step.minutes;
      for (const id of waiting.get(step.id) ?? []) {
        if (unscheduled.has(id)) return null;
        const start = booked.find((t) => t.step.id === id)?.start;
        if (start !== undefined) limit = Math.min(limit, start + after);
      }
    }
    return limit;
  };

  /**
   * Books blocks, latest first, until there are none left that `wanted` allows and that can
   * be booked. Dishes that wait on each other never can be.
   */
  const bookBlocks = (wanted: (item: (typeof queue)[number]) => boolean) => {
    for (;;) {
      let best: { item: (typeof queue)[number]; tasks: Task[]; remaining: number } | null = null;
      for (const item of queue) {
        const block = item.blocks[item.blocks.length - 1];
        if (!block || !wanted(item)) continue;
        const deadline = latestEnd(block, item.deadline);
        if (deadline === null) continue;
        const tasks = place(booked, item.dish, block, deadline, kitchen);
        if (!tasks) {
          warnings.push(`${item.dish.name} can't be fitted in. Check Your kitchen has the equipment it needs.`);
          item.blocks = [];
          continue;
        }
        const remaining = item.blocks.reduce((sum, b) => sum + b.minutes, 0);
        const end = tasks[tasks.length - 1].end;
        const bestEnd = best ? best.tasks[best.tasks.length - 1].end : -Infinity;
        if (end > bestEnd || (end === bestEnd && remaining > best!.remaining)) best = { item, tasks, remaining };
      }
      if (!best) return;
      booked.push(...best.tasks);
      best.item.blocks.pop();
      best.item.deadline = best.tasks[0].start;
    }
  };

  // Dishes served straight away go in first, so they get the last of the time.
  plate(true, -toTable);
  bookBlocks((item) => !!item.dish.justInTime && !item.blocks[item.blocks.length - 1].prep);

  // Everything else is dished up in one go, at the latest time the cook's hands are free for it.
  const total = plating(false).reduce((sum, q) => sum + q.blocks[q.blocks.length - 1].minutes, 0);
  let plateEnd = -toTable;
  while (booked.some((t) => t.step.handsOn && overlaps(t, plateEnd - total, plateEnd))) plateEnd--;
  const plateBy = plate(false, plateEnd);

  bookBlocks(() => true);
  if (queue.some((q) => q.blocks.length > 0)) {
    const stuck = queue.filter((q) => q.blocks.length).map((q) => q.dish.name);
    warnings.push(`${stuck.join(' and ')} are waiting on each other, so the “waits for” links were ignored.`);
    waiting.clear();
    bookBlocks(() => true);
  }

  for (const { dish } of queue) {
    if (dish.steps.some((s) => s.applianceId && !kitchen.some((a) => a.id === s.applianceId && a.type === s.appliance))) {
      warnings.push(`${dish.name}: the appliance chosen for it isn't in your kitchen any more, so another may be used.`);
    }
    // Compare when it's cooked with when it's dished up, which for most dishes is all in one go.
    const own = booked.filter((t) => t.dishId === dish.id);
    const cooked = own.filter((t) => !isDishUp(t.step)).map((t) => t.end);
    const due = dish.justInTime ? (own.find((t) => isDishUp(t.step))?.start ?? -toTable) : plateBy;
    const early = cooked.length ? due - Math.max(...cooked) : 0;
    if (early > (dish.justInTime ? JUST_IN_TIME_WARNING_MINUTES : EARLY_WARNING_MINUTES)) {
      warnings.push(`${dish.name} will be ready ${early} min early to fit everything else in. Plan to keep it warm.`);
    }
  }

  booked.sort((a, b) => a.start - b.start || a.end - b.end);
  return { tasks: booked, warnings };
}
