import type { MatchState } from "./types.ts";

/** Native orderDeckCards choices, including top-only/bottom-only variants. */
export function deckOrderOptions(choice: MatchState["pendingChoices"][number] | undefined) {
  if (choice?.kind !== "modal" || !choice.options.length) return [];
  const steps = choice.options.map((option) => ({
    optionId: option.id,
    effect:
      option.effects.length === 1 && option.effects[0].type === "orderDeckCards"
        ? option.effects[0]
        : undefined,
  }));
  if (steps.some((step) => !step.effect)) return [];
  const minTop = Math.min(...steps.map((step) => step.effect!.top.length));
  return steps.flatMap(({ optionId, effect }) => {
    if (!effect) return [];
    const destination =
      effect.topOnly || (!effect.bottomOnly && effect.top.length > minTop)
        ? ("top" as const)
        : ("bottom" as const);
    const cardId = effect[destination].at(-1);
    return cardId ? [{ optionId, cardId, destination, effect }] : [];
  });
}
