import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { HintButton } from '@/components/HintButton';

const baseProps = {
  activeHint: null,
  canRequestHint: true,
  hintCount: 0,
  requestHint: vi.fn(),
};

describe('HintButton', () => {
  it('asks for a hint when pressed', () => {
    const requestHint = vi.fn();
    render(<HintButton {...baseProps} requestHint={requestHint} />);

    fireEvent.click(screen.getByTestId('hint-button'));

    expect(requestHint).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('hint-button').textContent).toContain('Indice');
    expect(screen.queryByTestId('hint-count')).toBeNull();
  });

  it('is disabled while no hint can be given', () => {
    render(<HintButton {...baseProps} canRequestHint={false} />);

    expect((screen.getByTestId('hint-button') as HTMLButtonElement).disabled).toBe(true);
  });

  it('shows how many hints were used and whether one is on display', () => {
    const { rerender } = render(
      <HintButton
        {...baseProps}
        hintCount={1}
        activeHint={{
          source: 'stock',
          index: 0,
          target: { kind: 'build', index: 0 },
          boardKey: '',
          description: 'Indice : jouez le 1 de votre talon sur la pile de construction 1.',
        }}
      />,
    );

    expect(screen.getByTestId('hint-count').textContent).toBe('1');
    expect(screen.getByTestId('hint-button').textContent).toContain('1 indice utilisé');
    expect(screen.getByTestId('hint-button').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('status').textContent).toBe(
      'Indice : jouez le 1 de votre talon sur la pile de construction 1.',
    );

    rerender(<HintButton {...baseProps} hintCount={3} />);

    expect(screen.getByTestId('hint-button').textContent).toContain('3 indices utilisés');
    expect(screen.getByTestId('hint-button').getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByRole('status').textContent).toBe('');
  });
});
