import { useEffect, useState } from 'react';

export function readStored<T>(key: string): T | null {
  try {
    const saved = localStorage.getItem(key);
    return saved ? (JSON.parse(saved) as T) : null;
  } catch {
    return null; // Unreadable or blocked storage.
  }
}

/** State that survives a reload. */
export function useStored<T>(key: string, initial: () => T) {
  const [value, setValue] = useState<T>(() => readStored<T>(key) ?? initial());

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Storage full or blocked: carry on without saving.
    }
  }, [key, value]);

  return [value, setValue] as const;
}
