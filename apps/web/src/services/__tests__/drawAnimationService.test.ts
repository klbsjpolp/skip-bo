import { beforeEach, describe, expect, it, vi } from 'vitest';

import { calculateMultipleDrawAnimationDuration, triggerMultipleDrawAnimations } from '@/services/drawAnimationService';

const createRect = (left: number, top: number, width: number, height: number): DOMRect =>
  ({
    bottom: top + height,
    height,
    left,
    right: left + width,
    toJSON: () => ({}),
    top,
    width,
    x: left,
    y: top,
  }) as DOMRect;

const setElementRect = (element: Element, rect: DOMRect): void => {
  Object.defineProperty(element, 'getBoundingClientRect', { configurable: true, value: () => rect });
};

const mountBoard = (): void => {
  const playerArea = document.createElement('div');
  playerArea.className = 'player-area';
  playerArea.setAttribute('data-player-index', '0');

  const handArea = document.createElement('div');
  handArea.className = 'hand-area';
  setElementRect(handArea, createRect(120, 420, 360, 120));
  handArea.style.setProperty('--card-width', '80px');
  handArea.style.setProperty('--card-height', '120px');
  for (const index of [0, 1]) {
    const holder = document.createElement('div');
    holder.setAttribute('data-card-index', String(index));
    setElementRect(holder, createRect(120 + index * 90, 420, 80, 120));
    handArea.appendChild(holder);
  }
  playerArea.appendChild(handArea);

  const centerArea = document.createElement('div');
  centerArea.className = 'center-area';
  setElementRect(centerArea, createRect(300, 100, 400, 220));
  const deck = document.createElement('div');
  deck.setAttribute('data-deck', '');
  setElementRect(deck, createRect(320, 120, 80, 120));
  centerArea.appendChild(deck);

  document.body.append(playerArea, centerArea);
};

