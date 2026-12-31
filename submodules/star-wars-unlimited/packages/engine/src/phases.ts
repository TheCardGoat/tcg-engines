import { readyCard } from "./costs.ts";
import { enqueue } from "./resolution.ts";
import {
  deckCards,
  changeController,
  baseFor,
  getDefinition,
  logMove,
  moveCardToZone,
  opponentOf,
  unitRuleActive,
  isUnitInPlay,
} from "./state.ts";
import type { MatchState, PlayerId, RuntimeCard } from "./types.ts";

export function endMatch(state: MatchState, winner: PlayerId | "draw") {
  state.phase = "complete";
  state.winner = winner;
  state.pendingChoices = [];
  delete state.combat;
  delete state.resolution;
  logMove(state, {
    type: "framework.complete",
    message: winner === "draw" ? "The match ended in a draw." : winner + " won.",
    public: true,
  });
}

// CR 5.6. A single resolution may defeat both bases simultaneously.
export function checkBases(state: MatchState) {
  if (state.phase === "complete") return true;
  const defeated = Object.values(state.players).filter((p) => {
    const base = baseFor(state, p.id);
    if (!base) return false;
    const hp = getDefinition(state, base.instanceId).hp;
    return hp !== undefined && hp !== null && base.damage >= hp;
  });
  if (!defeated.length) return false;
  endMatch(state, defeated.length > 1 ? "draw" : opponentOf(defeated[0].id));
  return true;
}

export function drawCards(state: MatchState, playerId: PlayerId, amount: number) {
  const draws = deckCards(state, playerId).slice(0, amount);
  for (const card of draws) {
    moveCardToZone(state, card.instanceId, "hand");
    logMove(state, {
      playerId,
      type: "effect.draw",
      message: card.instanceId + " was drawn.",
      public: false,
    });
  }
  if (draws.length && state.phase === "action")
    enqueue(state, { type: "trigger", playerId, event: { type: "opponentDrawInAction" } });
  const missing = amount - draws.length;
  if (missing > 0) {
    const base = baseFor(state, playerId);
    if (base) base.damage += 3 * missing;
    logMove(state, {
      playerId,
      type: "framework.emptyDeck",
      message: `${playerId} dealt ${3 * missing} damage to their base for missing draws.`,
      public: true,
    });
  }
}

function endPhase(state: MatchState) {
  for (const player of Object.values(state.players)) {
    delete player.gaveTokenThisPhase;
    delete player.unitsEnteredThisPhase;
    delete player.nextUnitDiscount;
    delete player.nextPlayDiscount;
    delete player.cardsPlayedThisPhase;
    delete player.lostTraits;
    delete player.heroDefeatedThisPhase;
    delete player.playedVillainyThisPhase;
    delete player.defeatedTraitsThisPhase;
  }
  for (const card of Object.values(state.cards)) {
    card.temporaryHp = card.temporaryPower = 0;
    card.playedThisPhase = false;
    delete card.putIntoPlayThisPhase;
    delete card.deployedThisPhase;
    delete card.attacksThisPhase;
    delete card.attackedBaseThisPhase;
    delete card.whileDefendingBonus;
    delete card.preventCombat;
    delete card.noCombatDamage;
    delete card.defeatedThisPhase;
    delete card.playFromDiscard;
    delete card.copiedWhenPlayed;
    delete card.lostKeywords;
    delete card.modesThisPhase;
    delete card.attackKeywords;
    delete card.phaseKeywords;
    delete card.usedThisPhase;
  }
  state.phaseHistory = { unitsDefeatedByController: { "player-one": 0, "player-two": 0 } };
}

// CR 1.15.5-6. A normal pass ends one turn. Taking initiative passes for
// the rest of the action phase, including future turns that round.
export function advancePriority(state: MatchState) {
  const current = state.activePlayer;
  const next = opponentOf(current);
  if (!state.players[current].passed || !state.players[next].passed) {
    if (state.initiativeTakenBy !== next) {
      state.players[next].passed = false;
      state.activePlayer = next;
    }
    return;
  }
  endPhase(state);
  state.phase = "regroup";
  for (const unit of Object.values(state.cards)) {
    if (unit.returnToOwnerAtRegroup) {
      changeController(state, unit, unit.owner);
      delete unit.returnToOwnerAtRegroup;
    }
  }
  logMove(state, { type: "phase.regroup", message: "Regroup phase started.", public: true });
  enqueue(
    state,
    { type: "trigger", playerId: current, event: { type: "regroupStarts" } },
    { type: "drawBoth" },
    { type: "resourceChoice", playerId: current },
    { type: "resourceChoice", playerId: next },
    { type: "readyForRound" },
    { type: "startRound" },
  );
}

export function offerResource(state: MatchState, playerId: PlayerId) {
  state.activePlayer = playerId;
  const hand = Object.values(state.cards).filter(
    (c) => c.controller === playerId && c.zone === "hand",
  );
  state.pendingChoices.push({
    id: `choice-${state.nextChoiceNumber++}`,
    sourceId: baseFor(state, playerId)!.instanceId,
    playerId,
    prompt: "Resource a card?",
    options: [
      { id: "skip", label: "Do not resource" },
      ...hand.map((card) => ({
        id: card.instanceId,
        label: getDefinition(state, card.instanceId).title,
        effects: [
          {
            type: "resource" as const,
            target: { type: "card" as const, instanceId: card.instanceId },
          },
        ],
      })),
    ],
  });
}

export function readyForRound(state: MatchState) {
  const groups = new Map<string, RuntimeCard[]>();
  for (const card of Object.values(state.cards)) {
    const skip = card.skipNextReady;
    delete card.skipNextReady;
    if (
      skip ||
      !card.exhausted ||
      !["leader", "groundArena", "spaceArena", "resource"].includes(card.zone) ||
      unitRuleActive(state, card, "cannotReady")
    )
      continue;
    if (isUnitInPlay(state, card) && unitRuleActive(state, card, "limitReady")) {
      const key = card.controller + card.zone;
      const group = groups.get(key) ?? [];
      group.push(card);
      groups.set(key, group);
    } else readyCard(state, card);
  }
  for (const group of groups.values()) {
    const first = group[0];
    if (group.length === 1) {
      readyCard(state, first);
      continue;
    }
    enqueue(state, {
      type: "choice",
      choice: {
        id: "choice-" + state.nextChoiceNumber++,
        playerId: first.controller,
        sourceId: first.instanceId,
        prompt: "Choose a unit to ready",
        options: group.map((card) => ({
          id: card.instanceId,
          label: getDefinition(state, card.instanceId).title,
          effects: [{ type: "ready", target: { type: "card", instanceId: card.instanceId } }],
        })),
      },
    });
  }
}
export function startRound(state: MatchState) {
  for (const card of Object.values(state.cards)) delete card.usedThisRound;
  endPhase(state);
  state.round = (state.round ?? 1) + 1;
  state.phase = "action";
  delete state.initiativeTakenBy;
  for (const player of Object.values(state.players)) {
    player.passed = false;
    delete player.unitsPlayed;
    if (player.hasInitiative) state.activePlayer = player.id;
  }
  logMove(state, { type: "phase.action", message: "Action phase started.", public: true });
  enqueue(state, {
    type: "trigger",
    playerId: state.activePlayer,
    event: { type: "actionStarts" },
  });
}
