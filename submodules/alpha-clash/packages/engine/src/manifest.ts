import type { AcManifestCost } from "@tcg/alpha-clash-types";
import { executeEffects, isMoveGuarded, payTriggerCost, resolveEffectTargets } from "./effects.ts";
import { getDefinition, initialResourceCost, logMove, wrathCostBonus } from "./state.ts";
import type { AcCommand, MatchState, PlayerId } from "./types.ts";

type Play = Extract<AcCommand, { type: "playCard" | "respond" }>;

/** 704.39e. The first play with the revealed name can use the grant,
 * even if it is another physical copy, or already has a printed alternative. */
export function manifestOptions(
  state: MatchState,
  playerId: PlayerId,
  cardId: string,
): AcManifestCost[] {
  if (!state.cards[cardId]) return [];
  const definition = getDefinition(state, cardId);
  const costs = definition.manifestCost ? [definition.manifestCost] : [];
  if (state.namedManifestThisTurn?.[playerId]?.includes(definition.name.toLowerCase()))
    costs.push({
      kind: "banish",
      target: { type: "card", zones: ["oblivion"], controller: "friendly" },
      amount: initialResourceCost(state, cardId),
    });
  return costs;
}

// 704.39c-f: Manifest is a complete alternative to the resource cost.
// Validate the whole proposal before engaging resources, paying other costs
// or moving anything. A repeated id can contribute two different counters.
export function manifestCandidates(
  state: MatchState,
  playerId: PlayerId,
  sourceId: string,
  cost: AcManifestCost,
) {
  if (cost.kind === "health" || cost.kind === "diminish") return [];
  const target =
    cost.kind === "wrathTemper"
      ? ({
          type: "card",
          zones: ["hand"],
          cardTypes: ["clash"],
          affiliations: ["dragon"],
          controller: "friendly",
          costAtLeast: initialResourceCost(state, sourceId) + 1 - wrathCostBonus(state),
        } as const)
      : "target" in cost
        ? cost.target
        : undefined;
  if (!target) return [];
  return resolveEffectTargets(state, target, { state, playerId, sourceId }).flatMap((id) => {
    const card = state.cards[id];
    if (!card || card.controller !== playerId || id === sourceId) return [];
    switch (cost.kind) {
      case "health":
      case "diminish":
        return [];
      case "engage":
        return card.ready ? [id] : [];
      case "return":
        return isMoveGuarded(state, id, playerId, "hand") ? [] : [id];
      case "send":
        return isMoveGuarded(state, id, playerId) ? [] : [id];
      case "discard":
        return card.zone === "hand" ? [id] : [];
      case "banish":
        return isMoveGuarded(state, id, playerId, "banished") ? [] : [id];
      case "wrathTemper":
        return isMoveGuarded(state, id, playerId, "deck") ? [] : [id];
      case "removeCounters":
        return Array.from(
          { length: Math.min(cost.amount, card.counters[cost.counter] ?? 0) },
          () => id,
        );
    }
  });
}

export function manifestPaymentSize(cost: AcManifestCost): number {
  if (cost.kind === "wrathTemper") return 1;
  return cost.kind === "health" || cost.kind === "diminish" ? 0 : cost.amount;
}

export function manifestError(state: MatchState, command: Play): string | undefined {
  const ids = command.manifestCardIds ?? [];
  if (!command.manifest)
    return ids.length || command.manifestIndex !== undefined
      ? "Declare Manifest before selecting its payment."
      : undefined;
  const { playerId, cardId } = command;
  const index = command.manifestIndex ?? 0;
  if (!Number.isSafeInteger(index) || index < 0) return "Choose one available Manifest cost.";
  const cost = manifestOptions(state, playerId, cardId)[index];
  if (!cost || state.manifestedThisTurn[playerId])
    return "Manifest requires its full payment and may only be used once per turn.";
  if (command.type === "playCard" && command.alternateCostCardIds?.length)
    return "Declare only one alternate cost.";
  const paid = [
    ...(command.discardCostIds ?? []),
    ...(command.sendCostCardIds ?? []),
    ...(command.costReductionSacrificeIds ?? []),
  ];
  if (ids.some((id) => paid.includes(id)))
    return "One card cannot pay both Manifest and an additional cost.";
  const valid = manifestCandidates(state, playerId, cardId, cost);
  const count = manifestPaymentSize(cost);
  if (
    ids.length !== count ||
    ids.some((id) => {
      const index = valid.indexOf(id);
      if (index < 0) return true;
      valid.splice(index, 1);
      return false;
    }) ||
    (cost.kind === "health" &&
      state.players[playerId].health <
        cost.amount + (command.type === "respond" ? (command.healthReduction ?? 0) : 0)) ||
    (cost.kind === "diminish" && state.deckOrder[playerId].length < cost.amount)
  )
    return "Manifest requires its full payment and may only be used once per turn.";
  return undefined;
}

export function payManifest(
  state: MatchState,
  playerId: PlayerId,
  sourceId: string,
  ids: readonly string[] = [],
  manifestIndex = 0,
) {
  const cost = manifestOptions(state, playerId, sourceId)[manifestIndex];
  if (!cost) throw new Error("Missing Manifest price");
  state.manifestedThisTurn[playerId] = true;
  const ctx = { state, playerId, sourceId, selectedCardIds: ids };
  const target = { type: "selected" } as const;
  logMove(state, {
    type: "play.manifest",
    playerId,
    public: true,
    message: `${getDefinition(state, sourceId).name} is played with Manifest.`,
  });
  switch (cost.kind) {
    case "health":
      payTriggerCost(state, { kind: "health", amount: cost.amount }, ctx);
      return;
    case "diminish":
      executeEffects([{ type: "diminish", controller: "friendly", amount: cost.amount }], ctx);
      return;
    case "discard":
      executeEffects([{ type: "discardSelected" }], ctx);
      return;
    case "engage":
      executeEffects([{ type: "engage", target }], ctx);
      return;
    case "send":
      executeEffects([{ type: "sendToOblivion", target }], ctx);
      return;
    case "return":
      executeEffects([{ type: "returnToHand", target }], ctx);
      return;
    case "banish":
      executeEffects([{ type: "banish", target }], ctx);
      return;
    case "wrathTemper":
      executeEffects(
        [
          {
            type: "wrath",
            cardId: ids[0],
            effects: [
              { type: "addCounters", counter: "temper", amount: 1, target: { type: "source" } },
            ],
          },
        ],
        ctx,
      );
      return;
    case "removeCounters":
      for (const id of ids) state.cards[id].counters[cost.counter] -= 1;
      return;
  }
}
