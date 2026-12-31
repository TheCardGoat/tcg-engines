import type { SwuTrigger } from "@tcg/star-wars-unlimited-types";
import { enqueue } from "./resolution.ts";
import {
  canBeHealed,
  effectiveHp,
  consumeDamagePrevention,
  getDefinition,
  isUnitInPlay,
  logMove,
  unitRuleActive,
} from "./state.ts";
import type { MatchState, PlayerId, RuntimeCard, RuntimeEvent } from "./types.ts";

interface DamageOptions {
  readonly combat?: boolean;
  readonly sourceId?: string;
  readonly preventable?: boolean;
}

// CR 1.9.8–13 and 1.18. Keep the amount actually dealt. A defeated
// recipient loses its counters before the corresponding triggers resolve.
export function dealDamage(
  state: MatchState,
  card: RuntimeCard,
  requested: number,
  playerId: PlayerId,
  options: DamageOptions = {},
): number {
  if (requested <= 0) return 0;
  let amount = requested;
  if (options.preventable !== false) {
    if (unitRuleActive(state, card, "preventOneDamage")) amount--;
    if (amount > 0 && consumeDamagePrevention(state, card, amount)) amount = 0;
    if (amount > 0 && card.shield > 0) {
      card.shield--;
      amount = 0;
    }
  }
  if (amount < requested)
    logMove(state, {
      playerId,
      type: "effect.preventDamage",
      message: card.instanceId + " prevented " + (requested - amount) + " damage.",
      public: true,
    });
  if (amount <= 0) return 0;
  const source = options.sourceId ? state.cards[options.sourceId] : undefined;
  const definition = getDefinition(state, card.instanceId);
  const combat = !!options.combat;
  card.damage += amount;
  logMove(state, {
    playerId,
    type: combat ? "combat.damage" : "effect.damage",
    message: card.instanceId + " takes " + amount + " damage.",
    public: true,
    damage: { targetId: card.instanceId, amount, combat },
  });
  const isBase = definition.cardType === "base";
  if (isBase || isUnitInPlay(state, card)) {
    enqueue(state, {
      type: "trigger",
      playerId,
      event: {
        type: "damaged",
        damage: {
          amount,
          recipientId: card.instanceId,
          survived: card.damage < effectiveHp(state, card),
          recipientController: card.controller,
          cost: definition.cost ?? 0,
          isBase,
          combat,
          fromUnit: !!source && isUnitInPlay(state, source),
        },
      },
    });
  }
  return amount;
}

export function receivesDamageTrigger(
  tr: Extract<SwuTrigger, { event: "damaged" }>,
  report: RuntimeEvent["damage"],
  source: RuntimeCard,
  dealer: PlayerId,
) {
  if (
    !report ||
    (tr.survives && !report.survived) ||
    (tr.nonCombat && report.combat) ||
    report.amount < (tr.minimum ?? 1) ||
    (tr.costAtMost !== undefined && report.cost > tr.costAtMost) ||
    (tr.by && source.controller !== dealer) ||
    (tr.by === "friendlyUnit" && !report.fromUnit)
  )
    return false;
  const friendly = report.recipientController === source.controller;
  switch (tr.recipient) {
    case "any":
      return true;
    case "self":
      return source.instanceId === report.recipientId;
    case "friendly":
      return friendly;
    case "otherFriendlyUnit":
      return friendly && !report.isBase && source.instanceId !== report.recipientId;
    case "opposingBase":
      return !friendly && report.isBase;
  }
}

export function healDamage(
  state: MatchState,
  card: RuntimeCard,
  requested: number,
  playerId: PlayerId,
) {
  const healed = canBeHealed(state, card) ? Math.min(card.damage, Math.max(0, requested)) : 0;
  card.damage -= healed;
  logMove(state, {
    type: "effect.heal",
    playerId,
    message: card.instanceId + " healed " + healed + " damage.",
    public: true,
  });
  if (
    healed > 0 &&
    card.controller === playerId &&
    getDefinition(state, card.instanceId).cardType === "base"
  )
    enqueue(state, { type: "trigger", playerId, event: { type: "baseHealed", healed } });
}
