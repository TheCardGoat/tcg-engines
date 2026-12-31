import { candidateActions } from "./actions.ts";
import { immediateEffects, movementEffects } from "./effect-walk.ts";
import { diversePlayActions, preparePayment, reviewTurnBoundary } from "./bot-review-tactics.ts";
import {
  definition,
  other,
  playLocations,
  standardMoveConnected,
  units,
  victoryScore,
} from "./queries.ts";
import type { Action, ActionResult, GameState, PlayerId } from "./types.ts";

type Probe = (state: GameState, player: PlayerId, action: Action) => ActionResult | null;
type Step = { state: GameState; action: Action };

/** Protect an approaching winning hold against attacks and visible setup spells. Compare
 * completed native combat, including one funded defensive play, rather than
 * treating a disconnected enemy or a card in hand as unavailable defense. */
export function findReviewHoldDefense(
  initial: GameState,
  player: PlayerId,
  probe: Probe,
  evaluate: (state: GameState) => number,
): { path: Step[]; score: number } | undefined {
  const enemy = other(player);
  if (
    initial.phase !== "main" ||
    initial.turnPlayer !== player ||
    initial.prompt ||
    initial.chain.length ||
    initial.showdown ||
    !initial.battlefields.some((field) => field.controller === player) ||
    initial.players[player].points +
      2 * initial.battlefields.filter((field) => field.controller === player).length <
      victoryScore(initial)
  )
    return;
  const setupCards = initial.players[enemy].hand.filter((id) => {
    const card = definition(initial.cards[id]);
    const effects = card.behavior?.effects ?? [];
    return (
      card.kind === "spell" &&
      (movementEffects(effects).length ||
        [...immediateEffects(effects)].some(
          (effect) =>
            effect.type === "modify" && typeof effect.amount === "number" && effect.amount > 0,
        ))
    );
  });
  let exhausted = false;
  const checkedProbe: Probe = (state, seat, action) => {
    if (exhausted) return null;
    const result = probe(state, seat, action);
    if (!result) exhausted = true;
    return result;
  };
  const apply = (state: GameState, seat: PlayerId, action: Action) => {
    const result = checkedProbe(state, seat, action);
    return result?.ok ? result.state : undefined;
  };
  const settle = (start: GameState, combat = true, prefix?: Step[]): GameState | undefined => {
    let state = start;
    let contiguous = true;
    for (let step = 0; step < 24 && !state.winner; step++) {
      if (!state.prompt && !state.chain.length && (!combat || !state.showdown)) return state;
      const seat = state.prompt?.player ?? state.priority;
      const choices: Iterable<Action> = state.prompt
        ? candidateActions(state, seat)
        : [{ type: "pass" }];
      // Retained entry choices must have a useful native result too. The
      // first legal target can ready an enemy while a friendly target exists.
      if (contiguous && prefix && seat === player && state.prompt?.type === "targets") {
        let best: { state: GameState; action: Action } | undefined;
        let attempts = 0;
        for (const action of choices) {
          if (action.type !== "chooseTargets" || attempts++ >= 8) break;
          const chosen = apply(state, seat, action);
          const resolved = chosen && settle(chosen, combat);
          if (exhausted) return;
          if (resolved && (!best || evaluate(resolved) > evaluate(best.state)))
            best = { state: resolved, action };
        }
        if (!best) return;
        prefix.push({ state, action: best.action });
        return best.state;
      }
      let next: GameState | undefined;
      for (const action of choices) {
        if (action.type === "rune") continue;
        next = apply(state, seat, action);
        if (next) {
          if (contiguous && seat === player && state.prompt) prefix?.push({ state, action });
          else contiguous = false;
          break;
        }
        if (exhausted) return;
      }
      if (!next) return;
      state = next;
    }
    return state.winner ? state : undefined;
  };
  const defend = (start: GameState, unassisted: GameState) => {
    let window = start;
    if (window.priority === enemy) {
      const passed = apply(window, enemy, { type: "pass" });
      if (!passed) return;
      window = passed;
    }
    if (window.prompt || window.priority !== player) return unassisted;
    let best = unassisted;
    for (const id of window.players[player].hand) {
      const card = window.cards[id];
      const payment = preparePayment(window, player, definition(card).cost, checkedProbe);
      if (!payment) continue;
      for (const action of diversePlayActions(payment.state, player, card)) {
        const played = apply(payment.state, player, action);
        if (!played) {
          if (exhausted) return;
          continue;
        }
        const resolved = settle(played);
        if (!resolved) {
          if (exhausted) return;
          continue;
        }
        if (evaluate(resolved) > evaluate(best)) best = resolved;
      }
    }
    return exhausted ? undefined : best;
  };
  const assess = (position: GameState) => {
    const boundary = reviewTurnBoundary(position, player, checkedProbe);
    if (!boundary || boundary.winner) return;
    let threatened = false;
    let score = Infinity;
    function* attackPositions(boundary: GameState): Generator<GameState> {
      // An army already at base can attack without first playing a movement
      // spell. Preserve response resources against that native line as well.
      yield boundary;
      const seen = new Set<string>();
      for (const id of setupCards) {
        const card = boundary.cards[id];
        if (seen.has(card.cardId)) continue;
        seen.add(card.cardId);
        const payment = preparePayment(boundary, enemy, definition(card).cost, checkedProbe);
        if (!payment) continue;
        for (const action of diversePlayActions(payment.state, enemy, card)) {
          const played = apply(payment.state, enemy, action);
          if (!played) {
            if (exhausted) return;
            continue;
          }
          const relocated = settle(played, false);
          if (!relocated) return;
          yield relocated;
        }
      }
    }
    for (const relocated of attackPositions(boundary)) {
      if (relocated.winner === enemy)
        return { threatened: true, safe: false, score: evaluate(relocated) };
      if (relocated.winner) continue;
      const attacks: GameState[] = [];
      if (relocated.showdown) attacks.push(relocated);
      else
        for (const field of relocated.battlefields) {
          if (field.controller !== player) continue;
          const army = units(relocated, enemy).filter(
            (unit) =>
              unit.ready &&
              !unit.stunned &&
              unit.location !== field.id &&
              standardMoveConnected(relocated, unit, field.id),
          );
          if (!army.length) continue;
          const moved = apply(relocated, enemy, {
            type: "move",
            cards: army.map((unit) => unit.id),
            destination: field.id,
          });
          if (moved?.showdown) attacks.push(moved);
        }
      for (const attack of attacks) {
        const unassisted = settle(attack);
        if (!unassisted) return;
        const lostField = (next: GameState) =>
          position.battlefields.some(
            (field) =>
              field.controller === player &&
              next.battlefields.find((candidate) => candidate.id === field.id)?.controller !==
                player,
          );
        if (unassisted.winner !== enemy && !lostField(unassisted)) continue;
        threatened = true;
        const defended = defend(attack, unassisted);
        if (!defended) return;
        score = Math.min(score, evaluate(defended));
        // A trade that stops an immediate win remains a valid last-chance
        // defense. Earlier in the race, require the field to stay controlled.
        if (defended.winner === enemy || (unassisted.winner !== enemy && lostField(defended)))
          return { threatened, safe: false, score };
      }
    }
    return exhausted
      ? undefined
      : { threatened, safe: true, score: Number.isFinite(score) ? score : evaluate(boundary) };
  };
  const baseline = assess(initial);
  if (!baseline?.threatened) return;
  if (baseline.safe)
    return { path: [{ state: initial, action: { type: "endTurn" } }], score: baseline.score };
  for (const id of initial.players[player].hand) {
    const card = initial.cards[id];
    if (definition(card).kind !== "unit") continue;
    const payment = preparePayment(initial, player, definition(card).cost, checkedProbe);
    if (!payment) continue;
    for (const location of playLocations(initial, player, definition(card))) {
      if (
        !initial.battlefields.some((field) => field.id === location && field.controller === player)
      )
        continue;
      const action: Action = { type: "play", card: id, location };
      const played = apply(payment.state, player, action);
      if (!played) continue;
      const path = [...payment.path, { state: payment.state, action }];
      const deployed = settle(played, false, path);
      if (!deployed || deployed.prompt || deployed.chain.length || deployed.showdown) continue;
      const result = assess(deployed);
      if (result?.safe) return { path, score: result.score };
      if (exhausted) return;
    }
  }
}
