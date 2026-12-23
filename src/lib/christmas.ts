import type { Appliance, Menu, Step } from '../types';

let n = 0;
function step(name: string, minutes: number, appliance: Appliance = 'none', extra: Partial<Step> = {}): Step {
  return { id: `xmas-${++n}`, name, minutes, appliance, handsOn: false, ...extra };
}
const hands = { handsOn: true };
const then = { noGap: true };

/** A starting point to adjust, not a tested recipe. Oven temperatures are for fan ovens. */
export function christmasMenu(): Menu {
  n = 0;
  return {
    serveAt: '2026-12-25T14:00',
    kitchen: { ovens: 2, burners: 4, drawers: 2, microwaves: 1, traysPerOven: 2, preheatMinutes: 10 },
    dishes: [
      {
        id: 'beef',
        name: 'Roast beef',
        steps: [
          step('Take out of the fridge and season', 5, 'none', hands),
          step('Come up to room temperature', 60),
          step('Sear in a hot oven', 20, 'oven', { temp: 200 }),
          step('Roast', 60, 'oven', { temp: 160, ...then }),
          step('Lift out, cover and rest', 30, 'none', then),
          step('Carve', 10, 'none', hands),
        ],
      },
      {
        id: 'potatoes',
        name: 'Roast potatoes',
        steps: [
          step('Peel and chop', 15, 'none', hands),
          step('Bring to the boil', 10, 'hob'),
          step('Parboil', 8, 'hob', then),
          step('Drain and rough up', 5, 'none', { ...hands, ...then }),
          step('Heat the fat in the tin', 10, 'oven', { temp: 200 }),
          step('Roast', 25, 'oven', { temp: 200, ...then }),
          step('Turn and finish roasting', 20, 'oven', { temp: 200, ...then }),
        ],
      },
      {
        id: 'yorkshires',
        name: 'Yorkshire puddings',
        steps: [
          step('Mix the batter', 10, 'none', hands),
          step('Rest the batter', 30),
          step('Heat oil in the tin', 10, 'oven', { temp: 200 }),
          step('Pour in the batter', 2, 'none', { ...hands, ...then }),
          step('Bake (keep the door shut)', 20, 'oven', { temp: 200, ...then }),
        ],
      },
      {
        id: 'carrots',
        name: 'Carrots',
        steps: [
          step('Peel and slice', 8, 'none', hands),
          step('Bring to the boil', 8, 'hob'),
          step('Boil', 10, 'hob', then),
          step('Drain and butter', 2, 'none', { ...hands, ...then }),
        ],
      },
      {
        id: 'parsnips',
        name: 'Parsnips',
        steps: [
          step('Peel, chop and oil', 8, 'none', hands),
          step('Air fry, shaking halfway', 20, 'airfryer', { temp: 190 }),
        ],
      },
      {
        id: 'sprouts',
        name: 'Sprouts',
        steps: [
          step('Trim', 10, 'none', hands),
          step('Bring water to the boil', 8, 'hob'),
          step('Boil', 6, 'hob', then),
          step('Drain and season', 2, 'none', { ...hands, ...then }),
        ],
      },
      {
        id: 'peas',
        name: 'Peas',
        steps: [step('Microwave', 4, 'microwave')],
      },
      {
        id: 'gravy',
        name: 'Gravy',
        steps: [step('Simmer with the beef juices, stirring now and then', 10, 'hob')],
      },
    ],
  };
}
