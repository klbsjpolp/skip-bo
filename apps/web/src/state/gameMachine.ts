import { assign, createMachine, fromPromise } from 'xstate';
import {
  gameReducer,
  getCompletedBuildPileCards,
  initialGameState,
  planPostPlayRefill,
  planStartOfTurnDraw,
  readDrawnCards,
  willPlayCardEmptyHand,
  type Card,
  type GameAction,
  type GameState,
} from '@skipbo/game-core';
import { computeBestMove } from '@/ai/computeBestMove';
import { DEFAULT_AI_DIFFICULTY, type AiDifficulty } from '@/ai/aiDifficulty';
import { createSeatDriver, isPassAndPlay, nameLocalSeats } from '@/game/passAndPlay';
import { animationGate } from '@/services/animationGate';
import { noopAnimationDriver, type AnimationDriver } from '@/services/animationDriver';

/**
 * Machine event envelope: a rules action plus the presentation-only
 * animation hint. `animationDuration` is a web-layer concern and rides on the
 * event, never on the `GameAction` itself (game-core stays presentation-free).
 */
export type LocalGameEvent =
  | (GameAction & { animationDuration?: number })
  /** The next human has the device in hand: show their cards. Pass-and-play only, no rule involved. */
  | { type: 'REVEAL_HAND' };

/**
 * Machine input: the presentation driver (the machine's actors animate only
 * through this injected handle) and the optional `aiHand` debug override
 * parsed by `lib/debugOverrides.ts`. Both default to inert values so the
 * machine runs headless in tests.
 */
export interface GameMachineInput {
  driver?: AnimationDriver;
  debugAiHand?: Card[] | null;
  /** Seats at the table, human included (2 to 4). Defaults to 2. */
  playerCount?: number;
  /** Humans sharing the device, seated first (default 1); the other seats are AIs. */
  humanCount?: number;
  /** Difficulty every AI seat plays at. Defaults to the AI's default profile. */
  aiDifficulty?: AiDifficulty;
}

/**
 * What the draw and bot actors hand back: the action they performed, the
 * state the reducer produced for it (which they animated), and how long the
 * animation takes.
 */
interface ActorOutput {
  action: GameAction;
  nextG: GameState;
  animationDuration: number;
}

const isActorOutput = (event: unknown): event is { output: ActorOutput } =>
  typeof event === 'object' && event !== null && 'output' in event;

