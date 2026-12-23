import { christmasMenu } from '../lib/christmas';
import type { Appliance, Dish, Kitchen, Menu, Step } from '../types';
import { NumberInput } from './NumberInput';

const APPLIANCES: [Appliance, string][] = [
  ['none', 'Worktop'],
  ['oven', 'Oven'],
  ['hob', 'Hob'],
  ['airfryer', 'Air fryer'],
  ['microwave', 'Microwave'],
];

const KITCHEN: [keyof Kitchen, string, number, number][] = [
  ['ovens', 'Ovens', 0, 4],
  ['burners', 'Burners', 0, 8],
  ['drawers', 'Air fryer drawers', 0, 4],
  ['microwaves', 'Microwaves', 0, 2],
  ['traysPerOven', 'Trays per oven', 1, 6],
  ['preheatMinutes', 'Preheat minutes', 0, 30],
];

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
const newStep = (): Step => ({ id: newId(), name: 'New step', minutes: 10, handsOn: false, appliance: 'none' });

export function MenuEditor({ menu, onChange }: { menu: Menu; onChange: (m: Menu) => void }) {
  const setDishes = (dishes: Dish[]) => onChange({ ...menu, dishes });
  const setDish = (dish: Dish) => setDishes(menu.dishes.map((d) => (d.id === dish.id ? dish : d)));

  return (
    <>
      <label className="card field">
        Dinner is served at
        <input
          type="datetime-local"
          value={menu.serveAt}
          onChange={(e) => e.target.value && onChange({ ...menu, serveAt: e.target.value })}
        />
      </label>

      <details className="card">
        <summary>My kitchen</summary>
        <div className="grid">
          {KITCHEN.map(([key, label, min, max]) => (
            <label key={key} className="field">
              {label}
              <NumberInput
                value={menu.kitchen[key]}
                min={min}
                max={max}
                onChange={(n) => onChange({ ...menu, kitchen: { ...menu.kitchen, [key]: n } })}
              />
            </label>
          ))}
        </div>
      </details>

      <p className="note">
        The Christmas timings are only a starting point. Change them to suit your joint and recipes, and check meat with
        a thermometer. Oven temperatures are for fan ovens.
      </p>

      {menu.dishes.map((dish) => (
        <DishCard
          key={dish.id}
          dish={dish}
          onChange={setDish}
          onRemove={() => {
            if (confirm(`Remove ${dish.name}?`)) setDishes(menu.dishes.filter((d) => d.id !== dish.id));
          }}
        />
      ))}

      <button onClick={() => setDishes([...menu.dishes, { id: newId(), name: 'New dish', steps: [newStep()] }])}>
        + Add a dish
      </button>
      <button
        className="quiet"
        onClick={() => confirm('Replace your menu with the Christmas starter menu?') && onChange(christmasMenu())}
      >
        Reset to Christmas menu
      </button>
    </>
  );
}

function DishCard({ dish, onChange, onRemove }: { dish: Dish; onChange: (d: Dish) => void; onRemove: () => void }) {
  const setSteps = (steps: Step[]) => onChange({ ...dish, steps });
  const move = (from: number, to: number) => {
    const steps = [...dish.steps];
    steps.splice(to, 0, ...steps.splice(from, 1));
    setSteps(steps);
  };
  const total = dish.steps.reduce((sum, s) => sum + s.minutes, 0);

  return (
    <details className="card">
      <summary>
        {dish.name} <small>{total} min</small>
      </summary>
      <label className="field">
        Dish name
        <input value={dish.name} onChange={(e) => onChange({ ...dish, name: e.target.value })} />
      </label>

      {dish.steps.map((step, i) => {
        const set = (patch: Partial<Step>) => setSteps(dish.steps.map((s) => (s === step ? { ...s, ...patch } : s)));
        const hasTemp = step.appliance === 'oven' || step.appliance === 'airfryer';
        return (
          <fieldset key={step.id}>
            <legend>Step {i + 1}</legend>
            <input aria-label="Step name" value={step.name} onChange={(e) => set({ name: e.target.value })} />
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
                    const appliance = e.target.value as Appliance;
                    const needsTemp = appliance === 'oven' || appliance === 'airfryer';
                    set({ appliance, temp: needsTemp ? (step.temp ?? 180) : undefined });
                  }}
                >
                  {APPLIANCES.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              {hasTemp && (
                <label className="field">
                  °C
                  <NumberInput value={step.temp ?? 180} min={50} max={260} onChange={(temp) => set({ temp })} />
                </label>
              )}
            </div>
            <label className="check">
              <input type="checkbox" checked={step.handsOn} onChange={(e) => set({ handsOn: e.target.checked })} />
              Hands-on (keeps me busy)
            </label>
            {i > 0 && (
              <label className="check">
                <input type="checkbox" checked={!!step.noGap} onChange={(e) => set({ noGap: e.target.checked })} />
                Must start as soon as step {i} ends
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
          </fieldset>
        );
      })}

      <button onClick={() => setSteps([...dish.steps, newStep()])}>+ Add a step</button>
      <button className="quiet" onClick={onRemove}>
        Remove dish
      </button>
    </details>
  );
}
