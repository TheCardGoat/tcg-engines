import type { SwuAbility, SwuEffect } from "@tcg/star-wars-unlimited-types";
import { resolveTarget, type ResolutionContext } from "./targets.ts";
import type { MatchState, PlayerId, RuntimeCard } from "./types.ts";

export function spendResources(state: MatchState, playerId: PlayerId, amount: number) {
  const player = state.players[playerId];
  if (!Number.isInteger(amount) || amount < 0 || amount > player.readyResources) return false;
  const ready = Object.values(state.cards).filter(
    (c) => c.zone === "resource" && c.controller === playerId && !c.exhausted,
  );
  if (ready.length < amount) return false;
  for (const resource of ready.slice(0, amount)) resource.exhausted = true;
  player.readyResources -= amount;
  return true;
}
export function readyCard(state: MatchState, card: RuntimeCard) {
  if (card.zone === "resource" && card.exhausted) state.players[card.controller].readyResources++;
  card.exhausted = false;
}
export function exhaustCard(state: MatchState, card: RuntimeCard) {
  if (card.zone === "resource" && !card.exhausted) state.players[card.controller].readyResources--;
  card.exhausted = true;
}

// Verify the whole price before spending a resource, exhausting a card, or
// consuming an epic action. Instance selection then uses the normal effect queue.
export function actionPrice(
  ability: SwuAbility,
  context: ResolutionContext,
): { effects: SwuEffect[] } | { error: string } {
  const { state, playerId } = context;
  const player = state.players[playerId];
  const effects: SwuEffect[] = [];
  let resources = 0,
    force = 0;
  for (const cost of ability.costs ?? []) {
    switch (cost.type) {
      case "exhaust": {
        const target = resolveTarget(cost.target, context)[0];
        if (!target || target.exhausted) return { error: "The cost needs a ready card." };
        effects.push(cost);
        break;
      }
      case "payResources":
        resources += cost.amount;
        break;
      case "useForce":
        force += cost.amount ?? 1;
        break;
      case "discard":
      case "defeat": {
        const amount = cost.type === "discard" ? cost.amount : 1;
        const available = resolveTarget(
          cost.target.type === "card" ? { ...cost.target, limit: undefined } : cost.target,
          context,
        );
        if (available.length < amount)
          return { error: "No eligible card to " + cost.type + " for this cost." };
        for (let i = 0; i < amount; i++)
          effects.push(cost.type === "discard" ? { ...cost, amount: 1 } : cost);
        break;
      }
      case "resourceCard": {
        if (!resolveTarget(cost.target, context).length) return { error: "No card to resource." };
        effects.push({ type: "resource", target: cost.target });
        break;
      }
    }
  }
  if (resources > player.readyResources) return { error: "Not enough ready resources." };
  if (force > player.force) return { error: "You do not have the Force." };
  if (resources) effects.unshift({ type: "payResources", amount: resources });
  if (force) effects.unshift({ type: "useForce", amount: force });
  return { effects };
}
