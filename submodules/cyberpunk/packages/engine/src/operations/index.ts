import type { Draft } from "mutative";
import type { CardZone } from "@tcg/cyberpunk-types";
import type {
  GameState,
  GameEvent,
  PendingChoice,
  BagEntry,
  ActiveEffect,
} from "../types/index.ts";
import type { CardInstanceId, PlayerId, GigDieId } from "../types/branded.ts";
import { createDefaultMetaForZone, type CardMeta } from "../types/card-instance.ts";
import type { DieType } from "@tcg/cyberpunk-types";
import type { GigDieLocation } from "../types/gig-die.ts";
import type { MoveLog } from "../logging/move-log.ts";
import {
  canSpendSelectedEddies,
  legendCanPayEddie,
  spendReadyLegendsForEddies,
} from "../moves/eddie-resources.ts";
import { defOf } from "../state/lookups.ts";

export interface Operations {
  readonly zone: ZoneOperations;
  readonly card: CardOperations;
  readonly game: GameOperations;
  readonly gig: GigOperations;
  readonly event: EventOperations;
  readonly log: LogOperations;
}

export interface ZoneOperations {
  moveCard(
    cardId: CardInstanceId,
    toZone: CardZone,
    playerId?: PlayerId,
    opts?: { index?: number },
  ): void;
  drawCards(playerId: PlayerId, count: number): CardInstanceId[];
  shuffleDeck(playerId: PlayerId, pickIndex: (maxInclusive: number) => number): void;
  moveCardsToTop(playerId: PlayerId, cardIds: CardInstanceId[]): void;
  moveCardsToBottom(playerId: PlayerId, cardIds: CardInstanceId[]): void;
}

export interface CardOperations {
  spend(cardId: CardInstanceId): void;
  ready(cardId: CardInstanceId): void;
  setMeta(cardId: CardInstanceId, patch: Partial<CardMeta>): void;
  attachGear(gearId: CardInstanceId, hostId: CardInstanceId): void;
  detachGear(gearId: CardInstanceId): void;
  moveAttachedGear(
    hostId: CardInstanceId,
    toZone: CardZone,
    opts?: { detachAfterMove?: boolean },
  ): void;
  setHasLag(cardId: CardInstanceId, value: boolean): void;
  setAttackedThisTurn(cardId: CardInstanceId, value: boolean): void;
}

export interface SpendEddiesOptions {
  /** Exact ready Eddie or Legend instances selected by the player. */
  sourceIds?: CardInstanceId[];
  /**
   * Legends tapped before every other payment source. Used by Go Solo so the
   * legend being played pays for itself — it leaves the Legends area and
   * re-enters the field ready, so spending it costs nothing.
   */
  preferredLegendIds?: CardInstanceId[];
  /** Legends reserved for another cost in the same atomic payment. */
  excludedLegendIds?: CardInstanceId[];
}

export interface GameOperations {
  spendEddies(
    playerId: PlayerId,
    amount: number,
    forWhat: string,
    options?: SpendEddiesOptions,
  ): void;
  gainEddies(playerId: PlayerId, amount: number): void;
  readyEddies(playerId: PlayerId, amount: number): void;
  setPhase(phase: import("../types/match-state.ts").GamePhase): void;
  setAttackState(attack: import("../types/match-state.ts").AttackState | null): void;
  addActiveEffect(effect: ActiveEffect): void;
  removeActiveEffect(effectId: string): void;
  cleanupTurnEffects(): void;
  cleanupEffectsExpiringAtTurnStart(playerId: PlayerId): void;
  addBagEntry(entry: BagEntry): void;
  removeBagEntry(entryId: string): void;
  setPendingChoice(choice: PendingChoice | undefined): void;
  endGame(winnerId: PlayerId | null, reason: string): void;
  setTurnMetadata(patch: Partial<import("../types/match-state.ts").TurnMetadata>): void;
  markSoldThisTurn(playerId: PlayerId): void;
  markCalledLegendThisTurn(playerId: PlayerId): void;
  markCalledLegendThisRivalTurn(playerId: PlayerId): void;
  resetTurnFlags(playerId: PlayerId): void;
}

export interface GigRelocateTarget {
  ownerId: PlayerId;
  location: GigDieLocation;
  faceValue?: number;
}

