import { describe, expect, it } from 'vitest';

import { createRematchEvent, parseRematchEvent } from '../src/rematch.js';

describe('rematch event', () => {
  it('round-trips the announced room code', () => {
    expect(parseRematchEvent(createRematchEvent('KMP'))).toEqual({ roomCode: 'KMP' });
  });

  it('normalizes the room code on both ends', () => {
    expect(createRematchEvent(' kmp ')).toEqual({ rematch: { roomCode: 'KMP' } });
    expect(parseRematchEvent({ rematch: { roomCode: 'kmp' } })).toEqual({ roomCode: 'KMP' });
  });

  it('refuses to build an invitation for an invalid code', () => {
    expect(() => createRematchEvent('IO')).toThrow(/Invalid rematch room code/);
  });

  it('ignores the other Skip-Bo events', () => {
    expect(parseRematchEvent({ resync: true })).toBeNull();
    expect(parseRematchEvent({ gameStats: { id: 'x' } })).toBeNull();
    expect(parseRematchEvent({ move: { type: 'DEBUG_WIN' } })).toBeNull();
    expect(parseRematchEvent(null)).toBeNull();
    expect(parseRematchEvent('rematch')).toBeNull();
  });

  it('rejects a malformed invitation', () => {
    expect(parseRematchEvent({ rematch: { roomCode: 'LOL' } })).toBeNull();
    expect(parseRematchEvent({ rematch: { roomCode: 42 } })).toBeNull();
    expect(parseRematchEvent({ rematch: {} })).toBeNull();
  });
});
