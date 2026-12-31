import { determineCombatResult, establishControl, endShowdown } from "./combat.ts";
import type { GameState, PlayerState } from "./types.ts";
import { board, keyword, other, passiveCount, rulesTextInstances } from "./queries.ts";
import {
  channel,
  cleanup,
  clearDamage,
  draw,
  emit,
  event,
  ready,
  expireCreatedCard,
  score,
  sourceOf,
  triggerBatchId,
} from "./runtime.ts";

/** The same resource pools expire at both end-of-turn and main-phase boundaries. */
function clearResourcePools(player: PlayerState): void {
  player.energy = 0;
  player.spellEnergy = 0;
  player.showdownEnergy = 0;
  player.unitEnergy = 0;
  player.spellPower = {};
  player.gearPower = {};
  player.permanentPlayPower = {};
  player.power = {};
}

function skipStartPhase(state: GameState, phase: NonNullable<GameState["startPhase"]>): boolean {
  const skipped = board(state, state.turnPlayer).some(
    (card) =>
      !card.attachedTo &&
      rulesTextInstances(state, card).some(
        ({ behavior }) =>
          behavior.skipStartPhases?.includes(phase) || (phase === "draw" && behavior.skipDrawPhase),
      ),
  );
  if (skipped) {
    const events = {
      awaken: "skippedAwakenPhase",
      beginning: "skippedBeginningPhase",
      channel: "skippedChannelPhase",
      draw: "skippedDrawPhase",
    } as const;
    event(state, { type: events[phase], player: state.turnPlayer });
  }
  return skipped;
}

