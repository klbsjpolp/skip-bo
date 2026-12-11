import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameStatusMessage } from '@/components/GameStatusMessage';

const mockWidths = (available: number, content: number) => {
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(available);
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(content);
};

describe('GameStatusMessage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('renders the message on a line that cannot wrap', () => {
    render(<GameStatusMessage text="C'est votre tour" />);

    const label = screen.getByText("C'est votre tour");
    expect(label.className).toContain('whitespace-nowrap');
    expect(label.style.transform).toBe('');
  });

  it('is a polite live region that a screen reader reads whole', () => {
    render(<GameStatusMessage text="C'est votre tour" />);

    const heading = screen.getByTestId('game-message');
    expect(heading.getAttribute('aria-live')).toBe('polite');
    expect(heading.getAttribute('aria-atomic')).toBe('true');
  });

  it('shrinks a message wider than the board and restores it afterwards', () => {
    mockWidths(400, 500);
    const { rerender } = render(<GameStatusMessage text="Un très long message" />);
    expect(screen.getByText('Un très long message').style.transform).toBe('scale(0.8)');

    mockWidths(400, 100);
    rerender(<GameStatusMessage text="Court" />);
    expect(screen.getByText('Court').style.transform).toBe('');
  });

  it('refits when the observed sizes change, until unmounted', () => {
    let resize = () => {};
    const disconnect = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resize = callback;
        }
        observe() {}
        disconnect = disconnect;
      },
    );
    mockWidths(400, 300);
    const { unmount } = render(<GameStatusMessage text="Message" />);

    mockWidths(150, 300);
    resize();
    expect(screen.getByText('Message').style.transform).toBe('scale(0.5)');

    unmount();
    expect(disconnect).toHaveBeenCalledOnce();
  });
});
