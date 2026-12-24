import { useEffect, useRef, useState } from 'react';
import { localDateTime, soon } from '../lib/menus';
import { NumberInput } from './NumberInput';

interface Props {
  onCreate: (name: string, serveAt: string, toTable: number) => void;
  onCancel: () => void;
}

export function NewMenuDialog({ onCreate, onCancel }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState('');
  const [toTable, setToTable] = useState(5);
  const [serveAt, setServeAt] = useState(() => soon(new Date()));
  const [earliest] = useState(() => localDateTime(new Date()));

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
  }, []);

  return (
    // onClose also covers Escape and the Android back gesture.
    <dialog ref={ref} aria-labelledby="new-menu-title" onClose={onCancel}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) onCreate(name.trim(), serveAt, toTable);
        }}
      >
        <h2 id="new-menu-title">New menu</h2>
        <label className="field">
          Menu name
          <input
            autoFocus
            required
            pattern=".*\S.*"
            placeholder="Sunday lunch"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="field">
          Serving time
          <input
            type="datetime-local"
            required
            min={earliest}
            value={serveAt}
            onChange={(e) => setServeAt(e.target.value)}
          />
        </label>
        <label className="field">
          Minutes to get it all to the table
          <NumberInput value={toTable} min={0} max={60} onChange={setToTable} />
        </label>
        <button className="primary" type="submit">
          Create menu
        </button>
        <button className="quiet" type="button" onClick={onCancel}>
          Cancel
        </button>
      </form>
    </dialog>
  );
}
