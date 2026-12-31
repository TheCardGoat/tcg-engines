import {
  abilitiesOf,
  detachCard,
  getDefinition,
  isInPlayZone,
  logMove,
  moveCardToZone,
  oncePerTurnObjectKey,
  shuffleInPlace,
} from "./state.ts";
import type { AcZone } from "@tcg/alpha-clash-types";
import type { AcCommand, CommandResult, MatchState, PlayerId, RuntimeCard } from "./types.ts";

export const AC_JUDGE_MOVE_IDS = [
  "manualSetHealth",
  "manualSetDamage",
  "manualSetCounter",
  "manualReadyCard",
  "manualExertCard",
  "manualReadyAll",
  "manualMoveCard",
  "manualSetCardFace",
  "manualDrawCard",
  "manualShuffleDeck",
  "manualAttachWeapon",
  "manualDetachWeapon",
  "manualSetPortal",
  "manualResetOncePerTurn",
] as const;
export type AcJudgeMoveId = (typeof AC_JUDGE_MOVE_IDS)[number];
export const AC_JUDGE_COUNTERS = [
  "bounty",
  "collection",
  "scarab",
  "streak",
  "temper",
  "toxic",
] as const;
export const AC_JUDGE_ZONES = [
  "hand",
  "deck",
  "clash",
  "accessory",
  "resource",
  "clashground",
  "oblivion",
  "banished",
] as const;
type JudgeZone = (typeof AC_JUDGE_ZONES)[number];
type Actor = { readonly playerId: PlayerId };
export type AcJudgeCommand = Actor &
  (
    | {
        readonly type: "manualSetHealth";
        readonly targetPlayerId: PlayerId;
        readonly amount: number;
      }
    | {
        readonly type: "manualSetDamage";
        readonly cardId: string;
        readonly damageType: "clash" | "phase";
        readonly amount: number;
      }
    | {
        readonly type: "manualSetCounter";
        readonly cardId: string;
        readonly counter: (typeof AC_JUDGE_COUNTERS)[number];
        readonly amount: number;
      }
    | { readonly type: "manualReadyCard" | "manualExertCard"; readonly cardId: string }
    | { readonly type: "manualReadyAll" | "manualShuffleDeck"; readonly targetPlayerId: PlayerId }
    | {
        readonly type: "manualMoveCard";
        readonly cardId: string;
        readonly targetZone: JudgeZone;
        readonly position?: "top" | "bottom";
      }
    | { readonly type: "manualSetCardFace"; readonly cardId: string; readonly faceDown: boolean }
    | { readonly type: "manualDrawCard"; readonly targetPlayerId: PlayerId; readonly count: number }
    | { readonly type: "manualAttachWeapon"; readonly weaponId: string; readonly targetId: string }
    | { readonly type: "manualDetachWeapon"; readonly weaponId: string }
    | { readonly type: "manualSetPortal"; readonly open: boolean }
    | {
        readonly type: "manualResetOncePerTurn";
        readonly cardId: string;
        readonly abilityIndex: number;
      }
  );

export function isAcJudgeMove(type: string): type is AcJudgeMoveId {
  return AC_JUDGE_MOVE_IDS.some((id) => id === type);
}
export function isAcJudgeCommand(command: AcCommand): command is AcJudgeCommand {
  return isAcJudgeMove(command.type);
}

