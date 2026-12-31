import type { GameState, PlayerId } from "./types.ts";

/** Tournament 502. The response is a player's statement, never a card reveal. */
export type MatchInformationAnswer =
  | { subject: "ownHandContains"; cardName: string; answer: boolean | null }
  | { subject: "publiclyRecycled"; instance: string; answer: boolean | null }
  | { subject: "score" | "handCount" | "energy"; player: PlayerId; answer: number | null };

export function checkMatchInformationAnswer(
  game: GameState,
  statement: MatchInformationAnswer,
): string | undefined {
  switch (statement.subject) {
    case "ownHandContains":
      // Never inspect the hand: affirmation, denial and declining are all legal.
      if (
        typeof statement.cardName !== "string" ||
        !statement.cardName.trim() ||
        !(statement.answer === null || typeof statement.answer === "boolean")
      )
        return "Invalid hand statement";
      return;
    case "publiclyRecycled":
      if (typeof statement.instance !== "string" || !statement.instance.trim())
        return "Choose a card instance";
      if (statement.answer === null) return;
      if (
        statement.answer !==
        game.events.some((e) => e.type === "recycled" && e.card === statement.instance)
      )
        return "Derived information may be declined but cannot be misrepresented";
      return;
    case "handCount":
    case "score":
    case "energy": {
      if (statement.player !== "p1" && statement.player !== "p2") return "Choose a player";
      const player = game.players[statement.player];
      const value =
        statement.subject === "handCount"
          ? player.hand.length
          : statement.subject === "score"
            ? player.points
            : player.energy;
      if (statement.answer !== value)
        return "A question about public information requires an accurate answer";
      return;
    }
    default:
      return "Unknown information subject";
  }
}
