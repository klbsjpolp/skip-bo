import { describe, expect, it, vi } from 'vitest';

import {
  shouldReleaseSeat,
  buildInviteLink,
  canShareInvite,
  clearJoinParamFromLocation,
  parseJoinInvite,
  planInviteBoot,
  removeJoinParam,
  resumableSessionFor,
  shareInviteLink,
} from '@/online/inviteLink';

describe('buildInviteLink', () => {
  it('points at the app root under the deployed base path', () => {
    expect(buildInviteLink('kmp', 'https://example.github.io', '/skip-bo/')).toBe(
      'https://example.github.io/skip-bo/?join=KMP',
    );
  });

  it('works at the origin root in development', () => {
    expect(buildInviteLink('KMP', 'http://localhost:5173', '/')).toBe('http://localhost:5173/?join=KMP');
  });

  it('defaults to the current origin and Vite base path', () => {
    expect(buildInviteLink('KMP')).toBe(`${window.location.origin}${import.meta.env.BASE_URL}?join=KMP`);
  });
});

describe('parseJoinInvite', () => {
  it('returns null without a join parameter', () => {
    expect(parseJoinInvite('')).toBeNull();
    expect(parseJoinInvite('?fixture=human-turn')).toBeNull();
  });

  it('normalizes a valid code', () => {
    expect(parseJoinInvite('?join=kmp')).toEqual({ status: 'valid', roomCode: 'KMP' });
    expect(parseJoinInvite('?theme=x&join=%20KMP%20')).toEqual({ status: 'valid', roomCode: 'KMP' });
  });

  it('flags a code that cannot be a room code', () => {
    expect(parseJoinInvite('?join=LOL')).toEqual({ status: 'invalid', rawCode: 'LOL' });
    expect(parseJoinInvite('?join=')).toEqual({ status: 'invalid', rawCode: '' });
    expect(parseJoinInvite('?join=ABCDE')).toEqual({ status: 'invalid', rawCode: 'ABCDE' });
  });
});

describe('removeJoinParam', () => {
  it('drops only the join parameter and keeps the rest', () => {
    expect(removeJoinParam('https://x.test/skip-bo/?a=1&join=KMP#top')).toBe('/skip-bo/?a=1#top');
    expect(removeJoinParam('https://x.test/skip-bo/?join=KMP')).toBe('/skip-bo/');
  });

  it('returns null when there is nothing to remove', () => {
    expect(removeJoinParam('https://x.test/skip-bo/?a=1')).toBeNull();
  });
});

describe('clearJoinParamFromLocation', () => {
  it('rewrites the address bar without navigating', () => {
    const history = { state: { key: 1 }, replaceState: vi.fn() };
    clearJoinParamFromLocation({ href: 'https://x.test/?join=KMP' }, history);
    expect(history.replaceState).toHaveBeenCalledWith({ key: 1 }, '', '/');
  });

  it('leaves the history alone when the URL has no invite', () => {
    const history = { state: null, replaceState: vi.fn() };
    clearJoinParamFromLocation({ href: 'https://x.test/' }, history);
    expect(history.replaceState).not.toHaveBeenCalled();
  });

  it('defaults to the real window location', () => {
    window.history.replaceState(null, '', '/?join=KMP&keep=1');
    clearJoinParamFromLocation();
    expect(window.location.search).toBe('?keep=1');
    window.history.replaceState(null, '', '/');
  });
});