describe('drawAnimationService', () => {
  const startAnimation = vi.fn((animation: { initialDelay: number }) => {
    void animation;
    return 'animation-id';
  });

  beforeEach(() => {
    document.body.innerHTML = '';
    startAnimation.mockClear();
  });

  it('fires one staggered deck→hand animation per drawn card', async () => {
    mountBoard();
    const cards = [
      { value: 4, isSkipBo: false },
      { value: 5, isSkipBo: false },
    ];

    const total = await triggerMultipleDrawAnimations({ startAnimation }, 0, cards, [0, 1], 500, 0);

    expect(startAnimation).toHaveBeenCalledTimes(2);
    expect(startAnimation.mock.calls.map(([animation]) => animation.initialDelay)).toEqual([0, 500]);
    expect(total).toBeGreaterThan(0);
    expect(total).toBe(calculateMultipleDrawAnimationDuration(0, [0, 1], 500, 0));
  });

  it('lands a draw at the zoom of a compact seat, and without a scale elsewhere', async () => {
    mountBoard();
    const card = { value: 4, isSkipBo: false };

    await triggerMultipleDrawAnimations({ startAnimation }, 0, [card], [0], 500, 0);
    expect(startAnimation.mock.calls[0][0]).not.toHaveProperty('endScale');

    const handArea = document.querySelector<HTMLElement>('.hand-area')!;
    handArea.style.setProperty('--seat-card-zoom', '0.5');
    await triggerMultipleDrawAnimations({ startAnimation }, 0, [card], [1], 500, 0);
    expect(startAnimation.mock.calls[1][0]).toMatchObject({ endScale: 0.5 });
    // Slot 1 of a zoomed hand: the slot geometry (80px cards, 10px overlap)
    // is halved from the hand's measured left edge.
    expect(startAnimation.mock.calls[1][0]).toMatchObject({
      endPosition: { x: 120 + 0.5 * (1 * 70 + 40), y: 420 + 0.5 * (-3 + 60) },
    });
  });

  it('returns 0 without firing when the board is not mounted', async () => {
    const total = await triggerMultipleDrawAnimations({ startAnimation }, 0, [{ value: 4, isSkipBo: false }], [0]);

    expect(total).toBe(0);
    expect(startAnimation).not.toHaveBeenCalled();
  });

  it('plays the Remélange between the draws the old Pioche covers and the rest', async () => {
    mountBoard();
    const retreat = document.createElement('div');
    retreat.setAttribute('data-retreat-pile', '');
    setElementRect(retreat, createRect(600, 120, 80, 120));
    document.querySelector('.center-area')?.appendChild(retreat);
    const cards = [
      { value: 4, isSkipBo: false },
      { value: 5, isSkipBo: false },
    ];
    const reshuffle = { drawIndex: 1, cards: [{ value: 9, isSkipBo: false }] };

    const total = await triggerMultipleDrawAnimations({ startAnimation }, 0, cards, [0, 1], 500, 0, reshuffle);

    const calls = startAnimation.mock.calls.map(([animation]) => animation as unknown as Record<string, unknown>);
    expect(calls.map((animation) => animation.animationType)).toEqual(['reshuffle', 'shuffle', 'draw', 'draw']);
    const [flight, shuffle, firstDraw, secondDraw] = calls as {
      initialDelay: number;
      duration: number;
      afterReshuffle?: boolean;
      afterReshuffleDelay?: number;
    }[];
    expect(firstDraw).toMatchObject({ initialDelay: 0, afterReshuffle: false });
    expect(firstDraw.afterReshuffleDelay).toBeUndefined();
    // The Retrait leaves once the first draw has landed, not before.
    expect(flight.initialDelay).toBe(Math.max(500, firstDraw.duration));
    expect(shuffle.initialDelay).toBe(flight.initialDelay + flight.duration);
    expect(secondDraw).toMatchObject({
      initialDelay: shuffle.initialDelay + shuffle.duration,
      afterReshuffle: true,
      afterReshuffleDelay: 0,
    });
    expect(total).toBe(calculateMultipleDrawAnimationDuration(0, [0, 1], 500, 0, reshuffle));
  });

  it('gives each card dealt from the reshuffled Pioche its place in the stagger after the first', async () => {
    mountBoard();
    const retreat = document.createElement('div');
    retreat.setAttribute('data-retreat-pile', '');
    setElementRect(retreat, createRect(600, 120, 80, 120));
    document.querySelector('.center-area')?.appendChild(retreat);
    const cards = [
      { value: 4, isSkipBo: false },
      { value: 5, isSkipBo: false },
    ];
    const reshuffle = { drawIndex: 0, cards: [{ value: 9, isSkipBo: false }] };

    await triggerMultipleDrawAnimations({ startAnimation }, 0, cards, [0, 1], 500, 0, reshuffle);

    const draws = startAnimation.mock.calls
      .map(([animation]) => animation as unknown as Record<string, unknown>)
      .filter((animation) => animation.animationType === 'draw');
    // AnimatedCard counts this from when the Pioche is free, which a
    // Remélange running late makes later than planned.
    expect(draws.map((draw) => draw.afterReshuffleDelay)).toEqual([0, 500]);
    expect(draws.map((draw) => draw.afterReshuffle)).toEqual([true, true]);
  });

  it('needs no time when no hand slot is refilled', () => {
    mountBoard();

    expect(calculateMultipleDrawAnimationDuration(0, [], 500, 0)).toBe(0);
  });

  it('takes no time when neither the draws nor the Remélange can be shown', async () => {
    const reshuffle = { drawIndex: 1, cards: [{ value: 9, isSkipBo: false }] };
    const cards = [
      { value: 4, isSkipBo: false },
      { value: 5, isSkipBo: false },
    ];

    expect(calculateMultipleDrawAnimationDuration(0, [0, 1], 500, 0, reshuffle)).toBe(0);
    expect(await triggerMultipleDrawAnimations({ startAnimation }, 0, cards, [0, 1], 500, 0, reshuffle)).toBe(0);
    expect(startAnimation).not.toHaveBeenCalled();
  });

  it('still waits for the Remélange when only the center piles are mounted', () => {
    const centerArea = document.createElement('div');
    centerArea.className = 'center-area';
    document.body.appendChild(centerArea);
    const reshuffle = { drawIndex: 0, cards: [{ value: 9, isSkipBo: false }] };

    expect(calculateMultipleDrawAnimationDuration(0, [0], 500, 0, reshuffle)).toBeGreaterThan(0);
  });

  it('rejects mismatched cards/indices input', async () => {
    mountBoard();
    const total = await triggerMultipleDrawAnimations({ startAnimation }, 0, [{ value: 4, isSkipBo: false }], [0, 1]);

    expect(total).toBe(0);
    expect(startAnimation).not.toHaveBeenCalled();
  });
});
