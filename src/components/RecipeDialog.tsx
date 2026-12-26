import { useState } from 'react';
import { APPLIANCE_TYPES } from '../lib/kitchen';
import { newId } from '../lib/menus';
import { readRecipe, type ReadStep } from '../lib/recipe';
import { findSaved } from '../lib/savedDishes';
import type { Dish, Kitchen, Method, Step } from '../types';
import { Modal } from './Modal';
import { NumberInput } from './NumberInput';

interface Props {
  kitchen: Kitchen;
  saved: Dish[];
  onAdd: (dish: Dish, keep: boolean) => void;
  onClose: () => void;
}

export function RecipeDialog({ kitchen, saved, onAdd, onClose }: Props) {
  const [text, setText] = useState('');
  /** What's been read, while it's being checked. */
  const [steps, setSteps] = useState<ReadStep[] | null>(null);
  const [name, setName] = useState('');
  /** One to a line. */
  const [ingredients, setIngredients] = useState('');
  const [dishUp, setDishUp] = useState(5);
  const [keep, setKeep] = useState(true);
  const [failed, setFailed] = useState(false);

  const read = () => {
    const recipe = readRecipe(text);
    setFailed(!recipe.steps.length);
    if (!recipe.steps.length) return;
    setName(recipe.name);
    setIngredients(recipe.ingredients.join('\n'));
    setKeep(!findSaved(saved, recipe.name));
    setSteps(recipe.steps);
  };

  const set = (id: string, patch: Partial<Step>, guessed?: boolean) =>
    setSteps((all) =>
      all!.map((s) => (s.step.id === id ? { step: { ...s.step, ...patch }, guessed: guessed ?? s.guessed } : s)),
    );

  const missing = [...new Set(steps?.map((s) => s.step.appliance))].filter(
    (a) => a !== 'none' && !kitchen.some((k) => k.type === a),
  );

  return (
    <Modal title={steps ? 'Check the recipe' : 'Add from a recipe'} onClose={onClose}>
      {!steps ? (
        <>
          <label className="field">
            Paste the recipe
            <textarea
              rows={10}
              value={text}
              placeholder={'Title, ingredients, then the method.'}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          <p className="note">
            From a book or photo? Copy the text with Google Lens on Android, or Live Text on iPhone, then paste it here.
          </p>
          {failed && <p className="warn">Couldn't find any steps in that. Include the method, with its times.</p>}
          <button className="primary" disabled={!text.trim()} onClick={read}>
            Read recipe
          </button>
          <button className="quiet" onClick={onClose}>
            Cancel
          </button>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            const items = ingredients.split('\n').map((l) => l.trim()).filter(Boolean);
            onAdd(
              { id: newId(), name: name.trim(), steps: steps.map((s) => s.step), dishUp, ...(items.length ? { ingredients: items } : {}) },
              keep,
            );
          }}
        >
          <p className="note">This is a best guess, so check the times and where each step happens.</p>
          <label className="field">
            Dish name
            <input required pattern=".*\S.*" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          {missing.map((a) => (
            <p key={a} className="warn">
              There's no {APPLIANCE_TYPES[a as Exclude<Method, 'none'>].label.toLowerCase()} in your kitchen.
            </p>
          ))}
          <label className="field">
            Ingredients, one to a line
            <textarea rows={8} value={ingredients} onChange={(e) => setIngredients(e.target.value)} />
          </label>
          {steps.map(({ step, guessed }, i) => (
            <fieldset key={step.id}>
              <legend>Step {i + 1}</legend>
              <textarea
                aria-label={`Step ${i + 1} name`}
                rows={Math.max(3, Math.ceil(step.name.length / 28))}
                value={step.name}
                onChange={(e) => set(step.id, { name: e.target.value.replace(/\n/g, ' ') })}
              />
              <div className="grid">
                <label className="field">
                  Minutes{guessed && ' (guessed)'}
                  <NumberInput value={step.minutes} min={1} max={720} onChange={(minutes) => set(step.id, { minutes }, false)} />
                </label>
                <label className="field">
                  Where
                  <select
                    value={step.appliance}
                    onChange={(e) => {
                      const appliance = e.target.value as Method;
                      const needsTemp = appliance === 'oven' || appliance === 'airfryer';
                      set(step.id, { appliance, temp: needsTemp ? (step.temp ?? 180) : undefined });
                    }}
                  >
                    <option value="none">Worktop</option>
                    {Object.entries(APPLIANCE_TYPES).map(([type, info]) => (
                      <option key={type} value={type}>
                        {info.label}
                      </option>
                    ))}
                  </select>
                </label>
                {step.temp !== undefined && (
                  <label className="field">
                    °C
                    <NumberInput value={step.temp} min={50} max={260} onChange={(temp) => set(step.id, { temp })} />
                  </label>
                )}
              </div>
              <label className="check">
                <input type="checkbox" checked={step.handsOn} onChange={(e) => set(step.id, { handsOn: e.target.checked })} />
                Hands-on (keeps me busy)
              </label>
              {step.first !== undefined && (
                <label className="check">
                  <input type="checkbox" checked={step.first} onChange={(e) => set(step.id, { first: e.target.checked })} />
                  Do this before cooking starts
                </label>
              )}
              <button className="quiet" type="button" onClick={() => setSteps(steps.filter((s) => s.step.id !== step.id))}>
                Remove step
              </button>
            </fieldset>
          ))}
          <label className="field">
            Dishing up minutes (carve, drain, plate)
            <NumberInput value={dishUp} min={0} max={120} onChange={setDishUp} />
          </label>
          <label className="check">
            <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} />
            {findSaved(saved, name) ? 'Replace the saved dish of this name' : 'Save for other menus'}
          </label>
          <button className="primary" type="submit" disabled={!steps.length}>
            Add dish
          </button>
          <div className="row">
            <button type="button" onClick={() => setSteps(null)}>
              Back
            </button>
            <button className="quiet" type="button" onClick={onClose}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
