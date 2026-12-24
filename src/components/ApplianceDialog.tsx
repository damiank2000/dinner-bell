import { useEffect, useRef, useState } from 'react';
import { APPLIANCE_TYPES } from '../lib/kitchen';
import type { Appliance, ApplianceType } from '../types';
import { NumberInput } from './NumberInput';

interface Props {
  /** Null to add a new one. */
  appliance: Appliance | null;
  onSave: (values: Omit<Appliance, 'id'>) => void;
  onCancel: () => void;
}

function defaults(type: ApplianceType): Omit<Appliance, 'id' | 'name'> {
  const { capacity, preheatMinutes } = APPLIANCE_TYPES[type];
  return { type, capacity, preheatMinutes, separate: type === 'airfryer' };
}

export function ApplianceDialog({ appliance, onSave, onCancel }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [values, setValues] = useState(() => appliance ?? { name: '', ...defaults('oven') });
  const info = APPLIANCE_TYPES[values.type];

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  return (
    <dialog ref={ref} aria-labelledby="appliance-title" onClose={onCancel}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const name = values.name.trim();
          if (name) onSave({ ...values, name });
        }}
      >
        <h2 id="appliance-title">{appliance ? 'Edit cooking method' : 'Add cooking method'}</h2>
        <label className="field">
          Name
          <input
            required
            pattern=".*\S.*"
            placeholder="Top oven"
            value={values.name}
            onChange={(e) => setValues({ ...values, name: e.target.value })}
          />
        </label>
        <label className="field">
          Type
          <select
            value={values.type}
            onChange={(e) => setValues({ name: values.name, ...defaults(e.target.value as ApplianceType) })}
          >
            {Object.entries(APPLIANCE_TYPES).map(([type, { label }]) => (
              <option key={type} value={type}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          {info.capacityLabel}
          <NumberInput
            key={`capacity-${values.type}`}
            value={values.capacity}
            min={1}
            max={12}
            onChange={(capacity) => setValues((v) => ({ ...v, capacity }))}
          />
        </label>
        <label className="field">
          Preheat minutes
          <NumberInput
            key={`preheat-${values.type}`}
            value={values.preheatMinutes}
            min={0}
            max={60}
            onChange={(preheatMinutes) => setValues((v) => ({ ...v, preheatMinutes }))}
          />
        </label>
        {values.type === 'airfryer' && (
          <label className="check">
            <input
              type="checkbox"
              checked={values.separate}
              onChange={(e) => setValues({ ...values, separate: e.target.checked })}
            />
            Each drawer has its own temperature
          </label>
        )}
        <button className="primary" type="submit">
          Save
        </button>
        <button className="quiet" type="button" onClick={onCancel}>
          Cancel
        </button>
      </form>
    </dialog>
  );
}
