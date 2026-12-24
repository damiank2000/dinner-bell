import type { Appliance, Kitchen, Task } from '../types';
import { APPLIANCE_TYPES } from './kitchen';

export interface Usage {
  appliance: Appliance;
  /** One list per shelf, burner, drawer or tier, each with nothing overlapping. */
  lanes: Task[][];
  /** The most in use at any one time. */
  peak: number;
}

/** Lays each appliance's work out across its capacity. */
export function applianceUsage(tasks: Task[], kitchen: Kitchen): Usage[] {
  return kitchen.map((appliance) => {
    const own = tasks.filter((t) => t.applianceId === appliance.id).sort((a, b) => a.start - b.start);
    const lanes: Task[][] = Array.from({ length: appliance.capacity }, () => []);
    for (const task of own) {
      const free = (lane: Task[]) => !lane.length || lane[lane.length - 1].end <= task.start;
      // A drawer with its own temperature has its own lane. Running over time can need an extra one.
      const lane = (task.slot !== undefined && lanes[task.slot] && free(lanes[task.slot]) && lanes[task.slot]) ||
        lanes.find(free) || lanes[lanes.push([]) - 1];
      lane.push(task);
    }
    const peak = Math.max(0, ...own.map((t) => own.filter((o) => o.start <= t.start && t.start < o.end).length));
    return { appliance, lanes, peak };
  });
}

export const usageSummary = ({ appliance, peak }: Usage): string =>
  peak
    ? `${APPLIANCE_TYPES[appliance.type].capacityLabel}: up to ${peak} of ${appliance.capacity} at once`
    : 'Not used';
