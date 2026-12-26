import type { BackupData } from '../lib/backup';
import { alertCook, unlockAudio, type AlertStyle } from '../lib/device';
import { canSpeak, spokenText } from '../lib/speech';
import { day, clock } from '../lib/format';
import { AlertStylePicker } from './AlertStylePicker';
import { BackupCard } from './BackupCard';

interface Props {
  data: BackupData;
  onImport: (data: BackupData) => void;
  spoken: boolean;
  onSpokenChange: (spoken: boolean) => void;
  alertStyle: AlertStyle;
  onAlertStyleChange: (style: AlertStyle) => void;
}

export function SettingsPage({ data, onImport, spoken, onSpokenChange, alertStyle, onAlertStyleChange }: Props) {
  const built = new Date(__BUILT_AT__).getTime();
  return (
    <>
      <h2>Settings</h2>
      <div className="card">
        <AlertStylePicker value={alertStyle} onChange={onAlertStyleChange} />
        {canSpeak() ? (
          <label className="check">
            <input type="checkbox" checked={spoken} onChange={(e) => onSpokenChange(e.target.checked)} />
            Read alerts aloud
          </label>
        ) : (
          <p className="note">This browser can't read alerts aloud.</p>
        )}
        <button
          onClick={() => {
            unlockAudio();
            alertCook(spoken ? spokenText(['Roast potatoes: turn them over']) : '', alertStyle);
          }}
        >
          Test the alert
        </button>
      </div>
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
