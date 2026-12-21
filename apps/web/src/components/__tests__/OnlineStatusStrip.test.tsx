import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import { OnlineStatusStrip } from '@/components/OnlineStatusStrip';

describe('OnlineStatusStrip', () => {
  test('shows the connected player count against the provided seat capacity', () => {
    render(
      <OnlineStatusStrip
        connectedSeats={[0, 1]}
        connectionStatus="connected"
        roomCode="ABC"
        roomStatus="WAITING"
        seatCapacity={4}
      />,
    );

    expect(screen.getByTestId('online-seat-count').textContent).toContain('2/4 joueurs');
    expect(screen.getByText('ABC')).toBeTruthy();
  });

  test('defaults to the current two-seat room capacity', () => {
    render(<OnlineStatusStrip connectedSeats={[0]} connectionStatus="connected" roomCode="ABC" roomStatus="WAITING" />);

    expect(screen.getByTestId('online-seat-count').textContent).toContain('1/2 joueurs');
  });

  test('shows an active-room status instead of a waiting-room status after the game starts', () => {
    render(
      <OnlineStatusStrip
        connectedSeats={[0, 1]}
        connectionStatus="connected"
        roomCode="ABC"
        roomStatus="ACTIVE"
        seatCapacity={4}
      />,
    );

    expect(screen.getByLabelText('Partie en cours')).toBeTruthy();
    expect(screen.queryByTestId('online-seat-count')).toBeNull();
  });

  test('says that our own connection dropped during a game', () => {
    const { rerender } = render(
      <OnlineStatusStrip connectedSeats={[0, 1]} connectionStatus="connecting" roomCode="ABC" roomStatus="ACTIVE" />,
    );

    expect(screen.getByTestId('online-reconnecting-label').textContent).toBe('Reconnexion…');
    expect(screen.getByLabelText('Connexion perdue, reconnexion en cours')).toBeTruthy();

    rerender(
      <OnlineStatusStrip connectedSeats={[0, 1]} connectionStatus="connected" roomCode="ABC" roomStatus="ACTIVE" />,
    );
    expect(screen.queryByTestId('online-reconnecting-label')).toBeNull();
  });

  test('does not call the first connection to a waiting room a reconnection', () => {
    render(<OnlineStatusStrip connectedSeats={[]} connectionStatus="connecting" roomCode="ABC" roomStatus="WAITING" />);

    expect(screen.queryByTestId('online-reconnecting-label')).toBeNull();
  });

  test('hides disconnect warnings when the room is finished', () => {
    render(
      <OnlineStatusStrip
        connectedSeats={[0]}
        connectionStatus="connected"
        disconnectedSeats={[{ seatIndex: 1, disconnectedAt: new Date().toISOString() }]}
        roomCode="ABC"
        roomStatus="FINISHED"
        seatCapacity={2}
      />,
    );

    expect(screen.queryByTestId('online-disconnected-seats')).toBeNull();
    expect(screen.getByLabelText('Partie terminée')).toBeTruthy();
  });

  test('shows disconnect warnings when the room is still active', () => {
    render(
      <OnlineStatusStrip
        connectedSeats={[0]}
        connectionStatus="connected"
        disconnectedSeats={[{ seatIndex: 1, disconnectedAt: new Date().toISOString() }]}
        roomCode="ABC"
        roomStatus="ACTIVE"
        seatCapacity={2}
      />,
    );

    expect(screen.getByTestId('online-disconnected-seats')).toBeTruthy();
  });

  test('shows a host start button that can be enabled once enough players are connected', () => {
    const onStartGame = vi.fn();

    render(
      <OnlineStatusStrip
        canStartGame={true}
        connectedSeats={[0, 1]}
        connectionStatus="connected"
        isHost={true}
        onStartGame={onStartGame}
        roomCode="ABC"
        roomStatus="WAITING"
        seatCapacity={4}
      />,
    );

    expect(screen.getByTestId('online-room-controls').contains(screen.getByRole('button', { name: 'Démarrer' }))).toBe(
      true,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Démarrer' }));
    expect(onStartGame).toHaveBeenCalledTimes(1);
  });
});
