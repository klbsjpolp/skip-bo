import { Check, CircleCheck, Copy, Flag, LoaderCircle, WifiOff } from 'lucide-react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { InviteLinkButton } from '@/components/InviteLinkButton';
import { cn } from '@/lib/utils';

interface OnlineStatusStripProps {
  canStartGame?: boolean;
  connectedSeats: number[];
  connectionStatus: 'connected' | 'connecting' | 'disconnected';
  /** Another seat lost its connection; who and for how long shows beside their name on the board. */
  hasDisconnectedSeats?: boolean;
  isHost?: boolean;
  onStartGame?: () => void;
  roomCode: string;
  roomStatus: 'ACTIVE' | 'FINISHED' | 'WAITING';
  seatCapacity?: number;
}

const getStatusLabel = (
  connectionStatus: OnlineStatusStripProps['connectionStatus'],
  roomStatus: OnlineStatusStripProps['roomStatus'],
  connectedSeats: number[],
  seatCapacity: number,
): string => {
  if (roomStatus === 'FINISHED') {
    return 'Partie terminée';
  }

  if (connectionStatus !== 'connected') {
    return roomStatus === 'ACTIVE' ? 'Connexion perdue, reconnexion en cours' : 'Connexion en cours';
  }

  if (roomStatus === 'ACTIVE') {
    return 'Partie en cours';
  }

  if (connectedSeats.length < seatCapacity) {
    return `En attente de joueurs (${connectedSeats.length}/${seatCapacity})`;
  }

  return `Tous les joueurs sont connectés (${connectedSeats.length}/${seatCapacity})`;
};

export function OnlineStatusStrip({
  canStartGame = false,
  connectedSeats,
  connectionStatus,
  hasDisconnectedSeats = false,
  isHost = false,
  onStartGame,
  roomCode,
  roomStatus,
  seatCapacity = 2,
}: OnlineStatusStripProps) {
  const [copied, setCopied] = useState(false);
  const connectedSeatCount = connectedSeats.length;
  const statusLabel = getStatusLabel(connectionStatus, roomStatus, connectedSeats, seatCapacity);
  // Our own connection dropped mid-game. Shown apart from the other seats'
  // disconnections: a player on a dead socket used to see the green check and
  // believe their moves were going out.
  const isReconnecting = roomStatus === 'ACTIVE' && connectionStatus !== 'connected';
  const showDisconnectedSeats = roomStatus !== 'FINISHED' && hasDisconnectedSeats;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch (error) {
      console.warn('Failed to copy room code:', error);
    }
  };

  return (
    <div
      className={cn('flex flex-row gap-3 items-center', roomStatus === 'WAITING' && 'border-dashed')}
      data-testid="online-status-strip"
    >
      <span className="text-primary-foreground" title={statusLabel} aria-label={statusLabel}>
        {roomStatus === 'FINISHED' ? (
          <Flag className="text-muted-foreground" />
        ) : isReconnecting ? (
          <WifiOff className="text-destructive animate-pulse" data-testid="online-self-reconnecting" />
        ) : showDisconnectedSeats ? (
          <WifiOff className="text-destructive" data-testid="online-disconnected-seats" />
        ) : roomStatus === 'WAITING' ? (
          <LoaderCircle className="animate-spin text-primary" />
        ) : roomStatus === 'ACTIVE' ? (
          <CircleCheck className="text-success" />
        ) : null}
      </span>
      {roomStatus === 'WAITING' && (
        <>
          <div
            className="flex flex-row rounded-xl border gap-1 py-0.5 px-2 bg-secondary text-secondary-foreground items-center"
            data-testid="online-room-controls"
          >
            <p className="text-sm font-medium tabular-nums" data-testid="online-seat-count">
              {connectedSeatCount}/{seatCapacity} joueurs
            </p>
            <div className="mx-1 h-4 w-px bg-border/70" aria-hidden="true" />
            <p className="text-sm font-medium font-mono tracking-[0.2em]">{roomCode}</p>
            <Button
              type="button"
              size="icon-xs"
              variant="ghost"
              onClick={() => void handleCopy()}
              aria-label="Copier le code"
              title="Copier le code"
            >
              {copied ? (
                <Check data-icon="inline-start" />
              ) : connectionStatus === 'connecting' ? null : (
                <Copy data-icon="inline-start" />
              )}
            </Button>
            <InviteLinkButton compact roomCode={roomCode} />
            {isHost ? (
              <>
                <div className="mx-1 h-4 w-px bg-border/70" aria-hidden="true" />
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  className="font-medium"
                  onClick={onStartGame}
                  disabled={!canStartGame}
                >
                  Démarrer
                </Button>
              </>
            ) : null}
          </div>
        </>
      )}
      {isReconnecting && (
        <span className="text-sm font-medium text-destructive max-sm:sr-only" data-testid="online-reconnecting-label">
          Reconnexion…
        </span>
      )}
    </div>
  );
}
