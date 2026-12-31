import { candidateActions } from "./actions.ts";
import { board, other, units } from "./queries.ts";
import type { Action, ActionResult, GameState, PlayerId } from "./types.ts";

type Probe = (state: GameState, player: PlayerId, action: Action) => ActionResult | null;

/** Resolve Blitzcrank's optional pull when it can remove the last opposing unit. */
export function rivenBlitzcrankTarget(state: GameState, player: PlayerId, probe: Probe) {
  const prompt = state.prompt;
  if (
    prompt?.type !== "targets" ||
    prompt.trigger.source.cardId !== "ogn-067-298" ||
    state.phase !== "main" ||
    state.turnPlayer !== player ||
    !board(state, player).some(
      (card) => card.zone === "legend" && !card.createdBy && card.cardId === "rad-149-167",
    )
  )
    return;
  const field = prompt.trigger.source.location;
  const enemy = other(player);
  const enemies = units(state, enemy);
  if (!field || enemies.length !== 1 || enemies[0]!.location === field) return;
  const target = enemies[0]!;
  const action: Action = { type: "chooseTargets", targets: [[target.id]] };
  let result = probe(state, player, action);
  // Pass through priority and use the native combat and triggered choices.
  for (let step = 0; result?.ok && step <= 15; step++) {
    const next = result.state;
    if (next.winner) return next.winner === player ? action : undefined;
    if (!next.prompt && !next.showdown && !next.chain.length)
      return next.battlefields.some(
        (battlefield) => battlefield.id === field && battlefield.controller === player,
      ) && units(next, enemy).length === 0
        ? action
        : undefined;
    if (step === 15) break;
    const actor = next.prompt?.player ?? next.priority;
    const response = next.prompt
      ? candidateActions(next, actor).next().value
      : { type: "pass" as const };
    if (!response) return;
    result = probe(next, actor, response);
  }
}