export const gameMachine = createMachine(
  {
    id: 'skipbo',
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion
    types: {} as unknown as {
      context: {
        G: GameState;
        animationDuration: number;
        driver: AnimationDriver;
        debugAiHand: Card[] | null;
        aiDifficulty: AiDifficulty;
        /**
         * The seat whose turn last started with a draw. A bot turn that ends
         * on another AI seat (3 or 4 seats) starts that seat's turn — its
         * draw included — instead of letting it play on with the previous
         * seat's hand still short.
         */
        turnPlayerIndex: number;
        /**
         * The human seat the board is drawn for: the last human to have been
         * handed the turn. Always 0 with a single human.
         */
        viewerSeatIndex: number;
        /** Pass-and-play: the viewer has not turned their hand up yet this turn. */
        isAwaitingReveal: boolean;
      };
      events: LocalGameEvent;
      input: GameMachineInput | undefined;
    },
    context: ({ input }: { input: GameMachineInput | undefined }) => ({
      G: nameLocalSeats(initialGameState({ playerCount: input?.playerCount, humanCount: input?.humanCount })),
      animationDuration: 0,
      driver: input?.driver ?? noopAnimationDriver,
      debugAiHand: input?.debugAiHand ?? null,
      aiDifficulty: input?.aiDifficulty ?? DEFAULT_AI_DIFFICULTY,
      turnPlayerIndex: 0,
      viewerSeatIndex: 0,
      isAwaitingReveal: false,
    }),
    on: {
      DEBUG_WIN: {
        actions: 'apply',
        target: '.finished',
      },
    },
    initial: 'setup',
    states: {
      setup: {
        always: [{ target: 'botTurn', guard: 'isAITurn' }, { target: 'humanTurn' }],
      },

      humanTurn: {
        initial: 'handoff',
        states: {
          // With several humans on the device, the board turns to the next one
          // and waits, hand face down, until they ask to see it. The turn's
          // draw comes after, so no drawn card shows before then either.
          handoff: {
            entry: 'handOffDevice',
            always: { target: 'drawing', guard: 'isSingleHuman' },
            on: {
              REVEAL_HAND: {
                actions: 'revealHand',
                target: 'drawing',
              },
            },
          },
          drawing: {
            invoke: {
              src: 'drawService',
              input: ({ context }) => ({
                G: context.G,
                driver: createSeatDriver(context.driver, context.viewerSeatIndex, context.G.players.length),
                debugAiHand: context.debugAiHand,
              }),
              onDone: {
                actions: 'applyDrawAndStoreAnimation',
                target: 'drawAnimating',
              },
            },
          },
          drawAnimating: {
            invoke: {
              src: 'animationGate',
              input: ({ context }) => ({
                duration: context.animationDuration,
                waitForAnimations: context.driver.waitForAnimations,
              }),
              onDone: {
                target: 'ready',
              },
            },
          },
          ready: {
            always: [
              { target: '#skipbo.finished', guard: 'hasWinner' },
              { target: '#skipbo.botTurn', guard: 'isAITurn' },
              // The turn passed to another human.
              { target: 'handoff', guard: 'isNewTurn' },
            ],
            on: {
              INIT: {
                actions: 'apply',
                target: '#skipbo.setup',
              },
              SELECT_CARD: {
                actions: 'apply',
                guard: 'isHumanAction',
              },
              CLEAR_SELECTION: {
                actions: 'apply',
                guard: 'isHumanAction',
              },
              PLAY_CARD: {
                actions: 'applyAndStoreAnimation',
                target: 'humanActionAnimating',
                guard: 'isHumanAction',
              },
              DISCARD_CARD: {
                actions: 'applyAndStoreAnimation',
                target: 'humanActionAnimating',
                guard: 'isHumanAction',
              },
              END_TURN: {
                actions: 'apply',
                target: '#skipbo.setup',
              },
              DEBUG_FILL_BUILD_PILE: {
                actions: 'apply',
                guard: 'isHumanAction',
              },
              DEBUG_FILL_HAND_SKIPBO: {
                actions: 'apply',
                guard: 'isHumanAction',
              },
              DEBUG_CLEAR_STOCK_PILE: {
                actions: 'apply',
                guard: 'isHumanAction',
              },
              DEBUG_DRAIN_DECK: {
                actions: 'apply',
                guard: 'isHumanAction',
              },
              DEBUG_CLEAR_AI_STOCK_PILE: {
                // Reducer empties the AI stock to a single Skip-Bo and hands the
                // turn to the AI; route into botTurn so it plays that card and wins.
                actions: 'apply',
                target: '#skipbo.botTurn',
                guard: 'hasAISeat',
              },
              RESET: {
                actions: 'apply',
                target: '#skipbo.setup',
              },
            },
          },
          humanActionAnimating: {
            // Allow further human actions while animations are still in flight.
            // The animationGate keeps waiting on `waitForAnimations()`, which
            // covers any animation queued during this state. We deliberately omit
            // `target` on PLAY_CARD/DISCARD_CARD/SELECT_CARD/CLEAR_SELECTION so
            // xstate v5 doesn't re-invoke `animationGate` on every chained action
            // (a re-invoke would cancel the in-flight gate and reset the
            // minimum-duration timer).
            on: {
              SELECT_CARD: {
                actions: 'apply',
                guard: 'isHumanAction',
              },
              CLEAR_SELECTION: {
                actions: 'apply',
                guard: 'isHumanAction',
              },
              PLAY_CARD: {
                actions: 'applyAndStoreAnimation',
                guard: 'isHumanAction',
              },
              DISCARD_CARD: {
                actions: 'applyAndStoreAnimation',
                guard: 'isHumanAction',
              },
            },
            invoke: {
              src: 'animationGate',
              input: ({ context }) => ({
                duration: context.animationDuration,
                waitForAnimations: context.driver.waitForAnimations,
              }),
              onDone: {
                target: 'ready',
              },
            },
          },
        },
      },

      botTurn: {
        initial: 'drawing',
        states: {
          drawing: {
            invoke: {
              src: 'drawService',
              input: ({ context }) => ({
                G: context.G,
                driver: createSeatDriver(context.driver, context.viewerSeatIndex, context.G.players.length),
                debugAiHand: context.debugAiHand,
              }),
              onDone: {
                actions: 'applyDrawAndStoreAnimation',
                target: 'drawAnimating',
              },
            },
          },
          drawAnimating: {
            invoke: {
              src: 'animationGate',
              input: ({ context }) => ({
                duration: context.animationDuration,
                waitForAnimations: context.driver.waitForAnimations,
              }),
              onDone: {
                target: 'ready',
              },
            },
          },
          ready: {
            always: [
              { target: '#skipbo.finished', guard: 'hasWinner' },
              { target: '#skipbo.humanTurn', guard: 'isHumanTurn' },
              { target: 'thinking' },
            ],
          },
          thinking: {
            invoke: {
              src: 'botService',
              input: ({ context }) => ({
                G: context.G,
                driver: createSeatDriver(context.driver, context.viewerSeatIndex, context.G.players.length),
                aiDifficulty: context.aiDifficulty,
              }),
              onDone: {
                actions: 'applyBotAndStoreAnimation',
                target: 'animating',
              },
            },
          },
          animating: {
            invoke: {
              src: 'animationGate',
              input: ({ context }) => ({
                duration: context.animationDuration,
                waitForAnimations: context.driver.waitForAnimations,
              }),
              onDone: {
                target: 'checkState',
              },
            },
          },
          checkState: {
            always: [
              { target: '#skipbo.finished', guard: 'hasWinner' },
              { target: '#skipbo.humanTurn', guard: 'isHumanTurn' },
              // The bot ended its turn and the next seat is an AI too: that
              // seat's turn starts with its own draw (turn boundary, never in
              // END_TURN — runtime-invariants.md).
              { target: 'drawing', guard: 'isNewTurn' },
              { target: 'thinking' },
            ],
          },
        },
      },

      finished: {
        on: {
          INIT: {
            target: 'setup',
            actions: 'apply',
          },
          RESET: {
            target: 'setup',
            actions: 'apply',
          },
        },
      },
    },
  },
  {
    actions: {
      apply: assign({
        G: ({ context, event }) => {
          if (event && typeof event === 'object' && 'type' in event && event.type !== 'REVEAL_HAND') {
            return gameReducer(context.G, event);
          }
          return context.G;
        },
      }),
      applyBotAndStoreAnimation: assign({
        // The bot actor already ran the reducer to animate the cards it dealt
        // (D-008); applying the action again would reshuffle differently.
        G: ({ context, event }) => (isActorOutput(event) ? event.output.nextG : context.G),
        animationDuration: ({ event }) => (isActorOutput(event) ? event.output.animationDuration : 0),
      }),
      applyAndStoreAnimation: assign({
        G: ({ context, event }) => {
          if (event && typeof event === 'object' && 'type' in event && event.type !== 'REVEAL_HAND') {
            return gameReducer(context.G, event);
          }
          return context.G;
        },
        animationDuration: ({ event }) => ('animationDuration' in event ? (event.animationDuration ?? 0) : 0),
      }),
      applyDrawAndStoreAnimation: assign({
        // Same as the bot actor: the draw actor returns the state it animated.
        G: ({ context, event }) => (isActorOutput(event) ? event.output.nextG : context.G),
        animationDuration: ({ event }) => (isActorOutput(event) ? event.output.animationDuration : 0),
        turnPlayerIndex: ({ context }) => context.G.currentPlayerIndex,
      }),
      handOffDevice: assign({
        viewerSeatIndex: ({ context }) => context.G.currentPlayerIndex,
        isAwaitingReveal: ({ context }) => isPassAndPlay(context.G),
      }),
      revealHand: assign({ isAwaitingReveal: false }),
    },
    guards: {
      // A discard passes the turn before its animation lands: until the next
      // human's turn really starts, nobody may act.
      isHumanAction: ({ context }) =>
        !context.G.players[context.G.currentPlayerIndex].isAI &&
        context.G.currentPlayerIndex === context.turnPlayerIndex,
      isSingleHuman: ({ context }) => !isPassAndPlay(context.G),
      hasAISeat: ({ context }) => context.G.players.some((player) => player.isAI),
      isAITurn: ({ context }) => context.G.players[context.G.currentPlayerIndex].isAI && !context.G.gameIsOver,
      isHumanTurn: ({ context }) => !context.G.players[context.G.currentPlayerIndex].isAI || context.G.gameIsOver,
      hasWinner: ({ context }) => context.G.gameIsOver,
      isNewTurn: ({ context }) => context.G.currentPlayerIndex !== context.turnPlayerIndex,
    },
    actors: {
      animationGate,
      botService: fromPromise(
        async ({ input }: { input: { G: GameState; driver: AnimationDriver; aiDifficulty?: AiDifficulty } }) => {
          const { driver } = input;
          const action = await computeBestMove(input.G, { difficulty: input.aiDifficulty });
          const nextG = gameReducer(input.G, action);
          const completedBuildPileCards =
            action.type === 'PLAY_CARD' ? getCompletedBuildPileCards(input.G, action.buildPile) : null;
          let animationDuration = 0;

          // Check if PLAY_CARD will empty the hand and trigger draw animations
          if (action.type === 'PLAY_CARD' && willPlayCardEmptyHand(input.G)) {
            // First trigger the play card animation. animateMove is synchronous —
            // the actual wait happens via waitForAnimations().
            if (input.G.selectedCard) {
              driver.animateMove(input.G, action);
              await driver.waitForAnimations();
            }

            const completionAnimationDuration =
              action.type === 'PLAY_CARD' && completedBuildPileCards
                ? driver.animateCompletion(
                    input.G,
                    action.buildPile,
                    completedBuildPileCards,
                    input.G.completedBuildPiles.length,
                  )
                : 0;

            animationDuration = completionAnimationDuration;

            // Then trigger draw animations for the hand refill, showing the
            // cards the reducer actually dealt.
            if (input.G.selectedCard?.source === 'hand') {
              const { handIndices, reshuffle } = planPostPlayRefill(input.G, action.buildPile);
              const cards = readDrawnCards(nextG.players[input.G.currentPlayerIndex].hand, handIndices);

              if (cards.length > 0) {
                animationDuration = Math.max(
                  animationDuration,
                  await driver.animateDraws(
                    input.G.currentPlayerIndex,
                    cards,
                    handIndices,
                    500,
                    completionAnimationDuration,
                    reshuffle,
                  ),
                );
              }
            }
          } else {
            // Trigger animation for other AI actions that need it. animateMove is
            // synchronous — the actual wait happens via waitForAnimations().
            if ((action.type === 'PLAY_CARD' || action.type === 'DISCARD_CARD') && input.G.selectedCard) {
              driver.animateMove(input.G, action);
              await driver.waitForAnimations();
            }

            if (action.type === 'PLAY_CARD' && completedBuildPileCards) {
              animationDuration = driver.animateCompletion(
                input.G,
                action.buildPile,
                completedBuildPileCards,
                input.G.completedBuildPiles.length,
              );
            }
          }

          return { action, nextG, animationDuration } satisfies ActorOutput;
        },
      ),
      drawService: fromPromise(
        async ({ input }: { input: { G: GameState; driver: AnimationDriver; debugAiHand: Card[] | null } }) => {
          const gameState = input.G;
          const player = gameState.players[gameState.currentPlayerIndex];

          // Debug override parsed at machine setup (lib/debugOverrides.ts).
          if (player.isAI && input.debugAiHand) {
            const action: GameAction = { type: 'DEBUG_SET_AI_HAND', hand: input.debugAiHand };
            return { action, nextG: gameReducer(gameState, action), animationDuration: 0 } satisfies ActorOutput;
          }

          // The turn-boundary rule (turn starts → current player draws) lives in
          // game-core's planStartOfTurnDraw, shared with the online runtime.
          const { action, plan } = planStartOfTurnDraw(gameState);
          const nextG = gameReducer(gameState, action);
          const cards = readDrawnCards(nextG.players[gameState.currentPlayerIndex].hand, plan.handIndices);
          let animationDuration = 0;

          if (cards.length > 0) {
            animationDuration = await input.driver.animateDraws(
              gameState.currentPlayerIndex,
              cards,
              plan.handIndices,
              500,
              0,
              plan.reshuffle,
            );
          }

          return { action, nextG, animationDuration } satisfies ActorOutput;
        },
      ),
    },
  },
);
