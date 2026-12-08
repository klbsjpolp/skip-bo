import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CountLabel } from '@/components/CountLabel';

describe('CountLabel', () => {
  it('shows the label and count as its text', () => {
    render(<CountLabel data-testid="label" label="Retrait" count={7} maxDigits={3} />);

    const heading = screen.getByTestId('label');
    expect(heading.tagName).toBe('H2');
    expect(heading.classList.contains('vertical-text')).toBe(true);
    expect(heading.textContent).toBe('Retrait (7)');
  });

  it('reserves the widest count so a new digit cannot resize the label', () => {
    const { rerender } = render(<CountLabel data-testid="label" label="Pioche" count={100} maxDigits={3} />);
    const reserve = () => screen.getByTestId('label').querySelector('.count-label')?.getAttribute('data-reserve');

    expect(reserve()).toBe('Pioche (000)');
    rerender(<CountLabel data-testid="label" label="Pioche" count={9} maxDigits={3} />);
    expect(reserve()).toBe('Pioche (000)');
  });

  it('reserves at least one digit', () => {
    render(<CountLabel data-testid="label" label="Talon" count={0} maxDigits={0} />);
    expect(screen.getByTestId('label').querySelector('.count-label')?.getAttribute('data-reserve')).toBe('Talon (0)');
  });
});