export function startTurn(state: GameState): void {
  state.turn++;
  state.phase = "start";
  state.startPhase = undefined;
  state.priority = state.turnPlayer;
  state.players[state.turnPlayer].turns++;
  for (const player of ["p1", "p2"] as const) {
    const p = state.players[player];
    p.played = 0;
    p.playedTags = [];
    p.finalizedKinds = [];
    p.nonTokenGearPlayedThisTurn = 0;
    p.gearAbilitiesFinalizedThisTurn = 0;
    p.finalized = 0;
    p.finalizedCards = [];
    p.finalizedSpells = [];
    p.friendlySpellTargetLocations = [];
    p.nonTokenUnitPlayLocations = [];
    p.unitOrGearPlayLocations = [];
    p.unitOrGearFinalizationLocations = [];
    p.nonTokenUnitDeathLocations = [];
    p.battlefieldAbilitiesUsed = [];
    p.unitOrGearPlayedToBattlefield = false;
    p.enemyTargetsThisTurn = 0;
    p.enemyUnitTargetsThisTurn = 0;
    p.discardedThisTurn = 0;
    p.burnedThisTurn = 0;
    p.cardsDrawnThisTurn = 0;
    p.powerSpentThisTurn = 0;
    p.maximumSpellEnergySpentThisTurn = 0;
    p.xpGainedThisTurn = 0;
    p.unitsDiedThisTurn = 0;
    p.gearDiedThisTurn = 0;
    p.tokensDiedThisTurn = 0;
    p.unitsOrGearDiedThisTurn = 0;
    p.unitsDiedInBeginningThisTurn = 0;
    p.scored = [];
    p.conqueredThisTurn = [];
    p.holdPointsThisTurn = 0;
    p.enterReady = false;
  }
  if (!skipStartPhase(state, "awaken")) {
    state.startPhase = "awaken";
    ready(state, state.turnPlayer, board(state, state.turnPlayer), false);
  }
  for (const card of Object.values(state.cards)) {
    card.movesThisTurn = 0;
    card.conqueredThisTurn = false;
    card.usedAbilities = [];
  }
  state.chosenTriggerModes = [];
  state.performedTriggers = [];
  state.tasks = ["begin", "score", "channel", "draw", "main"];
  event(state, { type: "turn", player: state.turnPlayer, amount: state.turn });
}
export function beginEndingPhase(state: GameState): void {
  const player = state.turnPlayer;
  const turnPlayer = state.players[player];
  if (turnPlayer.pendingEndingPhaseSkips) {
    turnPlayer.pendingEndingPhaseSkips--;
    event(state, { type: "skippedEndingPhase", player });
    state.tasks = ["nextTurn"];
    return;
  }
  state.phase = "end";
  state.startPhase = undefined;
  for (const card of Object.values(state.cards))
    if (card.banishedPlayPermission?.player === player) card.banishedPlayPermission = undefined;
  if (turnPlayer.pendingEndingStepSkips) {
    turnPlayer.pendingEndingStepSkips--;
    event(state, { type: "skippedEndingStep", player });
  } else emit(state, "end", player);
  state.tasks = ["expire", "checkExpiration", "nextTurn"];
}
export function runTask(state: GameState): void {
  const p = state.players[state.turnPlayer];
  const task = state.tasks.shift();
  if (task === undefined) throw new Error("Engine task queue is empty");
  switch (task) {
    case "begin": {
      if (skipStartPhase(state, "beginning")) {
        p.skippedBeginningPhases = (p.skippedBeginningPhases ?? 0) + 1;
        if (state.tasks[0] === "score") state.tasks.shift();
        break;
      }
      const batch = new Set<string>();
      state.startPhase = "beginning";
      if (p.limitedOpeningDraw) {
        delete p.limitedOpeningDraw;
        draw(state, state.turnPlayer, 1);
      }
      emit(state, "begin", state.turnPlayer, undefined, undefined, { batchSeen: batch });
      for (const card of board(state, state.turnPlayer).filter(
        (card) =>
          keyword(state, card, "temporary") > 0 &&
          !board(state, card.controller).some(
            (source) =>
              !source.attachedTo &&
              source.location === card.location &&
              state.battlefields.some((field) => field.id === source.location) &&
              rulesTextInstances(state, source).some((text) => text.behavior.suppressTemporaryHere),
          ),
      )) {
        state.triggers.push({
          batch: triggerBatchId(state, batch),
          order: state.nextId,
          id: `trigger:${state.nextId++}`,
          controller: card.controller,
          source: sourceOf(card),
          ability: { effects: [{ type: "kill", to: "self" }] },
        });
      }
      break;
    }
    case "score":
      if (p.pendingScoringSkips) {
        p.pendingScoringSkips--;
        event(state, { type: "skippedScoringStep", player: state.turnPlayer });
        break;
      }
      for (const field of state.battlefields)
        if (field.controller === state.turnPlayer && !state.winner)
          score(state, state.turnPlayer, field.id, "hold");
      break;
    case "channel":
      if (skipStartPhase(state, "channel")) {
        p.skippedChannelPhases = (p.skippedChannelPhases ?? 0) + 1;
        break;
      }
      state.startPhase = "channel";
      channel(
        state,
        state.turnPlayer,
        board(state).some(
          (card) =>
            state.battlefields.some((field) => field.id === card.location) &&
            passiveCount(state, card, "channelPhaseOne") > 0,
        )
          ? 1
          : p.turns - (p.skippedChannelPhases ?? 0) === 1 && state.turnPlayer !== state.firstPlayer
            ? 3
            : 2,
      );
      break;
    case "draw":
      if (skipStartPhase(state, "draw")) break;
      state.startPhase = "draw";
      emit(state, "drawPhase", state.turnPlayer);
      state.tasks.unshift("drawCard");
      break;
    case "drawCard":
      draw(state, state.turnPlayer, 1);
      break;
    case "main":
      if (p.pendingMainPhaseSkips) {
        p.pendingMainPhaseSkips--;
        event(state, { type: "skippedMainPhase", player: state.turnPlayer });
        beginEndingPhase(state);
        break;
      }
      for (const player of Object.values(state.players)) {
        clearResourcePools(player);
      }
      state.phase = "main";
      state.startPhase = undefined;
      state.priority = state.turnPlayer;
      emit(state, "main", state.turnPlayer);
      break;
    case "expire":
      if (p.pendingExpirationStepSkips) {
        p.pendingExpirationStepSkips--;
        state.expiration = undefined;
        event(state, { type: "skippedExpirationStep", player: state.turnPlayer });
        break;
      }
      state.expiration = { feprPerformed: false };
      state.preventEffectDamage = false;
      for (const card of Object.values(state.cards)) {
        card.grantedFlow = [];
        expireCreatedCard(state, card, "turn");
      }
      state.delayedTriggers = state.delayedTriggers?.filter(
        (trigger) => trigger.event === "main" || trigger.event === "hold",
      );
      for (const card of board(state)) {
        clearDamage(card);
        card.damagedThisTurn = false;
        card.modifiers = [];
        card.granted = {};
        card.assaultFromShield = undefined;
        card.grantedTriggers = [];
        card.grantedActivated = [];
        card.enemyUntargetableThisTurn = false;
        if (card.unitGearEffects)
          card.unitGearEffects = card.unitGearEffects.filter((effect) => !effect.untilTurnEnd);
        card.baseMightThisTurn = undefined;
        card.baseMightSetAt = undefined;
        card.stunned = false;
        card.cannotMoveBy = [];
        card.skipMoves = [];
        card.cannotMoveThisTurn = undefined;
        card.deathReplacements = [];
        card.nextDamagePreventions = [];
        card.damageDoublings = [];
      }
      for (const player of Object.values(state.players)) {
        clearResourcePools(player);
        player.enterReady = false;
        player.enterReadyThisTurn = false;
        player.buffBonus = 0;
        player.nextSpellRepeat = 0;
        player.nextSpellDiscount = 0;
        player.nextCardDiscounts = [];
        player.skipConquerPoints = [];
        player.nextUnitPlays = undefined;
        player.nonTokenUnitCostIncrease = 0;
        player.nextSpellDamage = 0;
        player.cannotPlay = false;
        player.cannotPlaySpells = false;
        player.freeHide = false;
        player.playAllowances = [];
        player.visibleHiddenOf = [];
      }
      break;
    case "combatResult":
      determineCombatResult(state);
      break;
    case "combatControl":
      establishControl(state);
      break;
    case "combatEnd":
      endShowdown(state);
      break;
    case "checkExpiration":
      if (state.expiration?.feprPerformed) state.tasks.unshift("expire", "checkExpiration");
      else state.expiration = undefined;
      break;
    case "nextTurn": {
      if (state.roundEnd && --state.roundEnd.remainingTurns <= 0) {
        if (
          state.roundEnd.suddenDeathOnTie &&
          state.players.p1.points === state.players.p2.points
        ) {
          state.roundEnd = undefined;
          state.winOnNextPoint = true;
        } else {
          state.roundEnd.reached = true;
          break;
        }
      }
      // Consume skipped slots without starting a turn or advancing the timed-round countdown.
      for (;;) {
        const additional = state.additionalTurns?.shift();
        if (additional) {
          state.resumeTurn ??= other(state.turnPlayer);
          state.turnPlayer = additional;
        } else {
          state.turnPlayer = state.resumeTurn ?? other(state.turnPlayer);
          state.resumeTurn = undefined;
        }
        const scheduled = state.players[state.turnPlayer];
        if (!scheduled.pendingTurnSkips) break;
        scheduled.pendingTurnSkips--;
        state.skippedTurnCount = (state.skippedTurnCount ?? 0) + 1;
        event(state, { type: "skippedTurn", player: state.turnPlayer });
      }
      startTurn(state);
      break;
    }
    default: {
      const unreachable: never = task;
      throw new Error(`Unhandled engine task ${JSON.stringify(unreachable)}`);
    }
  }
  cleanup(state);
}
