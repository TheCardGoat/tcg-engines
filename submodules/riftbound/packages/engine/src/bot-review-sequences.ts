import type { Cost } from "@tcg/riftbound-types";
import { activatedAbilities } from "./abilities.ts";
import { candidateActions } from "./actions.ts";
import { diversePlayActions, preparePayment } from "./bot-review-tactics.ts";
import { abilityChoices } from "./choices.ts";
import { sourceOf } from "./runtime.ts";
import {
  board,
  definition,
  might,
  other,
  standardMoveConnected,
  trashPlayOptions,
  units,
  victoryScore,
} from "./queries.ts";
import type { Action, ActionResult, GameState, PlayerId } from "./types.ts";

type Step = { state: GameState; action: Action };
type Position = { state: GameState; path: Step[]; root: string; score: number };
type Probe = (state: GameState, player: PlayerId, action: Action) => ActionResult | null;

/** Search complete funded plays rather than counting each rune as a strategic
 * ply. Check winning holds/showdowns and combinations that save units from
 * pending spells when no one-play rescue exists. Resolution assumes passes;
 * actual replies invalidate the native prefix. */
export function findReviewSequence(
  initial: GameState,
  player: PlayerId,
  probe: Probe,
  evaluate: (state: GameState) => number,
  allowMaterialRescue = true,
): { path: Step[]; score: number } | undefined {
  const enemy = other(player);
  const holdThreat =
    initial.turnPlayer === player &&
    initial.players[enemy].points +
      initial.battlefields.filter((field) => field.controller === enemy).length >=
      victoryScore(initial);
  const pendingEnemySpell = initial.chain.some((item) => item.spell && item.controller === enemy);
  if (
    initial.phase !== "main" ||
    initial.prompt ||
    (!initial.showdown && !holdThreat && !pendingEnemySpell)
  )
    return;
  let exhausted = false;
  const apply = (state: GameState, seat: PlayerId, action: Action) => {
    if (exhausted) return;
    const result = probe(state, seat, action);
    if (!result) exhausted = true;
    return result?.ok ? result.state : undefined;
  };
  const settle = (initialState: GameState, prefix?: Step[]) => {
    let state = initialState;
    let contiguous = true;
    for (let i = 0; i < 24 && !state.winner; i++) {
      if (!state.chain.length && !state.showdown && !state.prompt) return state;
      const seat = state.prompt?.player ?? state.priority;
      const choices: Iterable<Action> = state.prompt
        ? candidateActions(state, seat)
        : [{ type: "pass" }];
      let next: GameState | undefined;
      let attempted = 0;
      for (const action of choices) {
        if (action.type === "rune" || attempted++ >= 8) break;
        next = apply(state, seat, action);
        if (next) {
          if (contiguous && state.prompt && seat === player) prefix?.push({ state, action });
          else contiguous = false;
        }
        if (next || exhausted) break;
      }
      if (!next) return;
      state = next;
    }
    return state.winner ? state : undefined;
  };
  const baseline = settle(initial);
  if (!baseline) return;
  const lostUnits = units(initial, player).filter(
    (unit) => baseline.cards[unit.id]?.zone !== "board",
  );
  // A complete one-play rescue already takes precedence at the caller.
  // Material preservation must also not replace a winning-hold defense.
  const materialThreat =
    allowMaterialRescue &&
    !holdThreat &&
    baseline.winner !== enemy &&
    pendingEnemySpell &&
    lostUnits.length > 0;
  const responding = (Boolean(initial.showdown) && baseline.winner === enemy) || materialThreat;
  if (!responding && !holdThreat) return;
  const stopped = (state: GameState) => {
    if (state.winner) return state;
    if (responding) return settle(state);
    const ended = apply(state, player, { type: "endTurn" });
    return ended ? settle(ended) : undefined;
  };
  if (!materialThreat && stopped(baseline)?.winner !== enemy) return;
  const baselineScore = evaluate(baseline);
  const improvesMaterial = (position: GameState) =>
    !materialThreat ||
    (evaluate(position) > baselineScore &&
      lostUnits.some((unit) => position.cards[unit.id]?.zone === "board"));
  // Keep the next response window open so another funded play can join this
  // line before combat. Expand our target choices instead of assuming the
  // first legal attachment is useful. Opponent responses remain passes here;
  // the actual bot must reconsider the continuation after every real reply.
  function* responseWindows(state: GameState, remaining = 16): Generator<GameState> {
    if (state.winner || (!state.prompt && state.priority === player)) {
      yield state;
      return;
    }
    if (remaining <= 0 || exhausted) return;
    const seat = state.prompt?.player ?? state.priority;
    const choices: Iterable<Action> = state.prompt
      ? candidateActions(state, seat)
      : [{ type: "pass" }];
    let attempted = 0;
    for (const action of choices) {
      if (action.type === "rune" || attempted++ >= 8) break;
      const next = apply(state, seat, action);
      if (next) yield* responseWindows(next, remaining - 1);
      if (exhausted || (next && (seat !== player || state.prompt?.type !== "targets"))) break;
    }
  }
  const movesAt = (state: GameState): Extract<Action, { type: "move" }>[] => {
    const moves: Extract<Action, { type: "move" }>[] = [];
    for (const field of state.battlefields) {
      const eligible = units(state, player).filter(
        (unit) =>
          unit.ready && unit.location !== field.id && standardMoveConnected(state, unit, field.id),
      );
      const groups =
        eligible.length > 1
          ? [eligible, ...eligible.map((unit) => [unit])]
          : eligible.map((unit) => [unit]);
      for (const group of groups)
        moves.push({ type: "move", cards: group.map((unit) => unit.id), destination: field.id });
    }
    return moves;
  };
  // An existing spell may already enable the winning attack. Finish it before
  // spending more cards on another winning sequence.
  for (const action of responding ? [] : movesAt(baseline)) {
    const moved = apply(baseline, player, action);
    const resolved = moved && settle(moved);
    if (resolved?.winner === player)
      return {
        path: [{ state: initial, action: baseline === initial ? action : { type: "pass" } }],
        score: evaluate(resolved),
      };
  }

  // Preserve Energy from a ready rune only while exploring a complete
  // sequence. A temporary resource pool alone can never justify its prefix.
  const pay = (initialState: GameState, cost: Cost) =>
    preparePayment(
      initialState,
      player,
      cost,
      (position, seat, action) => {
        if (exhausted) return null;
        const result = probe(position, seat, action);
        if (!result) exhausted = true;
        return result;
      },
      true,
    );
  const equipmentSetups: Position[] = [];
  function* expand(parent: Position): Generator<Position> {
    const state = parent.state;
    // A completed setup can already have a winning attack. Check it before
    // spending this branch's remaining budget on more cards or equipment.
    if (!state.chain.length && !state.showdown)
      for (const action of movesAt(state)) {
        const moved = apply(state, player, action);
        const resolved = moved && settle(moved);
        if (resolved)
          yield {
            state: resolved,
            path: parent.path.length ? parent.path : [{ state, action }],
            root: parent.root || `move:${action.destination}`,
            score: evaluate(resolved),
          };
        if (exhausted) return;
      }
    const payments = new Map<string, ReturnType<typeof pay>>();
    const paymentFor = (cost: Cost) => {
      const key = JSON.stringify(cost);
      if (!payments.has(key)) payments.set(key, pay(state, cost));
      return payments.get(key);
    };
    const proposals: {
      action: Action;
      payment: { state: GameState; path: Step[] };
      root: string;
    }[] = [];
    const seen = new Set<string>();
    for (const card of Object.values(state.cards)) {
      if (card.controller !== player) continue;
      const def = definition(card);
      const costs = ["hand", "champion"].includes(card.zone)
        ? [def.cost]
        : trashPlayOptions(state, player, card).map((option) => option.cost);
      const identity = JSON.stringify([card.cardId, card.zone, costs]);
      if (!costs.length || seen.has(identity)) continue;
      seen.add(identity);
      for (const cost of costs) {
        const payment = paymentFor(cost);
        if (exhausted) return;
        if (!payment) continue;
        let attempted = 0;
        for (const action of diversePlayActions(payment.state, player, card)) {
          if (attempted++ >= 16) break;
          if (action.type !== "play" || action.payAdditional || action.accelerate) continue;
          // Before a pending pump resolves, different targets can have the
          // same evaluation. Keep those response lines separate so a pump on
          // an enemy cannot discard the first half of a two-play rescue.
          const root = materialThreat
            ? JSON.stringify(["play", card.cardId, action.targets ?? []])
            : `play:${card.cardId}`;
          proposals.push({ action, payment, root });
        }
      }
    }
    for (const card of board(state, player)) {
      for (const { id, ability } of activatedAbilities(state, card)) {
        if (ability.keyword !== "equip") continue;
        const payment = paymentFor(ability.cost ?? { energy: 0, power: 0, domains: [] });
        if (exhausted) return;
        if (!payment) continue;
        let attempted = 0;
        for (const choice of abilityChoices(
          payment.state,
          player,
          sourceOf(card),
          ability,
          ability.cardCosts,
        )) {
          if (attempted++ >= 8) break;
          if (card.attachedTo && choice.targets?.flat().includes(card.attachedTo.id)) continue;
          proposals.push({
            action: { type: "activate", card: card.id, ability: id, ...choice },
            payment,
            root: `activate:${card.cardId}:${id}`,
          });
        }
      }
    }
    if (state.chain.length || state.showdown)
      proposals.push({ action: { type: "pass" }, payment: { state, path: [] }, root: "pass" });
    for (const { action, payment, root } of proposals) {
      const next = apply(payment.state, player, action);
      if (!next) {
        if (exhausted) return;
        continue;
      }
      // Retain our immediate entry choices with the funded play. Dropping a
      // verified pull/attachment target can turn a winning setup into a
      // material-only choice when the prompt is searched in isolation.
      // A priority yield still ends the executable prefix.
      const entry: Step[] = [];
      const resolved = responding ? responseWindows(next) : [settle(next, entry)];
      for (const position of resolved) {
        const path = parent.path.length
          ? parent.path
          : [...payment.path, { state: payment.state, action }, ...entry];
        if (position) {
          yield { state: position, path, root: parent.root || root, score: evaluate(position) };
          // Keep equipment that strengthens a ready attacker even if the
          // narrow beam prefers an exhausted deployment. Revisit it only if
          // the ordinary sequence search cannot find a complete defense.
          if (
            holdThreat &&
            !responding &&
            (action.type === "activate" ||
              (action.type === "play" && definition(state.cards[action.card]).kind === "gear")) &&
            units(position, player).some((unit) => {
              const previous = state.cards[unit.id];
              return previous && unit.ready && might(position, unit) > might(state, previous);
            })
          )
            equipmentSetups.push({
              state: position,
              path,
              root: parent.root || root,
              score: evaluate(position),
            });
          // A pump can enable a winning army attack while looking weaker
          // than an exhausted deployment. Check that completed win before
          // pruning the setup from the beam; ordinary rescues keep their
          // existing ranking and every command uses the shared node budget.
          if (
            holdThreat &&
            !responding &&
            action.type === "play" &&
            definition(state.cards[action.card]).kind === "spell"
          ) {
            for (const move of movesAt(position)) {
              if (
                move.cards.length < 2 ||
                !position.battlefields.some(
                  (field) => field.id === move.destination && field.controller === enemy,
                ) ||
                !move.cards.some((id) => {
                  const before = state.cards[id];
                  return before && might(position, position.cards[id]) > might(state, before);
                })
              )
                continue;
              const moved = apply(position, player, move);
              const combat = moved && settle(moved);
              if (combat?.winner === player)
                yield { state: combat, path, root: parent.root || root, score: evaluate(combat) };
              if (exhausted) return;
            }
          }
        }
        if (exhausted) return;
      }
    }
  }
  let beam: Position[] = [{ state: initial, path: [], root: "", score: evaluate(initial) }];
  let rescue: { path: Step[]; score: number } | undefined;
  for (let depth = 0; depth < 6 && !exhausted; depth++) {
    const candidates: Position[] = [];
    for (const parent of beam) {
      for (const child of expand(parent)) {
        const ended = stopped(child.state);
        if (ended?.winner === player) return { path: child.path, score: evaluate(ended) };
        if (ended && ended.winner !== enemy && improvesMaterial(ended)) {
          const score = evaluate(ended);
          if (!rescue || score > rescue.score) rescue = { path: child.path, score };
        }
        if (!child.state.winner) candidates.push(child);
        if (exhausted) break;
      }
      if (exhausted) break;
    }
    // A temporary pump on a unit stranded at another field cannot help
    // break this hold. Remove that material bonus when pruning combinations;
    // keep ordinary deployment and equipment ranking unchanged.
    const rank = (position: Position) => {
      if (!holdThreat) return position.score;
      const state = position.state;
      const strandedPump = units(state, player)
        .filter(
          (unit) =>
            !state.battlefields.some(
              (field) =>
                field.controller === enemy &&
                unit.location !== field.id &&
                standardMoveConnected(state, unit, field.id),
            ),
        )
        .reduce(
          (sum, unit) =>
            sum +
            unit.modifiers.reduce((total, modifier) => total + Math.max(0, modifier.amount), 0),
          0,
        );
      return position.score - 1.25 * strandedPump;
    };
    candidates.sort((a, b) => rank(b) - rank(a));
    const roots = new Set<string>();
    beam = [];
    for (const candidate of candidates) {
      if (roots.has(candidate.root)) continue;
      roots.add(candidate.root);
      beam.push(candidate);
      if (beam.length === 3) break;
    }
    if (!beam.length) break;
  }
  if (rescue) return rescue;
  for (const setup of equipmentSetups) {
    for (const action of movesAt(setup.state)) {
      const moved = apply(setup.state, player, action);
      const combat = moved && settle(moved);
      const ended = combat && stopped(combat);
      if (ended && ended.winner !== enemy) {
        const score = evaluate(ended);
        if (!rescue || score > rescue.score) rescue = { path: setup.path, score };
      }
      if (exhausted) return rescue;
    }
  }
  return rescue;
}
