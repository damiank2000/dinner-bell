import { useState } from 'react';
import { christmasMenu } from '../lib/christmas';
import { APPLIANCE_TYPES } from '../lib/kitchen';
import { newId } from '../lib/menus';
import { copyDish, findSaved, saveDish } from '../lib/savedDishes';
import { allSteps, prepSteps } from '../lib/schedule';
import { stepChoices, type StepChoice } from '../lib/links';
import type { Dish, Kitchen, Menu, Method, Step } from '../types';
import { NewDishDialog } from './NewDishDialog';
import { RecipeDialog } from './RecipeDialog';
import { SavedDishesDialog } from './SavedDishesDialog';
import { Renamable } from './Renamable';
import { Ingredients } from './Ingredients';
import { NumberInput } from './NumberInput';

const METHODS: [Method, string][] = [
  ['none', 'Worktop'],
  ...Object.entries(APPLIANCE_TYPES).map(([type, info]): [Method, string] => [type as Method, info.label]),
];

const newStep = (): Step => ({ id: newId(), name: 'New step', minutes: 10, handsOn: false, appliance: 'none' });

interface Props {
  menu: Menu;
  kitchen: Kitchen;
  saved: Dish[];
  onChange: (m: Menu) => void;
  onSavedChange: (dishes: Dish[]) => void;
}

export function MenuEditor({ menu, kitchen, saved, onChange, onSavedChange }: Props) {
  const [adding, setAdding] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [pasting, setPasting] = useState(false);
  const setDishes = (dishes: Dish[]) => onChange({ ...menu, dishes });
  const setDish = (dish: Dish) => setDishes(menu.dishes.map((d) => (d.id === dish.id ? dish : d)));

  return (
    <>
      {menu.dishes.map((dish) => (
        <DishCard
          key={dish.id}
          dish={dish}
          kitchen={kitchen}
          others={stepChoices(menu.dishes.filter((d) => d !== dish))}
          saved={saved}
          onSave={() => {
            if (!findSaved(saved, dish.name) || confirm(`Replace the saved ${dish.name} with this one?`)) {
              onSavedChange(saveDish(saved, dish));
            }
          }}
          onChange={setDish}
          onRemove={() => {
            if (confirm(`Remove ${dish.name}?`)) setDishes(menu.dishes.filter((d) => d.id !== dish.id));
          }}
        />
      ))}

      <button className="primary" onClick={() => setAdding(true)}>
        + Add a dish
      </button>
      <button onClick={() => setChoosing(true)}>+ Add a saved dish</button>
      <button onClick={() => setPasting(true)}>+ Add from a recipe</button>
      {pasting && (
        <RecipeDialog
          kitchen={kitchen}
          saved={saved}
          onAdd={(dish, keep) => {
            if (keep) onSavedChange(saveDish(saved, dish));
            setDishes([...menu.dishes, dish]);
            setPasting(false);
          }}
          onClose={() => setPasting(false)}
        />
      )}
      {choosing && (
        <SavedDishesDialog
          saved={saved}
          onAdd={(dish) => setDishes([...menu.dishes, copyDish(dish)])}
          onDelete={(dish) => onSavedChange(saved.filter((d) => d !== dish))}
          onClose={() => setChoosing(false)}
        />
      )}
      {adding && (
        <NewDishDialog
          kitchen={kitchen}
          others={stepChoices(menu.dishes)}
          saved={saved}
          onAdd={(dish, keep) => {
            if (keep) onSavedChange(saveDish(saved, dish));
            setDishes([...menu.dishes, dish]);
            setAdding(false);
          }}
          onCancel={() => setAdding(false)}
        />
      )}
      <button
        className="quiet"
        onClick={() => confirm('Replace this menu\'s dishes and serving time with the Christmas starter?') && onChange(christmasMenu())}
      >
        Replace with Christmas starter
      </button>
    </>
  );
}

interface CardProps {
  dish: Dish;
  kitchen: Kitchen;
  /** Steps of the other dishes. */
  others: StepChoice[];
  saved: Dish[];
  onSave: () => void;
  onChange: (d: Dish) => void;
  onRemove: () => void;
}

