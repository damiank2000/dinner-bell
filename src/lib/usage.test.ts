import { describe, expect, it } from 'vitest';
import { christmasMenu } from './christmas';
import { buildKitchen } from './kitchen';
import { buildPlan } from './schedule';
import { applianceUsage, usageSummary } from './usage';

describe('applianceUsage', () => {
  const kitchen = buildKitchen();
  const { tasks } = buildPlan(christmasMenu().dishes, kitchen);
  const usage = applianceUsage(tasks, kitchen);

  it('places every appliance task in a lane without overlaps, within capacity', () => {
    const placed = usage.flatMap((u) => u.lanes.flat());
    expect(placed).toHaveLength(tasks.filter((t) => t.applianceId).length);
    for (const { appliance, lanes } of usage) {
      expect(lanes).toHaveLength(appliance.capacity);
      for (const lane of lanes) lane.slice(1).forEach((t, i) => expect(t.start).toBeGreaterThanOrEqual(lane[i].end));
    }
  });

  it('says how busy each one gets', () => {
    expect(usage.map(usageSummary)).toContain('Burners: up to 2 of 4 at once');
    expect(applianceUsage([], kitchen).map(usageSummary)[0]).toBe('Not used');
  });
});
