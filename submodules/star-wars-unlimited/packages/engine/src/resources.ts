import type { SwuChoice, SwuEffect } from "@tcg/star-wars-unlimited-types";
import { enqueue } from "./resolution.ts";
import {
  activeTitle,
  deckCards,
  effectiveKeywords,
  logMove,
  moveCardToZone,
  opponentOf,
} from "./state.ts";
import type { ResolutionContext } from "./targets.ts";
import type { MatchState, PlayerId, RuntimeCard } from "./types.ts";

type Scan = Extract<SwuEffect, { type: "scanResources" }>;

export function resourceCards(state: MatchState, owner: PlayerId) {
  return Object.values(state.cards)
    .filter((c) => c.zone === "resource" && c.controller === owner)
    .sort(
      (a, b) =>
        (a.resourcePosition ?? Number.MAX_SAFE_INTEGER) -
        (b.resourcePosition ?? Number.MAX_SAFE_INTEGER),
    );
}

export function hiddenResourceId(owner: PlayerId, slot: number) {
  return "hidden-" + owner + "-resource-" + slot;
}

function prompt(
  context: ResolutionContext,
  playerId: PlayerId,
  message: string,
  options: SwuChoice[],
) {
  const { state, sourceId, choices } = context;
  state.pendingChoices.push({
    id: "choice-" + state.nextChoiceNumber++,
    playerId,
    resolveFor: context.playerId,
    sourceId,
    choices,
    prompt: message,
    options,
  });
}

// CR 1.7.4. The owner can change both order and readiness assignments,
// preserving the counts, until the first specific resource is chosen.
function rearrange(context: ResolutionContext, cards: RuntimeCard[], effect: Scan) {
  const { state, playerId } = context;
  const owner = opponentOf(playerId);
  const next: Scan = { type: "scanResources", amount: effect.amount };
  const from = cards.find((c) => c.instanceId === effect.swapFrom);
  const to = cards.find((c) => c.instanceId === effect.swapTo);
  if (from && to) {
    const i = cards.indexOf(from),
      j = cards.indexOf(to);
    [cards[i], cards[j]] = [to, from];
    cards.forEach((card, slot) => {
      card.resourcePosition = slot;
    });
    if (effect.keepReadySlots) [from.exhausted, to.exhausted] = [to.exhausted, from.exhausted];
    logMove(state, {
      playerId: owner,
      type: "framework.rearrange",
      message: "Resources were rearranged.",
      public: true,
    });
  }
  const selecting = from && !to;
  const options: SwuChoice[] = selecting
    ? [{ id: "cancel", label: "Cancel", effects: [next] }]
    : [{ id: "keep", label: "Finish rearranging", effects: [{ ...next, selected: [] }] }];
  for (const [slot, c] of cards.entries()) {
    if (selecting && c === from) continue;
    const label =
      slot + 1 + ". " + activeTitle(state, c) + (c.exhausted ? " (exhausted)" : " (ready)");
    if (selecting) {
      const swap = { ...next, swapFrom: from.instanceId, swapTo: c.instanceId };
      options.push({ id: "with-" + slot, label: "Swap places with " + label, effects: [swap] });
      if (from.exhausted !== c.exhausted)
        options.push({
          id: "exchange-" + slot,
          label: "Swap places and readiness with " + label,
          effects: [{ ...swap, keepReadySlots: true }],
        });
    } else
      options.push({ id: "move-" + slot, label, effects: [{ ...next, swapFrom: c.instanceId }] });
  }
  prompt(
    context,
    owner,
    selecting ? "Swap with another resource" : "Rearrange resources before selection?",
    options,
  );
}

// CR 8.25. Only selected faces become public, all at the same time.
// Choices carry opaque slots. Never send internal option effects to the viewer.
export function scanResources(effect: Scan, context: ResolutionContext) {
  const { state, playerId } = context;
  const owner = opponentOf(playerId);
  const cards = resourceCards(state, owner);
  if (!cards.length) return;
  if (
    !effect.selected &&
    (cards.length > effect.amount || cards.some((c) => c.exhausted !== cards[0].exhausted))
  ) {
    rearrange(context, cards, effect);
    return;
  }
  const selected = effect.selected ?? [];
  if (cards.length > effect.amount && selected.length < effect.amount) {
    const options: SwuChoice[] = [];
    for (const [slot, c] of cards.entries()) {
      if (selected.includes(c.instanceId)) continue;
      options.push({
        id: hiddenResourceId(owner, slot),
        label: (c.exhausted ? "Exhausted" : "Ready") + " resource " + (slot + 1),
        effects: [{ ...effect, selected: [...selected, c.instanceId] }],
      });
    }
    prompt(context, playerId, "Choose an enemy resource", options);
    return;
  }
  const revealed =
    cards.length <= effect.amount ? cards : cards.filter((c) => selected.includes(c.instanceId));
  const defeated = revealed.filter((c) => effectiveKeywords(state, c).includes("smuggle"));
  logMove(state, {
    playerId,
    type: "effect.revealResources",
    message: "Revealed resources — " + revealed.map((c) => activeTitle(state, c)).join(", ") + ".",
    public: true,
  });
  for (const card of defeated) moveCardToZone(state, card.instanceId, "discard");
  for (const card of deckCards(state, owner).slice(0, defeated.length)) {
    moveCardToZone(state, card.instanceId, "resource");
    card.exhausted = true;
    enqueue(state, {
      type: "trigger",
      playerId: owner,
      event: { type: "resourced", sourceId: card.instanceId },
    });
  }
}
