import { ALERT_STYLES, type AlertStyle } from '../lib/device';

export function AlertStylePicker({ value, onChange }: { value: AlertStyle; onChange: (style: AlertStyle) => void }) {
  return (
    <label className="field">
      How alerts sound
      <select value={value} onChange={(e) => onChange(e.target.value as AlertStyle)}>
        {Object.entries(ALERT_STYLES).map(([id, { label }]) => (
          <option key={id} value={id}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}
