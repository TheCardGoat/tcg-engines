import type { MatchState, PlayerId, SwuCommand } from "./types.ts";
import {
  deckCards,
  getDefinition,
  isUnitInPlay,
  logMove,
  moveCardToZone,
  opponentOf,
  randomIndex,
  visibleAbility,
} from "./state.ts";
import { enqueue } from "./resolution.ts";
import { drawCards } from "./phases.ts";

type OpeningAction = Extract<
  SwuCommand,
  { type: "startGame" | "keepHand" | "mulligan" | "openingResources" }
>;

export function drawPlan(state: MatchState, playerId: PlayerId, moment: "opening" | "regroup") {
  let amount = moment === "opening" ? 6 : 2,
    noMulligan = false;
  for (const card of Object.values(state.cards)) {
    if (
      card.controller !== playerId ||
      !(card.zone === "leader" || card.zone === "base" || isUnitInPlay(state, card))
    )
      continue;
    for (const ability of getDefinition(state, card.instanceId).abilities ?? []) {
      if (ability.kind !== "constant" || !visibleAbility(card, ability)) continue;
      for (const effect of ability.effects ?? [])
        if (effect.type === "drawAdjustment" && effect.moment === moment) {
          amount += effect.amount;
          if (effect.noMulligan) noMulligan = true;
        }
    }
  }
  return { amount, noMulligan };
}

function drawOpeningHand(state: MatchState, playerId: PlayerId) {
  const deck = deckCards(state, playerId);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = randomIndex(state, i + 1);
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  deck.forEach((card, index) => {
    card.deckPosition = index;
  });
  drawCards(state, playerId, drawPlan(state, playerId, "opening").amount);
}

// CR 5.2.1. The initiative holder makes the first mulligan decision.
// Both hands are final before either player resources two cards.
export function openingAction(state: MatchState, command: OpeningAction): string | undefined {
  const { playerId } = command;
  if (state.phase !== "setup" || state.pendingChoices.length || state.activePlayer !== playerId)
    return "Not this player's setup decision.";
  const other = opponentOf(playerId);
  const stage = state.setupStep;
  if (command.type === "startGame") {
    if (stage !== "initiative" && stage !== "openingHands") return "Starting hands already dealt.";
    if (command.giveInitiative && stage !== "initiative") return "First player was already chosen.";
    for (const owner of [playerId, other]) {
      if (deckCards(state, owner).length < drawPlan(state, owner, "opening").amount)
        return "Deck too small for starting hand.";
    }
    state.activePlayer = command.giveInitiative ? other : playerId;
    for (const owner of [playerId, other]) {
      state.players[owner].hasInitiative = owner === state.activePlayer;
      drawOpeningHand(state, owner);
    }
    state.setupStep = "mulligan";
  } else if (command.type === "openingResources") {
    if (stage !== "resources") return "Finish both mulligan decisions first.";
    const ids = command.cardIds;
    if (
      ids.length !== 2 ||
      new Set(ids).size !== 2 ||
      ids.some((id) => state.cards[id]?.zone !== "hand" || state.cards[id].owner !== playerId)
    )
      return "Choose two different cards in your hand.";
    for (const id of ids) {
      moveCardToZone(state, id, "resource");
      state.players[playerId].readyResources++;
    }
    if (!state.players[playerId].hasInitiative) {
      delete state.setupStep;
      state.phase = "action";
      state.round = 1;
      enqueue(state, { type: "trigger", playerId: other, event: { type: "actionStarts" } });
    }
    state.activePlayer = other;
  } else {
    if (stage !== "mulligan") return "Mulligan decision is unavailable.";
    if (command.type === "mulligan") {
      if (drawPlan(state, playerId, "opening").noMulligan) return "A card prevents this mulligan.";
      for (const card of Object.values(state.cards))
        if (card.owner === playerId && card.zone === "hand")
          moveCardToZone(state, card.instanceId, "deck");
      drawOpeningHand(state, playerId);
    }
    if (!state.players[playerId].hasInitiative) state.setupStep = "resources";
    state.activePlayer = other;
  }
  logMove(state, {
    type: "move." + command.type,
    playerId,
    message: "Setup action: " + command.type,
    public: true,
  });
  return undefined;
}
