import { useState } from 'react';
import { makeBackup, parseBackup, type BackupData } from '../lib/backup';
import { localDateTime } from '../lib/menus';

export function BackupCard({ data, onImport }: { data: BackupData; onImport: (data: BackupData) => void }) {
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);

  const exportFile = () => {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(makeBackup(data), null, 2)], { type: 'application/json' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = `dinner-bell-${localDateTime(new Date()).slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setMessage({ text: `Saved ${link.download} to your downloads.`, ok: true });
  };

  const importFile = async (file: File) => {
    try {
      const backup = parseBackup(await file.text());
      const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
      const summary = [
        count(backup.library.menus.length, 'menu', 'menus'),
        count(backup.savedDishes.length, 'saved dish', 'saved dishes'),
        'the kitchen',
      ].join(', ');
      if (!confirm(`Replace everything on this phone with this backup (${summary})?`)) return;
      onImport(backup);
      setMessage({ text: 'Backup imported.', ok: true });
    } catch (error) {
      setMessage({ text: (error as Error).message, ok: false });
    }
  };

  return (
    <section className="card">
      <h2>Backup</h2>
      <p>Your menus, saved dishes, kitchen and theme are kept only on this phone. Export a copy to keep them safe or move them.</p>
      <button className="primary" onClick={exportFile}>
        Export backup
      </button>
      <label className="field">
        Import a backup
        <input
          type="file"
          accept=".json,application/json"
          onChange={(e) => {
            const file = e.target.files?.[0];
            // Lets the same file be chosen again.
            e.target.value = '';
            if (file) void importFile(file);
          }}
        />
      </label>
      {message && (
        <p className={message.ok ? 'ok' : 'warn'} role="status">
          {message.text}
        </p>
      )}
    </section>
  );
}