describe('shareInviteLink', () => {
  const link = 'https://x.test/?join=KMP';

  it('uses the share sheet when available', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const writeText = vi.fn();
    expect(canShareInvite({ share })).toBe(true);
    await expect(shareInviteLink('KMP', link, { share, clipboard: { writeText } })).resolves.toBe('shared');
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ url: link }));
    expect(writeText).not.toHaveBeenCalled();
  });

  it('reports a dismissed share sheet without copying', async () => {
    const abort = Object.assign(new Error('dismissed'), { name: 'AbortError' });
    const share = vi.fn().mockRejectedValue(abort);
    const writeText = vi.fn();
    await expect(shareInviteLink('KMP', link, { share, clipboard: { writeText } })).resolves.toBe('cancelled');
    expect(writeText).not.toHaveBeenCalled();
  });

  it('falls back to the clipboard when sharing fails', async () => {
    const share = vi.fn().mockRejectedValue(new Error('NotAllowedError'));
    const writeText = vi.fn().mockResolvedValue(undefined);
    await expect(shareInviteLink('KMP', link, { share, clipboard: { writeText } })).resolves.toBe('copied');
    expect(writeText).toHaveBeenCalledWith(link);
  });

  it('copies the link when there is no share sheet', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    expect(canShareInvite({ clipboard: { writeText } })).toBe(false);
    await expect(shareInviteLink('KMP', link, { clipboard: { writeText } })).resolves.toBe('copied');
  });

  it('reports a failure when neither sharing nor copying works', async () => {
    await expect(shareInviteLink('KMP', link, {})).resolves.toBe('failed');
    const writeText = vi.fn().mockRejectedValue(new Error('denied'));
    await expect(shareInviteLink('KMP', link, { clipboard: { writeText } })).resolves.toBe('failed');
  });
});

describe('resumableSessionFor', () => {
  const stored = { roomCode: 'KMP', seatIndex: 1 };

  it('returns the stored session for its own room, whatever the spelling', () => {
    expect(resumableSessionFor('kmp', stored)).toBe(stored);
    expect(resumableSessionFor(' K-M-P ', stored)).toBe(stored);
  });

  it('returns null for another room or without a stored session', () => {
    expect(resumableSessionFor('ABC', stored)).toBeNull();
    expect(resumableSessionFor('KMP', null)).toBeNull();
  });
});

describe('planInviteBoot', () => {
  const stored = { roomCode: 'KMP', seatIndex: 1 };

  it('resumes the stored session straight away without an invite', () => {
    expect(planInviteBoot(null, stored)).toEqual({ invite: null, resumeSession: stored, pendingResumeSession: null });
    expect(planInviteBoot(null, null)).toEqual({ invite: null, resumeSession: null, pendingResumeSession: null });
  });

  it('only offers a seat another tab is playing, even through its own link', () => {
    expect(planInviteBoot(null, stored, true)).toEqual({
      invite: null,
      resumeSession: null,
      pendingResumeSession: stored,
    });
    const invite = { status: 'valid' as const, roomCode: 'KMP' };
    expect(planInviteBoot(invite, stored, true)).toEqual({ invite, resumeSession: null, pendingResumeSession: stored });
  });

  it('resumes the stored session when the link targets its room', () => {
    expect(planInviteBoot({ status: 'valid', roomCode: 'KMP' }, stored)).toEqual({
      invite: null,
      resumeSession: stored,
      pendingResumeSession: null,
    });
  });

  it('asks to confirm a link to another room and keeps the banner', () => {
    const invite = { status: 'valid', roomCode: 'ABC' } as const;
    expect(planInviteBoot(invite, stored)).toEqual({ invite, resumeSession: null, pendingResumeSession: stored });
  });

  it('reports an invalid link even with a stored session', () => {
    const invite = { status: 'invalid', rawCode: 'KM' } as const;
    expect(planInviteBoot(invite, stored)).toEqual({ invite, resumeSession: null, pendingResumeSession: stored });
  });
});

describe('shouldReleaseSeat', () => {
  const seat = { roomCode: 'ABC', seatToken: 't1' };

  it('releases the seat when moving to another room or seat', () => {
    expect(shouldReleaseSeat(seat, { roomCode: 'XYZ', seatToken: 't2' }, false)).toBe(true);
    expect(shouldReleaseSeat(seat, { roomCode: 'ABC', seatToken: 't2' }, false)).toBe(true);
  });

  it('keeps it when there is none, when it is the same seat, or for a rematch', () => {
    expect(shouldReleaseSeat(null, seat, false)).toBe(false);
    expect(shouldReleaseSeat(seat, { ...seat }, false)).toBe(false);
    expect(shouldReleaseSeat(seat, { roomCode: 'XYZ', seatToken: 't2' }, true)).toBe(false);
  });
});
