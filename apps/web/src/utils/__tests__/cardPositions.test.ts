import { afterEach, describe, expect, it } from 'vitest';

import { flightTransform } from '@/utils/cardFlip';
import { getCardZoom, getNextDiscardCardPosition } from '@/utils/cardPositions';

const setRect = (element: Element, left: number, top: number, width: number, height: number): void => {
  Object.defineProperty(element, 'getBoundingClientRect', {
    configurable: true,
    value: () => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top }),
  });
};

describe('getCardZoom', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('is 1 outside a compact seat', () => {
    const element = document.createElement('div');
    document.body.appendChild(element);
    expect(getCardZoom(element)).toBe(1);
  });

  it('reads the zoom a compact seat declares', () => {
    const element = document.createElement('div');
    element.style.setProperty('--seat-card-zoom', '0.55');
    document.body.appendChild(element);
    expect(getCardZoom(element)).toBe(0.55);
  });

  it('ignores a value that is not a positive number', () => {
    const element = document.createElement('div');
    element.style.setProperty('--seat-card-zoom', '0');
    document.body.appendChild(element);
    expect(getCardZoom(element)).toBe(1);
  });
});

describe('getNextDiscardCardPosition', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  const mountPile = (zoom?: string) => {
    const container = document.createElement('div');
    const pile = document.createElement('div');
    pile.setAttribute('data-pile-index', '0');
    pile.style.setProperty('--stack-diff', '20px');
    if (zoom) pile.style.setProperty('--seat-card-zoom', zoom);
    const card = document.createElement('div');
    card.className = 'card';
    setRect(card, 100, 50, 40, 60);
    pile.appendChild(card);
    container.appendChild(pile);
    document.body.appendChild(container);
    return container;
  };

  it('lands one stack step below the top card', () => {
    expect(getNextDiscardCardPosition(mountPile(), 0)).toEqual({ x: 120, y: 100 });
  });

  it('scales the stack step by the seat zoom', () => {
    expect(getNextDiscardCardPosition(mountPile('0.5'), 0)).toEqual({ x: 120, y: 90 });
  });
});

describe('flightTransform', () => {
  it('keeps the two-function transform for a full-size flight', () => {
    expect(flightTransform(10, 20, 4, undefined, undefined)).toBe('translate(10px, 20px) rotateZ(4deg)');
    expect(flightTransform(10, 20, 4, 1, 1)).toBe('translate(10px, 20px) rotateZ(4deg)');
  });

  it('writes a scale at both ends once either end is scaled', () => {
    expect(flightTransform(10, 20, 0, 0.5, 1)).toBe('translate(10px, 20px) rotateZ(0deg) scale(0.5)');
    expect(flightTransform(30, 40, 0, 1, 0.5)).toBe('translate(30px, 40px) rotateZ(0deg) scale(1)');
    expect(flightTransform(30, 40, 0, undefined, 0.5)).toBe('translate(30px, 40px) rotateZ(0deg) scale(1)');
  });
});