function DishCard({ dish, kitchen, others, saved, onSave, onChange, onRemove }: CardProps) {
  const setSteps = (steps: Step[]) => onChange({ ...dish, steps });
  const move = (from: number, to: number) => {
    const steps = [...dish.steps];
    steps.splice(to, 0, ...steps.splice(from, 1));
    setSteps(steps);
  };
  const stored = findSaved(saved, dish.name);
  // Ids differ between copies, so compare everything else.
  const content = (d: Dish) => JSON.stringify([d.dishUp ?? 0, !!d.justInTime, d.ingredients ?? [], d.steps.map(({ id: _, after: __, ...step }) => step)]);
  const upToDate = !!stored && content(stored) === content(dish);
  const total = allSteps(dish).reduce((sum, s) => sum + s.minutes, 0);

  return (
    <Renamable className="dish" what="dish" name={dish.name} onRename={(name) => onChange({ ...dish, name })}>
      <details className="card">
        <summary>
          {dish.name} <small>{total} min</small>
        </summary>
        <Ingredients
          title="Ingredients"
          items={dish.ingredients ?? []}
          onChange={(items) => onChange({ ...dish, ingredients: items.length ? items : undefined })}
        />
        {dish.steps.map((step, i) => {
          const set = (patch: Partial<Step>) => setSteps(dish.steps.map((s) => (s === step ? { ...s, ...patch } : s)));
          const hasTemp = step.appliance === 'oven' || step.appliance === 'airfryer';
          const choices = kitchen.filter((a) => a.type === step.appliance);
          // Links to steps that have since been removed are left out.
          const links = others.filter((o) => step.after?.includes(o.id));
          const unlinked = others.filter((o) => !step.after?.includes(o.id));
          return (
            <Renamable key={step.id} className="step" what="step" name={step.name} onRename={(name) => set({ name })}>
              <details>
                <summary>
                  {step.name} <small>{step.minutes} min</small>
                </summary>
                <div className="grid">
                  <label className="field">
                    Minutes
                    <NumberInput value={step.minutes} min={1} max={720} onChange={(minutes) => set({ minutes })} />
                  </label>
                  <label className="field">
                    Where
                    <select
                      value={step.appliance}
                      onChange={(e) => {
                        const appliance = e.target.value as Method;
                        const needsTemp = appliance === 'oven' || appliance === 'airfryer';
                        set({ appliance, applianceId: undefined, temp: needsTemp ? (step.temp ?? 180) : undefined });
                      }}
                    >
                      {METHODS.map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                  {choices.length > 1 && (
                    <label className="field">
                      Which one
                      <select value={step.applianceId ?? ''} onChange={(e) => set({ applianceId: e.target.value || undefined })}>
                        <option value="">Any</option>
                        {choices.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {hasTemp && (
                    <label className="field">
                      °C
                      <NumberInput value={step.temp ?? 180} min={50} max={260} onChange={(temp) => set({ temp })} />
                    </label>
                  )}
                </div>
                {prepSteps(dish).includes(step) && (
                  <label className="check">
                    <input type="checkbox" checked={!!step.first} onChange={(e) => set({ first: e.target.checked })} />
                    Do this before cooking starts
                  </label>
                )}
                <label className="check">
                  <input type="checkbox" checked={step.handsOn} onChange={(e) => set({ handsOn: e.target.checked })} />
                  Hands-on (keeps me busy)
                </label>
                {i > 0 && (
                  <label className="check">
                    <input type="checkbox" checked={!!step.noGap} onChange={(e) => set({ noGap: e.target.checked })} />
                    Must start as soon as “{dish.steps[i - 1].name}” ends
                  </label>
                )}
                {links.map((link) => (
                  <div key={link.id} className="appliance">
                    <span>Waits for {link.label}</span>
                    <button
                      className="quiet"
                      aria-label={`Stop waiting for ${link.label}`}
                      onClick={() => set({ after: links.filter((l) => l !== link).map((l) => l.id) })}
                    >
                      ✕
                    </button>
                  </div>
                ))}
                {unlinked.length > 0 && (
                  <label className="field">
                    Can't start until this has finished
                    <select value="" onChange={(e) => set({ after: [...links.map((l) => l.id), e.target.value] })}>
                      <option value="">{links.length ? 'Add another…' : 'No need to wait'}</option>
                      {unlinked.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                <div className="row">
                  <button className="quiet" disabled={i === 0} onClick={() => move(i, i - 1)}>
                    ↑ Up
                  </button>
                  <button className="quiet" disabled={i === dish.steps.length - 1} onClick={() => move(i, i + 1)}>
                    ↓ Down
                  </button>
                  <button className="quiet" onClick={() => setSteps(dish.steps.filter((s) => s !== step))}>
                    Remove
                  </button>
                </div>
              </details>
            </Renamable>
          );
        })}

        <button onClick={() => setSteps([...dish.steps, newStep()])}>+ Add a step</button>
        <label className="field">
          Dishing up minutes (carve, drain, plate)
          <NumberInput value={dish.dishUp ?? 0} min={0} max={120} onChange={(dishUp) => onChange({ ...dish, dishUp })} />
        </label>
        <label className="check">
          <input
            type="checkbox"
            checked={!!dish.justInTime}
            onChange={(e) => onChange({ ...dish, justInTime: e.target.checked })}
          />
          Serve straight away (cook it last)
        </label>
        <button disabled={upToDate} onClick={onSave}>
          {upToDate ? 'Saved ✓' : stored ? 'Update saved dish' : 'Save this dish'}
        </button>
        <button className="quiet" onClick={onRemove}>
          Remove dish
        </button>
      </details>
    </Renamable>
  );
}