/** Strict wire parsing; caller supplies the authenticated actor's seat. */
export function parseAcJudgeCommand(
  type: AcJudgeMoveId,
  playerId: PlayerId,
  p: Record<string, unknown>,
): AcJudgeCommand {
  const cardId = () => string(p.cardId, "card");
  const targetPlayerId = () => seat(p.targetPlayerId);
  const amount = () => integer(p.amount, "value");
  switch (type) {
    case "manualSetHealth":
      return { type, playerId, targetPlayerId: targetPlayerId(), amount: amount() };
    case "manualSetDamage":
      if (p.damageType !== "clash" && p.damageType !== "phase")
        throw new Error("Choose a damage type.");
      return { type, playerId, cardId: cardId(), damageType: p.damageType, amount: amount() };
    case "manualSetCounter": {
      const counter = AC_JUDGE_COUNTERS.find((counter) => counter === p.counter);
      if (!counter) throw new Error("Choose a named counter.");
      return { type, playerId, cardId: cardId(), counter, amount: amount() };
    }
    case "manualReadyCard":
    case "manualExertCard":
      return { type, playerId, cardId: cardId() };
    case "manualReadyAll":
    case "manualShuffleDeck":
      return { type, playerId, targetPlayerId: targetPlayerId() };
    case "manualMoveCard": {
      const targetZone = AC_JUDGE_ZONES.find((zone) => zone === p.targetZone);
      if (!targetZone) throw new Error("Choose a correction destination.");
      if (p.position !== undefined && p.position !== "top" && p.position !== "bottom")
        throw new Error("Choose deck top or bottom.");
      return {
        type,
        playerId,
        cardId: cardId(),
        targetZone,
        ...(p.position ? { position: p.position } : {}),
      };
    }
    case "manualSetCardFace":
      if (typeof p.faceDown !== "boolean") throw new Error("Choose face up or face down.");
      return { type, playerId, cardId: cardId(), faceDown: p.faceDown };
    case "manualDrawCard":
      return {
        type,
        playerId,
        targetPlayerId: targetPlayerId(),
        count: integer(p.count, "draw count"),
      };
    case "manualAttachWeapon":
      return {
        type,
        playerId,
        weaponId: string(p.weaponId, "Weapon"),
        targetId: string(p.targetId, "host"),
      };
    case "manualDetachWeapon":
      return { type, playerId, weaponId: string(p.weaponId, "Weapon") };
    case "manualSetPortal":
      if (typeof p.open !== "boolean") throw new Error("Choose Portal open or closed.");
      return { type, playerId, open: p.open };
    case "manualResetOncePerTurn":
      return {
        type,
        playerId,
        cardId: cardId(),
        abilityIndex: integer(p.abilityIndex, "ability index"),
      };
  }
}
function string(value: unknown, label: string): string {
  if (typeof value !== "string" || !value) throw new Error("Choose a " + label + ".");
  return value;
}
function seat(value: unknown): PlayerId {
  if (value !== "player-one" && value !== "player-two") throw new Error("Choose a player.");
  return value;
}
function integer(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0)
    throw new Error("Use a nonnegative whole number for " + label + ".");
  return value;
}
function label(state: MatchState, card: RuntimeCard): string {
  // Public correction logs never disclose an unseen identity or its instance id.
  return card.faceDown || card.zone === "hand" || card.zone === "deck"
    ? "a hidden card"
    : getDefinition(state, card.instanceId).name;
}
function movementError(state: MatchState, ids: readonly string[]): string | null {
  if (state.phase.name === "setup") return "Finish the opening choices before moving cards.";
  if (
    state.pendingChoices.length ||
    state.standby.length ||
    state.pendingTriggers.length ||
    state.pendingDefeats.length ||
    state.responseWindow
  )
    return "Finish the pending resolution before moving cards, drawing, or shuffling.";
  const clash = state.clash;
  if (
    clash &&
    ids.some(
      (id) => id === clash.attackerId || id === clash.targetId || clash.obstructors.includes(id),
    )
  )
    return "Finish the current Clash before moving one of its participants.";
  return null;
}
function zoneError(state: MatchState, card: RuntimeCard, zone: AcZone): string | null {
  const def = getDefinition(state, card.instanceId);
  if (def.cardType === "contender") return "The Contender must stay in its zone.";
  if (card.isActionCopy || card.isToken)
    return "Move a physical card; token and copy recovery require separate tools.";
  if (
    zone === "clash" &&
    def.cardType !== "clash" &&
    !(
      def.cardType === "accessory" &&
      (def.subtype === "weapon" || def.subtype === "contender-weapon")
    )
  )
    return "That card cannot occupy the Clash zone.";
  if (zone === "accessory" && def.cardType !== "accessory" && def.cardType !== "action")
    return "That card cannot occupy the Accessory zone.";
  if (zone === "clashground" && def.cardType !== "clashground")
    return "Only a Clashground can occupy that zone.";
  if (
    zone === "clashground" &&
    Object.values(state.cards).some(
      (other) => other.instanceId !== card.instanceId && other.zone === zone,
    )
  )
    return "Move the existing Clashground first.";
  return null;
}
function correctMove(
  state: MatchState,
  card: RuntimeCard,
  zone: JudgeZone,
  position: "top" | "bottom" = "top",
): void {
  const oldZone = card.zone;
  moveCardToZone(state, card.instanceId, zone, undefined, "correction");
  if (oldZone !== zone) card.attachedTo = undefined;
  for (const order of [state.deckOrder[card.owner], state.oblivionOrder[card.owner]]) {
    const index = order.indexOf(card.instanceId);
    if (index >= 0) order.splice(index, 1);
  }
  const order =
    zone === "deck"
      ? state.deckOrder[card.owner]
      : zone === "oblivion"
        ? state.oblivionOrder[card.owner]
        : null;
  if (order) {
    if (position === "bottom") order.push(card.instanceId);
    else order.unshift(card.instanceId);
  }
  if (oldZone !== zone && (isInPlayZone(card) || zone === "resource"))
    card.enteredPlayOnTurn = state.turnNumber;
}

