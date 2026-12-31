import { candidateActions } from "./actions.ts";
import {
  board,
  definition,
  might,
  other,
  standardMoveConnected,
  units,
  victoryScore,
} from "./queries.ts";
import type { Action, ActionResult, GameState, PlayerId } from "./types.ts";

type Probe = (state: GameState, player: PlayerId, action: Action) => ActionResult | null;

/** The general field bonus stops at eight Might. In a short review search,
 * that makes a reinforcement above eight appear to do nothing, even against
 * a larger ready army. Value the extra coverage only while that visible army
 * can reach the field. This is positional value, not a predicted combat win. */
export function reviewDefensiveCoverage(state: GameState, player: PlayerId): number {
  return state.battlefields.reduce((value, field) => {
    if (field.controller !== player || field.contested) return value;
    const pressure = units(state, other(player))
      .filter(
        (card) =>
          card.ready &&
          !card.stunned &&
          card.location !== field.id &&
          standardMoveConnected(state, card, field.id),
      )
      .reduce((sum, card) => sum + might(state, card), 0);
    const defense = units(state, player, field.id).reduce(
      (sum, card) => sum + Math.max(0, might(state, card) - card.damage),
      0,
    );
    return value + Math.max(0, Math.min(pressure, defense) - 8);
  }, 0);
}

/** Prepare an army before the opponent can win within their next two holds.
 * On their turn, the first hold has already occurred. Newly deployed units
 * need not be ready yet: their own next start precedes the second hold.
 * This is reach value, not a combat result.
 * A large army stranded at another field cannot contribute without Ganking. */
export function reviewAttackReach(state: GameState, player: PlayerId): number {
  const enemy = other(player);
  const fields = state.battlefields.filter(
    (field) => field.controller === enemy && !field.contested,
  );
  const holds = state.turnPlayer === player ? 2 : 1;
  if (state.players[enemy].points + fields.length * holds < victoryScore(state)) return 0;
  return fields.reduce((best, field) => {
    const defense = units(state, enemy, field.id).reduce(
      (sum, card) => sum + might(state, card),
      0,
    );
    const army = units(state, player)
      .filter(
        (card) =>
          !card.stunned &&
          card.location !== field.id &&
          standardMoveConnected(state, card, field.id),
      )
      .reduce((sum, card) => sum + might(state, card), 0);
    // Bound the army value independently of the opposing defenders. Capping
    // it by their Might would reward them for retreating and reducing this
    // bonus, even when that retreat exposes their winning hold. Count one
    // reachable field so an army cannot earn credit for several attacks.
    return Math.max(best, Math.min(12, army));
  }, 0);
}

/** Hypothetical payments use native commands. An uncertain/budget-limited check stays permissive. */
function funded(state: GameState, player: PlayerId, probe: Probe): GameState | null {
  let next = state;
  const runes = board(state, player).filter((card) => definition(card).kind === "rune");
  for (const card of runes) {
    if (!card.ready) continue;
    const result = probe(next, player, { type: "rune", card: card.id, mode: "energy" });
    if (!result?.ok) return null;
    next = result.state;
  }
  // Also allow costs that need Power. This hypothetical branch never commits a payment.
  for (const card of runes) {
    const result = probe(next, player, { type: "rune", card: card.id, mode: "power" });
    if (!result?.ok) return null;
    next = result.state;
  }
  return next;
}

export function canUseMoreEnergy(state: GameState, player: PlayerId, probe: Probe): boolean {
  if (state.prompt || state.phase === "mulligan") return true;
  const next = funded(state, player, probe);
  if (!next) return true;
  for (const action of candidateActions(next, player)) {
    if (["rune", "pass", "endTurn"].includes(action.type)) continue;
    const result = probe(next, player, action);
    if (!result) return true;
    if (
      result.ok &&
      (next.players[player].energy - result.state.players[player].energy >
        state.players[player].energy ||
        result.state.prompt?.type === "finalizePlay")
    )
      return true;
  }
  return false;
}

/** Demand must exist on the current board. A future unit or battlefield can
 * create a later payment window; it does not justify recycling a rune now. */
export function canUseMorePower(state: GameState, player: PlayerId, probe: Probe): boolean {
  if (state.prompt || state.phase === "mulligan") return true;
  let energy = state;
  for (const card of board(state, player)) {
    if (definition(card).kind !== "rune" || !card.ready) continue;
    const result = probe(energy, player, { type: "rune", card: card.id, mode: "energy" });
    if (!result?.ok) return true;
    energy = result.state;
  }
  const next = funded(energy, player, probe);
  if (!next) return true;
  for (const action of candidateActions(next, player)) {
    if (["rune", "pass", "endTurn"].includes(action.type)) continue;
    const paid = probe(next, player, action);
    if (!paid) return true;
    if (!paid.ok) continue;
    if (paid.state.prompt?.type === "finalizePlay") return true;
    const without = probe(energy, player, action);
    if (!without || !without.ok) return true;
  }
  return false;
}

export function isUnansweredPureLoss(
  before: GameState,
  opened: GameState,
  settled: GameState,
  player: PlayerId,
  action: Action,
  probe: Probe,
): boolean {
  if (
    action.type !== "move" ||
    !opened.showdown ||
    settled.showdown ||
    settled.chain.length ||
    settled.prompt ||
    settled.winner
  )
    return false;
  if (!action.cards.every((id) => settled.cards[id]?.zone !== "board")) return false;
  const opponent = player === "p1" ? "p2" : "p1";
  // A trade, lasting damage, a control change, or a triggered benefit is not a pure loss.
  if (JSON.stringify(before.battlefields) !== JSON.stringify(settled.battlefields)) return false;
  const material = (card: GameState["cards"][string] | undefined) =>
    card && { ...card, damagedThisTurn: undefined };
  if (
    board(before, opponent).some(
      (card) => JSON.stringify(material(card)) !== JSON.stringify(material(settled.cards[card.id])),
    )
  )
    return false;
  const sequence = before.events.at(-1)?.sequence ?? -1;
  const ordinary = new Set([
    "exhausted",
    "moved",
    "showdown",
    "combatDamage",
    "killed",
    "combatResult",
    "showdownEnded",
  ]);
  if (
    settled.events.some((event) => {
      if (event.sequence <= sequence || ordinary.has(event.type)) return false;
      // Entering combat can change the displayed Might of the attacking unit.
      // Once that unit is dead its own stat change supplies no lasting benefit.
      return !(event.type === "mightChanged" && event.card && action.cards.includes(event.card));
    })
  )
    return false;
  const next = funded(opened, player, probe);
  if (!next) return false;
  for (const response of candidateActions(next, player)) {
    if (["rune", "pass"].includes(response.type)) continue;
    const result = probe(next, player, response);
    if (!result || result.ok) return false;
  }
  return true;
}
