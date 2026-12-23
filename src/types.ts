export type Appliance = 'none' | 'oven' | 'hob' | 'airfryer' | 'microwave';

export interface Step {
  id: string;
  name: string;
  minutes: number;
  /** Needs the cook's attention for the whole duration. */
  handsOn: boolean;
  appliance: Appliance;
  /** °C, for oven and air fryer steps. */
  temp?: number;
  /** Must start the moment the previous step of this dish ends. */
  noGap?: boolean;
}

export interface Dish {
  id: string;
  name: string;
  steps: Step[];
}

export interface Kitchen {
  ovens: number;
  burners: number;
  drawers: number;
  microwaves: number;
  /** Trays or tins that fit in one oven at the same temperature. */
  traysPerOven: number;
  preheatMinutes: number;
}

export interface Menu {
  /** Local date-time, as used by <input type="datetime-local">. */
  serveAt: string;
  kitchen: Kitchen;
  dishes: Dish[];
}

export interface Task {
  step: Step;
  dishId: string;
  dishName: string;
  /** Minutes relative to serving time in a plan; epoch ms in a cooking session. */
  start: number;
  end: number;
  /** Which oven or drawer, counting from 0. */
  unit?: number;
}
