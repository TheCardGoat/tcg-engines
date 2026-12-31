import { canBeKilled } from "./queries.ts";
import type { Ability, CardCost, Effect } from "@tcg/riftbound-types";
import type { Source, GameState, PlayerId, CostPaymentStep, Location, TargetRef } from "./types.ts";
import { hasCardKind, canSpendBuffs, definition, might, sourceLocation, tags } from "./queries.ts";
import {
  discard,
  exhaust as exhaustCards,
  burn,
  disempower,
  recordBanish,
  kill,
  recycle,
  relocate,
  returnCards,
  requireLegal,
  spendBuffs,
  spendXp,
  sourceOf,
} from "./runtime.ts";

/** Freeze a paid card's printed cost before payment can remove it or change its incarnation.
 * Keep the bound template on the chain so Repeat and remade choices retain these limits.
 */
export function bindPaymentTargets<T extends Ability>(
  state: GameState,
  ability: T,
  choices: readonly string[][] = [],
): T {
  return {
    ...ability,
    ...(ability.targets
      ? {
          targets: ability.targets.map((spec) => {
            if (spec.maxCostOfPayment === undefined) return spec;
            const ids = choices[spec.maxCostOfPayment] ?? [];
            const card = state.cards[ids[0]];
            requireLegal(
              ids.length === 1 && card,
              "Choose one cost-payment card for this target limit",
            );
            const { maxCostOfPayment: _, ...target } = spec;
            const cost = definition(card).cost;
            return { ...target, maxEnergy: cost.energy, maxPower: cost.power };
          }),
        }
      : {}),
    ...(ability.modes
      ? { modes: ability.modes.map((mode) => bindPaymentTargets(state, mode, choices)) }
      : {}),
  };
}

export function costCandidates(
  state: GameState,
  player: PlayerId,
  source: Source,
  cost: CardCost,
): string[] {
  return Object.values(state.cards)
    .filter((card) => {
      if (
        cost.self &&
        (card.id !== source.id ||
          card.version !==
            (source.afterEvent?.zone === card.zone ? source.afterEvent.version : source.version))
      )
        return false;
      if (cost.other && card.id === source.id) return false;
      const ownDeparture =
        cost.self && card.zone === "trash" && source.afterEvent?.zone === "trash";
      if (card.zone === "trash" && cost.trashOwner) {
        if (cost.trashOwner === "self" && card.owner !== player) return false;
        if (cost.trashOwner === "opponent" && card.owner === player) return false;
      } else if (card.controller !== player && !ownDeparture) return false;
      if (cost.kinds && !cost.kinds.some((kind) => hasCardKind(definition(card), kind)))
        return false;
      if (cost.minMight !== undefined && might(state, card) < cost.minMight) return false;
      if (cost.tags && !cost.tags.some((tag) => tags(state, card).includes(tag))) return false;
      if (cost.here && (!card.location || card.location !== sourceLocation(state, source)))
        return false;
      switch (cost.type) {
        case "disempower":
          return (card.zone === "board" || card.zone === "legend") && !!card.empowered;
        case "discard":
          // A card being played cannot discard its own pending incarnation. An ability
          // may return its source first, then discard that new hand incarnation.
          return card.zone === "hand" && (card.id !== source.id || card.version !== source.version);
        case "recycle":
          return card.zone === (cost.from ?? "trash");
        case "kill":
          return (
            card.zone === "board" &&
            ["unit", "gear"].includes(definition(card).kind) &&
            canBeKilled(state, card)
          );
        case "return":
          return card.zone === "board" && ["unit", "gear"].includes(definition(card).kind);
        case "banish":
          return cost.from === "trash"
            ? card.zone === "trash"
            : card.zone === "board" && ["unit", "gear"].includes(definition(card).kind);
        case "exhaust":
          return (card.zone === "board" || card.zone === "legend") && card.ready;
        case "spendBuff":
          return card.zone === "board" && card.buff;
      }
    })
    .map((card) => card.id);
}

/** Determine discounts before payment changes zones (Core Rules 356–357). */
export function prepareCardCosts(
  state: GameState,
  player: PlayerId,
  source: Source,
  costs: readonly CardCost[] = [],
  choices: string[][] = [],
) {
  requireLegal(choices.length <= costs.length, "Unexpected cost choices");
  let energy = 0,
    power = 0,
    ignoreBase = false;
  const effects: Effect[] = [];
  const payments = costs.map((cost, index) => {
    const ids = choices[index] ?? [];
    if (cost.type === "burn") {
      requireLegal(
        typeof cost.amount === "number" &&
          Number.isInteger(cost.amount) &&
          cost.amount >= 0 &&
          !cost.optional &&
          ids.length === 0,
        "Burn costs automatically use the top of the deck",
      );
      return { cost, ids };
    }
    const max = cost.amount === "any" ? Infinity : cost.amount;
    const min = cost.optional || cost.amount === "any" ? 0 : cost.amount;
    requireLegal(
      ids.length >= min &&
        ids.length <= max &&
        (!cost.optional || ids.length === 0 || cost.amount === "any" || ids.length === max) &&
        (cost.type === "spendBuff" || new Set(ids).size === ids.length),
      "Choose the required number of cards for each cost",
    );
    // Card choices can become payable through an earlier non-standard payment.
    // Validate their current zone, control and counters when that payment is performed.
    requireLegal(
      ids.every((id) => !!state.cards[id]),
      "Unknown card cost payment",
    );
    if (ids.length) {
      for (const id of ids) {
        const printed = definition(state.cards[id]).cost;
        energy +=
          cost.discount?.energy === "printed" ? printed.energy : (cost.discount?.energy ?? 0);
        power += cost.discount?.power === "printed" ? printed.power : (cost.discount?.power ?? 0);
      }
      ignoreBase ||= !!cost.discount?.ignoreBase;
      effects.push(...(cost.effects ?? []));
    }
    return { cost, ids };
  });
  return { energy, power, ignoreBase, effects, payments };
}

