import type { BackupData } from '../lib/backup';
import { day, clock } from '../lib/format';
import { BackupCard } from './BackupCard';

export function SettingsPage({ data, onImport }: { data: BackupData; onImport: (data: BackupData) => void }) {
  const built = new Date(__BUILT_AT__).getTime();
  return (
    <>
      <h2>Settings</h2>
      <BackupCard data={data} onImport={onImport} />
      <dl className="card about">
        <dt>Version</dt>
        <dd>{__VERSION__}</dd>
        <dt>Deployed</dt>
        <dd>
          {day(built)} {new Date(built).getFullYear()}, {clock(built)}
        </dd>
      </dl>
    </>
  );
}
