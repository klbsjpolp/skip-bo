import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { DebugStrip } from '@/components/DebugStrip';

describe('DebugStrip', () => {
  it('drains the deck from its button', () => {
    const debugDrainDeck = vi.fn();
    render(
      <DebugStrip
        debugFillBuildPile={vi.fn()}
        debugFillHandSkipBo={vi.fn()}
        debugClearStockPile={vi.fn()}
        debugClearAiStockPile={vi.fn()}
        debugDrainDeck={debugDrainDeck}
        debugWin={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByTestId('debug-drain-deck-button'));

    expect(debugDrainDeck).toHaveBeenCalledTimes(1);
  });
});
