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
export function useStored<T>(key: string, initial: () => T, upgrade: (saved: T) => T = (saved) => saved) {
  const [value, setValue] = useState<T>(() => {
    const saved = readStored<T>(key);
    return saved === null ? initial() : upgrade(saved);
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
