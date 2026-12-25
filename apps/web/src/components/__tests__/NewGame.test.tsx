import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import { STOCK_STORAGE_KEY } from '@skipbo/game-core';
import NewGame from '../NewGame';
import { LOCAL_GAME_SETTINGS_STORAGE_KEY } from '@/state/localGameSettings';

describe('NewGame', () => {
  test('uses the selected stock size when creating a new online game', async () => {
    const originalLocalStorage = globalThis.localStorage;
    const onStartOnlineGame = vi.fn(async () => undefined);

    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: vi.fn((key: string) => (key === STOCK_STORAGE_KEY ? '35' : null)),
      },
    });

    try {
      render(
        <NewGame
          onJoinOnlineGame={vi.fn(async () => undefined)}
          onStartLocalGame={vi.fn()}
          onStartOnlineGame={onStartOnlineGame}
        />,
      );

      expect(screen.queryByRole('combobox', { name: 'Taille de pile de départ' })).toBeNull();

      fireEvent.click(screen.getByRole('button', { name: 'Nouvelle partie' }));

      const dialog = await screen.findByRole('dialog', { name: 'Nouvelle partie' });
      const settingsSectionHeading = within(dialog).getByRole('heading', { name: 'Paramètres' });
      const settingsSection = settingsSectionHeading.closest('section');

      expect(settingsSection).not.toBeNull();
      expect(
        within(settingsSection as HTMLElement).getByRole('combobox', { name: 'Taille de pile de départ' }),
      ).toBeTruthy();
      expect(within(dialog).getByRole('heading', { name: 'Partie locale' })).toBeTruthy();

      fireEvent.click(within(dialog).getByRole('button', { name: 'Créer' }));

      expect(within(dialog).getByRole('heading', { name: 'Créer en ligne' })).toBeTruthy();
      expect(within(dialog).getByText('Pile de départ: 35 cartes par joueur.')).toBeTruthy();

      fireEvent.click(within(dialog).getByRole('button', { name: 'Créer la partie' }));

      expect(onStartOnlineGame).toHaveBeenCalledWith(35);
    } finally {
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        value: originalLocalStorage,
      });
    }
  });

  test('hides stock settings in join mode and normalizes the room code', async () => {
    const onJoinOnlineGame = vi.fn(async () => undefined);

    render(
      <NewGame
        onJoinOnlineGame={onJoinOnlineGame}
        onStartLocalGame={vi.fn()}
        onStartOnlineGame={vi.fn(async () => undefined)}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Nouvelle partie' }));

    const dialog = await screen.findByRole('dialog', { name: 'Nouvelle partie' });

    fireEvent.click(within(dialog).getByRole('button', { name: 'Rejoindre' }));

    expect(within(dialog).queryByRole('combobox', { name: 'Taille de pile de départ' })).toBeNull();
    expect(within(dialog).getByText('Les paramètres de partie sont définis par l’hôte.')).toBeTruthy();

    fireEvent.change(within(dialog).getByRole('textbox', { name: 'Code de partie' }), { target: { value: 'abc' } });
    const joinButtons = within(dialog).getAllByRole('button', { name: 'Rejoindre' });
    fireEvent.click(joinButtons[joinButtons.length - 1]);

    expect(onJoinOnlineGame).toHaveBeenCalledWith('ABC');
  });

  test('saves the local settings only when a local game starts', async () => {
    localStorage.clear();
    render(
      <NewGame
        onJoinOnlineGame={vi.fn(async () => undefined)}
        onStartLocalGame={vi.fn()}
        onStartOnlineGame={vi.fn(async () => undefined)}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Nouvelle partie' }));
    let dialog = await screen.findByRole('dialog', { name: 'Nouvelle partie' });
    fireEvent.click(within(dialog).getByTestId('new-game-opponent-count-3'));
    expect(localStorage.getItem(LOCAL_GAME_SETTINGS_STORAGE_KEY)).toBeNull();

    // Dismissed: the choice is dropped.
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Nouvelle partie' })).toBeNull());
    expect(localStorage.getItem(LOCAL_GAME_SETTINGS_STORAGE_KEY)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Nouvelle partie' }));
    dialog = await screen.findByRole('dialog', { name: 'Nouvelle partie' });
    expect(within(dialog).getByTestId('new-game-opponent-count-1').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(within(dialog).getByTestId('new-game-opponent-count-2'));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Jouer local' }));

    expect(JSON.parse(localStorage.getItem(LOCAL_GAME_SETTINGS_STORAGE_KEY) ?? '{}')).toMatchObject({
      opponentCount: 2,
    });
    localStorage.clear();
  });

  test('offers AI and human opponents, keeping a table that can be dealt', async () => {
    localStorage.clear();
    render(
      <NewGame
        onJoinOnlineGame={vi.fn(async () => undefined)}
        onStartLocalGame={vi.fn()}
        onStartOnlineGame={vi.fn(async () => undefined)}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Nouvelle partie' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Nouvelle partie' }));
    const pick = (label: string, count: string) =>
      fireEvent.click(within(dialog.getByRole('group', { name: label })).getByRole('button', { name: count }));

    expect(dialog.getByText(/chaque main reste cachée/).getAttribute('aria-hidden')).toBe('true');
    pick('Adversaires humains', '3');
    expect(dialog.getByTestId('new-game-opponent-count-0').getAttribute('aria-pressed')).toBe('true');
    expect(dialog.getByTestId('new-game-ai-difficulty').hasAttribute('disabled')).toBe(true);
    expect(dialog.getByText(/chaque main reste cachée/).getAttribute('aria-hidden')).toBe('false');

    pick('Adversaires IA', '2');
    fireEvent.click(dialog.getByRole('button', { name: 'Jouer local' }));
    expect(JSON.parse(localStorage.getItem(LOCAL_GAME_SETTINGS_STORAGE_KEY) ?? '{}')).toMatchObject({
      opponentCount: 2,
      humanOpponentCount: 1,
    });
    localStorage.clear();
  });

  test('starts a local game only after the dialog begins closing', async () => {
    const onStartLocalGame = vi.fn();
    let scheduledFrame: FrameRequestCallback | null = null;
    const originalRequestAnimationFrame = globalThis.requestAnimationFrame;
    const originalCancelAnimationFrame = globalThis.cancelAnimationFrame;

    Object.defineProperty(globalThis, 'requestAnimationFrame', {
      configurable: true,
      value: vi.fn((callback: FrameRequestCallback) => {
        scheduledFrame = callback;
        return 1;
      }),
    });
    Object.defineProperty(globalThis, 'cancelAnimationFrame', {
      configurable: true,
      value: vi.fn(),
    });

    try {
      render(
        <NewGame
          onJoinOnlineGame={vi.fn(async () => undefined)}
          onStartLocalGame={onStartLocalGame}
          onStartOnlineGame={vi.fn(async () => undefined)}
        />,
      );

      fireEvent.click(screen.getByRole('button', { name: 'Nouvelle partie' }));

      const dialog = await screen.findByRole('dialog', { name: 'Nouvelle partie' });
      fireEvent.click(within(dialog).getByRole('button', { name: 'Jouer local' }));

      expect(onStartLocalGame).not.toHaveBeenCalled();
      await waitFor(() => {
        expect(screen.queryByRole('dialog', { name: 'Nouvelle partie' })).toBeNull();
      });

      expect(scheduledFrame).not.toBeNull();
      const frame = scheduledFrame as ((timestamp: number) => void) | null;
      if (frame) {
        frame(16.7);
      }

      expect(onStartLocalGame).toHaveBeenCalledTimes(1);
    } finally {
      Object.defineProperty(globalThis, 'requestAnimationFrame', {
        configurable: true,
        value: originalRequestAnimationFrame,
      });
      Object.defineProperty(globalThis, 'cancelAnimationFrame', {
        configurable: true,
        value: originalCancelAnimationFrame,
      });
    }
  });
});
