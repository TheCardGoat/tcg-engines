import { applyAction, suggestedActions, type Action, type GameState } from "@tcg/riftbound-engine";
import { riftboundDecider } from "./practice";

/** One selected command and at most one opponent reply. Alternative casts may
 * include one explicit priority pass. Return the full native witness line.
 * Other retained-priority continuations remain unknown. This screen does not
 * prove safety against longer opponent lines or omitted legal replies. Suggestions
 * are not exhaustive: candidateAvoidance requires further review, even when
 * searchComplete is true. */
export function auditImmediateLoss(state: GameState, selected: Action, limit = 1024) {
  const { complete, ...result } = scanSuggestions(state, selected, limit);
  return { ...result, searchComplete: complete, coverage: "suggested-actions-only" as const };
}

function scanSuggestions(state: GameState, selected: Action, limit: number) {
  if (!Number.isSafeInteger(limit) || limit < 1)
    throw new Error("Positive candidate limit required");
  const player = riftboundDecider(state);
  const opponent = player === "p1" ? "p2" : "p1";
  let checked = 0;
  const probe = (position: GameState, action: Action) => {
    if (checked >= limit) return undefined;
    checked++;
    return applyAction(position, riftboundDecider(position), action);
  };
  const threat = (position: GameState): { losing: boolean; complete: boolean; reply?: Action } => {
    if (position.winner) return { losing: position.winner === opponent, complete: true };
    if (riftboundDecider(position) !== opponent) return { losing: false, complete: false };
    for (const reply of suggestedActions(position, opponent)) {
      const result = probe(position, reply);
      if (!result) return { losing: false, complete: false };
      if (result.ok && result.state.winner === opponent)
        return { losing: true, complete: true, reply };
    }
    return { losing: false, complete: true };
  };
  const actual = applyAction(state, player, selected);
  if (!actual.ok) return { checked, complete: false, invalid: actual.error };
  const actualThreat = threat(actual.state);
  if (!actualThreat.losing) return { checked, complete: actualThreat.complete };
  let unresolved = false;
  for (const alternative of suggestedActions(state, player)) {
    if (JSON.stringify(alternative) === JSON.stringify(selected)) continue;
    const result = probe(state, alternative);
    if (!result) return { checked, complete: false, immediateThreat: actualThreat };
    if (!result.ok) continue;
    const line: Action[] = [alternative];
    let alternativeThreat = threat(result.state);
    if (
      !alternativeThreat.complete &&
      !result.state.winner &&
      riftboundDecider(result.state) === player &&
      !result.state.prompt &&
      (alternative.type === "play" || alternative.type === "activate")
    ) {
      const pass: Action = { type: "pass" };
      const continuation = probe(result.state, pass);
      if (!continuation) return { checked, complete: false, immediateThreat: actualThreat };
      if (continuation.ok) {
        line.push(pass);
        alternativeThreat = threat(continuation.state);
      }
    }
    if (!alternativeThreat.complete) unresolved = true;
    else if (!alternativeThreat.losing)
      return {
        checked,
        complete: true,
        immediateThreat: actualThreat,
        candidateAvoidance: line,
      };
  }
  return { checked, complete: !unresolved, immediateThreat: actualThreat };
}
