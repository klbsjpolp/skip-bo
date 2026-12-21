import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import { LobbyDialog, LobbyRemovedDialog } from '@/components/LobbyDialog';

describe('LobbyDialog', () => {
  const baseProps = {
    canStartGame: false,
    connectedSeats: [0, 1, 2],
    isHost: true,
    kickSeat: vi.fn(),
    lobbySeats: [
      { seatIndex: 0, readyState: 'ready' as const, displayName: 'Alice' },
      { seatIndex: 1, readyState: 'ready' as const, displayName: 'Bob' },
      { seatIndex: 2, readyState: 'never-ready' as const, displayName: null },
    ],
    mySeatIndex: 0,
    myReadyState: 'ready' as const,
    onLeave: vi.fn(),
    onReady: vi.fn(),
    onStartGame: vi.fn(),
    onUnready: vi.fn(),
    open: true,
    roomCode: 'KMP',
    seatCapacity: 4,
  };

  test('offers the invite link next to the room code', () => {
    render(<LobbyDialog {...baseProps} />);

    expect(screen.getByTestId('invite-link-button').getAttribute('data-invite-link')).toContain('?join=KMP');
  });

  test('labels each other seat as ready or not', () => {
    render(<LobbyDialog {...baseProps} />);

    expect(screen.getByTestId('lobby-seat-1-state').textContent).toBe('Prêt');
    expect(screen.getByTestId('lobby-seat-2-state').textContent).toBe('Pas encore prêt');
  });

  test('lists a seat that is reserved but not connected, so the host can kick it', () => {
    const kickSeat = vi.fn();
    render(
      <LobbyDialog
        {...baseProps}
        kickSeat={kickSeat}
        lobbySeats={[...baseProps.lobbySeats, { seatIndex: 3, readyState: 'never-ready', displayName: null }]}
      />,
    );

    expect(screen.getByTestId('lobby-seat-3-state').textContent).toBe('Déconnecté');
    fireEvent.click(screen.getByRole('button', { name: 'Exclure le joueur au siège 4' }));
    expect(kickSeat).toHaveBeenCalledWith(3);
  });

  test('does not call a disconnected seat ready', () => {
    render(<LobbyDialog {...baseProps} connectedSeats={[0, 2]} />);

    expect(screen.getByTestId('lobby-seat-1-state').textContent).toBe('Déconnecté');
  });

  test('counts rematch acceptances against the previous game', () => {
    const { rerender } = render(<LobbyDialog {...baseProps} />);
    expect(screen.queryByTestId('lobby-rematch-status')).toBeNull();

    rerender(<LobbyDialog {...baseProps} rematchPlayerCount={3} />);
    expect(screen.getByTestId('lobby-rematch-status').textContent).toContain('Revanche : 2/3 joueurs prêts');
  });

  test('tells a rematch guest when the host has not arrived yet', () => {
    const guest = { ...baseProps, isHost: false, mySeatIndex: 1, rematchPlayerCount: 3 };
    const { rerender } = render(<LobbyDialog {...guest} connectedSeats={[1, 2]} />);
    expect(screen.getByTestId('lobby-rematch-waiting-host').textContent).toContain('En attente de l’hôte');

    rerender(<LobbyDialog {...guest} connectedSeats={[0, 1, 2]} />);
    expect(screen.queryByTestId('lobby-rematch-waiting-host')).toBeNull();
  });

  test('keeps one status region mounted for the rematch progress', () => {
    const { rerender } = render(<LobbyDialog {...baseProps} />);
    const region = screen.getByRole('status');
    expect(region.textContent).toBe('');

    rerender(
      <LobbyDialog {...baseProps} isHost={false} mySeatIndex={1} rematchPlayerCount={3} connectedSeats={[1, 2]} />,
    );
    expect(screen.getByRole('status')).toBe(region);
    expect(region.textContent).toContain('En attente de l’hôte');
  });
});

describe('LobbyRemovedDialog', () => {
  test('renders nothing open when reason is null', () => {
    render(<LobbyRemovedDialog reason={null} onDismiss={vi.fn()} />);

    expect(screen.queryByText('Partie annulée')).toBeNull();
    expect(screen.queryByText('Vous avez été exclu')).toBeNull();
  });

  test('shows host-left title and body when reason is host-left', () => {
    render(<LobbyRemovedDialog reason="host-left" onDismiss={vi.fn()} />);

    expect(screen.getByText('Partie annulée')).toBeTruthy();
    expect(screen.getByText("L'hôte a quitté la salle. La partie a été annulée.")).toBeTruthy();
  });

  test('shows kicked title and body when reason is kicked', () => {
    render(<LobbyRemovedDialog reason="kicked" onDismiss={vi.fn()} />);

    expect(screen.getByText('Vous avez été exclu')).toBeTruthy();
    expect(screen.getByText("L'hôte vous a retiré de la salle.")).toBeTruthy();
  });

  test('says the seat could not be resumed when the relay refused it', () => {
    render(<LobbyRemovedDialog reason="seat-lost" onDismiss={vi.fn()} />);

    expect(screen.getByText('Partie introuvable')).toBeTruthy();
    expect(screen.getByRole('button', { name: "Retour à l'accueil" })).toBeTruthy();
  });

  test('calls onDismiss when the button is clicked', () => {
    const onDismiss = vi.fn();

    render(<LobbyRemovedDialog reason="kicked" onDismiss={onDismiss} />);

    fireEvent.click(screen.getByRole('button', { name: "Retour à l'accueil" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