export function payCardCosts(
  state: GameState,
  player: PlayerId,
  source: Source,
  payments: ReturnType<typeof prepareCardCosts>["payments"],
  order?: readonly CostPaymentStep[],
  exhaust = false,
  xpCost = 0,
  targets: readonly (readonly TargetRef[])[] = [],
): {
  paidMight: Record<string, number>;
  paidCardEnergy: Record<string, number>;
  playLocations: Location[];
  paidCards: TargetRef[][];
} {
  const required: CostPaymentStep[] = [
    ...(exhaust ? ["exhaust" as const] : []),
    ...(xpCost ? ["xp" as const] : []),
    ...payments.map((_, index) => index),
  ];
  const steps = order ?? required;
  requireLegal(
    steps.length === required.length &&
      new Set(steps).size === steps.length &&
      steps.every((step) => required.includes(step)),
    "Order every non-resource cost exactly once",
  );
  const sourceRef = { id: source.id, version: source.version };
  const paidMight: Record<string, number> = {};
  const paidCardEnergy: Record<string, number> = {};
  const playLocations: Location[] = [];
  const paidCards: TargetRef[][] = payments.map(() => []);
  for (const step of steps) {
    if (step === "xp") {
      spendXp(state, player, xpCost);
      continue;
    }
    if (step === "exhaust") {
      const card = state.cards[sourceRef.id];
      requireLegal(
        card &&
          card.version === sourceRef.version &&
          ["board", "legend"].includes(card.zone) &&
          card.controller === player &&
          card.ready,
        "Cost source cannot exhaust",
      );
      exhaustCards(state, player, [card]);
      continue;
    }
    const { cost, ids } = payments[step];
    if (cost.type === "burn") {
      requireLegal(typeof cost.amount === "number", "Burn requires a fixed amount");
      const burned = burn(state, player, cost.amount, source);
      requireLegal(!!state.winner || burned.length === cost.amount, "Burn cost was not fully paid");
      continue;
    }
    // Recheck after earlier payments, which can remove a card or spend its counters.
    const candidates = costCandidates(state, player, source, cost);
    requireLegal(
      ids.every((id) => candidates.includes(id)) &&
        (cost.type !== "spendBuff" || canSpendBuffs(state, player, ids)),
      "Card cost is no longer payable",
    );
    const cards = ids.map((id) => state.cards[id]);
    requireLegal(
      !cost.excludeTargets ||
        cards.every(
          (card) =>
            !targets
              .flat()
              .some((target) => target.id === card.id && target.version === card.version),
        ),
      "Cost payment must differ from the chosen targets",
    );
    paidCards[step] = cards.map((card) => ({ id: card.id, version: card.version }));
    if (cost.grantsPlayLocation)
      for (const card of cards)
        if (card.location && state.battlefields.some((field) => field.id === card.location))
          playLocations.push(card.location);
    if (cost.rememberEnergy && cards.length)
      paidCardEnergy[cost.rememberEnergy] = cards.reduce(
        (sum, card) => sum + definition(card).cost.energy,
        0,
      );
    if (cost.rememberMight)
      paidMight[cost.rememberMight] = cards.reduce((sum, card) => sum + might(state, card), 0);
    switch (cost.type) {
      case "disempower":
        for (const card of cards) disempower(state, card, player);
        break;
      case "discard":
        discard(state, cards);
        break;
      case "kill": {
        const sourceCard = state.cards[source.id];
        kill(state, cards, () => ({
          player,
          sources: sourceCard ? [sourceOf(sourceCard)] : [],
          spell: !!sourceCard && definition(sourceCard).kind === "spell",
        }));
        break;
      }
      case "recycle":
        recycle(state, player, cards);
        break;
      case "banish":
        for (const card of cards) {
          relocate(state, card, "banished");
          recordBanish(state, card, player);
        }
        break;
      case "return":
        returnCards(state, cards);
        break;
      case "exhaust":
        exhaustCards(state, player, cards);
        break;
      case "spendBuff":
        spendBuffs(state, player, ids);
        break;
    }
  }
  return { paidMight, paidCardEnergy, playLocations, paidCards };
}
