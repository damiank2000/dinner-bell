import { useState, type ReactNode } from 'react';
import { PencilIcon } from './icons';
import { Modal } from './Modal';

interface Props {
  name: string;
  /** What's being renamed, such as "dish" or "step". */
  what: string;
  className: string;
  onRename: (name: string) => void;
  /** A collapsible section, which gets a pencil beside its summary. */
  children: ReactNode;
}

export function Renamable({ name, what, className, onRename, children }: Props) {
  /** The name being typed in the dialog, or null when it's closed. */
  const [draft, setDraft] = useState<string | null>(null);
  const label = `${what[0].toUpperCase()}${what.slice(1)} name`;

  return (
    <div className={`renamable ${className}`}>
      {/* Beside the summary rather than inside it, so tapping it doesn't also open the section. */}
      <button className="icon" aria-label={`Rename ${name}`} title={`Rename ${what}`} onClick={() => setDraft(name)}>
        <PencilIcon />
      </button>
      {draft !== null && (
        <Modal title={`Rename ${what}`} onClose={() => setDraft(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!draft.trim()) return;
              onRename(draft.trim());
              setDraft(null);
            }}
          >
            <label className="field">
              {label}
              {/* A step can be a whole sentence, so gets room to show it. */}
              {what === 'step' ? (
                <textarea
                  required
                  rows={5}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value.replace(/\n/g, ' '))}
                />
              ) : (
                <input required pattern=".*\S.*" value={draft} onChange={(e) => setDraft(e.target.value)} />
              )}
            </label>
            <button className="primary" type="submit">
              Save
            </button>
            <button className="quiet" type="button" onClick={() => setDraft(null)}>
              Cancel
            </button>
          </form>
        </Modal>
      )}
      {children}
    </div>
  );
}
