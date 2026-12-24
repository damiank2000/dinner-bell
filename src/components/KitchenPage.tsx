import { useState } from 'react';
import { APPLIANCE_TYPES } from '../lib/kitchen';
import { newId } from '../lib/menus';
import type { Appliance, Kitchen } from '../types';
import { ApplianceDialog } from './ApplianceDialog';

export function KitchenPage({ kitchen, onChange }: { kitchen: Kitchen; onChange: (k: Kitchen) => void }) {
  /** The appliance in the dialog: an existing one, 'new', or none. */
  const [editing, setEditing] = useState<Appliance | 'new' | null>(null);

  const save = (values: Omit<Appliance, 'id'>) => {
    if (editing === 'new') onChange([...kitchen, { ...values, id: newId() }]);
    else onChange(kitchen.map((a) => (a === editing ? { ...values, id: a.id } : a)));
    setEditing(null);
  };

  return (
    <>
      <h2>Your kitchen</h2>
      <p className="note">Used by every menu. A cook that's already running keeps the kitchen it started with.</p>

      {kitchen.length === 0 && <p className="card">No appliances yet.</p>}
      {kitchen.map((a) => {
        const type = APPLIANCE_TYPES[a.type];
        return (
          <div key={a.id} className="card appliance">
            <div>
              <strong>{a.name}</strong>
              <small>
                {type.label} · {type.capacityLabel}: {a.capacity}
                {a.preheatMinutes > 0 && ` · ${a.preheatMinutes} min preheat`}
              </small>
            </div>
            <div className="row">
              <button aria-label={`Edit ${a.name}`} onClick={() => setEditing(a)}>
                Edit
              </button>
              <button
                className="quiet"
                aria-label={`Delete ${a.name}`}
                onClick={() => confirm(`Delete ${a.name}?`) && onChange(kitchen.filter((other) => other !== a))}
              >
                Delete
              </button>
            </div>
          </div>
        );
      })}

      <button className="primary" onClick={() => setEditing('new')}>
        + Add cooking method
      </button>

      {editing && (
        <ApplianceDialog
          appliance={editing === 'new' ? null : editing}
          onSave={save}
          onCancel={() => setEditing(null)}
        />
      )}
    </>
  );
}