/** Atomic state corrections: no payment, trigger dispatch, or automatic phase advancement. */
export function applyAcJudgeCommand(state: MatchState, input: AcJudgeCommand): CommandResult {
  const fail = (error: string): CommandResult => ({ success: false, error, state });
  if (state.phase.name === "complete") return fail("The game has ended.");
  try {
    // Recheck types and numeric bounds for native callers as well as wire clients.
    const command = parseAcJudgeCommand(input.type, input.playerId, input);
    if (!state.players[command.playerId]) return fail("Unknown correction actor.");
    const next = structuredClone(state);
    const card = "cardId" in command ? next.cards[command.cardId] : undefined;
    if ("cardId" in command && !card) return fail("That card is no longer available.");
    let message: string;
    switch (command.type) {
      case "manualSetHealth": {
        const player = next.players[command.targetPlayerId];
        if (command.amount > player.maxHealth) return fail("Health cannot exceed maximum health.");
        message = command.targetPlayerId + " health: " + player.health + " → " + command.amount;
        player.health = command.amount;
        break;
      }
      case "manualSetDamage": {
        if (!card || !isInPlayZone(card)) return fail("Choose a card in play.");
        const field = command.damageType === "clash" ? "clashDamage" : "phaseDamage";
        message =
          label(next, card) +
          " " +
          command.damageType +
          " damage: " +
          card[field] +
          " → " +
          command.amount;
        card[field] = command.amount;
        if (field === "phaseDamage") {
          delete card.turnPhaseDamage;
          delete card.phaseDamageWithBothDurations;
          delete card.retainedPhaseDamage;
        }
        break;
      }
      case "manualSetCounter":
        if (!card || (!isInPlayZone(card) && card.zone !== "resource"))
          return fail("Choose a card in play or a resource.");
        message =
          label(next, card) +
          " " +
          command.counter +
          ": " +
          (card.counters[command.counter] ?? 0) +
          " → " +
          command.amount;
        card.counters[command.counter] = command.amount;
        break;
      case "manualReadyCard":
      case "manualExertCard":
        if (!card || (!isInPlayZone(card) && card.zone !== "resource"))
          return fail("Choose a card in play or a resource.");
        message =
          label(next, card) +
          ": " +
          (card.ready ? "ready" : "engaged") +
          " → " +
          (command.type === "manualReadyCard" ? "ready" : "engaged");
        card.ready = command.type === "manualReadyCard";
        break;
      case "manualReadyAll": {
        const cards = Object.values(next.cards).filter(
          (c) =>
            c.controller === command.targetPlayerId &&
            (isInPlayZone(c) || c.zone === "resource") &&
            !c.ready,
        );
        cards.forEach((c) => {
          c.ready = true;
        });
        message = command.targetPlayerId + ": readied " + cards.length + " cards";
        break;
      }
      case "manualMoveCard": {
        if (!card) return fail("Missing card.");
        const error =
          movementError(next, [card.instanceId]) ?? zoneError(next, card, command.targetZone);
        if (error) return fail(error);
        message =
          label(next, card) +
          ": " +
          card.zone +
          " → " +
          command.targetZone +
          (command.targetZone === "deck" ? " " + (command.position ?? "top") : "");
        correctMove(next, card, command.targetZone, command.position);
        break;
      }
      case "manualSetCardFace":
        if (!card || !["resource", "accessory", "clash"].includes(card.zone))
          return fail("Choose a resource or a settable card in play.");
        {
          const error = movementError(next, [card.instanceId]);
          if (error) return fail(error);
          if (
            command.faceDown &&
            (card.attachedTo ||
              Object.values(next.cards).some((other) => other.attachedTo === card.instanceId))
          )
            return fail("Detach the Weapon before changing this card to face down.");
        }
        message =
          label(next, card) +
          ": " +
          (card.faceDown ? "face down" : "face up") +
          " → " +
          (command.faceDown ? "face down" : "face up");
        card.faceDown = command.faceDown;
        card.setOnTurn = command.faceDown ? next.turnNumber : undefined;
        break;
      case "manualDrawCard": {
        const ids = next.deckOrder[command.targetPlayerId].slice(0, command.count);
        const error = movementError(next, ids);
        if (error) return fail(error);
        if (command.count < 1 || command.count > ids.length)
          return fail("The deck does not contain that many cards.");
        ids.forEach((id) => correctMove(next, next.cards[id], "hand"));
        message =
          command.targetPlayerId +
          " hand: " +
          Object.values(state.cards).filter(
            (c) => c.owner === command.targetPlayerId && c.zone === "hand",
          ).length +
          " → " +
          Object.values(next.cards).filter(
            (c) => c.owner === command.targetPlayerId && c.zone === "hand",
          ).length +
          " (draw " +
          command.count +
          ")";
        break;
      }
      case "manualShuffleDeck": {
        const error = movementError(next, next.deckOrder[command.targetPlayerId]);
        if (error) return fail(error);
        shuffleInPlace(next, next.deckOrder[command.targetPlayerId]);
        message = command.targetPlayerId + ": shuffled the deck";
        break;
      }
      case "manualAttachWeapon":
      case "manualDetachWeapon": {
        const weapon = next.cards[command.weaponId];
        if (!weapon) return fail("That Weapon is no longer available.");
        const def = getDefinition(next, weapon.instanceId);
        if (
          def.cardType !== "accessory" ||
          (def.subtype !== "weapon" && def.subtype !== "contender-weapon") ||
          !["accessory", "clash"].includes(weapon.zone) ||
          weapon.faceDown
        )
          return fail("Choose a face-up Weapon in play.");
        const host =
          command.type === "manualAttachWeapon" ? next.cards[command.targetId] : undefined;
        const error = movementError(next, [weapon.instanceId, ...(host ? [host.instanceId] : [])]);
        if (error) return fail(error);
        if (command.type === "manualAttachWeapon") {
          if (
            !host ||
            host.faceDown ||
            host.controller !== weapon.controller ||
            (def.subtype === "weapon"
              ? host.zone !== "clash" || getDefinition(next, host.instanceId).cardType !== "clash"
              : host.zone !== "contender")
          )
            return fail("Choose a host of the matching type in play.");
          message =
            label(next, weapon) +
            " host: " +
            (weapon.attachedTo ? label(next, next.cards[weapon.attachedTo]) : "none") +
            " → " +
            label(next, host);
          weapon.attachedTo = host.instanceId;
          weapon.zone = host.zone === "clash" ? "clash" : "accessory";
        } else {
          if (!weapon.attachedTo) return fail("That Weapon is not attached.");
          message =
            label(next, weapon) +
            " host: " +
            label(next, next.cards[weapon.attachedTo]) +
            " → none";
          detachCard(next, weapon);
        }
        break;
      }
      case "manualSetPortal":
        message =
          "Portal: " +
          (next.portalOpen ? "open" : "closed") +
          " → " +
          (command.open ? "open" : "closed");
        next.portalOpen = command.open;
        break;
      case "manualResetOncePerTurn": {
        if (!card) return fail("Missing card.");
        const ability = abilitiesOf(getDefinition(next, card.instanceId))[command.abilityIndex];
        if (!ability || ability.kind !== "activated" || !ability.oncePerTurn)
          return fail("Choose a once-per-turn activated ability.");
        const key = oncePerTurnObjectKey(card, ability.oncePerTurnKey ?? command.abilityIndex);
        message =
          label(next, card) +
          " ability " +
          (command.abilityIndex + 1) +
          ": " +
          (next.oncePerTurnUsed[key] ? "used" : "available") +
          " → available";
        delete next.oncePerTurnUsed[key];
        break;
      }
    }
    logMove(next, {
      type: command.type,
      playerId: command.playerId,
      public: true,
      message: "Correction by " + command.playerId + ": " + message,
    });
    return { success: true, state: next };
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Invalid correction.");
  }
}
