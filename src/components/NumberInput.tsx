import { useState } from 'react';

/** Lets the box be empty while typing, and only reports whole numbers in range. */
export function NumberInput(props: { value: number; min: number; max: number; onChange: (n: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      type="number"
      inputMode="numeric"
      min={props.min}
      max={props.max}
      value={draft ?? props.value}
      onChange={(e) => {
        setDraft(e.target.value);
        const n = Number(e.target.value);
        if (e.target.value !== '' && Number.isInteger(n) && n >= props.min && n <= props.max) props.onChange(n);
      }}
      // Typing replaces the number that's there.
      onFocus={(e) => e.target.select()}
      onBlur={() => setDraft(null)}
    />
  );
}
