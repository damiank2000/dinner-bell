import { useState } from 'react';
import { clock, day } from '../lib/format';
import { newId, type Library, type SavedMenu } from '../lib/menus';
import { Modal } from './Modal';
import { NewMenuDialog } from './NewMenuDialog';
import { NumberInput } from './NumberInput';

const icon = {
  viewBox: '0 0 24 24',
  width: 22,
  height: 22,
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const;

const PencilIcon = () => (
  <svg {...icon}>
    <path d="M4 20l4-1 11-11a2.1 2.1 0 0 0-3-3L5 16l-1 4zM14 7l3 3" />
  </svg>
);

const OpenIcon = () => (
  <svg {...icon}>
    <path d="M3 18V6a1 1 0 0 1 1-1h5l2 2h8a1 1 0 0 1 1 1v2M3 18l3-8h16l-3 8H3z" />
  </svg>
);

export function MenuPicker({ library, onChange }: { library: Library; onChange: (l: Library) => void }) {
  const selected = library.menus.find((m) => m.id === library.current) ?? library.menus[0];
  const [dialog, setDialog] = useState<'edit' | 'open' | 'new' | null>(null);
  const [draft, setDraft] = useState({ name: '', serveAt: '', toTable: 0 });
  const serveAt = new Date(selected.menu.serveAt).getTime();
  const edit = () => {
    setDraft({ name: selected.name, serveAt: selected.menu.serveAt, toTable: selected.menu.toTable ?? 0 });
    setDialog('edit');
  };
  const close = () => setDialog(null);
  // A dialog closing because another is taking its place mustn't shut the new one.
  const closeIf = (which: typeof dialog) => () => setDialog((d) => (d === which ? null : d));

  const save = () => {
    const changed = { ...selected, name: draft.name.trim(), menu: { ...selected.menu, serveAt: draft.serveAt, toTable: draft.toTable } };
    const menus = library.menus.map((m) => (m === selected ? changed : m));
    onChange({ ...library, menus });
    close();
  };

  const add = (name: string, serveAt: string, toTable: number) => {
    const id = newId();
    const menu = { serveAt, toTable, dishes: [] };
    onChange({ current: id, menus: [...library.menus, { id, name, menu }] });
    close();
  };

  const remove = (target: SavedMenu) => {
    if (!confirm(`Delete the menu "${target.name}"?`)) return;
    const menus = library.menus.filter((m) => m !== target);
    onChange({ current: target === selected ? menus[0].id : library.current, menus });
  };

  return (
    <div className="menu-bar">
      <div className="menu-title">
        <h2>{selected.name || 'Untitled'}</h2>
        <button className="serve-time" aria-label={`Change serving time, ${day(serveAt)} ${clock(serveAt)}`} onClick={edit}>
          {day(serveAt)}, {clock(serveAt)}
        </button>
      </div>
      <button className="icon" aria-label="Edit menu" title="Edit menu" onClick={edit}>
        <PencilIcon />
      </button>
      <button className="icon" aria-label="Open a menu" title="Open a menu" onClick={() => setDialog('open')}>
        <OpenIcon />
      </button>

      {dialog === 'edit' && (
        <Modal title="Edit menu" onClose={closeIf('edit')}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (draft.name.trim()) save();
            }}
          >
            <label className="field">
              Menu name
              <input
                required
                pattern=".*\S.*"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </label>
            <label className="field">
              Serving time
              <input
                type="datetime-local"
                required
                value={draft.serveAt}
                onChange={(e) => setDraft({ ...draft, serveAt: e.target.value })}
              />
            </label>
            <label className="field">
              Minutes to get it all to the table
              <NumberInput value={draft.toTable} min={0} max={60} onChange={(toTable) => setDraft((d) => ({ ...d, toTable }))} />
            </label>
            <button className="primary" type="submit">
              Save
            </button>
            <button className="quiet" type="button" onClick={close}>
              Cancel
            </button>
          </form>
        </Modal>
      )}

      {dialog === 'open' && (
        <Modal title="Your menus" onClose={closeIf('open')}>
          {library.menus.map((m) => (
            <div key={m.id} className="menu-choice">
              <button
                aria-current={m === selected}
                onClick={() => {
                  onChange({ ...library, current: m.id });
                  close();
                }}
              >
                {m.name || 'Untitled'}
                <small>
                  {m.menu.dishes.length} {m.menu.dishes.length === 1 ? 'dish' : 'dishes'}
                </small>
              </button>
              <button
                className="quiet"
                aria-label={`Delete ${m.name}`}
                disabled={library.menus.length < 2}
                onClick={() => remove(m)}
              >
                Delete
              </button>
            </div>
          ))}
          <button className="primary" onClick={() => setDialog('new')}>
            + New menu
          </button>
          <button className="quiet" onClick={close}>
            Cancel
          </button>
        </Modal>
      )}

      {dialog === 'new' && <NewMenuDialog onCreate={add} onCancel={closeIf('new')} />}
    </div>
  );
}
