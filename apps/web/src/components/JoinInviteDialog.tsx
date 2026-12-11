import { LoaderCircle, Plug } from 'lucide-react';
import { useState } from 'react';

import { Alert, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import type { JoinInvite } from '@/online/inviteLink';

interface JoinInviteDialogProps {
  invite: JoinInvite | null;
  /** Closes the dialog without joining (Annuler / Fermer / Escape). */
  onDismiss: () => void;
  /** Joins the room; rejects with the server's reason (unknown room, already started, full…). */
  onJoin: (roomCode: string) => Promise<void>;
}

/**
 * Shown when the app is opened from an invite link (`?join=<code>`): one tap
 * confirms joining the room. The join goes through the same handler as the New
 * Game dialog, so the PWA update gates and session persistence apply unchanged.
 */
export function JoinInviteDialog({ invite, onDismiss, onJoin }: JoinInviteDialogProps) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isJoining, setIsJoining] = useState(false);

  const handleJoin = async (roomCode: string) => {
    setErrorMessage(null);
    setIsJoining(true);
    try {
      await onJoin(roomCode);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Impossible de rejoindre la partie.');
    } finally {
      setIsJoining(false);
    }
  };

  const handleOpenChange = (open: boolean) => {
    if (!open && !isJoining) {
      setErrorMessage(null);
      onDismiss();
    }
  };

  return (
    <Dialog open={invite !== null} onOpenChange={handleOpenChange}>
      <DialogContent
        className="w-[min(24rem,calc(100vw-1rem))] gap-4 p-4 sm:p-6"
        data-testid="join-invite-dialog"
        aria-description="join-invite"
      >
        <DialogHeader>
          <DialogTitle>Rejoindre une partie</DialogTitle>
          {invite?.status === 'valid' ? (
            <DialogDescription>
              Vous êtes invité à rejoindre la partie{' '}
              <span className="font-mono font-bold tracking-[0.2em]" data-testid="join-invite-room-code">
                {invite.roomCode}
              </span>
              .
            </DialogDescription>
          ) : (
            <DialogDescription>
              Ce lien d’invitation n’est pas valide. Demandez un nouveau lien à l’hôte.
            </DialogDescription>
          )}
        </DialogHeader>

        {errorMessage ? (
          <Alert variant="destructive" className="bg-destructive/10 p-2" data-testid="join-invite-error">
            <AlertTitle>{errorMessage}</AlertTitle>
          </Alert>
        ) : null}

        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            onClick={() => handleOpenChange(false)}
            disabled={isJoining}
            data-testid="join-invite-dismiss"
          >
            {invite?.status === 'valid' ? 'Annuler' : 'Fermer'}
          </Button>
          {invite?.status === 'valid' ? (
            <Button
              type="button"
              className="flex-1"
              onClick={() => void handleJoin(invite.roomCode)}
              disabled={isJoining}
              data-testid="join-invite-confirm"
            >
              {isJoining ? (
                <LoaderCircle data-icon="inline-start" className="animate-spin" />
              ) : (
                <Plug data-icon="inline-start" />
              )}
              Rejoindre
            </Button>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
