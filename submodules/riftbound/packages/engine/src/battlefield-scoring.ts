import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";

// Core 473.1.b. A substituted draw is still a Score for this turn.
export function battlefieldScoreAward(
  method: "hold" | "conquer",
  points: number,
  required: number,
  scoredEveryField: boolean,
): "point" | "draw" {
  return method === "conquer" && points >= required - 1 && !scoredEveryField ? "draw" : "point";
}

export function battlefieldVictoryScore(
  base: number,
  fields: readonly { cardId: string }[],
): number {
  return (
    base +
    fields.filter((field) => getGameplayCard(field.cardId).behavior?.passive === "victoryPlusOne")
      .length
  );
}
