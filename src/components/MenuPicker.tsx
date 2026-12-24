import { useState } from 'react';
import { newId, type Library } from '../lib/menus';
import { NewMenuDialog } from './NewMenuDialog';

export function MenuPicker({ library, onChange }: { library: Library; onChange: (l: Library) => void }) {
  const selected = library.menus.find((m) => m.id === library.current) ?? library.menus[0];

  const [adding, setAdding] = useState(false);

  const add = (name: string, serveAt: string) => {
    const id = newId();
    // The kitchen carries over from the menu being viewed.
    const menu = { serveAt, kitchen: selected.menu.kitchen, dishes: [] };
    onChange({ current: id, menus: [...library.menus, { id, name, menu }] });
    setAdding(false);
  };

  const remove = () => {
    if (!confirm(`Delete the menu "${selected.name}"?`)) return;
    const menus = library.menus.filter((m) => m !== selected);
    onChange({ current: menus[0].id, menus });
  };

  return (
    <div className="card">
      <label className="field">
        Menu
        <select value={selected.id} onChange={(e) => onChange({ ...library, current: e.target.value })}>
          {library.menus.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name || 'Untitled'}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        Menu name
        <input
          value={selected.name}
          onChange={(e) =>
            onChange({
              ...library,
              menus: library.menus.map((m) => (m === selected ? { ...m, name: e.target.value } : m)),
            })
          }
        />
      </label>
      <div className="row">
        <button onClick={() => setAdding(true)}>+ New menu</button>
        <button className="quiet" disabled={library.menus.length < 2} onClick={remove}>
          Delete menu
        </button>
      </div>
      {adding && <NewMenuDialog onCreate={add} onCancel={() => setAdding(false)} />}
    </div>
  );
}
