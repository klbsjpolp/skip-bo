import { afterEach, describe, expect, it } from 'vitest';

import {
  CLAIM_STALE_MS,
  claimSession,
  isClaimedElsewhere,
  releaseClaim,
  SESSION_CLAIM_KEY,
} from '@/state/sessionClaim';

const otherTabClaims = (seatToken: string, at = Date.now()) =>
  window.localStorage.setItem(SESSION_CLAIM_KEY, JSON.stringify({ at, seatToken, tabId: 'other-tab' }));

afterEach(() => {
  window.localStorage.clear();
});

describe('sessionClaim', () => {
  it('is not claimed elsewhere when nobody or this tab holds the seat', () => {
    expect(isClaimedElsewhere('seat')).toBe(false);
    claimSession('seat');
    expect(isClaimedElsewhere('seat')).toBe(false);
  });

  it('sees a fresh claim by another tab on the same seat', () => {
    const now = Date.now();
    otherTabClaims('seat', now);
    expect(isClaimedElsewhere('seat', now + 1000)).toBe(true);
    expect(isClaimedElsewhere('another-seat', now + 1000)).toBe(false);
  });

  it('ignores a stale claim, and one it cannot read', () => {
    const now = Date.now();
    otherTabClaims('seat', now);
    expect(isClaimedElsewhere('seat', now + CLAIM_STALE_MS)).toBe(false);
    window.localStorage.setItem(SESSION_CLAIM_KEY, '{not json');
    expect(isClaimedElsewhere('seat')).toBe(false);
    window.localStorage.setItem(SESSION_CLAIM_KEY, JSON.stringify({ seatToken: 'seat' }));
    expect(isClaimedElsewhere('seat')).toBe(false);
  });

  it('releases only its own claim on that seat', () => {
    otherTabClaims('seat');
    releaseClaim('seat');
    expect(isClaimedElsewhere('seat')).toBe(true);

    claimSession('seat');
    releaseClaim('other');
    expect(window.localStorage.getItem(SESSION_CLAIM_KEY)).not.toBeNull();
    releaseClaim('seat');
    expect(window.localStorage.getItem(SESSION_CLAIM_KEY)).toBeNull();
  });
});
