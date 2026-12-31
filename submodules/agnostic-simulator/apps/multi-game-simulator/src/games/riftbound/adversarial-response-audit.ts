import {
  applyAction,
  candidateActions,
  type Action,
  type GameState,
  type RecordedAction,
  type PlayerId,
} from "@tcg/riftbound-engine";
import { riftboundDecider } from "./practice";

type Assessment = "opponent-win-within-suggestions" | "defender-terminal-escape" | "unknown";
type Branch = { assessment: Assessment; line: RecordedAction[] };

/** Opponent chooses a winning branch; defender chooses an escaping branch.
 * Unknown leaves never count as wins or escapes. This quantifies suggestions,
 * NOT all legal responses, so a positive result still requires review. */
export function auditAdversarialResponses(
  state: GameState,
  selected: Action,
  {
    maxCommands = 4,
    maxProbes = 1024,
    selectedPlayer = riftboundDecider(state),
  }: { maxCommands?: number; maxProbes?: number; selectedPlayer?: PlayerId } = {},
) {
  for (const value of [maxCommands, maxProbes])
    if (!Number.isSafeInteger(value) || value < 1) throw new Error("Positive safe limits required");
  const defender = selectedPlayer;
  const opponent = defender === "p1" ? "p2" : "p1";
  let checked = 1,
    horizonLeaves = 0,
    budgetExits = 0,
    deadEnds = 0,
    defenderBranches = 0;
  const unknown = (): Branch => ({ assessment: "unknown", line: [] });
  const visit = (position: GameState, depth: number): Branch => {
    if (position.winner)
      return {
        assessment:
          position.winner === opponent
            ? "opponent-win-within-suggestions"
            : "defender-terminal-escape",
        line: [],
      };
    if (depth === maxCommands) {
      horizonLeaves++;
      return unknown();
    }
    const player = riftboundDecider(position);
    let uncertain = false,
      legal = 0;
    let representative: RecordedAction[] = [];
    for (const action of candidateActions(position, player)) {
      if (action.type === "concede") continue;
      if (checked >= maxProbes) {
        budgetExits++;
        return unknown();
      }
      checked++;
      const result = applyAction(position, player, action);
      if (!result.ok) continue;
      legal++;
      if (player === defender) defenderBranches++;
      const child = visit(result.state, depth + 1);
      const line = [{ player, action }, ...child.line];
      if (
        (player === opponent && child.assessment === "opponent-win-within-suggestions") ||
        (player === defender && child.assessment === "defender-terminal-escape")
      )
        return { assessment: child.assessment, line };
      if (child.assessment === "unknown") uncertain = true;
      else representative = line;
    }
    if (!legal) {
      deadEnds++;
      return unknown();
    }
    if (uncertain) return unknown();
    return {
      assessment:
        player === defender ? "opponent-win-within-suggestions" : "defender-terminal-escape",
      line: representative,
    };
  };
  const actual = applyAction(state, defender, selected);
  const result = actual.ok ? visit(actual.state, 0) : unknown();
  return {
    ...result,
    defender,
    opponent,
    checked,
    maxCommands,
    maxProbes,
    horizonLeaves,
    budgetExits,
    deadEnds,
    defenderBranches,
    coverage: "suggested-actions-only" as const,
    requiresReview: result.assessment === "opponent-win-within-suggestions",
    ...(actual.ok ? {} : { invalid: actual.error }),
  };
}
