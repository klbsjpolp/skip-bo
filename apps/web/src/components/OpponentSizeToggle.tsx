import { Maximize2, Minimize2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { setOpponentSize, useOpponentSize } from '@/state/opponentSize';

/**
 * Switches the opponents of a table of 3 or 4 between small and large. It sits
 * under the board, not in the toolbar, which has no room left on a phone.
 */
export function OpponentSizeToggle({ playerCount }: { playerCount: number }) {
  const isLarge = useOpponentSize(playerCount) === 'large';
  const Icon = isLarge ? Minimize2 : Maximize2;

  return (
    <Button
      variant="secondary"
      size="xs"
      className="gap-1.5"
      onClick={() => setOpponentSize(playerCount, isLarge ? 'small' : 'large')}
      data-testid="opponent-size-toggle"
    >
      <Icon aria-hidden="true" className="size-3.5" />
      {isLarge ? 'Réduire les adversaires' : 'Agrandir les adversaires'}
    </Button>
  );
}
