import { useEffect, useRef, useState } from 'react';
import { COOK_METHODS, dishSteps, newStage, HEAT_OIL_MINUTES, TO_THE_BOIL_MINUTES, type CookMethod, type Stage } from '../lib/dishSteps';
import { APPLIANCE_TYPES } from '../lib/kitchen';
import { newId } from '../lib/menus';
import type { StepChoice } from '../lib/links';
import { findSaved } from '../lib/savedDishes';
import type { Dish, Kitchen, Step } from '../types';
import { NumberInput } from './NumberInput';

interface Props {
  kitchen: Kitchen;
  saved: Dish[];
  /** Steps already in the menu, which a stage can wait for. */
  others: StepChoice[];
  /** `keep` asks for it to be saved for other menus too. */
  onAdd: (dish: Dish, keep: boolean) => void;
  onCancel: () => void;
}

const methodOptions = (includeNone: boolean) =>
  Object.entries(COOK_METHODS)
    .filter(([method]) => includeNone || method !== 'none')
    .map(([method, { label }]) => (
      <option key={method} value={method}>
        {label}
      </option>
    ));

export function NewDishDialog({ kitchen, saved, others, onAdd, onCancel }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [page, setPage] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState('');
  const [prep, setPrep] = useState(10);
  const [stages, setStages] = useState<Stage[]>(() => [newStage('roast')]);
  const [steps, setSteps] = useState<Step[]>([]);
  const [keep, setKeep] = useState(true);
  const [dishUp, setDishUp] = useState(5);
  const cooked = stages[0].method !== 'none';

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  // Each page starts at the top.
  // The braces matter: some browsers return a promise from scrollTo, which React would take for a clean-up function.
  useEffect(() => {
    ref.current?.scrollTo(0, 0);
  }, [page]);

  const next = () => {
    if (page === 1) setPage(2);
    else if (page === 2) {
      setKeep(!findSaved(saved, name));
      setSteps(dishSteps(prep, stages));
      setPage(3);
    } else onAdd({ id: newId(), name: name.trim(), steps, dishUp }, keep);
  };

  const setStage = (index: number, patch: Partial<Stage>) =>
    setStages((all) => all.map((s, i) => (i === index ? { ...s, ...patch } : s)));

  return (
    <dialog ref={ref} aria-labelledby="new-dish-title" onClose={onCancel}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) next();
        }}
      >
        <small>Step {page} of 3</small>
        <h2 id="new-dish-title">{page === 1 ? 'New dish' : name}</h2>

        {page === 1 && (
          <>
            <label className="field">
              Dish name
              <input
                autoFocus
                required
                pattern=".*\S.*"
                placeholder="Carrots"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label className="field">
              How is it cooked?
              <select
                value={stages[0].method}
                onChange={(e) => setStages([newStage(e.target.value as CookMethod)])}
              >
                {methodOptions(true)}
              </select>
            </label>
          </>
        )}

        {page === 2 && (
          <>
            <label className="field">
              Prep minutes
              <NumberInput value={prep} min={cooked ? 0 : 1} max={720} onChange={setPrep} />
            </label>

            {cooked &&
              stages.map((stage, i) => {
                const info = COOK_METHODS[stage.method];
                const type = info.appliance!;
                const choices = kitchen.filter((a) => a.type === type);
                const typeName = APPLIANCE_TYPES[type].label.toLowerCase();
                return (
                  <fieldset key={`${i}-${stage.method}`}>
                    <legend>{stages.length > 1 ? `Stage ${i + 1}: ${info.label}` : info.label}</legend>
                    <label className="field">
                      {info.cookLabel} (minutes)
                      <NumberInput value={stage.cook} min={1} max={720} onChange={(cook) => setStage(i, { cook })} />
                    </label>
                    {info.temp && (
                      <label className="field">
                        Temperature °C
                        <NumberInput value={stage.temp} min={50} max={260} onChange={(temp) => setStage(i, { temp })} />
                      </label>
                    )}
                    {info.restLabel && (
                      <label className="field">
                        {info.restLabel} (minutes)
                        <NumberInput value={stage.rest} min={0} max={240} onChange={(rest) => setStage(i, { rest })} />
                      </label>
                    )}
                    {choices.length > 1 && (
                      <label className="field">
                        Which one?
                        <select value={stage.applianceId} onChange={(e) => setStage(i, { applianceId: e.target.value })}>
                          <option value="">Any {typeName}</option>
                          {choices.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {choices.length === 0 && (
                      <p className="warn">
                        There's no {typeName} in your kitchen. Add one under Your kitchen, or the plan can't include this
                        dish.
                      </p>
                    )}
                    {others.length > 0 && (
                      <label className="field">
                        Can't start until this has finished
                        <select value={stage.after} onChange={(e) => setStage(i, { after: e.target.value })}>
                          <option value="">No need to wait</option>
                          {others.map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {stage.method === 'boil' && (
                      <p className="note">Allows {TO_THE_BOIL_MINUTES} minutes to come to the boil, then draining.</p>
                    )}
                    {stage.method === 'deepfry' && (
                      <p className="note">
                        Allows {HEAT_OIL_MINUTES} minutes to heat the oil, then draining. You're kept there throughout:
                        never leave hot oil unattended.
                      </p>
                    )}
                    {stages.length > 1 && (
                      <button
                        className="quiet"
                        type="button"
                        onClick={() => setStages(stages.filter((s) => s !== stage))}
                      >
                        Remove stage
                      </button>
                    )}
                  </fieldset>
                );
              })}

            {cooked && (
              <label className="field">
                Add another stage
                <select
                  value=""
                  onChange={(e) => setStages([...stages, newStage(e.target.value as CookMethod)])}
                >
                  <option value="" disabled>
                    Choose a method…
                  </option>
                  {methodOptions(false)}
                </select>
              </label>
            )}
            <label className="field">
              Dishing up minutes (carve, drain, plate)
              <NumberInput value={dishUp} min={0} max={120} onChange={setDishUp} />
            </label>
          </>
        )}

        {page === 3 && (
          <ol className="review">
            {steps.map((s) => (
              <li key={s.id}>
                <strong>{s.name}</strong>
                {s.after && <small>Waits for {others.find((o) => o.id === s.after![0])?.label}</small>}
                <small>
                  {[`${s.minutes} min`, s.temp && `${s.temp}°C`, kitchen.find((a) => a.id === s.applianceId)?.name]
                    .filter(Boolean)
                    .join(' · ')}
                </small>
              </li>
            ))}
            {dishUp > 0 && (
              <li>
                <strong>Dish up</strong>
                <small>{dishUp} min</small>
              </li>
            )}
          </ol>
        )}

        {page === 3 && (
          <label className="check">
            <input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} />
            {findSaved(saved, name) ? 'Replace the saved dish of this name' : 'Save for other menus'}
          </label>
        )}

        <button className="primary" type="submit">
          {page === 3 ? 'Add dish' : 'Next'}
        </button>
        <div className="row">
          {page > 1 && (
            <button type="button" onClick={() => setPage(page === 3 ? 2 : 1)}>
              Back
            </button>
          )}
          <button className="quiet" type="button" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </form>
    </dialog>
  );
}