export interface GigOperations {
  takeFromFixer(playerId: PlayerId, dieId: GigDieId, rollDie: (dieType: DieType) => number): void;
  moveGig(dieId: GigDieId, toPlayerId: PlayerId, sourceCardId?: CardInstanceId): void;
  setGigValue(
    dieId: GigDieId,
    value: number,
    sourcePlayerId: PlayerId | null,
    adjustedByPlayerId?: PlayerId,
  ): void;
  /**
   * Silent gig transfer for board correction. Emits `gigDieMoved` only — never
   * steal/roll events, and never overtime win checks.
   */
  relocate(dieId: GigDieId, target: GigRelocateTarget): void;
}

export interface EventOperations {
  emit(event: GameEvent): void;
  getEmittedEvents(): GameEvent[];
}

/**
 * Per-command log buffer. A move handler should call {@link LogOperations.emit}
 * exactly once with its primary, player-attributed log. The processor will
 * synthesize follow-on system logs (turnStarted/turnEnded/gameEnded) from any
 * matching events emitted in the same command.
 */
export interface LogOperations {
  emit(log: MoveLog): void;
  getEmittedLogs(): MoveLog[];
}

export function createOperations(
  G: Draft<GameState>,
  events: GameEvent[],
  logs: MoveLog[],
): Operations {
  function checkOvertimeMajority() {
    if (!G.overtime || G.gameEnded) return;
    // CR 1.11: overtime is won by the first player holding seven or more Gig
    // dice. The pool is invariant (6 standard dice per player, and no effect
    // adds or removes dice), so the majority of dice in play always equals 7.
    const totalDice = Object.keys(G.gigDice).length;
    const majority = Math.floor(totalDice / 2) + 1;
    for (const pid of Object.keys(G.players)) {
      const p = G.players[pid];
      if (p && p.gigArea.length >= majority) {
        G.gameEnded = true;
        G.winnerId = pid as PlayerId;
        G.winReason = "overtime_majority";
        G.gamePhase = "end";
        events.push({ type: "gameEnded", winnerId: pid as PlayerId, reason: "overtime_majority" });
        return;
      }
    }
  }

  const zone: ZoneOperations = {
    moveCard(cardId, toZone, playerId, opts) {
      const card = G.cardIndex[cardId as string];
      if (!card) return;

      const fromZone = card.zone;
      const owner = playerId ?? card.ownerId;

      const playerState = G.players[owner as string];
      if (!playerState) return;

      // Matches created before the resolving-Program zone have no array yet.
      playerState.zones.resolving ??= [];
      const fromList = playerState.zones[fromZone];
      const idx = fromList.indexOf(cardId);
      if (idx !== -1) fromList.splice(idx, 1);
      if (fromZone === "eddieArea" && toZone !== "eddieArea") {
        const eddieIndex = playerState.eddieCardIds.indexOf(cardId);
        if (eddieIndex !== -1) playerState.eddieCardIds.splice(eddieIndex, 1);
      }

      const toList = playerState.zones[toZone];
      if (opts?.index !== undefined) {
        toList.splice(opts.index, 0, cardId);
      } else {
        toList.push(cardId);
      }
      if (toZone === "eddieArea" && fromZone !== "eddieArea") {
        playerState.eddieCardIds.push(cardId);
      }

      card.zone = toZone;
      if (fromZone !== toZone) {
        card.meta = createDefaultMetaForZone(toZone, {
          attachedGearIds: [...card.meta.attachedGearIds],
          attachedToId: card.meta.attachedToId,
        });
      }

      events.push({
        type: "cardMoved",
        cardId,
        fromZone,
        toZone,
        playerId: owner,
        ...(toZone === "deck"
          ? opts?.index === 0
            ? { deckPlacement: "top" as const }
            : opts?.index === undefined || opts.index >= toList.length - 1
              ? { deckPlacement: "bottom" as const }
              : {}
          : {}),
      });
    },

    drawCards(playerId, count) {
      const playerState = G.players[playerId as string];
      if (!playerState) return [];

      const drawn: CardInstanceId[] = [];
      const emitDrawnCards = () => {
        if (drawn.length === 0) return;
        events.push({
          type: "cardsDrawn",
          playerId,
          count: drawn.length,
          cardIds: [...drawn],
        });
      };

      for (let i = 0; i < count; i++) {
        if (playerState.zones.deck.length === 0) {
          const opponentId = Object.keys(G.players).find((id) => id !== playerId) as
            | PlayerId
            | undefined;
          if (opponentId && !G.gameEnded) {
            emitDrawnCards();
            game.endGame(opponentId, "deck_out_victory");
          }
          break;
        }

        const cardId = playerState.zones.deck.shift();
        if (!cardId) break;
        const cardInst = G.cardIndex[cardId as string];
        if (cardInst) {
          cardInst.zone = "hand";
          cardInst.meta = createDefaultMetaForZone("hand", {
            attachedGearIds: [...cardInst.meta.attachedGearIds],
            attachedToId: cardInst.meta.attachedToId,
          });
        }
        playerState.zones.hand.push(cardId);
        drawn.push(cardId);
        card.moveAttachedGear(cardId, "hand");
      }

      if (!G.gameEnded) emitDrawnCards();

      return drawn;
    },

    shuffleDeck(playerId, pickIndex) {
      const playerState = G.players[playerId as string];
      if (!playerState) return;

      const deck = [...playerState.zones.deck];
      for (let i = deck.length - 1; i > 0; i--) {
        const j = pickIndex(i);
        [deck[i], deck[j]] = [deck[j]!, deck[i]!];
      }
      playerState.zones.deck = deck;

      events.push({ type: "deckShuffled", playerId });
    },

    moveCardsToTop(playerId, cardIds) {
      const playerState = G.players[playerId as string];
      if (!playerState) return;
      playerState.zones.deck = [...cardIds, ...playerState.zones.deck];
    },

    moveCardsToBottom(playerId, cardIds) {
      const playerState = G.players[playerId as string];
      if (!playerState) return;
      playerState.zones.deck = [...playerState.zones.deck, ...cardIds];
    },
  };

  const card: CardOperations = {
    spend(cardId) {
      const c = G.cardIndex[cardId as string];
      if (!c || c.meta.spent) return;
      c.meta.spent = true;
      events.push({ type: "cardSpent", cardId, playerId: c.controllerId });
    },

    ready(cardId) {
      const c = G.cardIndex[cardId as string];
      if (!c || !c.meta.spent) return;
      c.meta.spent = false;
      events.push({ type: "cardReadied", cardId, playerId: c.controllerId });
    },

    setMeta(cardId, patch) {
      const c = G.cardIndex[cardId as string];
      if (!c) return;
      Object.assign(c.meta, patch);
    },

    attachGear(gearId, hostId) {
      const gear = G.cardIndex[gearId as string];
      const host = G.cardIndex[hostId as string];
      if (!gear || !host) return;

      if (gear.meta.attachedToId) {
        const previousHost = G.cardIndex[gear.meta.attachedToId as string];
        if (previousHost) {
          const previousIdx = previousHost.meta.attachedGearIds.indexOf(gearId);
          if (previousIdx !== -1) previousHost.meta.attachedGearIds.splice(previousIdx, 1);
        }
      }

      gear.meta.attachedToId = hostId;
      if (!host.meta.attachedGearIds.includes(gearId)) {
        host.meta.attachedGearIds.push(gearId);
      }

      events.push({
        type: "cardAttached",
        gearId,
        hostId,
        playerId: host.controllerId,
      });
    },

    detachGear(gearId) {
      const gear = G.cardIndex[gearId as string];
      if (!gear || !gear.meta.attachedToId) return;

      const host = G.cardIndex[gear.meta.attachedToId as string];
      if (host) {
        const idx = host.meta.attachedGearIds.indexOf(gearId);
        if (idx !== -1) host.meta.attachedGearIds.splice(idx, 1);
      }

      events.push({
        type: "cardDetached",
        gearId,
        hostId: gear.meta.attachedToId,
        playerId: gear.controllerId,
      });

      gear.meta.attachedToId = null;
    },

    moveAttachedGear(hostId, toZone, opts) {
      const host = G.cardIndex[hostId as string];
      if (!host) return;

      const detachAfterMove =
        opts?.detachAfterMove ?? (toZone !== "field" && toZone !== "legendArea");
      const gearIds = [...host.meta.attachedGearIds];
      for (const gearId of gearIds) {
        zone.moveCard(gearId, toZone, host.ownerId);
        if (detachAfterMove) {
          card.detachGear(gearId);
        } else {
          const gear = G.cardIndex[gearId as string];
          if (gear) {
            gear.meta.attachedToId = hostId;
          }
        }
      }
    },

    setHasLag(cardId, value) {
      const c = G.cardIndex[cardId as string];
      if (c) c.meta.hasLag = value;
    },

    setAttackedThisTurn(cardId, value) {
      const c = G.cardIndex[cardId as string];
      if (c) c.meta.hasAttackedThisTurn = value;
    },
  };

  const game: GameOperations = {
    spendEddies(playerId, amount, forWhat, options) {
      const playerState = G.players[playerId as string];
      if (!playerState) return;

      if (options?.sourceIds) {
        // Move validation rejects an invalid plan before execution. Retaining
        // this guard makes the operation safe for engine-internal callers too.
        if (!canSpendSelectedEddies(G as GameState, playerId, amount, options.sourceIds)) return;
        let selectedEddies = 0;
        for (const cardId of options.sourceIds) {
          const card = G.cardIndex[cardId as string];
          if (!card) continue;
          card.meta.spent = true;
          if (card.zone === "eddieArea") {
            card.meta.faceDown = true;
            selectedEddies++;
          }
          events.push({ type: "cardSpent", cardId, playerId: card.controllerId });
        }
        const remainingEddies = amount - options.sourceIds.length;
        const totalEddiesSpent = selectedEddies + remainingEddies;
        playerState.eddies -= totalEddiesSpent;
        playerState.spentEddies = (playerState.spentEddies ?? 0) + totalEddiesSpent;
        let remainingPoolTokens = remainingEddies;
        for (const cardId of playerState.eddieCardIds) {
          if (remainingPoolTokens <= 0) break;
          const card = G.cardIndex[cardId as string];
          if (!card || card.meta.spent) continue;
          card.meta.spent = true;
          card.meta.faceDown = true;
          remainingPoolTokens--;
          events.push({ type: "cardSpent", cardId, playerId: card.controllerId });
        }
        events.push({ type: "eddiesSpent", playerId, amount, forWhat });
        return;
      }
      let remaining = amount;

      // Preferred legends (e.g. the legend paying its own Go Solo cost) tap
      // before everything else — see SpendEddiesOptions.
      for (const cardId of options?.preferredLegendIds ?? []) {
        if (remaining <= 0) break;
        const card = G.cardIndex[cardId as string];
        if (
          !card ||
          (card.controllerId as string) !== (playerId as string) ||
          card.zone !== "legendArea" ||
          card.meta.spent ||
          !legendCanPayEddie(card)
        ) {
          continue;
        }
        card.meta.spent = true;
        remaining--;
        events.push({ type: "cardSpent", cardId, playerId: card.controllerId });
      }

      const eddiePoolSpent = Math.min(playerState.eddies, remaining);
      playerState.eddies -= eddiePoolSpent;
      remaining -= eddiePoolSpent;

      let unspentPoolTokens = eddiePoolSpent;
      for (const cardId of playerState.eddieCardIds) {
        if (unspentPoolTokens <= 0) break;
        const card = G.cardIndex[cardId as string];
        if (!card || card.meta.spent) continue;
        card.meta.spent = true;
        card.meta.faceDown = true;
        unspentPoolTokens--;
        events.push({ type: "cardSpent", cardId, playerId: card.controllerId });
      }

      const legendIds = spendReadyLegendsForEddies(
        G as GameState,
        playerId,
        remaining,
        options?.excludedLegendIds,
      );
      for (const cardId of legendIds) {
        const card = G.cardIndex[cardId as string];
        if (!card) continue;
        card.meta.spent = true;
        events.push({ type: "cardSpent", cardId, playerId: card.controllerId });
      }

      playerState.spentEddies = (playerState.spentEddies ?? 0) + eddiePoolSpent;
      events.push({ type: "eddiesSpent", playerId, amount, forWhat });
    },

    gainEddies(playerId, amount) {
      const playerState = G.players[playerId as string];
      if (!playerState) return;
      playerState.eddies += amount;
      events.push({ type: "eddiesGained", playerId, amount });
    },

    readyEddies(playerId, amount) {
      const playerState = G.players[playerId as string];
      if (!playerState || amount <= 0) return;
      const readiedAmount = Math.min(amount, playerState.spentEddies ?? 0);
      if (readiedAmount <= 0) return;

      // Eddies have aggregate resource counts and physical face-down cards.
      // Keep both representations in sync so the board and orientation
      // animation agree with the available-Eddie counter.
      let cardsToReady = readiedAmount;
      for (const cardId of playerState.eddieCardIds) {
        if (cardsToReady <= 0) break;
        const eddie = G.cardIndex[cardId as string];
        if (!eddie?.meta.spent) continue;
        card.ready(cardId);
        cardsToReady--;
      }

      playerState.spentEddies = (playerState.spentEddies ?? 0) - readiedAmount;
      playerState.eddies += readiedAmount;
      events.push({ type: "eddiesGained", playerId, amount: readiedAmount });
    },

    setPhase(phase) {
      const prev = G.gamePhase;
      G.gamePhase = phase;
      events.push({
        type: "phaseChanged",
        from: prev,
        to: phase,
        playerId: G.turnMetadata.activePlayerId,
      });
    },

    setAttackState(attack) {
      G.attackState = attack;
    },

    addActiveEffect(effect) {
      G.activeEffects.push(effect);
      G.nextEffectId++;
    },

    removeActiveEffect(effectId) {
      G.activeEffects = G.activeEffects.filter((e) => e.id !== effectId);
    },

    cleanupTurnEffects() {
      G.activeEffects = G.activeEffects.filter(
        (e) => !(e.origin === "imperative" && e.duration === "turn"),
      );
    },

    cleanupEffectsExpiringAtTurnStart(playerId) {
      G.activeEffects = G.activeEffects.filter(
        (e) =>
          !(
            e.origin === "imperative" &&
            e.duration === "untilSourceNextTurn" &&
            e.expiresAtStartOfTurnForPlayerId === playerId
          ),
      );
    },

    addBagEntry(entry) {
      G.effectBag.push(entry);
    },

    removeBagEntry(entryId) {
      G.effectBag = G.effectBag.filter((e) => e.id !== entryId);
    },

    setPendingChoice(choice) {
      G.turnMetadata.pendingChoice = choice;
    },

    endGame(winnerId, reason) {
      G.gameEnded = true;
      G.winnerId = winnerId;
      G.winReason = reason;
      G.gamePhase = "end";
      events.push({ type: "gameEnded", winnerId, reason });
    },

    setTurnMetadata(patch) {
      Object.assign(G.turnMetadata, patch);
      if (patch.overtimeActive !== undefined) {
        G.overtime = patch.overtimeActive;
      }
    },

    markSoldThisTurn(playerId) {
      const p = G.players[playerId as string];
      if (p) p.soldThisTurn = true;
    },

    markCalledLegendThisTurn(playerId) {
      const p = G.players[playerId as string];
      if (p) p.calledLegendThisTurn = true;
    },

    markCalledLegendThisRivalTurn(playerId) {
      const p = G.players[playerId as string];
      if (p) p.calledLegendThisRivalTurn = true;
    },

    resetTurnFlags(playerId) {
      const p = G.players[playerId as string];
      if (!p) return;
      p.soldThisTurn = false;
      p.calledLegendThisTurn = false;
      p.calledLegendThisRivalTurn = false;
      G.turnMetadata.playedCardTypesThisTurn[playerId as string] = [];
      for (const cardId of [...p.zones.eddieArea, ...p.zones.legendArea]) {
        const card = G.cardIndex[cardId as string];
        if (!card) continue;
        card.meta.revealed = false;
        if (card.zone === "eddieArea" && !card.meta.spent) card.meta.faceDown = true;
      }

      G.turnMetadata.abilityFiredThisTurn = [];
      G.turnMetadata.firstTimeEventsThisTurn = [];
      delete G.turnMetadata.legacyFirstTimeLimitsUntilNextTurn;
      G.turnMetadata.triggerQueue = [];
      G.turnMetadata.currentTrigger = undefined;

      for (const c of Object.values(G.cardIndex)) {
        c.meta.playedThisTurn = false;
        if (c.controllerId !== playerId) continue;
        c.meta.hasStolenGigThisTurn = false;
        if (c.zone !== "field") continue;
        c.meta.hasLag = false;
        c.meta.hasAttackedThisTurn = false;
      }
    },
  };

  const gig: GigOperations = {
    takeFromFixer(playerId, dieId, rollDie) {
      const playerState = G.players[playerId as string];
      if (!playerState) return;

      const die = G.gigDice[dieId as string];
      if (!die) return;

      const idx = playerState.fixerArea.indexOf(dieId);
      if (idx === -1) return;
      playerState.fixerArea.splice(idx, 1);

      const faceValue = rollDie(die.dieType);
      die.faceValue = faceValue;
      die.location = "gigArea";
      playerState.gigArea.push(dieId);

      events.push({
        type: "gigDieRolled",
        dieId,
        dieType: die.dieType,
        result: faceValue,
        playerId,
        origin: "gainGig",
      });
      events.push({
        type: "gigDieMoved",
        dieId,
        from: "fixerArea",
        to: "gigArea",
        playerId,
      });
      checkOvertimeMajority();
    },

    moveGig(dieId, toPlayerId, sourceCardId?) {
      const die = G.gigDice[dieId as string];
      if (!die) return;

      const fromPlayerId = die.ownerId;
      const fromPlayer = G.players[fromPlayerId as string];
      const toPlayer = G.players[toPlayerId as string];
      if (!fromPlayer || !toPlayer) return;

      if (sourceCardId) {
        const sourceCard = G.cardIndex[sourceCardId as string];
        if (sourceCard) sourceCard.meta.hasStolenGigThisTurn = true;
      }

      const idx = fromPlayer.gigArea.indexOf(dieId);
      if (idx !== -1) fromPlayer.gigArea.splice(idx, 1);

      die.ownerId = toPlayerId;
      toPlayer.gigArea.push(dieId);

      events.push({
        type: "gigStolen",
        dieId,
        fromPlayerId,
        toPlayerId,
        sourceCardId,
      });
      events.push({
        type: "gigDieMoved",
        dieId,
        from: "gigArea",
        to: "gigArea",
        playerId: toPlayerId,
      });
      checkOvertimeMajority();
    },

    setGigValue(dieId, value, sourcePlayerId, adjustedByPlayerId) {
      const die = G.gigDice[dieId as string];
      if (!die) return;
      const prev = die.faceValue;
      die.faceValue = value;
      events.push({
        type: "gigValueChanged",
        sourcePlayerId,
        dieId,
        previousValue: prev,
        newValue: value,
        adjustedByPlayerId,
        playerId: die.ownerId,
      });
    },

    relocate(dieId, target) {
      const die = G.gigDice[dieId as string];
      if (!die) return;

      const fromPlayerId = die.ownerId;
      const fromLocation = die.location;
      const fromPlayer = G.players[fromPlayerId as string];
      const toPlayer = G.players[target.ownerId as string];
      if (!fromPlayer || !toPlayer) return;
      if (fromPlayerId === target.ownerId && fromLocation === target.location) {
        if (target.faceValue !== undefined && target.location === "gigArea") {
          gig.setGigValue(dieId, target.faceValue, null);
        }
        return;
      }

      const fromList = fromLocation === "fixerArea" ? fromPlayer.fixerArea : fromPlayer.gigArea;
      const fromIdx = fromList.indexOf(dieId);
      if (fromIdx !== -1) fromList.splice(fromIdx, 1);

      die.ownerId = target.ownerId;
      die.location = target.location;
      if (target.location === "fixerArea") {
        die.faceValue = 0;
      } else if (target.faceValue !== undefined) {
        die.faceValue = target.faceValue;
      } else if (fromLocation === "fixerArea") {
        die.faceValue = 1;
      }

      const toList = target.location === "fixerArea" ? toPlayer.fixerArea : toPlayer.gigArea;
      toList.push(dieId);

      events.push({
        type: "gigDieMoved",
        dieId,
        from: fromLocation,
        to: target.location,
        playerId: target.ownerId,
        ...(fromPlayerId !== target.ownerId ? { fromPlayerId } : {}),
      });
    },
  };

  const event: EventOperations = {
    emit(event) {
      if (event.type === "cardPlayed") {
        const card = G.cardIndex[event.cardId as string];
        if (card) {
          card.meta.playedThisTurn = true;
          const playedCardTypes =
            G.turnMetadata.playedCardTypesThisTurn[event.playerId as string] ?? [];
          playedCardTypes.push(defOf(card).type);
          G.turnMetadata.playedCardTypesThisTurn[event.playerId as string] = playedCardTypes;
        }
      }
      events.push(event);
    },
    getEmittedEvents() {
      return events;
    },
  };

  const log: LogOperations = {
    emit(entry) {
      logs.push(entry);
    },
    getEmittedLogs() {
      return logs;
    },
  };

  return { zone, card, game, gig, event, log };
}
