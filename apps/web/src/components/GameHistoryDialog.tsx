import { ArrowLeft, History, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';

import { AI_DIFFICULTIES, AI_DIFFICULTY_LABELS, type AiDifficulty } from '@/ai/aiDifficulty';
import { GameStatsDetails } from '@/components/GameStatsDialog';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  formatAverage,
  formatClock,
  formatGameDate,
  formatMode,
  formatOpponentCount,
  formatOpponents,
  formatOptionalClock,
  formatOutcome,
  formatPercent,
} from '@/lib/gameStatsFormat';
import { cn } from '@/lib/utils';
import type { GameStatsRecord } from '@/monitoring/gameStats';
import { clearGameStatsHistory, loadGameStatsHistory } from '@/state/gameStatsHistory';
import {
  DEFAULT_GAME_HISTORY_FILTER,
  filterGameRecords,
  getLocalFilterOptions,
  summarizeGameRecords,
  toGameHistoryEntries,
  toGameHistoryEntry,
  type GameHistoryEntry,
  type GameHistoryFilter,
  type GameOutcome,
} from '@/state/gameStatsSummary';

const MODE_FILTERS: { value: GameHistoryFilter['mode']; label: string }[] = [
  { value: 'all', label: 'Toutes' },
  { value: 'local', label: 'Local' },
  { value: 'online', label: 'En ligne' },
];

const OUTCOME_BADGE_CLASSES: Record<GameOutcome, string> = {
  win: 'bg-success text-success-foreground',
  loss: 'bg-secondary text-secondary-foreground',
  unknown: 'border border-current',
};

interface FilterOption<T> {
  value: T;
  label: string;
}

interface FilterGroupProps<T> {
  label: string;
  options: FilterOption<T>[];
  selected: T;
  testId: string;
  onSelect: (value: T) => void;
}

function FilterGroup<T extends string | number>({ label, options, selected, testId, onSelect }: FilterGroupProps<T>) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={label} data-testid={testId}>
      {options.map((option) => {
        const isSelected = option.value === selected;
        return (
          <Button
            key={String(option.value)}
            type="button"
            size="sm"
            variant={isSelected ? 'default' : 'outline'}
            className="h-8 px-2.5"
            aria-pressed={isSelected}
            onClick={() => onSelect(option.value)}
          >
            {option.label}
          </Button>
        );
      })}
    </div>
  );
}

function StatTile({ label, value, testId }: { label: string; value: string; testId: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-lg border bg-secondary/40 px-3 py-2" data-testid={testId}>
      <span className="text-xs uppercase tracking-wide text-muted-foreground/80">{label}</span>
      <span className="text-sm font-medium tabular-nums">{value}</span>
    </div>
  );
}

function HistoryRow({ entry, onOpen }: { entry: GameHistoryEntry; onOpen: () => void }) {
  return (
    <li>
      {/* No colour utilities inside: themes (Minecraft) set the dialog's button
          text colour, so the secondary line dims with opacity instead. */}
      <button
        type="button"
        className="flex w-full items-center gap-3 rounded-lg border border-input bg-background px-3 py-2 text-left text-sm transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
        data-testid="game-history-entry"
        data-outcome={entry.outcome}
        onClick={onOpen}
      >
        <span
          className={cn('shrink-0 rounded-md px-1.5 py-0.5 text-xs font-medium', OUTCOME_BADGE_CLASSES[entry.outcome])}
        >
          {formatOutcome(entry.outcome, entry.winnerName)}
        </span>
        <span className="flex min-w-0 grow flex-col">
          <span className="truncate font-medium">{formatGameDate(entry.endedAt)}</span>
          <span className="truncate text-xs opacity-80">
            {formatMode(entry.mode)} · {formatOpponents(entry)}
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end tabular-nums">
          <span>{formatClock(entry.durationMs)}</span>
          {entry.cardsLeft !== null ? (
            <span className="text-xs opacity-80">
              {entry.cardsLeft} carte{entry.cardsLeft > 1 ? 's' : ''} restante{entry.cardsLeft > 1 ? 's' : ''}
            </span>
          ) : null}
        </span>
      </button>
    </li>
  );
}

