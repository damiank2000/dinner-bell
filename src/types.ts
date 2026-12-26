export type ApplianceType = 'oven' | 'hob' | 'airfryer' | 'microwave' | 'steamer';

/** Where a step happens. */
export type Method = 'none' | ApplianceType;

/** A piece of equipment in the cook's kitchen. */
export interface Appliance {
  id: string;
  name: string;
  type: ApplianceType;
  /** Shelves, burners, drawers or tiers: how many steps it can take at once. */
  capacity: number;
  preheatMinutes: number;
  /** Each drawer or tray has its own temperature. */
  separate: boolean;
}

export type Kitchen = Appliance[];

export interface Step {
  id: string;
  name: string;
  minutes: number;
  /** Needs the cook's attention for the whole duration. */
  handsOn: boolean;
  appliance: Method;
  /** A particular appliance it has to go in. Otherwise any of the right type. */
  applianceId?: string;
  /** °C, for oven and air fryer steps. */
  temp?: number;
  /** Must start the moment the previous step of this dish ends. */
  noGap?: boolean;
  /** For preparation: get it done before anything is cooked. */
  first?: boolean;
  /** Steps of other dishes that must finish before this one starts. */
  after?: string[];
}

export interface Dish {
  /** As written in the recipe it came from. */
  ingredients?: string[];
  id: string;
  name: string;
  steps: Step[];
  /** Minutes to carve, drain or plate it once it's cooked. */
  dishUp?: number;
  /** Has to be served straight away, so it's cooked last. */
  justInTime?: boolean;
}

export interface Menu {
  /** Local date-time, as used by <input type="datetime-local">. */
  serveAt: string;
  dishes: Dish[];
  /** Minutes to get everything to the table, after the last dish is dished up. */
  toTable?: number;
  /** Get the chopping and mixing done before anything is cooked. */
  prepFirst?: boolean;
  /** Steps done ahead of time, for the meal served at `serveAt` only. */
  done?: { serveAt: string; ids: string[] };
}

export interface Task {
  step: Step;
  dishId: string;
  dishName: string;
  /** Minutes relative to serving time in a plan; epoch ms in a cooking session. */
  start: number;
  end: number;
  applianceId?: string;
  /** Which drawer, counting from 0, when each has its own temperature. */
  slot?: number;
  /** Dishing up a dish that's served straight away, so it isn't done with the rest. */
  justInTime?: boolean;
}
