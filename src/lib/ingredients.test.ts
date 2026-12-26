import { describe, expect, it } from 'vitest';
import { ingredientLines, prepFor, prepJobs } from './ingredients';
import { readRecipe } from './recipe';

const jobs = (...lines: string[]) => lines.map((l) => prepFor(l)?.name);

describe('prep from ingredients', () => {
  it('turns what is asked for into jobs', () => {
    expect(
      jobs(
        '2 x 400g tins of butter beans, rinsed and drained',
        '1 medium onion, chopped or blended to a smooth paste',
        '4cm root ginger, peeled and roughly chopped',
        '1 x 400g tin of peeled plum tomatoes, finely chopped or blended',
        '2 handfuls of fresh parsley, finely chopped',
        '2 garlic cloves crushed',
        '2 finely chopped shallots',
        'Juice of 1 lemon',
        '3 eggs, beaten',
      ),
    ).toEqual([
      'Rinse and drain the butter beans',
      'Chop or blend the onion',
      'Peel and chop the ginger',
      'Chop or blend the plum tomatoes',
      'Chop the parsley',
      'Crush the garlic cloves',
      'Chop the shallots',
      'Juice the lemon',
      'Beat the eggs',
    ]);
  });

  it('leaves alone what is bought that way', () => {
    expect(jobs('400g tin of chopped tomatoes', '1 tsp ground cumin', '3-6 dried red chillies', '4 tsp oil, plus 75ml')).toEqual(
      [undefined, undefined, undefined, undefined],
    );
  });

  it('adds one job for measuring out the rest', () => {
    expect(prepJobs(['1 onion, sliced', '1 tsp salt', '2 tbsp oil', '1 tsp sugar']).map((j) => j.name)).toEqual([
      'Slice the onion',
      'Measure out the other ingredients',
    ]);
  });

  it('finds the list with or without a heading', () => {
    const lines = ['Soup', '', '2 leeks, sliced', '', '1 potato, peeled and', 'diced', '', 'SERVES 4', '', 'Fry the leeks gently for 5 minutes until soft.'];
    expect(ingredientLines(lines)).toEqual(['2 leeks, sliced', '1 potato, peeled and diced']);
    expect(ingredientLines(['Ingredients', 'For the topping:', 'Breadcrumbs', 'Method', 'Bake.'])).toEqual(['Breadcrumbs']);
  });

  it('puts the prep at the front of a recipe, without repeating the method', () => {
    const recipe = readRecipe('Mash\nIngredients\n1kg potatoes, peeled\n1 leek, sliced\nMethod\n1. Peel the potatoes.\n2. Boil for 20 minutes.');
    expect(recipe.ingredients).toEqual(['1kg potatoes, peeled', '1 leek, sliced']);
    expect(recipe.steps.map((s) => [s.step.name, !!s.step.first])).toEqual([
      ['Slice the leek', true],
      ['Peel the potatoes', false],
      ['Boil for 20 minutes', false],
    ]);
  });
});
