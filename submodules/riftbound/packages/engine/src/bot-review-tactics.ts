import { candidateActions, playActions } from "./actions.ts";
import { immediateEffects } from "./effect-walk.ts";
import {
  board,
  definition,
  other,
  units,
  standardMoveConnected,
  playLocations,
  victoryScore,
} from "./queries.ts";
import type { Cost } from "@tcg/riftbound-types";
import type { Action, ActionResult, GameState, PlayerId } from "./types.ts";

type Probe = (state: GameState, player: PlayerId, action: Action) => ActionResult | null;
type Step = { state: GameState; action: Action };
type Tactic = { path: Step[]; score: number; winner?: PlayerId; evaluationState?: GameState };

export const isReviewRuneRecycle = (state: GameState) =>
  state.prompt?.type === "cards" &&
  state.prompt.reason === "recycle" &&
  state.prompt.options.every((id) => definition(state.cards[id]).kind === "rune");

/** A bounded last-chance line: pay for one play, resolve it unanswered, then
 * test native attacks. Also retain attacks that avert the losing hold while
 * preserving more material or battlefield control than an unassisted attack.
 * In a showdown, search funded responses before losing units or control.
 * This is a candidate tactic, not proof against replies. */
export function findReviewRescuePlay(
  state: GameState,
  player: PlayerId,
  probe: Probe,
  evaluate: (state: GameState) => number,
): Tactic | undefined {
  if (state.prompt || state.phase !== "main") return;
  const pendingEnemySpell = state.chain.some(
    (item) => item.spell && item.controller === other(player),
  );
  if (state.chain.length && !pendingEnemySpell) return;
  const responding = Boolean(state.showdown) || pendingEnemySpell;
  const ended = responding ? undefined : probe(state, player, { type: "endTurn" });
  // A funded attack can prevent the opponent from reaching a winning hold
  // before our next development turn. Do not wait until ending right now
  // loses: by then a newly played unit can be too late to contest both fields.
  const approachingHold =
    !responding &&
    ended?.ok &&
    !ended.state.winner &&
    ended.state.players[other(player)].points +
      ended.state.battlefields.filter((field) => field.controller === other(player)).length >=
      victoryScore(ended.state);
  if (!responding && (!ended?.ok || (ended.state.winner !== other(player) && !approachingHold)))
    return;
  const scoreAfterTurn = (position: GameState): number | undefined => {
    if (position.winner) return evaluate(position);
    const stopped = probe(position, player, { type: "endTurn" });
    return stopped?.ok ? evaluate(stopped.state) : undefined;
  };
  // On our turn, a better trade can still concede the opponent's winning
  // hold. Compare completed responses at that boundary before paying for
  // one; removing another defender is not a rescue if the same loss remains.
  const responseScore = (position: GameState) =>
    state.turnPlayer === player
      ? (scoreAfterTurn(position) ?? evaluate(position))
      : evaluate(position);
  const settle = (initial: GameState, remaining = 16): GameState | null => {
    let current = initial;
    for (let i = 0; i < remaining && !current.winner; i++) {
      if (!current.prompt && !current.chain.length && !current.showdown) return current;
      // Mandatory rune recycling can follow conquest before the showdown
      // closes. Complete that native choice to compare the resulting combat.
      if (
        current.prompt &&
        !["damage", "splitDamage", "orderTriggers", "targets", "deathReplacement"].includes(
          current.prompt.type,
        ) &&
        !isReviewRuneRecycle(current)
      )
        return null;
      const seat = current.prompt?.player ?? current.priority;
      const actions = current.prompt
        ? candidateActions(current, seat)
        : [{ type: "pass" } as const];
      // An entry ability can have several legal targets. The first target
      // may be at base while another holds the winning battlefield. Compare
      // completed native outcomes before rejecting the whole funded play.
      // Split damage uses the same bounded comparison instead of accepting
      // the first spread allocation.
      if (
        (current.prompt?.type === "targets" || current.prompt?.type === "splitDamage") &&
        seat === player
      ) {
        let best: GameState | null = null;
        let bestScore = -Infinity;
        let attempted = 0;
        for (const action of actions) {
          if (action.type === "rune" || attempted++ >= 8) break;
          const result = probe(current, seat, action);
          if (!result) break;
          if (!result.ok) continue;
          const resolved = settle(result.state, remaining - i - 1);
          if (!resolved) continue;
          const score = responding
            ? responseScore(resolved)
            : (scoreAfterTurn(resolved) ?? -Infinity);
          if (score > bestScore) {
            best = resolved;
            bestScore = score;
          }
        }
        return best;
      }
      let next: GameState | undefined;
      let attempted = 0;
      for (const action of actions) {
        if (action.type === "rune" || attempted++ >= 8) break;
        const result = probe(current, seat, action);
        if (!result) return null;
        if (result.ok) {
          next = result.state;
          break;
        }
      }
      if (!next) return null;
      current = next;
    }
    return (!current.prompt && !current.chain.length && !current.showdown) || current.winner
      ? current
      : null;
  };
  const movesAt = (position: GameState): Action[] => {
    const moves: Action[] = [];
    for (const field of position.battlefields) {
      const eligible = units(position, player).filter(
        (unit) =>
          unit.ready &&
          unit.location !== field.id &&
          standardMoveConnected(position, unit, field.id),
      );
      if (eligible.length > 1)
        moves.push({ type: "move", cards: eligible.map((unit) => unit.id), destination: field.id });
      for (const unit of eligible)
        moves.push({ type: "move", cards: [unit.id], destination: field.id });
    }
    return moves;
  };
  const unassisted = responding ? settle(state) : ended?.ok ? ended.state : null;
  if (!unassisted) return;
  // Losing a unit in a winning combat needs no rescue. Leave the pass and any
  // opponent replies to normal search instead of funding another winning line.
  if (unassisted.winner === player) return;
  // A pending movement spell can enable a winning attack after it resolves.
  // Check one bounded native follow-up rather than valuing the lost field alone.
  const opponentWin = (position: GameState): number | undefined => {
    if (position.winner === other(player)) return evaluate(position);
    if (position.winner || position.prompt || position.chain.length || position.showdown) return;
    if (position.priority !== other(player)) return;
    let attempts = 0;
    const tactic = findReviewRescuePlay(
      position,
      other(player),
      (next, seat, action) => (++attempts <= 96 ? probe(next, seat, action) : null),
      (next) => -evaluate(next),
    );
    return tactic?.winner === other(player) ? -tactic.score : undefined;
  };
  const threat = pendingEnemySpell ? opponentWin(unassisted) : undefined;
  // Countering our removal can leave every friendly unit alive while losing
  // the useful result of a spell we already paid for. Compare complete native
  // replies in that window too, and still require a better material outcome.
  const counterThreat = state.chain.some(
    (item) =>
      item.controller === other(player) &&
      [...immediateEffects(item.ability.effects)].some((effect) => effect.type === "counter") &&
      item.targets
        .flat()
        .some((target) =>
          state.chain.some(
            (friendly) =>
              friendly.controller === player &&
              (friendly.id === target.id || friendly.source.id === target.id),
          ),
        ),
  );
  const materialLoss =
    responding &&
    (units(state, player).some((unit) => unassisted.cards[unit.id]?.zone !== "board") ||
      state.battlefields.some(
        (field) =>
          field.controller === player &&
          unassisted.battlefields.find((next) => next.id === field.id)?.controller !== player,
      ));
  if (
    unassisted.winner !== other(player) &&
    threat === undefined &&
    !materialLoss &&
    !counterThreat &&
    !approachingHold
  )
    return;
  // A response must preserve existing units/control or remove more enemies.
  // Unrelated deployment cannot hide the same loss, including spell removal
  // outside a showdown.
  const materialImproved = (position: GameState) => {
    if (
      (!materialLoss && !counterThreat) ||
      unassisted.winner === other(player) ||
      threat !== undefined
    )
      return true;
    const field = state.showdown?.location;
    const survivors = (next: GameState, seat: PlayerId) =>
      units(state, seat).filter(
        (unit) => (!field || unit.location === field) && next.cards[unit.id]?.zone === "board",
      ).length;
    return (
      survivors(position, player) > survivors(unassisted, player) ||
      survivors(position, other(player)) < survivors(unassisted, other(player)) ||
      state.battlefields.some(
        (before) =>
          before.controller === player &&
          position.battlefields.find((next) => next.id === before.id)?.controller === player &&
          unassisted.battlefields.find((next) => next.id === before.id)?.controller !== player,
      )
    );
  };
  let baseline = threat ?? (responding ? responseScore(unassisted) : evaluate(unassisted));
  // Before the immediate losing turn, this shortcut must actually break a
  // holding field. Quiet development belongs to the ordinary search, which
  // compares future attack reach as well as current material.
  const improvesHold = (position: GameState) =>
    !approachingHold ||
    position.battlefields.filter((field) => field.controller === other(player)).length <
      state.battlefields.filter((field) => field.controller === other(player)).length;
  let rescue: Tactic | undefined;
  for (const action of responding ? [] : movesAt(state)) {
    const moved = probe(state, player, action);
    if (!moved) return;
    if (!moved.ok) continue;
    const resolved = settle(moved.state);
    if (!resolved) continue;
    if (resolved.winner === player)
      return { path: [{ state, action }], score: evaluate(resolved), winner: player };
    const score = scoreAfterTurn(resolved);
    // A previous funded play may already have enabled the attack. Retain
    // that complete hold break instead of using it only as the score that
    // a further spell must beat, then falling back to a shorter search.
    if (approachingHold && score !== undefined && improvesHold(resolved) && score > baseline + 0.5)
      rescue = { path: [{ state, action }], score };
    if (score !== undefined) baseline = Math.max(baseline, score);
  }
  const runes = board(state, player).filter((card) => definition(card).kind === "rune");
  let funded = state;
  for (const rune of runes) {
    if (!rune.ready) continue;
    const next = probe(funded, player, { type: "rune", card: rune.id, mode: "energy" });
    if (!next?.ok) return;
    funded = next.state;
  }
  for (const rune of runes) {
    const next = probe(funded, player, { type: "rune", card: rune.id, mode: "power" });
    if (!next?.ok) return;
    funded = next.state;
  }
  const plays: Extract<Action, { type: "play" }>[] = [];
  for (const action of candidateActions(funded, player, { interleavePlays: true })) {
    if (action.type === "play") plays.push(action);
    if (plays.length >= 96) break;
  }
  // Before a winning hold, check plays aimed at exposed field defenders
  // before unrelated development consumes the bounded rescue search. This
  // only orders candidates; native resolution must still prove the hold break.
  const exposure = (action: Extract<Action, { type: "play" }>) =>
    Math.max(
      0,
      ...(action.targets?.flat() ?? []).map((id) => {
        const target = state.cards[id];
        const field = state.battlefields.find((field) => field.id === target?.location);
        return target?.controller === other(player) && field?.controller === other(player)
          ? 1 / Math.max(1, units(state, other(player), field.id).length)
          : 0;
      }),
    );
  if (approachingHold) plays.sort((a, b) => exposure(b) - exposure(a));
  // Ready friendly targets are often the shortest route from a pump to combat.
  // The native reducer still validates targets and all resulting effects.
  const readyTargets = (action: Extract<Action, { type: "play" }>) =>
    (action.targets?.flat() ?? []).filter(
      (id) => state.cards[id]?.controller === player && state.cards[id]?.ready,
    ).length;
  // Share the probe budget across cards and play locations. Sorting all plays
  // by ready targets lets one spell's many combinations starve entry abilities.
  const groups = new Map<string, typeof plays>();
  for (const action of plays) {
    const key = JSON.stringify([action.card, action.location]);
    const group = groups.get(key) ?? [];
    group.push(action);
    groups.set(key, group);
  }
  for (const group of groups.values())
    group.sort(
      (a, b) =>
        (approachingHold ? exposure(b) - exposure(a) : 0) || readyTargets(b) - readyTargets(a),
    );
  const ordered: typeof plays = [];
  for (let index = 0; index < plays.length; index++)
    for (const group of groups.values()) if (group[index]) ordered.push(group[index]);
  const payments = new Map<string, { state: GameState; path: Step[] } | null>();
  for (const action of ordered) {
    const card = state.cards[action.card];
    // Supplemental ordinary-payment lines only; the main search handles
    // hidden, alternate, additional and target-dependent payment choices.
    if (
      !card ||
      !["hand", "champion"].includes(card.zone) ||
      action.payAdditional ||
      action.accelerate
    )
      continue;
    const cost = definition(card).cost;
    const key = JSON.stringify(cost);
    let payment = payments.get(key);
    if (payment === undefined) {
      payment = preparePayment(state, player, cost, probe);
      payments.set(key, payment);
    }
    if (!payment) continue;
    const played = refinePayment(state, player, cost, action, payment, probe);
    if (!played) continue;
    const resolved = settle(played.state);
    if (!resolved) continue;
    const path = played.path;
    if (resolved.winner === player) return { path, score: evaluate(resolved), winner: player };
    if (responding) {
      const score =
        (pendingEnemySpell ? opponentWin(resolved) : undefined) ?? responseScore(resolved);
      if (
        !resolved.winner &&
        materialImproved(resolved) &&
        score > baseline &&
        (!rescue || score > rescue.score)
      )
        rescue = { path, score, evaluationState: resolved };
      continue;
    }
    if (resolved.winner || resolved.prompt || resolved.priority !== player) continue;
    // An entry ability may already remove the losing hold without another move.
    const stoppedScore = scoreAfterTurn(resolved);
    if (
      stoppedScore !== undefined &&
      improvesHold(resolved) &&
      stoppedScore > baseline + 0.5 &&
      (!rescue || stoppedScore > rescue.score)
    )
      rescue = { path, score: stoppedScore };
    for (const move of movesAt(resolved)) {
      const moved = probe(resolved, player, move);
      if (!moved) return rescue;
      if (!moved.ok) continue;
      const fought = settle(moved.state);
      if (!fought) continue;
      if (fought.winner === player) return { path, score: evaluate(fought), winner: player };
      const score = scoreAfterTurn(fought);
      if (
        score !== undefined &&
        improvesHold(fought) &&
        score > baseline + 0.5 &&
        (!rescue || score > rescue.score)
      )
        rescue = { path, score };
    }
  }
  return rescue;
}

