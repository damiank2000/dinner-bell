import { useState } from 'react';
import { Modal } from './Modal';

interface Props {
  title: string;
  items: string[];
  /** Given where the list can be changed. */
  onChange?: (items: string[]) => void;
}

/** A dish's ingredient list, folded away until wanted. */
export function Ingredients({ title, items, onChange }: Props) {
  /** The list being edited, one to a line, or null when the dialog's closed. */
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <details className="ingredients">
      <summary>
        {title} <small>{items.length || 'none yet'}</small>
      </summary>
      <ul>
        {items.map((item, i) => (
          <li key={i}>{item}</li>
        ))}
      </ul>
      {onChange && (
        <button onClick={() => setDraft(items.join('\n'))}>{items.length ? 'Edit ingredients' : 'Add ingredients'}</button>
      )}
      {onChange && draft !== null && (
        <Modal title="Ingredients" onClose={() => setDraft(null)}>
          <label className="field">
            One to a line
            <textarea rows={14} value={draft} onChange={(e) => setDraft(e.target.value)} />
          </label>
          <button
            className="primary"
            onClick={() => {
              onChange(draft.split('\n').map((l) => l.trim()).filter(Boolean));
              setDraft(null);
            }}
          >
            Save
          </button>
          <button className="quiet" onClick={() => setDraft(null)}>
            Cancel
          </button>
        </Modal>
      )}
    </details>
  );
}
