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

  test('calls onDismiss when the button is clicked', () => {
    const onDismiss = vi.fn();

    render(<LobbyRemovedDialog reason="kicked" onDismiss={onDismiss} />);

    fireEvent.click(screen.getByRole('button', { name: "Retour à l'accueil" }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
