import { WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';

import { describeSeatDisconnect } from '@/game/seatDisconnect';
import { cn } from '@/lib/utils';

interface SeatDisconnectBadgeProps {
  disconnectedAt: string;
  className?: string;
}

/**
 * Shown beside a player's name while their seat is disconnected: an icon and
 * the time left before the relay drops the seat. It lives with the name rather
 * than in the toolbar, where one pill per seat overflowed a phone's width.
 */
export function SeatDisconnectBadge({ disconnectedAt, className }: SeatDisconnectBadgeProps) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  const { expired, remaining } = describeSeatDisconnect(disconnectedAt, now);
  const label = expired ? 'A quitté la partie' : `Déconnecté, quitte la partie dans ${remaining}`;

  return (
    <span
      className={cn('seat-disconnect-badge', className)}
      data-testid="seat-disconnect-badge"
      data-expired={expired ? 'true' : 'false'}
      role="img"
      aria-label={label}
      title={label}
    >
      <WifiOff aria-hidden="true" />
      <span aria-hidden="true">{expired ? '—' : remaining}</span>
    </span>
  );
}
