import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { animateBoardTurn, animateHandTurn } from '@/services/handoffAnimationService';

interface Played {
  element: HTMLElement;
  keyframes: Keyframe[];
  finish: () => void;
  cancel: ReturnType<typeof vi.fn>;
}

let played: Played[];

const place = (index: number, rect: { left: number; top: number; width: number; height: number }) => {
  const area = document.createElement('div');
  area.className = 'player-area';
  area.dataset.playerIndex = String(index);
  area.getBoundingClientRect = () => rect as DOMRect;
  document.body.append(area);
  return area;
};

const setReducedMotion = (matches: boolean) =>
  vi.spyOn(window, 'matchMedia').mockReturnValue({ matches } as MediaQueryList);

beforeEach(() => {
  played = [];
  setReducedMotion(false);
  HTMLElement.prototype.animate = function (this: HTMLElement, keyframes) {
    let finish = () => {};
    let reject = () => {};
    const finished = new Promise<void>((resolve, fail) => {
      finish = resolve;
      reject = () => fail(new Error('cancelled'));
    });
    const cancel = vi.fn(() => reject());
    played.push({ element: this, keyframes: keyframes as Keyframe[], finish, cancel });
    return { finished, cancel } as unknown as Animation;
  };
});

afterEach(() => {
  vi.restoreAllMocks();
  delete (HTMLElement.prototype as Partial<HTMLElement>).animate;
  document.body.replaceChildren();
});

describe('animateBoardTurn', () => {
  it('flies each seat from the place it was drawn at, at a size that fits it', () => {
    // Two compact seats side by side above the full-width local one.
    place(0, { left: 0, top: 200, width: 400, height: 100 });
    place(1, { left: 0, top: 0, width: 200, height: 50 });
    place(2, { left: 200, top: 0, width: 200, height: 50 });

    // The turn passed to the next seat: the previous viewer is now drawn last.
    animateBoardTurn(2, 3);

    expect(played.map(({ element, keyframes }) => [element.dataset.playerIndex, keyframes[0]])).toEqual([
      ['0', { translate: '-100px -225px', scale: '0.5' }], // was seat 1
      ['1', { translate: '200px 0px', scale: '1' }], // was seat 2
      ['2', { translate: '-100px 225px', scale: '2' }], // was the viewer
    ]);
    for (const { keyframes } of played) {
      expect(parseFloat(String(keyframes.at(-1)?.translate))).toBeCloseTo(0);
      expect(Number(keyframes.at(-1)?.scale)).toBeCloseTo(1);
    }
  });

  it('skips an area that takes no room', () => {
    place(0, { left: 0, top: 200, width: 400, height: 100 });
    place(1, { left: 0, top: 0, width: 0, height: 0 });
    animateBoardTurn(1, 2);
    expect(played).toHaveLength(0);
  });

  it('only fades the areas under reduced motion', () => {
    setReducedMotion(true);
    place(0, { left: 0, top: 200, width: 400, height: 100 });
    place(1, { left: 0, top: 0, width: 400, height: 100 });
    animateBoardTurn(1, 2);
    expect(played.map(({ keyframes }) => keyframes)).toEqual(Array(2).fill([{ opacity: 0 }, { opacity: 1 }]));
  });
});

describe('animateHandTurn', () => {
  const buildHand = () => {
    const hand = document.createElement('div');
    hand.innerHTML = '<div class="card"></div><div class="card"></div>';
    return hand;
  };

  it('finishes once every card is turned', async () => {
    const onFinished = vi.fn();
    void animateHandTurn(buildHand(), 'away').finished.then(onFinished);
    expect(played).toHaveLength(2);

    played[0].finish();
    await new Promise((resolve) => setTimeout(resolve));
    expect(onFinished).not.toHaveBeenCalled();
    played[1].finish();
    await vi.waitFor(() => expect(onFinished).toHaveBeenCalledOnce());
  });

  it('never finishes once cancelled', async () => {
    const onFinished = vi.fn();
    const turn = animateHandTurn(buildHand(), 'back');
    void turn.finished.then(onFinished);
    turn.cancel();
    await new Promise((resolve) => setTimeout(resolve));
    expect(played.every(({ cancel }) => cancel.mock.calls.length === 1)).toBe(true);
    expect(onFinished).not.toHaveBeenCalled();
  });

  it('is immediate under reduced motion', async () => {
    setReducedMotion(true);
    await animateHandTurn(buildHand(), 'away').finished;
    expect(played).toHaveLength(0);
  });
});
