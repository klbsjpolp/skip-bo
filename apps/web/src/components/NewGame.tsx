import { Asterisk, LoaderCircle, type LucideIcon, Plug, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';

import { StockPileSizeSwitcher } from '@/components/StockPileSizeSwitcher.tsx';
import { Button } from '@/components/ui/button.tsx';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { getStoredStockSize } from '@skipbo/game-core';
import { ROOM_CODE_LENGTH, isValidRoomCode, normalizeRoomCode } from '@klbsjpolp/realtime-core';
import { Alert, AlertTitle } from '@/components/ui/alert.tsx';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select.tsx';
import { AI_DIFFICULTIES, AI_DIFFICULTY_LABELS, type AiDifficulty } from '@/ai/aiDifficulty';
import {
  OPPONENT_COUNTS,
  loadLocalGameSettings,
  saveLocalGameSettings,
  setOpponentCount,
  type LocalGameSettings,
  type OpponentCount,
} from '@/state/localGameSettings';

interface NewGameProps {
  onJoinOnlineGame: (roomCode: string) => Promise<void>;
  onStartLocalGame: () => void;
  onStartOnlineGame: (stockSize: number) => Promise<void>;
}

type NewGameMode = 'local' | 'create-online' | 'join-online';

interface ModeOption {
  description: string;
  icon: LucideIcon;
  key: NewGameMode;
  shortLabel: string;
  title: string;
}

const MODE_OPTIONS: ModeOption[] = [
  {
    key: 'local',
    title: 'Partie locale',
    shortLabel: 'Local',
    description: 'Une nouvelle partie hors ligne, immédiatement sur cet appareil.',
    icon: Plus,
  },
  {
    key: 'create-online',
    title: 'Créer en ligne',
    shortLabel: 'Créer',
    description: 'Générez un code privé à partager avec un autre joueur.',
    icon: Asterisk,
  },
  {
    key: 'join-online',
    title: 'Rejoindre en ligne',
    shortLabel: 'Rejoindre',
    description: `Entrez le code de ${ROOM_CODE_LENGTH} lettres reçu de l’hôte.`,
    icon: Plug,
  },
];

const PASS_AND_PLAY_DESCRIPTION =
  'Passez-vous l’appareil à chaque tour : chaque main reste cachée jusqu’à ce que son joueur la révèle.';

interface OpponentCountPickerProps {
  label: string;
  /** Test id of the group; each choice appends its count. */
  testId: string;
  value: OpponentCount;
  onChange: (count: OpponentCount) => void;
}

function OpponentCountPicker({ label, testId, value, onChange }: OpponentCountPickerProps) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm" id={`${testId}-label`}>
        {label}
      </span>
      <div className="flex gap-1" role="group" aria-labelledby={`${testId}-label`} data-testid={testId}>
        {OPPONENT_COUNTS.map((count) => (
          <Button
            key={count}
            type="button"
            size="sm"
            variant={value === count ? 'default' : 'outline'}
            className="w-10"
            aria-pressed={value === count}
            data-testid={`${testId}-${count}`}
            onClick={() => onChange(count)}
          >
            {count}
          </Button>
        ))}
      </div>
    </div>
  );
}

