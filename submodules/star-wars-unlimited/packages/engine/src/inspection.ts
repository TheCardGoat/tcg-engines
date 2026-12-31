import type { SwuChoice, SwuEffect } from "@tcg/star-wars-unlimited-types";
import { canPlayByEffect } from "./play-cost.ts";
import { enqueue } from "./resolution.ts";
import { drawCards } from "./phases.ts";
import { resolveTarget, type ResolutionContext } from "./targets.ts";
import {
  baseFor,
  effectiveHp,
  activeTitle,
  deckCards,
  getDefinition,
  logMove,
  moveCardToZone,
  opponentOf,
  placeInDeck,
  randomIndex,
} from "./state.ts";

type Inspect = Extract<SwuEffect, { type: "inspect" }>;

function show(
  context: ResolutionContext,
  prompt: string,
  options: SwuChoice[],
  inspected?: string[],
) {
  const { state, playerId, sourceId, choices } = context;
  state.pendingChoices.push({
    id: "choice-" + state.nextChoiceNumber++,
    playerId,
    sourceId,
    choices,
    prompt,
    options,
    inspected,
  });
}

// Pick before revealing the next card. All other numbers produce the same miss.
export function guessCost(context: ResolutionContext) {
  const max = Object.values(context.state.definitions).reduce(
    (n, c) => Math.max(n, c.cost ?? 0),
    0,
  );
  show(
    context,
    "Choose a cost",
    Array.from({ length: max + 2 }, (_, n) => ({
      id: String(n),
      label: n > max ? "Another number" : String(n),
      effects: [
        { type: "inspect", guessedCost: n, mode: "draw", reveal: true, depth: 1, optional: true },
      ],
    })),
  );
}
function shuffleToBottom(context: ResolutionContext, ids: string[]) {
  const { state } = context;
  for (let i = ids.length - 1; i > 0; i--) {
    const j = randomIndex(state, i + 1);
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  for (const id of ids) placeInDeck(state, id, "bottomOfDeck");
}

function arrange(effect: Inspect, context: ResolutionContext, ids: string[]) {
  const { state } = context;
  const top = effect.top ?? [],
    bottom = effect.bottom ?? [];
  const left = ids.filter((id) => !top.includes(id) && !bottom.includes(id));
  if (left.length) {
    const options: SwuChoice[] = [];
    for (const id of left)
      for (const position of ["top", "bottom"] as const) {
        const card = state.cards[id];
        const next = { ...effect, [position]: [...(effect[position] ?? []), id] };
        options.push({
          id: position + "-" + id,
          label: activeTitle(state, card) + " · " + position,
          effects: [next],
        });
      }
    show(context, "Arrange cards from first to last", options, ids);
    return;
  }
  for (const id of bottom) placeInDeck(state, id, "bottomOfDeck");
  for (const id of [...top].reverse()) placeInDeck(state, id, "topOfDeck");
}

// CR 8.26. The whole inspected window is private. Eligibility filters only
// the choices. A search returns all other cards even when no card is found.
export function inspectCards(effect: Inspect, context: ResolutionContext) {
  const { state, playerId } = context;
  const other = opponentOf(playerId);
  const source =
    effect.source === "opponentHand"
      ? Object.values(state.cards).filter(
          (card) => card.controller === other && card.zone === "hand",
        )
      : deckCards(state, playerId);
  const viewed = source.slice(0, effect.depth === "all" ? undefined : effect.depth);
  if (!viewed.length) return;
  const ids = viewed.map((c) => c.instanceId);
  if (effect.mode === "arrange") {
    arrange(effect, context, ids);
    return;
  }
  const matches = effect.match ? resolveTarget(effect.match, context) : viewed;
  const allowed = viewed.filter(
    (c) =>
      matches.includes(c) &&
      (effect.guessedCost === undefined ||
        effect.guessedCost === (getDefinition(state, c.instanceId).cost ?? 0)),
  );
  if (effect.mode === "play") {
    const played = effect.plays ?? [];
    const max = effect.playLimit ?? 1;
    const cost = (id: string) => getDefinition(state, id).cost ?? 0;
    const total = played.reduce((n, id) => n + cost(id), 0);
    const base = baseFor(state, playerId);
    const free =
      effect.play?.free ||
      !!(
        base &&
        effect.freeIfRemainingHp !== undefined &&
        effectiveHp(state, base) - base.damage <= effect.freeIfRemainingHp
      );
    const modifier = { ...effect.play, free };
    const pool = allowed.filter(
      (c) =>
        !played.includes(c.instanceId) &&
        total + cost(c.instanceId) <= (effect.combinedCost ?? Infinity) &&
        canPlayByEffect(state, c, modifier),
    );
    if (effect.selected !== "skip" && played.length < max && (!played.length || pool.length)) {
      const options: SwuChoice[] = pool.map((c) => ({
        id: c.instanceId,
        label: activeTitle(state, c),
        effects: [{ ...effect, plays: [...played, c.instanceId] }],
      }));
      options.push({
        id: "skip",
        label: played.length ? "Done" : "Decline",
        effects: [{ ...effect, selected: "skip" }],
      });
      show(context, effect.search ? "Choose cards to play" : "Look at the top card", options, ids);
      return;
    }
    // CR 8.26.7-8. Chosen cards are still in the deck zone, outside
    // the deck itself. Consecutive plays can therefore draw safely.
    if (effect.search) {
      for (const id of played) state.cards[id].reserved = true;
      shuffleToBottom(
        context,
        ids.filter((id) => !played.includes(id)),
      );
    }
    for (const id of played)
      enqueue(state, {
        type: "play",
        playerId,
        sourceId: context.sourceId,
        choices: context.choices,
        effect: {
          type: "play",
          target: { type: "card", instanceId: id },
          searched: effect.search,
          ...modifier,
        },
      });
    return;
  }
  if (effect.selected === undefined) {
    const options: SwuChoice[] = allowed.map((card) => ({
      id: card.instanceId,
      label: activeTitle(state, card),
      effects: [{ ...effect, selected: card.instanceId }],
    }));
    if (effect.optional || !allowed.length || effect.match)
      options.push({
        id: "skip",
        label: effect.search ? "No card found" : "Leave unchanged",
        effects: [{ ...effect, selected: "skip" }],
      });
    const prompt =
      effect.source === "opponentHand"
        ? "Choose a card to discard"
        : effect.search
          ? "Search your deck"
          : "Look at the top card";
    show(context, prompt, options, ids);
    return;
  }
  const selected = allowed.find((c) => c.instanceId === effect.selected);
  if (effect.search)
    shuffleToBottom(
      context,
      ids.filter((id) => id !== selected?.instanceId),
    );
  if (!selected) return;
  const id = selected.instanceId;
  if (effect.reveal)
    logMove(state, {
      type: "effect.reveal",
      playerId,
      message: activeTitle(state, selected) + " was revealed.",
      public: true,
    });
  switch (effect.mode) {
    case "top":
      placeInDeck(state, id, "topOfDeck");
      break;
    case "bottom":
      placeInDeck(state, id, "bottomOfDeck");
      break;
    case "draw":
      placeInDeck(state, id, "topOfDeck");
      drawCards(state, playerId, 1);
      break;
    case "discard":
    case "discardReplace":
      moveCardToZone(state, id, "discard");
      logMove(state, {
        type: "effect.discard",
        playerId,
        message: activeTitle(state, selected) + " was discarded.",
        public: true,
      });
      if (effect.mode === "discardReplace") drawCards(state, other, 1);
      break;
  }
}
