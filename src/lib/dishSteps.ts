import type { ApplianceType, Step } from '../types';
import { newId } from './menus';

export type CookMethod = 'roast' | 'boil' | 'steam' | 'airfry' | 'microwave' | 'none';

export interface MethodInfo {
  label: string;
  appliance?: ApplianceType;
  /** Label and starting value for the main timing. */
  cookLabel?: string;
  cook?: number;
  temp?: number;
  /** Label for the optional wait afterwards. */
  restLabel?: string;
}

export const COOK_METHODS: Record<CookMethod, MethodInfo> = {
  roast: { label: 'Roast', appliance: 'oven', cookLabel: 'Cooking time', cook: 30, temp: 200, restLabel: 'Resting time' },
  boil: { label: 'Boil', appliance: 'hob', cookLabel: 'Boiling time', cook: 10 },
  steam: { label: 'Steam', appliance: 'steamer', cookLabel: 'Steaming time', cook: 10 },
  airfry: { label: 'Air fry', appliance: 'airfryer', cookLabel: 'Cooking time', cook: 15, temp: 190 },
  microwave: { label: 'Microwave', appliance: 'microwave', cookLabel: 'Cooking time', cook: 4, restLabel: 'Standing time' },
  none: { label: 'No cooking' },
};

export const TO_THE_BOIL_MINUTES = 8;
const DRAIN_MINUTES = 2;

export interface Stage {
  method: CookMethod;
  cook: number;
  temp: number;
  rest: number;
  /** A particular appliance, or '' for any of the right type. */
  applianceId: string;
}

export const newStage = (method: CookMethod): Stage => ({
  method,
  cook: COOK_METHODS[method].cook ?? 0,
  temp: COOK_METHODS[method].temp ?? 180,
  rest: 0,
  applianceId: '',
});

/** Turns the answers from the new dish dialog into the steps the scheduler works with. */
export function dishSteps(prep: number, stages: Stage[]): Step[] {
  const steps: Step[] = [];
  const add = (name: string, minutes: number, extra: Partial<Step> = {}) =>
    steps.push({ id: newId(), name, minutes, handsOn: false, appliance: 'none', ...extra });

  if (prep > 0) add('Prepare', prep, { handsOn: true });

  for (const { method, cook, temp, rest, applianceId } of stages) {
    const info = COOK_METHODS[method];
    if (!info.appliance) continue;
    const on: Partial<Step> = {
      appliance: info.appliance,
      ...(info.temp ? { temp } : {}),
      ...(applianceId ? { applianceId } : {}),
    };

    if (method === 'boil') {
      add('Bring to the boil', TO_THE_BOIL_MINUTES, on);
      add('Boil', cook, { ...on, noGap: true });
      add('Drain', DRAIN_MINUTES, { handsOn: true, noGap: true });
    } else {
      add(info.label, cook, on);
      if (info.restLabel && rest > 0) add(method === 'roast' ? 'Rest' : 'Stand', rest, { noGap: true });
    }
  }
  return steps;
}
