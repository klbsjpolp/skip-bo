import { ROOM_CODE_LENGTH, isValidRoomCode, normalizeRoomCode } from '@klbsjpolp/realtime-core';

/**
 * Shareable invite links: `<origin><base path>?join=<ROOM CODE>`.
 *
 * Opening the app with `?join=` asks the player to confirm joining that room
 * (see `JoinInviteDialog`). The parameter name must stay distinct from the
 * test-only `?fixture=` / `?statsMode=` parameters read by `uiFixtures.ts`.
 */
export const JOIN_QUERY_PARAM = 'join';

export type JoinInvite = { status: 'valid'; roomCode: string } | { status: 'invalid'; rawCode: string };

/**
 * Builds the link a host shares. `basePath` is Vite's `BASE_URL` (`/` in dev,
 * `/skip-bo/` on GitHub Pages), resolved against the page origin so the link
 * always lands on the app root, whatever page the host is on.
 */
export const buildInviteLink = (
  roomCode: string,
  origin: string = window.location.origin,
  basePath: string = import.meta.env.BASE_URL,
): string => {
  const url = new URL(basePath, origin);
  url.searchParams.set(JOIN_QUERY_PARAM, normalizeRoomCode(roomCode));
  return url.toString();
};

/**
 * Reads the invite out of a query string (`window.location.search`). Returns
 * `null` without a `join` parameter, and an `invalid` invite for a code that
 * cannot be a room code so the player gets a clear message instead of silence.
 */
export const parseJoinInvite = (search: string): JoinInvite | null => {
  const rawCode = new URLSearchParams(search).get(JOIN_QUERY_PARAM);
  if (rawCode === null) {
    return null;
  }

  // `normalizeRoomCode` truncates to the code length; a link carrying a longer
  // code is malformed and must not silently join a different room.
  const roomCode = normalizeRoomCode(rawCode);
  const isExactLength = rawCode.trim().replace(/[\s-]+/g, '').length === ROOM_CODE_LENGTH;
  return isExactLength && isValidRoomCode(roomCode) ? { status: 'valid', roomCode } : { status: 'invalid', rawCode };
};

/**
 * The same URL without the `join` parameter (other parameters and the hash
 * are kept), or `null` when there is nothing to remove.
 */
export const removeJoinParam = (href: string): string | null => {
  const url = new URL(href);
  if (!url.searchParams.has(JOIN_QUERY_PARAM)) {
    return null;
  }

  url.searchParams.delete(JOIN_QUERY_PARAM);
  return `${url.pathname}${url.search}${url.hash}`;
};

/**
 * Drops `?join=` from the address bar without navigating, so a reload does not
 * offer to join the same room again.
 */
export const clearJoinParamFromLocation = (
  location: Pick<Location, 'href'> = window.location,
  history: Pick<History, 'replaceState' | 'state'> = window.history,
): void => {
  const nextUrl = removeJoinParam(location.href);
  if (nextUrl !== null) {
    history.replaceState(history.state, '', nextUrl);
  }
};

export type ShareInviteResult = 'shared' | 'copied' | 'cancelled' | 'failed';

export interface ShareInviteNavigator {
  clipboard?: Pick<Clipboard, 'writeText'>;
  share?: (data: ShareData) => Promise<void>;
}

/** Whether the platform share sheet (`navigator.share`) is available. */
export const canShareInvite = (nav: ShareInviteNavigator = navigator): boolean => typeof nav.share === 'function';

/**
 * Hands the invite link to the platform share sheet when there is one (mobile),
 * and copies it to the clipboard otherwise — or when sharing fails for any
 * reason other than the player dismissing the sheet.
 */
export const shareInviteLink = async (
  roomCode: string,
  link: string,
  nav: ShareInviteNavigator = navigator,
): Promise<ShareInviteResult> => {
  if (canShareInvite(nav)) {
    try {
      await nav.share?.({
        title: 'Skip-Bo',
        text: `Rejoins ma partie de Skip-Bo (code ${roomCode}) :`,
        url: link,
      });
      return 'shared';
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        return 'cancelled';
      }
      // Fall back to the clipboard (e.g. a share sheet refused by the platform).
    }
  }

  try {
    if (!nav.clipboard) {
      return 'failed';
    }
    await nav.clipboard.writeText(link);
    return 'copied';
  } catch {
    return 'failed';
  }
};

export interface InviteBootPlan<Session extends { roomCode: string }> {
  /** The invite still to confirm in `JoinInviteDialog`, if any. */
  invite: JoinInvite | null;
  /** The stored session to resume straight away: the link targets the room the player is already in. */
  resumeSession: Session | null;
  /** The stored session to offer through the resume banner. */
  pendingResumeSession: Session | null;
}

/**
 * The stored session to re-enter when the player asks to join `roomCode`, or
 * `null` when they hold no seat there. Joining a room this device already sits
 * in would reserve it a second seat: the first one stays reserved but never
 * connects again (a ghost seat), the lobby hides it and the room fills up.
 */
export const resumableSessionFor = <Session extends { roomCode: string }>(
  roomCode: string,
  storedSession: Session | null,
): Session | null =>
  storedSession && normalizeRoomCode(storedSession.roomCode) === normalizeRoomCode(roomCode) ? storedSession : null;

/**
 * What to do with the stored session and an invite link at boot.
 *
 * Without a link, the stored session is resumed straight away: a player who
 * comes back to the app (an iOS tab reload, a chunk-load recovery, an update
 * applied mid-game) never chose to leave the room, and « Nouvelle partie »
 * stays one tap away. A link to the stored session's room resumes it too —
 * joining would reserve a second seat. Any other link is confirmed in the
 * invite dialog, next to the resume banner for the stored session. A seat
 * another tab is playing is only offered (see `state/sessionClaim.ts`).
 */
export const planInviteBoot = <Session extends { roomCode: string }>(
  invite: JoinInvite | null,
  storedSession: Session | null,
  claimedElsewhere = false,
): InviteBootPlan<Session> => {
  // Another tab is playing the seat: resuming here would take it from that
  // tab, which takes it back. Offer it instead.
  if (claimedElsewhere) {
    return { invite, resumeSession: null, pendingResumeSession: storedSession };
  }
  if (invite === null || (invite.status === 'valid' && resumableSessionFor(invite.roomCode, storedSession))) {
    return { invite: null, resumeSession: storedSession, pendingResumeSession: null };
  }

  return { invite, resumeSession: null, pendingResumeSession: storedSession };
};

/**
 * Whether entering `next` abandons the seat held in `current`, which must
 * then be given back to the relay. Not when it is the same seat (resumed by
 * its code), nor for « Revanche », which leaves a finished room.
 */
export const shouldReleaseSeat = (
  current: { roomCode: string; seatToken: string } | null,
  next: { roomCode: string; seatToken: string },
  viaRematch: boolean,
): boolean =>
  current !== null && !viaRematch && (current.roomCode !== next.roomCode || current.seatToken !== next.seatToken);
