import { useEffect, useState } from 'react';

/** State that survives a reload. */
export function useStored<T>(key: string, initial: () => T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved = localStorage.getItem(key);
      if (saved) return JSON.parse(saved) as T;
    } catch {
      // Unreadable or blocked storage: start afresh.
    }
    return initial();
  });

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Storage full or blocked: carry on without saving.
    }
  }, [key, value]);

  return [value, setValue] as const;
}
