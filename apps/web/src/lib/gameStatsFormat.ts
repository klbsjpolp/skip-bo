import { AI_DIFFICULTY_LABELS } from '@/ai/aiDifficulty';
import type { GameStatsMode } from '@/monitoring/gameStats';
import type { GameHistoryEntry, GameOutcome } from '@/state/gameStatsSummary';

/** French display strings for the game statistics screens. */

export const EMPTY_VALUE = '—';

export const formatClock = (ms: number): string => {
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return minutes > 0 ? `${minutes} min ${seconds.toString().padStart(2, '0')} s` : `${seconds} s`;
};

export const formatOptionalClock = (ms: number | null): string => (ms === null ? EMPTY_VALUE : formatClock(ms));

export const formatTime = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleTimeString('fr-FR', { timeStyle: 'short' });
};

export const formatGameDate = (iso: string): string => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });
};

const percentFormat = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 0 });
const averageFormat = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });

export const formatPercent = (ratio: number | null): string =>
  ratio === null ? EMPTY_VALUE : percentFormat.format(ratio);

export const formatAverage = (value: number | null): string =>
  value === null ? EMPTY_VALUE : averageFormat.format(value);

/** Mode label, on every statistics screen. */
export const formatMode = (mode: GameStatsMode): string => (mode === 'online' ? 'En ligne' : 'Local');

export const formatOpponentCount = (count: number): string => `${count} adversaire${count > 1 ? 's' : ''}`;

/**
 * "2 IA · Difficile" for a local game, every player's name when several humans
 * shared the device ("Joueur 1, Joueur 2, IA · Difficile"), the other players' names online.
 */
export const formatOpponents = (
  entry: Pick<GameHistoryEntry, 'mode' | 'opponentCount' | 'opponentNames' | 'humanCount' | 'aiDifficulty'>,
): string => {
  if (entry.mode === 'local') {
    const opponents = entry.humanCount > 1 ? entry.opponentNames.join(', ') : `${entry.opponentCount} IA`;
    return entry.aiDifficulty ? `${opponents} · ${AI_DIFFICULTY_LABELS[entry.aiDifficulty]}` : opponents;
  }
  return entry.opponentNames.length > 0 ? entry.opponentNames.join(', ') : formatOpponentCount(entry.opponentCount);
};

export const formatOutcome = (outcome: GameOutcome, winnerName: string | null): string => {
  if (outcome === 'win') return 'Victoire';
  if (outcome === 'loss') return 'Défaite';
  return winnerName ? `Gagnant : ${winnerName}` : EMPTY_VALUE;
};