/** Check a visible defensive play before committing an attack with no Energy
 * left to answer it. Resource-backed exchanges remain in ordinary search.
 * Only a completed native outcome may lower the attack's valuation. */
export function reviewExposedAttack(
  state: GameState,
  player: PlayerId,
  action: Action,
  probe: Probe,
  evaluate: (state: GameState) => number,
): GameState | null {
  if (
    (action.type !== "move" &&
      !(action.type === "play" && definition(state.cards[action.card]).kind === "unit")) ||
    state.prompt ||
    state.chain.length ||
    state.showdown
  )
    return null;
  const moved = probe(state, player, action);
  if (!moved?.ok || !moved.state.showdown || moved.state.chain.length || moved.state.prompt)
    return null;
  // An ambush spends its payment before the opponent can respond. Inspect
  // the resources left in that window, not the pool reserved for the unit.
  if (
    moved.state.players[player].energy > 0 ||
    board(moved.state, player).some((card) => definition(card).kind === "rune" && card.ready) ||
    moved.state.players[player].hand.some(
      (id) => definition(moved.state.cards[id]).cost.energy === 0,
    )
  )
    return null;
  const passed = probe(moved.state, player, { type: "pass" });
  if (!passed?.ok || passed.state.priority !== other(player)) return null;
  let remaining = 160;
  const reply = findReviewRescuePlay(
    passed.state,
    other(player),
    (next, seat, command) => (remaining-- > 0 ? probe(next, seat, command) : null),
    (next) => -evaluate(next),
  );
  if (!reply?.evaluationState || !reply.path.length) return null;
  // Inspect the actual response window. Free abilities or hidden plays can
  // still answer the spell even when every rune is exhausted.
  const last = reply.path[reply.path.length - 1]!;
  const played = probe(last.state, other(player), last.action);
  if (!played?.ok) return null;
  const yielded = probe(played.state, other(player), { type: "pass" });
  if (!yielded?.ok || yielded.state.prompt || yielded.state.priority !== player) return null;
  // Recycle the remaining exhausted runes in this hypothetical branch once,
  // then check every available answer. Checking unfunded actions as well would
  // spend the bounded budget twice on the same unaffordable cards.
  let funded = yielded.state;
  for (const rune of board(funded, player).filter((card) => definition(card).kind === "rune")) {
    const recycled = probe(funded, player, { type: "rune", card: rune.id, mode: "power" });
    if (!recycled?.ok) return null;
    funded = recycled.state;
  }
  let attempts = 0;
  for (const answer of candidateActions(funded, player)) {
    if (["rune", "pass", "endTurn"].includes(answer.type)) continue;
    if (attempts++ >= 96) return null;
    const result = probe(funded, player, answer);
    if (!result || result.ok) return null;
  }
  return reply.evaluationState;
}

