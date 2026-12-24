import { day, clock } from '../lib/format';

export function SettingsPage() {
  const built = new Date(__BUILT_AT__).getTime();
  return (
    <>
      <h2>Settings</h2>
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
