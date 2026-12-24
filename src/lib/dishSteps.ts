import type { ApplianceType, Step } from '../types';
import { newId } from './menus';

export type CookMethod =
  | 'roast'
  | 'boil'
  | 'saute'
  | 'stirfry'
  | 'deepfry'
  | 'steam'
  | 'airfry'
  | 'microwave'
  | 'none';

export interface MethodInfo {
  label: string;
  appliance?: ApplianceType;
  /** Label and starting value for the main timing. */
  cookLabel?: string;
  cook?: number;
  temp?: number;
  /** Needs the cook there throughout. */
  handsOn?: boolean;
  /** Label for the optional wait afterwards. */
  restLabel?: string;
}

export const COOK_METHODS: Record<CookMethod, MethodInfo> = {
  roast: { label: 'Roast', appliance: 'oven', cookLabel: 'Cooking time', cook: 30, temp: 200, restLabel: 'Resting time' },
  boil: { label: 'Boil', appliance: 'hob', cookLabel: 'Boiling time', cook: 10 },
  saute: { label: 'Sauté', appliance: 'hob', cookLabel: 'Cooking time', cook: 10, handsOn: true },
  stirfry: { label: 'Stir fry', appliance: 'hob', cookLabel: 'Cooking time', cook: 5, handsOn: true },
  deepfry: { label: 'Deep fry', appliance: 'hob', cookLabel: 'Frying time', cook: 5, handsOn: true },
  steam: { label: 'Steam', appliance: 'steamer', cookLabel: 'Steaming time', cook: 10 },
  airfry: { label: 'Air fry', appliance: 'airfryer', cookLabel: 'Cooking time', cook: 15, temp: 190 },
  microwave: { label: 'Microwave', appliance: 'microwave', cookLabel: 'Cooking time', cook: 4, restLabel: 'Standing time' },
  none: { label: 'No cooking' },
};

export const TO_THE_BOIL_MINUTES = 8;
export const HEAT_OIL_MINUTES = 10;
const DRAIN_MINUTES = 2;

export interface Stage {
  method: CookMethod;
  cook: number;
  temp: number;
  rest: number;
  /** A particular appliance, or '' for any of the right type. */
  applianceId: string;
  /** A step of another dish to wait for, or ''. */
  after: string;
}

export const newStage = (method: CookMethod): Stage => ({
  method,
  cook: COOK_METHODS[method].cook ?? 0,
  temp: COOK_METHODS[method].temp ?? 180,
  rest: 0,
  applianceId: '',
  after: '',
});

/** Turns the answers from the new dish dialog into the steps the scheduler works with. */
export function dishSteps(prep: number, stages: Stage[]): Step[] {
  const steps: Step[] = [];
  const add = (name: string, minutes: number, extra: Partial<Step> = {}) =>
    steps.push({ id: newId(), name, minutes, handsOn: false, appliance: 'none', ...extra });

  if (prep > 0) add('Prepare', prep, { handsOn: true });

  for (const { method, cook, temp, rest, applianceId, after } of stages) {
    const info = COOK_METHODS[method];
    if (!info.appliance) continue;
    const first = steps.length;
    const on: Partial<Step> = {
      appliance: info.appliance,
      ...(info.handsOn ? { handsOn: true } : {}),
      ...(info.temp ? { temp } : {}),
      ...(applianceId ? { applianceId } : {}),
    };

    if (method === 'boil') {
      add('Bring to the boil', TO_THE_BOIL_MINUTES, on);
      add('Boil', cook, { ...on, noGap: true });
      add('Drain', DRAIN_MINUTES, { handsOn: true, noGap: true });
    } else if (method === 'deepfry') {
      // Hot oil is never left unattended, so heating it keeps the cook busy too.
      add('Heat the oil', HEAT_OIL_MINUTES, on);
      add(info.label, cook, { ...on, noGap: true });
      add('Drain', DRAIN_MINUTES, { handsOn: true, noGap: true });
    } else {
      add(info.label, cook, on);
      if (info.restLabel && rest > 0) add(method === 'roast' ? 'Rest' : 'Stand', rest, { noGap: true });
    }
    if (after) steps[first].after = [after];
  }
  return steps;
}
