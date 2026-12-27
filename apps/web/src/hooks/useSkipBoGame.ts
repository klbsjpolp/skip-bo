import React, { useCallback, useMemo, useRef } from 'react';
import { useMachine } from '@xstate/react';
import { canPlayCard, readDrawnCards, type Card, type GameState, type MoveResult } from '@skipbo/game-core';
import { gameMachine } from '@/state/gameMachine';
import { useDebugActions } from '@/game/debugActions';
import { preparePlayCardIntent, prepareDiscardCardIntent } from '@/game/moveIntents';
import { isPassAndPlay, rotateToSeat, type HandCover } from '@/game/passAndPlay';
import { startDiscardCardAnimation, startPlayCardAnimation } from '@/game/moveAnimations';
import { HAND_TURN_DOWN_MS } from '@/services/handoffAnimationService';
import { getAiHandOverride } from '@/lib/debugOverrides';
import { useCardAnimation } from '@/contexts/useCardAnimation.ts';
import { getSeatName } from '@/game/seatLayout';
import { LOCAL_PLAYER_INDEX } from '@/game/pileIntents';
import { loadLocalGameSettings } from '@/state/localGameSettings';

export interface UseSkipBoGameOptions {
  /**
   * Seats to deal, human included. Overrides the stored local game settings —
   * the online lobby's inert backdrop board stays heads-up whatever the player
   * last picked for local games, with a single human.
   */
  playerCount?: number;
}

/** The state as the board draws it: the seat using the device comes first. */
const readBoard = ({ G, viewerSeatIndex }: { G: GameState; viewerSeatIndex: number }): GameState =>
  rotateToSeat(G, viewerSeatIndex);