/**
 * Statistics & history screen: aggregates over the games saved on this device
 * (`gameStatsHistory`) and the list of recent games, each opening the same
 * per-game summary as the victory screen. The history is re-read every time
 * the dialog opens, so a game finished meanwhile is always included.
 */
export function GameHistoryDialog() {
  const [isOpen, setIsOpen] = useState(false);
  const [records, setRecords] = useState<GameStatsRecord[]>([]);
  const [filter, setFilter] = useState<GameHistoryFilter>(DEFAULT_GAME_HISTORY_FILTER);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isConfirmingClear, setIsConfirmingClear] = useState(false);

  const filtered = useMemo(() => filterGameRecords(records, filter), [records, filter]);
  const summary = useMemo(() => summarizeGameRecords(filtered), [filtered]);
  const entries = useMemo(() => toGameHistoryEntries(filtered), [filtered]);
  const localOptions = useMemo(() => getLocalFilterOptions(records, AI_DIFFICULTIES), [records]);
  const selectedRecord = selectedId ? (records.find((record) => record.id === selectedId) ?? null) : null;

  const handleOpenChange = (nextOpen: boolean) => {
    setIsOpen(nextOpen);
    if (nextOpen) {
      setRecords(loadGameStatsHistory());
      setFilter(DEFAULT_GAME_HISTORY_FILTER);
    }
    setSelectedId(null);
    setIsConfirmingClear(false);
  };

  const handleClear = () => {
    clearGameStatsHistory();
    setRecords([]);
    setFilter(DEFAULT_GAME_HISTORY_FILTER);
    setIsConfirmingClear(false);
  };

  const winsValue =
    summary.decidedGames > 0 ? `${summary.wins} · ${formatPercent(summary.winRate)}` : formatPercent(null);

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-9 w-8 gap-1.5 border-input bg-input/75 px-0 text-input-foreground shadow-xs sm:w-auto sm:px-2.5"
          aria-label="Historique des parties"
          data-testid="game-history-trigger"
        >
          <History className="size-4" aria-hidden />
          <span className="hidden sm:inline">Historique</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[min(40rem,calc(100vw-1rem))] gap-3 p-3 sm:p-5" data-testid="game-history-dialog">
        {selectedRecord ? (
          <>
            <DialogHeader className="pr-10">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  aria-label="Retour à l’historique"
                  data-testid="game-history-back"
                  onClick={() => setSelectedId(null)}
                >
                  <ArrowLeft className="size-4" aria-hidden />
                </Button>
                <DialogTitle>Partie du {formatGameDate(selectedRecord.endedAt)}</DialogTitle>
              </div>
              <DialogDescription>
                {formatMode(selectedRecord.mode)} · {formatOpponents(toGameHistoryEntry(selectedRecord))}
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-3" data-testid="game-history-detail">
              <GameStatsDetails record={selectedRecord} />
            </div>
          </>
        ) : (
          <>
            <DialogHeader className="pr-10">
              <DialogTitle className="text-xl sm:text-2xl">Statistiques</DialogTitle>
              <DialogDescription>
                {records.length > 0
                  ? `${records.length} partie${records.length > 1 ? 's' : ''} enregistrée${records.length > 1 ? 's' : ''} sur cet appareil.`
                  : 'Les parties terminées sur cet appareil apparaîtront ici.'}
              </DialogDescription>
            </DialogHeader>

            {records.length === 0 ? (
              <section
                className="flex flex-col items-center gap-2 rounded-xl border bg-secondary/40 p-6 text-center"
                data-testid="game-history-empty"
              >
                <History className="size-8 opacity-60" aria-hidden />
                <p className="font-medium">Aucune partie enregistrée</p>
                <p className="text-muted-sm text-pretty">
                  Terminez une partie, en local ou en ligne, pour voir vos statistiques.
                </p>
              </section>
            ) : (
              <>
                <div className="flex flex-col gap-2">
                  <FilterGroup
                    label="Mode de partie"
                    testId="game-history-filter-mode"
                    options={MODE_FILTERS}
                    selected={filter.mode}
                    onSelect={(mode) => setFilter({ ...DEFAULT_GAME_HISTORY_FILTER, mode })}
                  />
                  {filter.mode === 'local' && localOptions.opponentCounts.length > 1 ? (
                    <FilterGroup<GameHistoryFilter['opponentCount']>
                      label="Nombre d’adversaires"
                      testId="game-history-filter-opponents"
                      options={[
                        { value: 'all', label: 'Tous adversaires' },
                        ...localOptions.opponentCounts.map((count) => ({
                          value: count,
                          label: formatOpponentCount(count),
                        })),
                      ]}
                      selected={filter.opponentCount}
                      onSelect={(opponentCount) => setFilter({ ...filter, opponentCount })}
                    />
                  ) : null}
                  {filter.mode === 'local' && localOptions.aiDifficulties.length > 1 ? (
                    <FilterGroup<'all' | AiDifficulty>
                      label="Difficulté de l’IA"
                      testId="game-history-filter-difficulty"
                      options={[
                        { value: 'all', label: 'Toutes difficultés' },
                        ...localOptions.aiDifficulties.map((difficulty) => ({
                          value: difficulty,
                          label: AI_DIFFICULTY_LABELS[difficulty],
                        })),
                      ]}
                      selected={filter.aiDifficulty}
                      onSelect={(aiDifficulty) => setFilter({ ...filter, aiDifficulty })}
                    />
                  ) : null}
                </div>

                {filtered.length === 0 ? (
                  <p className="text-muted-sm py-4 text-center" data-testid="game-history-filter-empty">
                    Aucune partie ne correspond à ces filtres.
                  </p>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-testid="game-history-summary">
                      <StatTile label="Parties" value={String(summary.gamesPlayed)} testId="stat-games-played" />
                      <StatTile label="Victoires" value={winsValue} testId="stat-wins" />
                      <StatTile
                        label="Série en cours"
                        value={String(summary.currentWinStreak)}
                        testId="stat-current-streak"
                      />
                      <StatTile
                        label="Meilleure série"
                        value={String(summary.bestWinStreak)}
                        testId="stat-best-streak"
                      />
                      <StatTile
                        label="Durée moyenne"
                        value={formatOptionalClock(summary.averageDurationMs)}
                        testId="stat-average-duration"
                      />
                      <StatTile
                        label="Victoire moyenne"
                        value={formatOptionalClock(summary.averageWinDurationMs)}
                        testId="stat-average-win-duration"
                      />
                      <StatTile
                        label="Victoire la plus rapide"
                        value={formatOptionalClock(summary.fastestWinDurationMs)}
                        testId="stat-fastest-win"
                      />
                      <StatTile
                        label="Tours par partie"
                        value={formatAverage(summary.averageTurns)}
                        testId="stat-average-turns"
                      />
                    </div>

                    <div className="flex flex-col gap-2">
                      <h2 id="game-history-list-title" className="text-sm font-medium">
                        Parties récentes
                      </h2>
                      <ul className="flex flex-col gap-1.5" data-testid="game-history-list">
                        {entries.map((entry) => (
                          <HistoryRow key={entry.id} entry={entry} onOpen={() => setSelectedId(entry.id)} />
                        ))}
                      </ul>
                    </div>
                  </>
                )}

                {isConfirmingClear ? (
                  <div
                    className="flex flex-col gap-2 rounded-lg border border-destructive/60 bg-destructive/10 p-3"
                    role="group"
                    aria-labelledby="game-history-clear-title"
                    data-testid="game-history-clear-confirm"
                  >
                    <p id="game-history-clear-title" className="text-sm font-medium">
                      Effacer les {records.length} partie{records.length > 1 ? 's' : ''} enregistrée
                      {records.length > 1 ? 's' : ''} ? Cette action est définitive.
                    </p>
                    <div className="flex flex-wrap justify-end gap-2">
                      <Button type="button" variant="outline" size="sm" onClick={() => setIsConfirmingClear(false)}>
                        Annuler
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        data-testid="game-history-clear-confirm-button"
                        onClick={handleClear}
                      >
                        Effacer
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="gap-1.5"
                      data-testid="game-history-clear"
                      onClick={() => setIsConfirmingClear(true)}
                    >
                      <Trash2 className="size-4" aria-hidden />
                      Effacer l’historique
                    </Button>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
