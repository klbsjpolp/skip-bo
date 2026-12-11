import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';

import { InviteLinkButton } from '@/components/InviteLinkButton';

const setNavigator = (patch: Record<string, unknown>) => {
  for (const [key, value] of Object.entries(patch)) {
    Object.defineProperty(navigator, key, { configurable: true, value });
  }
};

afterEach(() => {
  setNavigator({ share: undefined });
  vi.useRealTimers();
});

describe('InviteLinkButton', () => {
  test('exposes the invite link for the room', () => {
    render(<InviteLinkButton roomCode="KMP" />);

    expect(screen.getByTestId('invite-link-button').getAttribute('data-invite-link')).toBe(
      `${window.location.origin}${import.meta.env.BASE_URL}?join=KMP`,
    );
  });

  test('copies the link when there is no share sheet, with feedback', async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue(undefined);
    setNavigator({ share: undefined, clipboard: { writeText } });
    render(<InviteLinkButton roomCode="KMP" />);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copier le lien' }));
      await Promise.resolve();
    });

    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('?join=KMP'));
    expect(screen.getByRole('button', { name: 'Lien copié' })).toBeTruthy();

    // A second press restarts the feedback timer.
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Lien copié' }));
      await Promise.resolve();
    });
    act(() => {
      vi.advanceTimersByTime(1500);
    });
    expect(screen.getByRole('button', { name: 'Copier le lien' })).toBeTruthy();
  });

  test('uses the share sheet when available', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    setNavigator({ share });
    const { unmount } = render(<InviteLinkButton compact roomCode="KMP" />);

    const button = screen.getByRole('button', { name: 'Partager le lien' });
    // Compact: icon only, the label lives in aria-label/title.
    expect(button.textContent).toBe('');
    await act(async () => {
      fireEvent.click(button);
      await Promise.resolve();
    });

    expect(share).toHaveBeenCalledWith(expect.objectContaining({ url: expect.stringContaining('?join=KMP') }));
    expect(screen.getByRole('button', { name: 'Lien partagé' })).toBeTruthy();
    // Unmounting with the feedback timer pending must not throw.
    unmount();
  });
});
