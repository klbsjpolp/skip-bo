import { useSyncExternalStore } from 'react';

/**
 * How big the opponents are drawn at a table of 3 or 4: `small` fits the whole
 * table on one screen, `large` gives them full areas like the local player's.
 *
 * Until the player picks one, it is `large` wherever the whole table then still
 * fits the screen. A pick is a preference of this device, kept per number of
 * players, for local and online games alike; it changes at once, in the middle
 * of a game too. A heads-up table has no choice: its opponent is always large.
 */
export type OpponentSize = 'small' | 'large';

export const getOpponentSizeStorageKey = (playerCount: number): string => `skipbo_opponent_size_${playerCount}`;

/** The single pick of the first release, for every table; still honoured until a new one is made. */
export const LEGACY_OPPONENT_SIZE_STORAGE_KEY = 'skipbo_opponent_size';

/**
 * The screens a table with large opponents fits without scrolling, in the
 * tallest theme, with some room to spare: browsers draw the same board several
 * pixels taller or shorter. Cards grow at 1024px, hence the taller second case; below
 * 680px each area takes two rows and no phone is tall enough. Checked by
 * `tests/ui/multi-seat.spec.ts`; measure again when the board's height changes.
 * It asks about the screen, not the board, so a growing pile never resizes it.
 */
const LARGE_FITS_QUERIES: Record<number, string> = {
  3: '(min-width: 680px) and (max-width: 1023.98px) and (min-height: 640px), (min-width: 1024px) and (min-height: 900px)',
  4: '(min-width: 680px) and (max-width: 1023.98px) and (min-height: 750px), (min-width: 1024px) and (min-height: 1070px)',
};

const listeners = new Set<() => void>();

// Kept for a browser that blocks storage: the choice then lasts for the visit.
const unsavedSizes = new Map<number, OpponentSize>();

const getFitsQuery = (playerCount: number): MediaQueryList | null => {
  const query = LARGE_FITS_QUERIES[playerCount];
  return query && typeof globalThis.matchMedia === 'function' ? globalThis.matchMedia(query) : null;
};

const getPickedSize = (playerCount: number): OpponentSize | null => {
  const unsaved = unsavedSizes.get(playerCount);
  if (unsaved) return unsaved;
  try {
    const saved =
      globalThis.localStorage.getItem(getOpponentSizeStorageKey(playerCount)) ??
      globalThis.localStorage.getItem(LEGACY_OPPONENT_SIZE_STORAGE_KEY);
    return saved === 'small' || saved === 'large' ? saved : null;
  } catch {
    return null;
  }
};

export function getOpponentSize(playerCount: number): OpponentSize {
  return getPickedSize(playerCount) ?? (getFitsQuery(playerCount)?.matches ? 'large' : 'small');
}

export function setOpponentSize(playerCount: number, size: OpponentSize): void {
  try {
    globalThis.localStorage.setItem(getOpponentSizeStorageKey(playerCount), size);
    unsavedSizes.delete(playerCount);
  } catch {
    unsavedSizes.set(playerCount, size);
  }
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void): (() => void) => {
  // Turning a tablet or resizing the window can change what fits.
  const queries = Object.keys(LARGE_FITS_QUERIES).map((playerCount) => getFitsQuery(Number(playerCount)));
  listeners.add(listener);
  queries.forEach((query) => query?.addEventListener('change', listener));
  return () => {
    listeners.delete(listener);
    queries.forEach((query) => query?.removeEventListener('change', listener));
  };
};

export const useOpponentSize = (playerCount: number): OpponentSize =>
  useSyncExternalStore(subscribe, () => getOpponentSize(playerCount));
