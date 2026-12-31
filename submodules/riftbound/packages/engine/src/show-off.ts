import { hasAnyCardKind, hasCardKind } from "@tcg/riftbound-types";
import type { ShowOffRequirement } from "@tcg/riftbound-types";
import type { CardInstance, GameState, PlayerId, ShowOffSnapshot } from "./types.ts";
import { definition, keyword, might, tags } from "./queries.ts";
import { event, requireLegal, reveal } from "./runtime.ts";

function matches(
  state: GameState,
  player: PlayerId,
  source: CardInstance,
  spec: ShowOffRequirement,
  card: CardInstance,
) {
  const def = definition(card);
  return (
    card.id !== source.id &&
    ((card.zone === "hand" && card.owner === player) ||
      (["board", "legend"].includes(card.zone) && card.controller === player)) &&
    (!spec.card || (!def.token && hasAnyCardKind(def, ["unit", "gear", "spell"]))) &&
    (!spec.kind || hasCardKind(def, spec.kind)) &&
    (!spec.tag || tags(state, card).includes(spec.tag)) &&
    (!spec.keyword || keyword(state, card, spec.keyword) > 0) &&
    (spec.minEnergy === undefined || def.cost.energy >= spec.minEnergy)
  );
}
export function showOffCandidates(
  state: GameState,
  player: PlayerId,
  source: CardInstance,
  spec: ShowOffRequirement,
): string[] {
  return Object.values(state.cards)
    .filter((card) => matches(state, player, source, spec, card))
    .map((card) => card.id);
}
export function snapshotShowOff(
  state: GameState,
  player: PlayerId,
  source: CardInstance,
  choices: readonly string[][] = [],
): ShowOffSnapshot[][] | undefined {
  const specs = definition(source).behavior?.showOff ?? [];
  requireLegal(choices.length <= specs.length, "Choose only available Show Off instances");
  if (!specs.length) return undefined;
  return specs.map((spec, index) => {
    const ids = choices[index] ?? [];
    requireLegal(
      new Set(ids).size === ids.length && (!ids.length || ids.length === (spec.amount ?? 1)),
      "Choose a complete distinct Show Off set or decline",
    );
    const cards = ids.map((id) => state.cards[id]);
    requireLegal(
      cards.every((card) => !!card && matches(state, player, source, spec, card)),
      "Illegal Show Off object",
    );
    requireLegal(
      !spec.differentNames ||
        new Set(cards.map((card) => definition(card).name)).size === cards.length,
      "Show Off requires different names",
    );
    return cards.map((card) => ({
      id: card.id,
      cardId: definition(card).id,
      name: definition(card).name,
      might: might(state, card),
      energy: definition(card).cost.energy,
      power: definition(card).cost.power,
      tags: [...tags(state, card)],
    }));
  });
}
export function performShowOff(
  state: GameState,
  player: PlayerId,
  source: CardInstance,
  choices?: string[][],
): ShowOffSnapshot[][] | undefined {
  const result = snapshotShowOff(state, player, source, choices);
  result?.forEach((cards, instance) =>
    cards.forEach((snapshot) => {
      const card = state.cards[snapshot.id];
      if (card.zone === "hand") reveal(state, card);
      event(state, {
        type: "shownOff",
        player,
        source: source.id,
        card: card.id,
        showOffInstance: instance,
      });
    }),
  );
  return result;
}
function* sets(
  ids: string[],
  count: number,
  start = 0,
  selected: string[] = [],
): Generator<string[]> {
  if (selected.length === count) {
    yield selected;
    return;
  }
  for (let i = start; i < ids.length; i++) yield* sets(ids, count, i + 1, [...selected, ids[i]]);
}
export function* showOffChoices(
  state: GameState,
  player: PlayerId,
  source: CardInstance,
  index = 0,
  choices: string[][] = [],
): Generator<{ showOff?: string[][]; shownOff?: ShowOffSnapshot[][] }> {
  const specs = definition(source).behavior?.showOff ?? [];
  if (!specs.length) {
    yield {};
    return;
  }
  if (index === specs.length) {
    yield { showOff: choices, shownOff: snapshotShowOff(state, player, source, choices) };
    return;
  }
  yield* showOffChoices(state, player, source, index + 1, [...choices, []]);
  const spec = specs[index];
  for (const ids of sets(showOffCandidates(state, player, source, spec), spec.amount ?? 1)) {
    if (
      spec.differentNames &&
      new Set(ids.map((id) => definition(state.cards[id]).name)).size !== ids.length
    )
      continue;
    yield* showOffChoices(state, player, source, index + 1, [...choices, ids]);
  }
}
