import { newId, type Library } from '../lib/menus';

export function MenuPicker({ library, onChange }: { library: Library; onChange: (l: Library) => void }) {
  const selected = library.menus.find((m) => m.id === library.current) ?? library.menus[0];

  const add = () => {
    const id = newId();
    const menu = { ...selected.menu, dishes: [] };
    onChange({ current: id, menus: [...library.menus, { id, name: 'New menu', menu }] });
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
        <button onClick={add}>+ New menu</button>
        <button className="quiet" disabled={library.menus.length < 2} onClick={remove}>
          Delete menu
        </button>
      </div>
    </div>
  );
}
