import type { Effect } from "@tcg/riftbound-types";

/** Instructions in this chain item, excluding new delayed/reflexive/granted abilities. */
export function* immediateEffects(effects: readonly Effect[]): Generator<Effect> {
  for (const effect of effects) {
    yield effect;
    if ("effects" in effect) yield* immediateEffects(effect.effects);
    if ("otherwise" in effect && effect.otherwise) yield* immediateEffects(effect.otherwise);
    if (effect.type === "choose")
      for (const option of effect.options) yield* immediateEffects(option.effects);
    if (effect.type === "kill" && effect.ifKilled) yield* immediateEffects(effect.ifKilled);
  }
}
export function movementEffects(effects: readonly Effect[]): Extract<Effect, { type: "move" }>[] {
  return [...immediateEffects(effects)].filter((effect) => effect.type === "move");
}
export function destinationCount(effects: readonly Effect[]): number {
  return Math.max(0, ...movementEffects(effects).map((effect) => effect.choice + 1));
}

/** Add timing depends on the whole instruction, including conditional branches. */
export function hasAddEffect(effects: readonly Effect[]): boolean {
  return [...immediateEffects(effects)].some((effect) => effect.type === "add");
}
