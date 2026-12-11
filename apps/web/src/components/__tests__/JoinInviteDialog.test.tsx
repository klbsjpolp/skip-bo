import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import { JoinInviteDialog } from '@/components/JoinInviteDialog';

describe('JoinInviteDialog', () => {
  test('stays closed without an invite', () => {
    render(<JoinInviteDialog invite={null} onDismiss={vi.fn()} onJoin={vi.fn()} />);

    expect(screen.queryByTestId('join-invite-dialog')).toBeNull();
  });

  test('joins the invited room in one tap', async () => {
    const onJoin = vi.fn().mockResolvedValue(undefined);
    render(<JoinInviteDialog invite={{ status: 'valid', roomCode: 'KMP' }} onDismiss={vi.fn()} onJoin={onJoin} />);

    expect(screen.getByTestId('join-invite-room-code').textContent).toBe('KMP');
    await act(async () => {
      fireEvent.click(screen.getByTestId('join-invite-confirm'));
    });

    expect(onJoin).toHaveBeenCalledWith('KMP');
    expect(screen.queryByTestId('join-invite-error')).toBeNull();
  });

  test('shows why the room could not be joined', async () => {
    const onJoin = vi.fn().mockRejectedValue(new Error('Partie introuvable.'));
    render(<JoinInviteDialog invite={{ status: 'valid', roomCode: 'KMP' }} onDismiss={vi.fn()} onJoin={onJoin} />);

    await act(async () => {
      fireEvent.click(screen.getByTestId('join-invite-confirm'));
    });

    expect(screen.getByTestId('join-invite-error').textContent).toContain('Partie introuvable.');
  });

  test('falls back to a generic message for a non-Error rejection', async () => {
    const onJoin = vi.fn().mockRejectedValue('offline');
    render(<JoinInviteDialog invite={{ status: 'valid', roomCode: 'KMP' }} onDismiss={vi.fn()} onJoin={onJoin} />);

    await act(async () => {
      fireEvent.click(screen.getByTestId('join-invite-confirm'));
    });

    expect(screen.getByTestId('join-invite-error').textContent).toContain('Impossible de rejoindre la partie.');
  });

  test('explains an invalid link and only offers to close it', () => {
    const onDismiss = vi.fn();
    render(<JoinInviteDialog invite={{ status: 'invalid', rawCode: 'LOL' }} onDismiss={onDismiss} onJoin={vi.fn()} />);

    expect(screen.getByText(/lien d’invitation n’est pas valide/)).toBeTruthy();
    expect(screen.queryByTestId('join-invite-confirm')).toBeNull();
    expect(screen.getByTestId('join-invite-dismiss').textContent).toBe('Fermer');
    fireEvent.click(screen.getByTestId('join-invite-dismiss'));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  test('cancels a valid invite', () => {
    const onDismiss = vi.fn();
    render(<JoinInviteDialog invite={{ status: 'valid', roomCode: 'KMP' }} onDismiss={onDismiss} onJoin={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
