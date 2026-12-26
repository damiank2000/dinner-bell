import { describe, expect, it } from 'vitest';
import { minutesIn, readRecipe, temperatureIn } from './recipe';

const rows = (text: string) =>
  readRecipe(text).steps.map(({ step: s }) => [s.minutes, s.appliance, s.temp ?? '', s.handsOn ? 'hands' : '', s.noGap ? 'on' : '']);

describe('reading times and temperatures', () => {
  it('understands the ways they are written', () => {
    expect(['20-25 mins', '1 hour 30 minutes', '1½ hours', 'half an hour', '3 minutes each side', 'for 30 seconds', 'until golden'].map(minutesIn)).toEqual([25, 90, 90, 30, 6, 1, undefined]);
    expect(minutesIn('Roast for 40 minutes, basting every 10 minutes')).toBe(40);
    expect(['200C/180C fan/gas 6', '220°C', '425F', 'gas mark 4', '2 minutes'].map(temperatureIn)).toEqual([180, 220, 220, 185, undefined]);
  });
});

describe('reading a recipe', () => {
  const parsnips = `Honey roast parsnips
Serves 6
Prep: 10 mins
Cook: 45 mins

Ingredients
1kg parsnips
2 tbsp oil
1 tbsp honey

Method
1. Preheat the oven to 200C/180C fan/gas 6.
2. Peel and quarter the parsnips.
3. Bring a pan of salted water to the boil and parboil for 5 minutes. Drain well.
4. Toss with the oil in a roasting tin and roast for 30 minutes.
5. Drizzle over the honey, turn and roast for another 10 minutes until golden.

Notes
Keeps for 2 days.`;

  it('takes the title and only the method', () => {
    const recipe = readRecipe(parsnips);
    expect(recipe.name).toBe('Honey roast parsnips');
    expect(recipe.steps.map((s) => s.step.name).slice(0, 2)).toEqual(['Measure out the ingredients', 'Peel and quarter the parsnips']);
    expect(recipe.steps).toHaveLength(6);
    expect(rows(parsnips).slice(1)).toEqual([
      [5, 'none', '', 'hands', ''],
      [5, 'hob', '', '', ''],
      [5, 'none', '', 'hands', 'on'],
      [30, 'oven', 180, '', ''],
      [10, 'oven', 180, '', 'on'],
    ]);
  });

  it('copes with lines wrapped by copying from a photo, and no headings', () => {
    const photo = `BRAISED RED CABBAGE
1 red cabbage
2 apples, sliced
Melt the butter in a large pan and fry the onion for
5 minutes until soft. Add the cabbage, apples and
vinegar, then cover and simmer for 1 hour, stirring
every 15 minutes.`;
    expect(rows(photo)).toEqual([
      [3, 'none', '', 'hands', ''], // slicing the apples
      [5, 'hob', '', 'hands', ''],
      [60, 'hob', '', '', 'on'],
    ]);
  });

  it('splits two timed stages and carries the appliance on', () => {
    expect(rows('Method\nRoast at 220C for 20 minutes, then turn down to 160C and cook for 1 hour. Cover and rest for 30 minutes.')).toEqual([
      [20, 'oven', 220, '', ''],
      [60, 'oven', 160, '', 'on'],
      [30, 'none', '', '', 'on'],
    ]);
  });

  it('copes with the chattier style of a cookbook', () => {
    const text = `Method
Boil the beans for 5 minutes. Remove from the heat and set aside.
Heat the oil in a small pan for a minute, then add the seeds and fry until brown.
This only takes a minute or two, so watch them.
Add the onion and fry, leaving it for a minute between stirs and repeating this 5 or 6 times.
Stir in the tomatoes and increase the heat to high.
While that cooks, finely grind the spices.
Sprinkle with parsley, then cover and leave to rest for 10 minutes (see page 12).`;
    expect(rows(text)).toEqual([
      [5, 'hob', '', '', ''],
      [3, 'hob', '', 'hands', ''],
      [6, 'hob', '', 'hands', 'on'],
      [2, 'hob', '', 'hands', 'on'],
      [5, 'none', '', 'hands', ''],
      [10, 'none', '', '', ''],
    ]);
    expect(readRecipe(text).steps[5].step.name).not.toContain('page');
  });

  it('finds nothing in text that is not a recipe', () => {
    expect(readRecipe('hello there').steps).toEqual([]);
    expect(readRecipe('').steps).toEqual([]);
  });
});
