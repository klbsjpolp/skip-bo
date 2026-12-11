import { Check, Link, Share2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { buildInviteLink, canShareInvite, shareInviteLink, type ShareInviteResult } from '@/online/inviteLink';

interface InviteLinkButtonProps {
  /** `compact` is the icon-only control for the status strip. */
  compact?: boolean;
  roomCode: string;
}

const FEEDBACK_MS = 1500;

const FEEDBACK_LABELS: Partial<Record<ShareInviteResult, string>> = {
  copied: 'Lien copié',
  shared: 'Lien partagé',
  failed: 'Copie impossible',
};

/**
 * Shares the room's invite link (`?join=<code>`): the platform share sheet when
 * there is one (mobile), the clipboard otherwise. The link itself is exposed on
 * `data-invite-link` so tests can follow it without reading the clipboard.
 */
export function InviteLinkButton({ compact = false, roomCode }: InviteLinkButtonProps) {
  const [feedback, setFeedback] = useState<ShareInviteResult | null>(null);
  const timeoutRef = useRef<number | null>(null);
  const link = useMemo(() => buildInviteLink(roomCode), [roomCode]);
  const canShare = canShareInvite();
  const idleLabel = canShare ? 'Partager le lien' : 'Copier le lien';
  const feedbackLabel = feedback ? FEEDBACK_LABELS[feedback] : undefined;
  const label = feedbackLabel ?? idleLabel;

  useEffect(
    () => () => {
      if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    },
    [],
  );

  const handleClick = async () => {
    const result = await shareInviteLink(roomCode, link);
    setFeedback(result);
    if (timeoutRef.current !== null) window.clearTimeout(timeoutRef.current);
    timeoutRef.current = window.setTimeout(() => {
      timeoutRef.current = null;
      setFeedback(null);
    }, FEEDBACK_MS);
  };

  const Icon = feedback === 'copied' || feedback === 'shared' ? Check : canShare ? Share2 : Link;

  return (
    <Button
      type="button"
      size={compact ? 'icon-xs' : 'sm'}
      variant={compact ? 'ghost' : 'outline'}
      onClick={() => void handleClick()}
      aria-label={label}
      title={label}
      data-testid="invite-link-button"
      data-invite-link={link}
    >
      <Icon className="size-4" />
      {compact ? null : <span>{label}</span>}
    </Button>
  );
}
