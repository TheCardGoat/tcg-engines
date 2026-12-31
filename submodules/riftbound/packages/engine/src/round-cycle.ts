import type { FreeForAllState } from "./free-for-all.ts";
import type { TeamMatchState } from "./team-registration.ts";
import type { GameState } from "./types.ts";

type TournamentGame = GameState | FreeForAllState | TeamMatchState;

/** Tournament 206. Setup is cycle zero. Each cycle contains one standard turn per seat. */
export function tournamentRoundCycle(game: TournamentGame): number {
  if ("turnPlayer" in game) {
    // Count scheduled standard slots, including skipped slots. Queued grants have not occupied a slot yet.
    const grants = game.additionalTurns
      ? game.events.reduce((n, e) => n + Number(e.type === "additionalTurn"), 0)
      : 0;
    return Math.ceil(
      (game.turn + (game.skippedTurnCount ?? 0) - grants + (game.additionalTurns?.length ?? 0)) / 2,
    );
  }
  if ("mode" in game) return Math.max(...game.players.map((player) => player.turns));
  return "scoring" in game ? Math.max(...Object.values(game.scoring.turns)) : 0;
}

/** Tournament 702.1.e. Both the incident and observation belong to the same game. */
export function remedyRoundCycleCompleted(game: TournamentGame, incidentTurn: number): boolean {
  // Multiplayer modes currently schedule standard turns in fixed seat order.
  const turnsTaken =
    "turnPlayer" in game
      ? game.turn
      : "mode" in game
        ? game.players.reduce((n, player) => n + player.turns, 0)
        : "scoring" in game
          ? Object.values(game.scoring.turns).reduce((sum, n) => sum + n, 0)
          : 0;
  if (!Number.isSafeInteger(incidentTurn) || incidentTurn < 1 || incidentTurn > turnsTaken)
    throw new Error("Choose a turn that has begun in this game");
  if (!("turnPlayer" in game)) {
    if (!("turnOrder" in game)) throw new Error("No active team game");
    return turnsTaken - incidentTurn >= game.turnOrder.length;
  }
  const turns = game.events.filter((e) => e.type === "turn");
  const player =
    incidentTurn === 1 ? game.firstPlayer : turns.find((e) => e.amount === incidentTurn)?.player;
  if (!player) throw new Error("The incident turn is missing from game history");
  return turns.some((e) => e.player === player && (e.amount ?? 0) > incidentTurn);
}
