/**
 * Difficulty levels offered for local games against the AI.
 *
 * `hard` is the historical single profile (see `aiConfig.ts`); `easy` and
 * `normal` derive weaker profiles from it.
 */
export const AI_DIFFICULTIES = ['easy', 'normal', 'hard'] as const;

export type AiDifficulty = (typeof AI_DIFFICULTIES)[number];

export const AI_DIFFICULTY_LABELS: Record<AiDifficulty, string> = {
  easy: 'Facile',
  normal: 'Normal',
  hard: 'Difficile',
};

export const DEFAULT_AI_DIFFICULTY: AiDifficulty = 'hard';

export const isAiDifficulty = (value: unknown): value is AiDifficulty =>
  typeof value === 'string' && (AI_DIFFICULTIES as readonly string[]).includes(value);
