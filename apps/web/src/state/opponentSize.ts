import { useSyncExternalStore } from 'react';

/**
 * How big the opponents are drawn at a table of 3 or 4: `small` fits the whole
 * table on one screen, `large` draws their cards as big as the local player's.
 * A preference of this device, for local and online games alike; it changes at
 * once, in the middle of a game too.
 */
export type OpponentSize = 'small' | 'large';

export const OPPONENT_SIZE_STORAGE_KEY = 'skipbo_opponent_size';

const listeners = new Set<() => void>();

// Kept for a browser that blocks storage: the choice then lasts for the visit.
let unsavedSize: OpponentSize | null = null;

export function getOpponentSize(): OpponentSize {
  if (unsavedSize) return unsavedSize;
  try {
    return globalThis.localStorage.getItem(OPPONENT_SIZE_STORAGE_KEY) === 'large' ? 'large' : 'small';
  } catch {
    return 'small';
  }
}

export function setOpponentSize(size: OpponentSize): void {
  try {
    globalThis.localStorage.setItem(OPPONENT_SIZE_STORAGE_KEY, size);
    unsavedSize = null;
  } catch {
    unsavedSize = size;
  }
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useOpponentSize = (): OpponentSize => useSyncExternalStore(subscribe, getOpponentSize);
