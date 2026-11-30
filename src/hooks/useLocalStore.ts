import { useState, useEffect, useCallback } from 'react';

export const GANAKA_STORAGE_PREFIX = 'ganaka_v1_';

export function useLocalStore<T>(key: string, initialValue: T): [T, (value: T | ((prev: T) => T)) => void, () => void] {
  const fullKey = `${GANAKA_STORAGE_PREFIX}${key}`;

  const [storedValue, setStoredValue] = useState<T>(initialValue);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const item = window.localStorage.getItem(fullKey);
      if (item !== null) {
        const parsed = JSON.parse(item) as T;
        setStoredValue(parsed);
      }
    } catch {
      // Fallback safely to initialValue if storage is unavailable or corrupted
    } finally {
      setHydrated(true);
    }
  }, [fullKey]);

  const setValue = useCallback(
    (value: T | ((prev: T) => T)) => {
      setStoredValue((prev) => {
        const nextValue = value instanceof Function ? value(prev) : value;
        try {
          if (typeof window !== 'undefined') {
            window.localStorage.setItem(fullKey, JSON.stringify(nextValue));
          }
        } catch {
          // Ignore quota errors gracefully
        }
        return nextValue;
      });
    },
    [fullKey]
  );

  const resetValue = useCallback(() => {
    setStoredValue(initialValue);
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(fullKey);
      }
    } catch {
      // Ignore storage errors
    }
  }, [fullKey, initialValue]);

  useEffect(() => {
    if (!hydrated) return;
    const handleStorageReset = () => {
      setStoredValue(initialValue);
    };
    window.addEventListener('ganaka:data-cleared', handleStorageReset);
    return () => window.removeEventListener('ganaka:data-cleared', handleStorageReset);
  }, [hydrated, initialValue]);

  return [storedValue, setValue, resetValue];
}

export function exportAllGanakaData(): string {
  const payload: Record<string, unknown> = {
    schema: 'ganaka_v1_backup',
    exportedAt: new Date().toISOString(),
    entries: {} as Record<string, unknown>,
  };
  if (typeof window !== 'undefined') {
    const entries: Record<string, unknown> = {};
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(GANAKA_STORAGE_PREFIX)) {
        const raw = window.localStorage.getItem(k);
        if (raw !== null) {
          try {
            entries[k] = JSON.parse(raw);
          } catch {
            entries[k] = raw;
          }
        }
      }
    }
    payload.entries = entries;
  }
  return JSON.stringify(payload, null, 2);
}

export function importAllGanakaData(jsonString: string): { ok: boolean; count: number; error?: string } {
  try {
    const parsed = JSON.parse(jsonString);
    if (!parsed || parsed.schema !== 'ganaka_v1_backup' || typeof parsed.entries !== 'object') {
      return { ok: false, count: 0, error: 'Invalid Ganaka backup JSON format.' };
    }
    let count = 0;
    for (const [k, v] of Object.entries(parsed.entries as Record<string, unknown>)) {
      if (k.startsWith(GANAKA_STORAGE_PREFIX)) {
        window.localStorage.setItem(k, JSON.stringify(v));
        count++;
      }
    }
    return { ok: true, count };
  } catch (err) {
    return { ok: false, count: 0, error: err instanceof Error ? err.message : 'Failed to parse JSON.' };
  }
}

export function clearAllGanakaData(): number {
  if (typeof window === 'undefined') return 0;
  const keysToRemove: string[] = [];
  for (let i = 0; i < window.localStorage.length; i++) {
    const k = window.localStorage.key(i);
    if (k && k.startsWith(GANAKA_STORAGE_PREFIX)) {
      keysToRemove.push(k);
    }
  }
  keysToRemove.forEach((k) => window.localStorage.removeItem(k));
  window.dispatchEvent(new CustomEvent('ganaka:data-cleared'));
  return keysToRemove.length;
}
