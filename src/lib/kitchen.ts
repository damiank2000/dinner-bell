import type { Appliance, ApplianceType, Kitchen, Task } from '../types';

interface TypeInfo {
  label: string;
  capacityLabel: string;
  capacity: number;
  preheatMinutes: number;
  hasTemp: boolean;
}

export const APPLIANCE_TYPES: Record<ApplianceType, TypeInfo> = {
  oven: { label: 'Oven', capacityLabel: 'Shelves', capacity: 2, preheatMinutes: 10, hasTemp: true },
  hob: { label: 'Hob', capacityLabel: 'Burners', capacity: 4, preheatMinutes: 0, hasTemp: false },
  airfryer: { label: 'Air fryer', capacityLabel: 'Drawers or trays', capacity: 2, preheatMinutes: 0, hasTemp: true },
  microwave: { label: 'Microwave', capacityLabel: 'Dishes at once', capacity: 1, preheatMinutes: 0, hasTemp: false },
  steamer: { label: 'Steamer', capacityLabel: 'Tiers', capacity: 3, preheatMinutes: 5, hasTemp: false },
};

/** The kitchen settings that were stored on each menu by earlier versions. */
export interface OldKitchen {
  ovens: number;
  burners: number;
  drawers: number;
  microwaves: number;
  traysPerOven: number;
  preheatMinutes: number;
}

const DEFAULTS: OldKitchen = { ovens: 2, burners: 4, drawers: 2, microwaves: 1, traysPerOven: 2, preheatMinutes: 10 };

export function buildKitchen(old: OldKitchen = DEFAULTS): Kitchen {
  const make = (id: string, type: ApplianceType, name: string, capacity: number, preheatMinutes = 0): Appliance => ({
    id,
    type,
    name,
    capacity,
    preheatMinutes,
    separate: type === 'airfryer',
  });
  const numbered = (count: number, name: string) =>
    Array.from({ length: count }, (_, i) => (count > 1 ? `${name} ${i + 1}` : name));

  return [
    ...numbered(old.ovens, 'Oven').map((name, i) =>
      make(`oven-${i}`, 'oven', name, old.traysPerOven, old.preheatMinutes),
    ),
    ...(old.burners ? [make('hob', 'hob', 'Hob', old.burners)] : []),
    ...(old.drawers ? [make('airfryer', 'airfryer', 'Air fryer', old.drawers)] : []),
    ...numbered(old.microwaves, 'Microwave').map((name, i) => make(`microwave-${i}`, 'microwave', name, 1)),
  ];
}

export function applianceName(appliance: Appliance, slot?: number): string {
  return slot !== undefined && appliance.capacity > 1 ? `${appliance.name} drawer ${slot + 1}` : appliance.name;
}

export function placeLabel(task: Task, kitchen: Kitchen): string {
  const appliance = kitchen.find((a) => a.id === task.applianceId);
  if (!appliance) return '';
  const temp = APPLIANCE_TYPES[appliance.type].hasTemp && task.step.temp;
  return `${applianceName(appliance, task.slot)}${temp ? ` · ${temp}°C` : ''}`;
}