export function preparePayment(
  state: GameState,
  player: PlayerId,
  cost: Cost,
  probe: Probe,
  preserveReadyEnergy = false,
) {
  const runes = board(state, player).filter((card) => definition(card).kind === "rune");
  let current = state;
  const path: Step[] = [];
  const add = (action: Action) => {
    const next = probe(current, player, action);
    if (!next?.ok) return false;
    path.push({ state: current, action });
    current = next.state;
    return true;
  };
  let valid = true;
  for (const rune of runes) {
    if (current.players[player].energy >= cost.energy) break;
    if (rune.ready && !add({ type: "rune", card: rune.id, mode: "energy" })) {
      valid = false;
      break;
    }
  }
  const availablePower = () =>
    Object.entries(current.players[player].power).reduce(
      (sum, [domain, amount]) =>
        sum +
        (domain === "universal" ||
        !cost.domains.length ||
        cost.domains.some((allowed) => allowed === domain)
          ? amount
          : 0),
      0,
    );
  for (const rune of [...runes].sort(
    (a, b) => Number(current.cards[a.id]!.ready) - Number(current.cards[b.id]!.ready),
  )) {
    if (availablePower() >= cost.power) break;
    if (
      cost.domains.length &&
      !definition(rune).domains.some((domain) => cost.domains.includes(domain))
    )
      continue;
    if (
      preserveReadyEnergy &&
      current.cards[rune.id]!.ready &&
      !add({ type: "rune", card: rune.id, mode: "energy" })
    ) {
      valid = false;
      break;
    }
    if (!add({ type: "rune", card: rune.id, mode: "power" })) {
      valid = false;
      break;
    }
  }
  return valid && current.players[player].energy >= cost.energy && availablePower() >= cost.power
    ? { state: current, path }
    : null;
}

