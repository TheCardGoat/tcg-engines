import type { CardView, Move } from "@tcg/hubworld-aidalon-engine";

const actionNames: Record<string, string> = {
  gain: "Gain 1 shard",
  draw: "Draw",
  stage: "Stage",
  shift: "Shift",
  ability: "Use ability",
  moment: "Play",
  delve: "Delve",
  collect: "Collect",
  forge: "Forge",
  rush: "Rush",
  pass: "Pass",
  passReaction: "Pass",
};

export function availableActions(moves: Move[], council: CardView[]) {
  const moments = new Set(
    council.filter((card) => card.definition?.type === "moment").map((card) => card.id),
  );
  const groups = new Map<string, Set<string | undefined>>();
  for (const move of moves) {
    const kind =
      move.kind === "ability" && move.cardId && moments.has(move.cardId) ? "moment" : move.kind;
    const label = actionNames[kind] ?? move.label;
    const sources = groups.get(label) ?? new Set<string | undefined>();
    sources.add(move.cardId ?? move.district);
    groups.set(label, sources);
  }
  return Array.from(groups, ([label, sources]) =>
    sources.size > 1 ? `${label} (${sources.size})` : label,
  );
}