function NewGame({ onJoinOnlineGame, onStartLocalGame, onStartOnlineGame }: NewGameProps) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<'create-online' | 'join-online' | null>(null);
  const [queuedLocalStart, setQueuedLocalStart] = useState(false);
  const [roomCode, setRoomCode] = useState('');
  const [selectedMode, setSelectedMode] = useState<NewGameMode>('local');
  const [stockSize, setStockSize] = useState<number>(() => getStoredStockSize());
  const [localSettings, setLocalSettings] = useState<LocalGameSettings>(() => loadLocalGameSettings());

  const updateLocalSettings = (patch: Partial<LocalGameSettings>) => {
    setLocalSettings((current) => ({ ...current, ...patch }));
  };

  const stockSizeSummary = `${stockSize} cartes par joueur`;
  const stockSizeDetail = `Pile de départ: ${stockSizeSummary}.`;
  const isBusy = pendingAction !== null;
  const isCreatingOnline = pendingAction === 'create-online';
  const isJoiningOnline = pendingAction === 'join-online';
  const selectedModeOption = MODE_OPTIONS.find((option) => option.key === selectedMode) ?? MODE_OPTIONS[0];
  const SelectedModeIcon = selectedModeOption.icon;

  const resetDialogState = () => {
    setErrorMessage(null);
    setPendingAction(null);
    setRoomCode('');
    setSelectedMode('local');
  };

  useEffect(() => {
    if (isOpen || !queuedLocalStart) {
      return;
    }

    const frameId = requestAnimationFrame(() => {
      onStartLocalGame();
      resetDialogState();
      setQueuedLocalStart(false);
    });

    return () => {
      cancelAnimationFrame(frameId);
    };
  }, [isOpen, onStartLocalGame, queuedLocalStart]);

  const handleStartOnline = async () => {
    setErrorMessage(null);
    setPendingAction('create-online');

    try {
      await onStartOnlineGame(stockSize);
      setIsOpen(false);
      resetDialogState();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Impossible de créer la partie.');
    } finally {
      setPendingAction(null);
    }
  };

  const handleJoinOnline = async () => {
    const normalizedRoomCode = normalizeRoomCode(roomCode);
    if (!isValidRoomCode(normalizedRoomCode)) {
      setErrorMessage(`Entrez un code de partie valide sur ${ROOM_CODE_LENGTH} lettres.`);
      return;
    }

    setErrorMessage(null);
    setPendingAction('join-online');

    try {
      await onJoinOnlineGame(normalizedRoomCode);
      setIsOpen(false);
      resetDialogState();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Impossible de rejoindre la partie.');
    } finally {
      setPendingAction(null);
    }
  };

  const handleStartLocal = () => {
    // Saved only now: a choice made in a dialog that is then dismissed must not
    // leak into the next « Rejouer ».
    saveLocalGameSettings(localSettings);
    setQueuedLocalStart(true);
    setIsOpen(false);
  };

  return (
    <div className="flex flex-wrap items-baseline gap-2">
      <Dialog
        open={isOpen}
        onOpenChange={(nextOpen) => {
          setIsOpen(nextOpen);
          if (nextOpen) {
            setStockSize(getStoredStockSize());
            setLocalSettings(loadLocalGameSettings());
            setSelectedMode('local');
          }
          if (!nextOpen) {
            resetDialogState();
          }
        }}
      >
        <DialogTrigger asChild>
          <Button size="sm" data-testid="new-game-trigger">
            Nouvelle partie
          </Button>
        </DialogTrigger>
        <DialogContent
          className="w-[min(32rem,calc(100vw-1rem))] max-h-[calc(100svh-1rem)] gap-3 overflow-y-auto p-3 sm:p-4"
          aria-description="new-game"
          data-testid="new-game-dialog"
        >
          <DialogHeader className="pr-10">
            <DialogTitle className="text-xl sm:text-2xl">Nouvelle partie</DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-3 gap-2" role="group" aria-label="Mode de partie">
            {MODE_OPTIONS.map((option) => {
              const ModeIcon = option.icon;
              const isSelected = option.key === selectedMode;

              return (
                <Button
                  key={option.key}
                  type="button"
                  size="sm"
                  variant={isSelected ? 'default' : 'outline'}
                  className="h-10 gap-1.5 px-2"
                  aria-pressed={isSelected}
                  data-testid={`new-game-mode-${option.key}`}
                  onClick={() => {
                    setSelectedMode(option.key);
                    setErrorMessage(null);
                  }}
                >
                  <ModeIcon className="size-4" />
                  <span className="truncate">{option.shortLabel}</span>
                </Button>
              );
            })}
          </div>

          {selectedMode !== 'join-online' ? (
            <section className="rounded-xl border bg-card/40 p-3 bg-secondary text-secondary-foreground">
              <div className="flex flex-col gap-1">
                <h2 className="text-sm font-medium">Paramètres</h2>
                <p className="text-xs text-muted-foreground">{stockSizeDetail}</p>
              </div>
              <div className="mt-2">
                <StockPileSizeSwitcher stockSize={stockSize} onStockSizeChange={setStockSize} />
              </div>
              {selectedMode === 'local' ? (
                <div className="mt-2 grid gap-2">
                  <OpponentCountPicker
                    label="Adversaires IA"
                    testId="new-game-opponent-count"
                    value={localSettings.opponentCount}
                    onChange={(count) => setLocalSettings(setOpponentCount(localSettings, 'opponentCount', count))}
                  />
                  <OpponentCountPicker
                    label="Adversaires humains"
                    testId="new-game-human-opponent-count"
                    value={localSettings.humanOpponentCount}
                    onChange={(count) => setLocalSettings(setOpponentCount(localSettings, 'humanOpponentCount', count))}
                  />
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm">Difficulté</span>
                    <Select
                      value={localSettings.aiDifficulty}
                      disabled={localSettings.opponentCount === 0}
                      onValueChange={(value) => updateLocalSettings({ aiDifficulty: value as AiDifficulty })}
                    >
                      <SelectTrigger
                        className="w-32 shrink-0"
                        aria-label="Difficulté de l’IA"
                        data-testid="new-game-ai-difficulty"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {AI_DIFFICULTIES.map((difficulty) => (
                          <SelectItem key={difficulty} value={difficulty}>
                            {AI_DIFFICULTY_LABELS[difficulty]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              ) : null}
            </section>
          ) : null}

          <section className="rounded-xl border bg-card/40 p-3 bg-secondary text-secondary-foreground">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/50 text-primary-foreground">
                <SelectedModeIcon className="size-5" />
              </div>
              <div className="min-w-0">
                <h2 className="font-medium">{selectedModeOption.title}</h2>
                <p
                  id={selectedMode === 'join-online' ? 'new-game-room-code-hint' : undefined}
                  className="mt-1 text-muted-sm text-pretty"
                >
                  {selectedMode === 'local' ? (
                    // Both texts share one grid cell, so the dialog keeps the height
                    // of the longer one whichever is shown.
                    <span className="grid">
                      {[selectedModeOption.description, PASS_AND_PLAY_DESCRIPTION].map((description) => {
                        const isShown =
                          (description === PASS_AND_PLAY_DESCRIPTION) === localSettings.humanOpponentCount > 0;

                        return (
                          <span
                            key={description}
                            className={isShown ? '[grid-area:1/1]' : 'invisible [grid-area:1/1]'}
                            aria-hidden={!isShown}
                          >
                            {description}
                          </span>
                        );
                      })}
                    </span>
                  ) : (
                    selectedModeOption.description
                  )}
                </p>
              </div>
            </div>

            {errorMessage ? (
              <Alert variant="destructive" className="bg-destructive/10 p-2 mt-2" data-testid="new-game-error">
                <AlertTitle>{errorMessage}</AlertTitle>
              </Alert>
            ) : null}
            {selectedMode === 'join-online' ? (
              <>
                <form
                  className="mt-3 grid gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void handleJoinOnline();
                  }}
                >
                  <label htmlFor="new-game-room-code" className="sr-only">
                    Code de partie
                  </label>
                  <Input
                    id="new-game-room-code"
                    data-testid="new-game-room-code-input"
                    value={roomCode}
                    onChange={(event) => {
                      setRoomCode(normalizeRoomCode(event.target.value));
                      setErrorMessage(null);
                    }}
                    placeholder="ABC"
                    maxLength={ROOM_CODE_LENGTH}
                    autoCapitalize="characters"
                    autoComplete="off"
                    enterKeyHint="go"
                    aria-describedby="new-game-room-code-hint"
                    className="h-11 font-mono text-base tracking-[0.28em] uppercase sm:text-sm"
                  />
                  <Button type="submit" className="min-w-28" disabled={isBusy} data-testid="new-game-join-online">
                    {isJoiningOnline ? (
                      <LoaderCircle data-icon="inline-start" className="animate-spin" />
                    ) : (
                      <Plug data-icon="inline-start" />
                    )}
                    Rejoindre
                  </Button>
                </form>
                <p className="mt-2 text-xs text-muted-foreground">Les paramètres de partie sont définis par l’hôte.</p>
              </>
            ) : (
              <Button
                type="button"
                className="mt-3 w-full"
                onClick={() => {
                  if (selectedMode === 'local') {
                    handleStartLocal();
                    return;
                  }

                  void handleStartOnline();
                }}
                disabled={isBusy}
                data-testid={selectedMode === 'local' ? 'new-game-start-local' : 'new-game-create-online'}
              >
                {selectedMode === 'local' ? (
                  <>
                    <Plus data-icon="inline-start" />
                    Jouer local
                  </>
                ) : (
                  <>
                    {isCreatingOnline ? (
                      <LoaderCircle data-icon="inline-start" className="animate-spin" />
                    ) : (
                      <Asterisk data-icon="inline-start" />
                    )}
                    Créer la partie
                  </>
                )}
              </Button>
            )}
          </section>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default NewGame;
