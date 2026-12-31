import type { Ability } from "@tcg/riftbound-types";
import type { ChainItem, GameState, TargetRef } from "./types.ts";
import { targetMatches, targetCandidates, chainTargetMatches, might } from "./queries.ts";

/** Collective restrictions apply in addition to each target's individual restrictions. */
export function targetGroupsLegal(
  state: GameState,
  ability: Ability,
  targets: readonly (readonly string[])[],
): boolean {
  return (ability.targetGroups ?? []).every((group) => {
    const cards = group.targets
      .flatMap((index) => targets[index] ?? [])
      .map((id) => state.cards[id]);
    if (cards.some((card) => !card)) return false;
    if (
      group.sameLocation &&
      (cards.some((card) => !card.location) || new Set(cards.map((card) => card.location)).size > 1)
    )
      return false;
    if (group.sameController && new Set(cards.map((card) => card.controller)).size > 1)
      return false;
    return (
      group.maxTotalMight === undefined ||
      cards.reduce((sum, card) => sum + might(state, card), 0) <= group.maxTotalMight
    );
  });
}

export function currentTargets(state: GameState, item: ChainItem): TargetRef[][] {
  return item.targets.map((refs, index) =>
    refs.filter((ref) => {
      const spec = item.ability.targets?.[index];
      if (!spec) return false;
      if (spec.kind === "player")
        return targetCandidates(state, spec, item.controller, item.source).includes(ref.id);
      if (spec.kind === "chain")
        return state.chain.some(
          (link) =>
            link.id === ref.id &&
            chainTargetMatches(state, link, spec, item.controller, item.source, {
              ability: item.ability,
              targets: item.targets,
            }),
        );
      if (spec.kind === "battlefield")
        return targetCandidates(state, spec, item.controller, item.source).includes(ref.id);
      const card = state.cards[ref.id];
      return (
        !!card &&
        card.version === ref.version &&
        targetMatches(state, card, item.ability, index, item.targets, item.controller, item.source)
      );
    }),
  );
}

/** Rule 355.11.b.1 requires an inclusion-maximal subset, not the largest cardinality. */
export function maximalTargetSubset(
  state: GameState,
  ability: Ability,
  original: readonly (readonly string[])[],
  selected: string[][],
): boolean {
  if (
    original.length !== selected.length ||
    selected.some(
      (ids, index) =>
        new Set(ids).size !== ids.length || ids.some((id) => !original[index].includes(id)),
    )
  )
    return false;
  if (!targetGroupsLegal(state, ability, selected)) return false;
  for (const [index, ids] of original.entries()) {
    for (const id of ids) {
      if (selected[index].includes(id)) continue;
      const enlarged = selected.map((group, i) => (i === index ? [...group, id] : group));
      if (targetGroupsLegal(state, ability, enlarged)) return false;
    }
  }
  return true;
}
