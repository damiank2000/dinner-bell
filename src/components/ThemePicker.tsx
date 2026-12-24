import { THEMES } from '../lib/themes';

export function ThemePicker({ selected, onChange }: { selected: string; onChange: (id: string) => void }) {
  return (
    <fieldset className="themes">
      <legend>Theme</legend>
      {THEMES.map(({ id, name, colours }) => (
        <label key={id} style={{ background: colours.bg, color: colours.text, borderColor: colours.line }}>
          <input type="radio" name="theme" checked={selected === id} onChange={() => onChange(id)} />
          <span className="swatch" style={{ background: colours.accent }} />
          {name}
        </label>
      ))}
    </fieldset>
  );
}