export function useSkipBoGame({ playerCount }: UseSkipBoGameOptions = {}) {
  const { driver } = useCardAnimation();
  // Machine input is read once at actor creation; the driver from context is
  // stable for the provider's lifetime, and the aiHand debug override is
  // parsed here (lib/debugOverrides.ts) so the machine never touches the URL.
  // Local game settings are read here too, once per mount: every new local
  // game remounts the screen (App's `localSessionVersion`).
  const [machineInput] = React.useState(() => {
    const { opponentCount, humanOpponentCount, aiDifficulty } = loadLocalGameSettings();
    const seats =
      playerCount === undefined
        ? { playerCount: 1 + humanOpponentCount + opponentCount, humanCount: 1 + humanOpponentCount }
        : { playerCount, humanCount: 1 };
    return { driver, debugAiHand: getAiHandOverride(), ...seats, aiDifficulty };
  });
  const [snapshot, dispatch, actorRef] = useMachine(gameMachine, { input: machineInput });
  const { G, viewerSeatIndex, isAwaitingReveal } = snapshot.context;
  // Everything below works on the board's view of the game, never on the
  // machine's seat order: selections and moves carry no seat, and animations
  // look seats up by where the board draws them.
  const state = useMemo(() => readBoard({ G, viewerSeatIndex }), [G, viewerSeatIndex]);
  const stateRef = useRef<GameState>(state);
  const interactionLockRef = useRef(false);

  React.useLayoutEffect(() => {
    stateRef.current = state;
  }, [state]);

  /* wrappers compatibles avec l'UI existante */
  const initializeGame = useCallback(() => {
    dispatch({ type: 'INIT' });
  }, [dispatch]);

  const {
    debugFillBuildPile,
    debugFillHandSkipBo,
    debugClearStockPile,
    debugClearAiStockPile,
    debugDrainDeck,
    debugWin,
  } = useDebugActions(dispatch);

  // Animations are decoupled from the interaction lock: the user can keep
  // selecting and playing cards while previous animations are still in flight.
  // The lock is held only for the synchronous body of playCard/discardCard so
  // two concurrent dispatches can't race on the same selectedCard.
  const isInteractionBlocked = useCallback(() => interactionLockRef.current, []);

  const selectCard = useCallback(
    (source: 'hand' | 'stock' | 'discard', index: number, discardPileIndex?: number) => {
      if (isInteractionBlocked()) {
        return;
      }

      dispatch({ type: 'SELECT_CARD', source, index, discardPileIndex });
      // XState processes events synchronously, so the actor already has the new
      // state. Eagerly sync stateRef so that playCard/discardCard called in the
      // same synchronous turn (e.g. drag-drop: selectCard then immediately
      // playCard from pointerup) read the updated selectedCard instead of the
      // stale snapshot that React hasn't committed yet.
      stateRef.current = readBoard(actorRef.getSnapshot().context);
    },
    [dispatch, isInteractionBlocked, actorRef],
  );

  const playCard = useCallback(
    async (buildPile: number): Promise<MoveResult> => {
      const currentState = stateRef.current;

      if (isInteractionBlocked()) {
        return { success: false, message: 'Action en cours' };
      }

      // Validate and plan the move (refill + pile completion) before dispatching
      const intent = preparePlayCardIntent(currentState, buildPile);
      if (!intent.valid) {
        return { success: false, message: intent.error };
      }

      const { completedBuildPileCards } = intent;
      const { handIndices: refillHandIndices, reshuffle } = intent.refillPlan;

      interactionLockRef.current = true;

      // Fire the play animation (and pile-completion retreat) immediately; the
      // dispatch happens right after, so further user actions (select / play /
      // discard) aren't blocked by the visual animation. Cards in flight are
      // masked at source/target via `isCardBeingAnimated` in PlayerArea/CenterArea.
      const { playAnimationDuration, completionAnimationDuration } = startPlayCardAnimation(
        currentState,
        buildPile,
        completedBuildPileCards,
        driver,
      );

      // completionAnimationDuration already includes playAnimationDuration as its baseDelay,
      // so when there is a completion the refill must wait until all retreat cards have landed.
      // Without a completion, the refill just waits for the play animation itself.
      const refillBaseDelay = completedBuildPileCards ? completionAnimationDuration : playAnimationDuration;
      const drawAnimationDuration =
        refillHandIndices.length > 0
          ? driver.calculateDrawsDuration(
              currentState.currentPlayerIndex,
              refillHandIndices,
              500,
              refillBaseDelay,
              reshuffle,
            )
          : 0;

      // Dispatch immediately. The xstate machine transitions to
      // humanActionAnimating, but it now permits further human actions while the
      // animationGate waits on `waitForAnimations()` for every queued animation.
      dispatch({
        type: 'PLAY_CARD',
        buildPile,
        animationDuration: Math.max(completionAnimationDuration, drawAnimationDuration),
      });

      // The reducer dealt the refill (shuffling the Retrait in if it had to), so
      // animate the cards it actually dealt rather than predicting them (D-008).
      const refillCards = readDrawnCards(
        readBoard(actorRef.getSnapshot().context).players[currentState.currentPlayerIndex].hand,
        refillHandIndices,
      );
      if (refillCards.length > 0) {
        void driver
          .animateDraws(
            currentState.currentPlayerIndex,
            refillCards,
            refillHandIndices,
            500,
            refillBaseDelay,
            reshuffle,
          )
          .catch((error) => {
            console.warn('Draw animation failed, continuing with game logic:', error);
          });
      }
      interactionLockRef.current = false;
      return { success: true, message: 'Carte jouée' };
    },
    [dispatch, isInteractionBlocked, driver, actorRef],
  );

  const discardCard = useCallback(
    async (discardPile: number): Promise<MoveResult> => {
      const currentState = stateRef.current;

      if (isInteractionBlocked()) {
        return { success: false, message: 'Action en cours' };
      }

      const intent = prepareDiscardCardIntent(currentState);
      if (!intent.valid) {
        return { success: false, message: intent.error };
      }

      interactionLockRef.current = true;

      // Trigger discard animation, then dispatch immediately. The animation runs
      // in parallel; the discard ends the human turn (currentPlayerIndex flips),
      // so the xstate guard `isHumanAction` will reject any stray action — but
      // selections / plays issued *before* the discard ran can still complete
      // their visual animations because the animationGate keeps waiting on
      // `waitForAnimations()` until the queue is empty.
      const discardAnimationDuration = startDiscardCardAnimation(currentState, discardPile, driver);

      // Pass-and-play turns the hand over at the same time: the board must not
      // move on to the next player before both are done.
      const animationDuration = isPassAndPlay(currentState)
        ? Math.max(discardAnimationDuration, HAND_TURN_DOWN_MS)
        : discardAnimationDuration;

      dispatch({ type: 'DISCARD_CARD', discardPile, animationDuration });
      interactionLockRef.current = false;
      return { success: true, message: 'Carte défaussée' };
    },
    [dispatch, isInteractionBlocked, driver],
  );

  const clearSelection = useCallback(() => {
    if (isInteractionBlocked()) {
      return;
    }

    dispatch({ type: 'CLEAR_SELECTION' });
  }, [dispatch, isInteractionBlocked]);

  const canPlayCardWrapper = useCallback((card: Card, buildPileIndex: number, gameState: GameState) => {
    return canPlayCard(card, buildPileIndex, gameState);
  }, []);

  const getLatestGameState = useCallback(() => stateRef.current, []);

  const revealHand = useCallback(() => dispatch({ type: 'REVEAL_HAND' }), [dispatch]);

  // Several humans, one screen: the hand at the bottom shows only while its
  // player is taking their turn and has asked to see it.
  const handCover = useMemo<HandCover | undefined>(() => {
    const isTheirTurn = state.currentPlayerIndex === LOCAL_PLAYER_INDEX;
    if (!isPassAndPlay(state) || state.gameIsOver || (isTheirTurn && !isAwaitingReveal)) return undefined;
    return {
      playerName: getSeatName(state.players, LOCAL_PLAYER_INDEX),
      onReveal: isTheirTurn ? revealHand : null,
    };
  }, [state, isAwaitingReveal, revealHand]);

  return {
    gameState: state,
    /** The same game in its fixed seat order, for whoever follows seats over time (the stats). */
    seatOrderedGameState: G,
    handCover,
    initializeGame,
    debugFillBuildPile,
    debugFillHandSkipBo,
    debugClearStockPile,
    debugClearAiStockPile,
    debugDrainDeck,
    debugWin,
    selectCard,
    playCard,
    discardCard,
    clearSelection,
    canPlayCard: canPlayCardWrapper,
    getLatestGameState,
  };
}
