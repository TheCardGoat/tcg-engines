import {
  applyAction,
  candidateActions,
  type Action,
  type GameState,
  type PlayerId,
  type RecordedAction,
} from "@tcg/riftbound-engine";
import { riftboundDecider } from "./practice";

/** Search for a possible opposing win, including retained priority and responses.
 * This is existential, NOT minimax: a witness can require defender cooperation.
 * Suggestions omit legal choices. Even an exhausted tree does not prove safety.
 * Every attempted native action, including the selected command, uses the budget.
 */
export function auditResponsePaths(
  state: GameState,
  selected: Action,
  {
    maxCommands = 4,
    maxProbes = 1024,
    selectedPlayer = riftboundDecider(state),
  }: { maxCommands?: number; maxProbes?: number; selectedPlayer?: PlayerId } = {},
) {
  for (const [name, value] of Object.entries({ maxCommands, maxProbes }))
    if (!Number.isSafeInteger(value) || value < 1)
      throw new Error(`${name} must be a positive safe integer`);
  const defender = selectedPlayer;
  const opponent: PlayerId = defender === "p1" ? "p2" : "p1";
  let checked = 1;
  let horizonLeaves = 0;
  let terminalLeaves = 0;
  let deadEnds = 0;
  const base = () => ({
    coverage: "suggested-actions-only" as const,
    interpretation: "possible-line-not-forced-loss" as const,
    defender,
    opponent,
    maxCommands,
    maxProbes,
    checked,
    horizonLeaves,
    terminalLeaves,
    deadEnds,
  });
  const actual = applyAction(state, defender, selected);
  if (!actual.ok)
    return {
      ...base(),
      searchComplete: false,
      stop: "invalid-selected" as const,
      invalid: actual.error,
    };
  type Node = { state: GameState; line: RecordedAction[] };
  const witness = (line: RecordedAction[]) => ({
    ...base(),
    searchComplete: false,
    stop: "witness-found" as const,
    witness: line,
    defenderChoices: line.filter((entry) => entry.player === defender).length,
    requiresReview: true,
  });
  if (actual.state.winner === opponent) return witness([]);
  const queue: Node[] = [{ state: actual.state, line: [] }];
  for (let index = 0; index < queue.length; index++) {
    const node = queue[index];
    if (node.state.winner) {
      terminalLeaves++;
      continue;
    }
    if (node.line.length === maxCommands) {
      horizonLeaves++;
      continue;
    }
    const player = riftboundDecider(node.state);
    let legal = 0;
    // Suggestions validate candidates internally. Validate them here instead so
    // rejected candidates also consume the same hard native-probe budget.
    for (const action of candidateActions(node.state, player)) {
      // A voluntary concession is not a tactical winning response.
      if (action.type === "concede") continue;
      if (checked === maxProbes)
        return { ...base(), searchComplete: false, stop: "probe-budget" as const };
      checked++;
      const result = applyAction(node.state, player, action);
      if (!result.ok) continue;
      legal++;
      const line = [...node.line, { player, action }];
      if (result.state.winner === opponent) return witness(line);
      queue.push({ state: result.state, line });
    }
    if (!legal) deadEnds++;
  }
  return {
    ...base(),
    searchComplete: horizonLeaves === 0 && deadEnds === 0,
    stop: horizonLeaves
      ? ("command-horizon" as const)
      : deadEnds
        ? ("no-suggested-continuation" as const)
        : ("tree-exhausted" as const),
  };
}