/** Reprice a successful native play from its actual resource consumption.
 * Cost reductions can make a printed-cost prefix tap or recycle unused runes.
 * Verify the smaller payment with the reducer; never invent discounted costs. */
export function refinePayment(
  state: GameState,
  player: PlayerId,
  cost: Cost,
  action: Action,
  payment: NonNullable<ReturnType<typeof preparePayment>>,
  probe: Probe,
) {
  // Printed costs omit target-dependent Power increases. Fund the exact
  // native action; every failed attempt and rune command shares the caller's budget.
  const complete = (initial: typeof payment): { state: GameState; path: Step[] } | null => {
    // Breadth first: try each single-rune payment before sacrificing another
    // permanent resource. Incompatible domains must not become a committed
    // prefix merely because they appeared first on the board.
    const queue = [initial];
    for (let index = 0; index < queue.length; index++) {
      const paid = queue[index];
      const result = probe(paid.state, player, action);
      if (!result) return null;
      if (result.ok)
        return { state: result.state, path: [...paid.path, { state: paid.state, action }] };
      if (result.error !== "Insufficient or wrong-domain power") continue;
      const seen = new Set<string>();
      for (const rune of board(paid.state, player)
        .filter((c) => definition(c).kind === "rune")
        .sort((a, b) => Number(a.ready) - Number(b.ready))) {
        const key = `${rune.cardId}:${rune.ready}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const funding: Action = { type: "rune", card: rune.id, mode: "power" };
        const next = probe(paid.state, player, funding);
        if (!next) return null;
        if (!next.ok || next.state.prompt || next.state.priority !== player) continue;
        queue.push({
          state: next.state,
          path: [...paid.path, { state: paid.state, action: funding }],
        });
      }
    }
    return null;
  };
  const completed = complete(payment);
  if (!completed) return null;
  const played = { state: completed.state };
  payment = { state: completed.path.at(-1)!.state, path: completed.path.slice(0, -1) };
  const energyExcess = Math.max(
    0,
    played.state.players[player].energy - state.players[player].energy,
  );
  const originalPower = new Map(Object.entries(state.players[player].power));
  const powerExcess = Object.entries(played.state.players[player].power).reduce(
    (sum, [domain, amount]) => sum + Math.max(0, amount - (originalPower.get(domain) ?? 0)),
    0,
  );
  if (payment.path.length && (energyExcess || powerExcess)) {
    const reduced = preparePayment(
      state,
      player,
      {
        ...cost,
        energy: Math.max(0, cost.energy - energyExcess),
        power: Math.max(0, cost.power - powerExcess),
      },
      probe,
    );
    if (reduced) {
      const retry = probe(reduced.state, player, action);
      if (retry?.ok)
        return { state: retry.state, path: [...reduced.path, { state: reduced.state, action }] };
    }
  }
  return { state: played.state, path: [...payment.path, { state: payment.state, action }] };
}

/** Compare quiet plans after automatic hold/start effects as well as cleanup.
 * Use the listed trigger order for this estimate; targets and other choices
 * stay in ordinary search. A partial next turn is not a valuation. */
export function reviewTurnBoundary(
  state: GameState,
  player: PlayerId,
  probe: Probe,
  resolveBoundaryChoices = false,
) {
  let current = state;
  if (state.turnPlayer === player && !(resolveBoundaryChoices && state.phase === "end")) {
    const ended = probe(state, player, { type: "endTurn" });
    if (!ended?.ok) return null;
    current = ended.state;
  } else if (
    state.phase !== "start" &&
    !(resolveBoundaryChoices && state.phase === "end" && state.turnPlayer === player)
  )
    return null;
  for (let i = 0; i < (resolveBoundaryChoices ? 20 : 8) && !current.winner; i++) {
    const prompt = current.prompt;
    // Targon's Peak creates an end-step target choice after conquest. A
    // stopped projection here discards every funded deployment that turn.
    if (resolveBoundaryChoices && prompt?.type === "targets") {
      const ability = prompt.trigger.ability;
      if (
        ability.optional &&
        !ability.targets?.length &&
        ability.cost &&
        ability.effects.length === 1 &&
        ability.effects[0]?.type === "points" &&
        typeof ability.effects[0].amount === "number"
      ) {
        // Pending triggers include this choice. Earlier paid bonuses can already
        // be on the chain when the next Nexus asks for payment.
        const bonus = (item: GameState["triggers"][number] | GameState["chain"][number]) => {
          const [effect] = item.ability.effects;
          return item.controller === prompt.player &&
            item.ability.effects.length === 1 &&
            effect?.type === "points" &&
            typeof effect.amount === "number"
            ? effect.amount
            : 0;
        };
        const wins =
          [...current.triggers, ...current.chain].reduce(
            (points, item) => points + bonus(item),
            current.players[prompt.player].points,
          ) >= victoryScore(current);
        let funded = wins ? preparePayment(current, prompt.player, ability.cost, probe) : null;
        if (wins && !funded) {
          let position = current;
          for (const gold of board(current, prompt.player)) {
            if (!gold.ready || !["unl-t05", "sfd-t03"].includes(gold.cardId)) continue;
            const spent = probe(position, prompt.player, {
              type: "activate",
              card: gold.id,
              ability: 0,
              costs: [[gold.id]],
            });
            if (!spent) return null;
            if (!spent.ok) continue;
            position = spent.state;
            funded = preparePayment(position, prompt.player, ability.cost, probe);
            if (funded) break;
          }
          if (!funded) return null;
        }
        const next = probe(funded?.state ?? current, prompt.player, {
          type: "chooseTargets",
          targets: [],
          payCost: Boolean(funded),
        });
        if (!next?.ok) return null;
        current = next.state;
        continue;
      }
      const target = ability.targets?.[0];
      if (
        ability.targets?.length !== 1 ||
        target?.kind !== "rune" ||
        target.min !== 0 ||
        (target.max !== undefined && typeof target.max !== "number") ||
        ability.effects.length !== 1 ||
        ability.effects[0]?.type !== "ready"
      )
        break;
      const exhausted =
        prompt.candidates[0]
          ?.filter(
            (id) => current.cards[id]?.controller === prompt.player && !current.cards[id]?.ready,
          )
          .slice(0, target.max ?? 1) ?? [];
      const next = probe(current, prompt.player, { type: "chooseTargets", targets: [exhausted] });
      if (!next?.ok) return null;
      current = next.state;
      continue;
    }
    if (prompt && prompt.type !== "orderTriggers") break;
    if (!prompt && !current.chain.length) break;
    const action: Action = prompt
      ? { type: "orderTriggers", ids: [...prompt.ids] }
      : { type: "pass" };
    const passed = probe(current, prompt?.player ?? current.priority, action);
    if (!passed?.ok) return null;
    current = passed.state;
  }
  return current.winner ||
    (current.phase === "main" && !current.chain.length && !current.prompt && !current.showdown)
    ? current
    : null;
}

/** Give each target-controller pattern a share of the bounded probes. Native
 * enumeration groups choices by the first target, so an early slice can contain
 * only friendly targets even when a spell has stronger all-enemy combinations.
 * Do not assume that friendly or enemy targeting is intrinsically better: the
 * native result still determines value, including beneficial and mixed effects. */
export function* diversePlayActions(
  state: GameState,
  player: PlayerId,
  card: GameState["cards"][string],
) {
  const groups = new Map<string, Action[]>();
  let count = 0;
  for (const action of playActions(state, player, card)) {
    if (count++ >= 64) break;
    if (action.type !== "play" || action.payAdditional || action.accelerate) continue;
    const key =
      JSON.stringify(
        action.targets?.map((group) => group.map((id) => state.cards[id]?.controller ?? "effect")),
      ) ?? "none";
    const group = groups.get(key) ?? [];
    group.push(action);
    groups.set(key, group);
  }
  for (let index = 0; index < 16; index++)
    for (const group of groups.values()) if (group[index]) yield group[index];
}

/** Keep ordinary unit and spell plays reachable without spending
 * search depth on each identical rune. All effects use the native reducer. */
export function reviewDeployments(
  state: GameState,
  player: PlayerId,
  probe: Probe,
  project: (state: GameState) => GameState,
  resolveBoundaryChoices = false,
) {
  const plans: {
    state: GameState;
    evaluationState: GameState;
    evaluatedAtTurnEnd: boolean;
    resourceGrowth: number;
    path: Step[];
  }[] = [];
  if (state.prompt || state.chain.length || state.showdown || state.phase !== "main") return plans;
  const runeCount = (position: GameState) =>
    board(position, player).filter((card) => definition(card).kind === "rune").length;
  const candidates = Object.values(state.cards).flatMap((card) => {
    const def = definition(card);
    if (
      card.controller !== player ||
      !["hand", "champion"].includes(card.zone) ||
      !["unit", "spell"].includes(def.kind)
    )
      return [];
    const payment = preparePayment(state, player, def.cost, probe);
    if (!payment) return [];
    const actions: Iterable<Action> =
      def.kind === "unit"
        ? playLocations(state, player, def).map((location) => ({
            type: "play",
            card: card.id,
            location,
          }))
        : diversePlayActions(payment.state, player, card);
    return [{ def, payment, actions: actions[Symbol.iterator]() }];
  });
  // Share this bounded probe across cards before exploring more target/location
  // variants. A spell with many targets must not hide later unit deployments.
  for (let round = 0; round < 16; round++) {
    for (const { def, payment, actions } of candidates) {
      const next = actions.next();
      if (next.done) continue;
      const action = next.value;
      if (action.type !== "play" || action.payAdditional || action.accelerate) continue;
      const played = refinePayment(state, player, def.cost, action, payment, probe);
      if (!played) continue;
      const beforePower = new Map(Object.entries(state.players[player].power));
      if (
        played.state.players[player].energy > state.players[player].energy ||
        Object.entries(played.state.players[player].power).some(
          ([domain, amount]) => amount > (beforePower.get(domain) ?? 0),
        )
      )
        continue;
      // Compare unit entries after their own immediate target choice too.
      // Otherwise a completed buff at the first location can outrank a better
      // deployment whose mandatory target has not been evaluated yet.
      const entries: (typeof played)[] = [];
      if (
        def.kind === "unit" &&
        played.state.prompt?.type === "targets" &&
        played.state.prompt.player === player
      ) {
        let attempts = 0;
        for (const choice of candidateActions(played.state, player)) {
          if (choice.type !== "chooseTargets" || attempts++ >= 8) break;
          const selected = probe(played.state, player, choice);
          if (!selected) break;
          if (selected.ok)
            entries.push({
              state: selected.state,
              path: [...played.path, { state: played.state, action: choice }],
            });
        }
      } else entries.push(played);
      for (const entry of entries) {
        let evaluated = entry.state;
        let resourceGrowth = 0;
        const enteredCombat = Boolean(evaluated.showdown);
        let evaluatedAtTurnEnd = def.kind === "spell" || enteredCombat;
        if (enteredCombat) {
          evaluated = project(evaluated);
          if (
            !evaluated.winner &&
            (evaluated.prompt || evaluated.chain.length || evaluated.showdown)
          )
            continue;
          if (!evaluated.winner) {
            const ended = reviewTurnBoundary(evaluated, player, probe, resolveBoundaryChoices);
            if (!ended) continue;
            evaluated = ended;
          }
        }
        if (def.kind === "spell") {
          // Price a complete native spell effect, including supplied targets.
          // Unresolved choices and showdowns stay in the ordinary search.
          for (
            let i = 0;
            i < 8 &&
            evaluated.chain.length &&
            !evaluated.prompt &&
            !evaluated.showdown &&
            !evaluated.winner;
            i++
          ) {
            const passed = probe(evaluated, evaluated.priority, { type: "pass" });
            if (!passed) return plans;
            if (!passed.ok) break;
            evaluated = passed.state;
          }
          if (evaluated.chain.length || evaluated.prompt || evaluated.showdown || evaluated.winner)
            continue;
          resourceGrowth = runeCount(evaluated) - runeCount(state);
          // Quiet spells must leave value after temporary effects expire. Combat
          // combinations remain in the ordinary search; this probe has no attack.
          const ended = reviewTurnBoundary(evaluated, player, probe, resolveBoundaryChoices);
          if (!ended) continue;
          evaluated = ended;
        }
        if (def.kind === "unit" && !enteredCombat && evaluated.chain.length && !evaluated.prompt) {
          evaluated = project(evaluated);
          if (evaluated.prompt || evaluated.chain.length || evaluated.showdown) continue;
        }
        if (def.kind === "unit" && !enteredCombat && !evaluated.prompt && !evaluated.chain.length) {
          // A defender's value depends on the next ready army. Do not compare
          // its current exhausted opponents with an ambush valued next turn.
          const ended = reviewTurnBoundary(evaluated, player, probe, resolveBoundaryChoices);
          if (!ended) continue;
          evaluated = ended;
          evaluatedAtTurnEnd = true;
        }
        plans.push({
          state: entry.state,
          evaluationState: evaluated,
          evaluatedAtTurnEnd,
          resourceGrowth,
          path: entry.path,
        });
      }
    }
  }
  return plans;
}
