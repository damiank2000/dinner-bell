import { useEffect, useRef, useState } from 'react';
import { allSteps } from '../lib/schedule';
import type { Dish } from '../types';

interface Props {
  saved: Dish[];
  onAdd: (dish: Dish) => void;
  onDelete: (dish: Dish) => void;
  onClose: () => void;
}

export function SavedDishesDialog({ saved, onAdd, onDelete, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [added, setAdded] = useState('');

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  return (
    <dialog ref={ref} aria-labelledby="saved-title" onClose={onClose}>
      <h2 id="saved-title">Saved dishes</h2>
      {saved.length === 0 && (
        <p>Nothing saved yet. Open a dish on the Menu tab and tap “Save this dish”, or save one as you create it.</p>
      )}
      {saved.map((dish) => (
        <div key={dish.id} className="appliance saved">
          <div>
            <strong>{dish.name}</strong>
            <small>{allSteps(dish).reduce((sum, s) => sum + s.minutes, 0)} min</small>
          </div>
          <div className="row">
            <button
              aria-label={`Add ${dish.name}`}
              onClick={() => {
                onAdd(dish);
                setAdded(dish.name);
              }}
            >
              Add
            </button>
            <button
              className="quiet"
              aria-label={`Delete saved ${dish.name}`}
              onClick={() => confirm(`Delete ${dish.name} from your saved dishes?`) && onDelete(dish)}
            >
              Delete
            </button>
          </div>
        </div>
      ))}
      <p className="ok" aria-live="polite">
        {added && `${added} added to this menu.`}
      </p>
      <button className="primary" onClick={onClose}>
        Done
      </button>
    </dialog>
  );
}
