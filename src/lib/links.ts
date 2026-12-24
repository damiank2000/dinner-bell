import type { Dish } from '../types';
import { allSteps } from './schedule';

/** A step that another dish can be told to wait for. */
export interface StepChoice {
  id: string;
  label: string;
}

export const stepChoices = (dishes: Dish[]): StepChoice[] =>
  dishes.flatMap((d) => allSteps(d).map((s) => ({ id: s.id, label: `${d.name}: ${s.name}` })));
