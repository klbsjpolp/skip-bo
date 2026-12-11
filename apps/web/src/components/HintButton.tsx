import { Lightbulb } from 'lucide-react';

import { Button } from '@/components/ui/button';
import type { MoveHintControls } from '@/hooks/useMoveHint';

export type HintButtonProps = Pick<MoveHintControls, 'activeHint' | 'canRequestHint' | 'hintCount' | 'requestHint'>;

const describeHintCount = (count: number): string =>
  count > 1 ? `${count} indices utilisés` : `${count} indice utilisé`;

/**
 * « Indice »: asks the AI which card to play and where. Local games only — it
 * selects the suggested card and lights its destination, and the player still
 * makes the move. Lives in the toolbar, next to « Nouvelle partie », where it
 * stays in reach on a phone without covering the board.
 */
export function HintButton({ activeHint, canRequestHint, hintCount, requestHint }: HintButtonProps) {
  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        className="gap-1.5 px-2.5 sm:px-3"
        disabled={!canRequestHint}
        onClick={requestHint}
        aria-pressed={activeHint !== null}
        aria-keyshortcuts="h"
        title="Indice : suggère une carte et sa destination (touche H)"
        data-testid="hint-button"
      >
        <Lightbulb aria-hidden="true" className="size-4" />
        {/* Icon-only on a phone: the toolbar shares one row with « Nouvelle partie »
          and the theme switcher. */}
        <span className="sr-only sm:not-sr-only">Indice</span>
        {hintCount > 0 ? (
          <>
            <span
              aria-hidden="true"
              className="rounded-full bg-background/60 px-1.5 text-xs tabular-nums"
              data-testid="hint-count"
            >
              {hintCount}
            </span>
            <span className="sr-only">{` (${describeHintCount(hintCount)})`}</span>
          </>
        ) : null}
      </Button>
      {/* The lit destination is only visual: say the hint out loud. Always
        mounted (and out of the layout), so a screen reader announces each new
        hint; the same hint asked twice is not repeated. */}
      <span className="sr-only" role="status" data-testid="hint-announcement">
        {activeHint?.description ?? ''}
      </span>
    </>
  );
}
