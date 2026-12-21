/**
 * Which tab plays the stored online seat. Every tab resumes the stored seat
 * at boot, and the relay gives a seat to the last socket that authenticates
 * for it, closing the other one: two tabs (or the app opened twice) took the
 * seat from each other once a second, without end. The tab playing the seat
 * keeps a fresh claim in localStorage; another tab finds it at boot and
 * offers the resume banner instead, and a tab that sees its seat claimed by
 * another one stops reconnecting. The newest claim wins.
 */

const CLAIM_KEY_PREFIX = 'skipbo_online_session_claim:';
/** One key per seat: two tabs playing two different rooms must not overwrite each other's claim. */
const claimKey = (seatToken: string): string => `${CLAIM_KEY_PREFIX}${seatToken}`;

/** How often the playing tab renews its claim. */
export const CLAIM_HEARTBEAT_MS = 4_000;
/** A claim older than this is from a tab that is gone (or frozen in the background). */
export const CLAIM_STALE_MS = 12_000;

interface SessionClaim {
  at: number;
  seatToken: string;
  tabId: string;
}

const createTabId = (): string =>
  typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);

/** This page's own id: a new one on every load, even in a duplicated tab. */
const TAB_ID = createTabId();

const readClaim = (seatToken: string): SessionClaim | null => {
  try {
    const raw = window.localStorage.getItem(claimKey(seatToken));
    if (!raw) return null;
    const claim = JSON.parse(raw) as Partial<SessionClaim>;
    return typeof claim.at === 'number' && typeof claim.seatToken === 'string' && typeof claim.tabId === 'string'
      ? (claim as SessionClaim)
      : null;
  } catch {
    return null;
  }
};

/** Whether another, live tab is playing this seat. */
export const isClaimedElsewhere = (seatToken: string, now = Date.now()): boolean => {
  const claim = readClaim(seatToken);
  return claim !== null && claim.seatToken === seatToken && claim.tabId !== TAB_ID && now - claim.at < CLAIM_STALE_MS;
};

/** Mark this tab as the one playing the seat. */
export const claimSession = (seatToken: string, now = Date.now()): void => {
  try {
    window.localStorage.setItem(claimKey(seatToken), JSON.stringify({ at: now, seatToken, tabId: TAB_ID }));
  } catch {
    // Storage full or blocked: the relay still decides, only the guard is lost.
  }
};

/** Drop this tab's claim, if it still holds it. */
export const releaseClaim = (seatToken: string): void => {
  const claim = readClaim(seatToken);
  if (claim?.tabId !== TAB_ID || claim.seatToken !== seatToken) return;
  try {
    window.localStorage.removeItem(claimKey(seatToken));
  } catch {
    // Nothing to do: the claim goes stale on its own.
  }
};

/** The storage key of a seat's claim, for `storage` event listeners. */
export const sessionClaimKey = claimKey;
