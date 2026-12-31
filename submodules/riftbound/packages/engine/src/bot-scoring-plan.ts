import { hasVexLegend } from "./bot-vex-plan.ts";
import { immediateEffects } from "./effect-walk.ts";
import { candidateActions, playActions } from "./actions.ts";
import {
  base,
  board,
  definition,
  keyword,
  might,
  moveDestinations,
  other,
  standardMoveConnected,
  units,
  victoryScore,
} from "./queries.ts";
import type { Action, ActionResult, GameState, Location, PlayerId } from "./types.ts";

type Probe = (
  state: GameState,
  player: PlayerId,
  action: Action,
) =>
  | (ActionResult & { shortfall?: "energy" | "power"; preferredPowerDomains?: readonly string[] })
  | null;

type Step = { state: GameState; action: Action };
type Plan = { action: Action; score: number; depth: number; paymentPlan?: Step[] };

function projectPasses(start: GameState, probe: Probe) {
  let position = start;
  let depth = 1;
  while (
    !position.winner &&
    (position.prompt || position.chain.length || position.showdown) &&
    depth < 12
  ) {
    const actor = position.prompt?.player ?? position.priority;
    const command: Action | undefined = position.prompt
      ? candidateActions(position, actor).next().value
      : { type: "pass" };
    if (!command) return;
    const next = probe(position, actor, command);
    if (!next?.ok) return;
    position = next.state;
    depth++;
  }
  if (position.winner || !(position.prompt || position.chain.length || position.showdown))
    return { position, depth };
}

const developmentLegends = new Set(["rad-149-167", "unl-189-219", "unl-193-219"]);

/** An unopposed conquest can win before another deployment gives the opponent
 * priority, or before Baron creates a third battlefield that must also score. */
export function findWinningOpenConquest(
  state: GameState,
  player: PlayerId,
  probe: Probe,
): Plan | undefined {
  const owner = state.players[player];
  if (
    state.phase !== "main" ||
    state.turnPlayer !== player ||
    state.priority !== player ||
    state.prompt ||
    state.chain.length ||
    state.showdown ||
    state.suspendedAction ||
    owner.points < victoryScore(state) - 1
  )
    return;
  const remaining = state.battlefields.filter((field) => !owner.scored.includes(field.id));
  if (remaining.length !== 1) return;
  const field = remaining[0]!;
  if (field.controller === player || units(state, other(player), field.id).length) return;
  if (
    !board(state, player).some(
      (card) => card.zone === "legend" && !card.createdBy && developmentLegends.has(card.cardId),
    )
  )
    return;
  const attackers = units(state, player)
    .filter(
      (card) =>
        card.ready &&
        standardMoveConnected(state, card, field.id) &&
        moveDestinations(state, card).includes(field.id),
    )
    .sort((a, b) => might(state, b) - might(state, a));
  for (const attacker of attackers) {
    const action: Action = { type: "move", cards: [attacker.id], destination: field.id };
    const opened = probe(state, player, action);
    if (!opened) return;
    if (!opened.ok) continue;
    const resolved = projectPasses(opened.state, probe);
    if (resolved?.position.winner === player)
      return { action, depth: resolved.depth, score: 100000 };
  }
  // Vex can also conquer from hand. Ask the reducer for the actual Energy
  // shortfall so a field discount or a tax changes the number of runes spent.
  const deckhand = owner.hand.find((id) => state.cards[id]?.cardId === "ogn-176-298");
  if (!deckhand || !hasVexLegend(state, player)) return;
  return openDeckhand(state, player, field.id, deckhand, probe, true);
}

/** Conquer now when no ready unit can move to an unoccupied field. */
export function findDeckhandDevelopment(state: GameState, player: PlayerId, probe: Probe) {
  if (
    state.phase !== "main" ||
    state.turnPlayer !== player ||
    state.priority !== player ||
    state.prompt ||
    state.chain.length ||
    state.showdown ||
    state.suspendedAction
  )
    return;
  const deckhand = state.players[player].hand.find(
    (id) => state.cards[id]?.cardId === "ogn-176-298",
  );
  if (!deckhand || !hasVexLegend(state, player)) return;
  const fields = state.battlefields.filter(
    (f) => !f.controller && !units(state, undefined, f.id).length,
  );
  for (const field of fields) {
    if (
      units(state, player).some(
        (c) =>
          c.ready &&
          standardMoveConnected(state, c, field.id) &&
          moveDestinations(state, c).includes(field.id),
      )
    )
      continue;
    const plan = openDeckhand(state, player, field.id, deckhand, probe, false);
    if (plan) return plan;
  }
}

function openDeckhand(
  state: GameState,
  player: PlayerId,
  fieldId: Location,
  deckhand: string,
  probe: Probe,
  winning: boolean,
): Plan | undefined {
  const action: Action = { type: "play", card: deckhand, location: fieldId };
  const path: Step[] = [];
  let paid = state;
  let entered = probe(paid, player, action);
  for (const rune of board(state, player)) {
    if (!entered || entered.ok || entered.shortfall !== "energy") break;
    if (!rune.ready || definition(rune).kind !== "rune") continue;
    const funding: Action = { type: "rune", card: rune.id, mode: "energy" };
    const next = probe(paid, player, funding);
    if (!next?.ok || next.state.prompt || next.state.priority !== player) return;
    path.push({ state: paid, action: funding });
    paid = next.state;
    entered = probe(paid, player, action);
  }
  if (!entered?.ok) return;
  const resolved = projectPasses(entered.state, probe);
  if (
    !resolved ||
    (winning
      ? resolved.position.winner !== player
      : resolved.position.battlefields.find((f) => f.id === fieldId)?.controller !== player)
  )
    return;
  path.push({ state: paid, action });
  return {
    action: path[0]!.action,
    depth: path.length + resolved.depth - 1,
    score: winning ? 100000 : 1,
    paymentPlan: path,
  };
}

/** Remove a defender before it scores or before committing our army. Rank possible
 * targets by the affected field; native resolution must actually remove a unit. */
function findFieldRemoval(state: GameState, player: PlayerId, probe: Probe): Plan | undefined {
  const enemy = other(player);
  const invasion = state.showdown?.attacker === enemy ? state.showdown.location : undefined;
  const defenders = units(state, enemy).filter((card) =>
    invasion
      ? card.location === invasion
      : !keyword(state, card, "temporary") &&
        state.battlefields.some(
          (field) => field.id === card.location && field.controller === enemy,
        ),
  );
  if (!defenders.length) return;
  // Early on, spending a card and recycled runes to remove one member of a
  // group can delay the champion while the opponent still scores the hold.
  const closing = state.players[enemy].points >= Math.floor(victoryScore(state) / 2);
  if (!closing && defenders.length > 1) return;
  // Prefer developing the next attacker when removal would only buy a turn.
  // A ready reserve, or a hold within two points of victory, makes the play urgent.
  const imminent = state.players[enemy].points >= victoryScore(state) - 2;
  const readyReserve = units(state, player).some(
    (unit) =>
      unit.ready &&
      !unit.stunned &&
      defenders.some(
        (defender) => defender.location && standardMoveConnected(state, unit, defender.location),
      ),
  );
  if (!invasion && !imminent && !readyReserve) return;
  const returnUrgent = imminent && hasVexLegend(state, player);
  const marked = new Set(defenders.map((card) => card.id));
  const targetValue = new Map(
    units(state).map((unit) => {
      const health = Math.max(1, might(state, unit) - unit.damage);
      const value = marked.has(unit.id)
        ? health + 6 / defenders.filter((other) => other.location === unit.location).length
        : unit.controller === player
          ? -10
          : 0;
      return [unit.id, { health, value }];
    }),
  );
  const options: { action: Extract<Action, { type: "play" }>; rank: number }[] = [];
  const checked = new Set<string>();
  const hidden = Object.values(state.cards).filter(
    (c) => c.zone === "hidden" && c.controller === player,
  );
  for (const id of [...hidden.map((c) => c.id), ...state.players[player].hand]) {
    const card = state.cards[id];
    const key = card.zone === "hand" ? card.cardId : card.id;
    if (checked.has(key)) continue;
    checked.add(key);
    const def = definition(card);
    if (def.kind !== "spell") continue;
    const effects = [...immediateEffects(def.behavior?.effects ?? [])];
    if (
      !effects.some(
        (effect) =>
          ["damage", "move", "kill", "banish"].includes(effect.type) ||
          (returnUrgent && effect.type === "return"),
      )
    )
      continue;
    let count = 0;
    for (const action of playActions(state, player, card)) {
      if (++count > 192) break;
      if (
        action.type !== "play" ||
        action.payAdditional ||
        !action.targets?.some((group) => group.some((key) => marked.has(key)))
      )
        continue;
      let rank = 0;
      for (const effect of effects) {
        if (!("to" in effect) || typeof effect.to !== "object" || !("target" in effect.to))
          continue;
        for (const key of action.targets[effect.to.target] ?? []) {
          const target = targetValue.get(key);
          if (!target) continue;
          let removes =
            effect.type === "kill" ||
            effect.type === "banish" ||
            (returnUrgent && effect.type === "return");
          if (effect.type === "damage" && typeof effect.amount === "number")
            removes = effect.amount >= target.health;
          if (effect.type === "move")
            removes = action.destinations?.[effect.choice] === base(enemy);
          if (removes) rank += target.value;
        }
      }
      if (rank > 0) options.push({ action, rank: rank - def.cost.power });
    }
  }
  const bank = board(state, player).filter((c) => definition(c).kind === "rune");
  for (const { action } of options.sort((a, b) => b.rank - a.rank).slice(0, 6)) {
    const path: Step[] = [];
    let paid = state;
    let result = probe(paid, player, action);
    while (result && !result.ok && result.shortfall) {
      const mode = result.shortfall;
      const domains = result.preferredPowerDomains;
      const available = bank
        .map((c) => paid.cards[c.id])
        .filter(
          (c) =>
            c.zone === "board" &&
            (mode === "energy"
              ? c.ready
              : !domains?.length || definition(c).domains.some((d) => domains.includes(d))),
        );
      available.sort((a, b) => Number(a.ready) - Number(b.ready));
      const rune = available[0];
      if (!rune) break;
      const funding: Action = { type: "rune", card: rune.id, mode };
      const next = probe(paid, player, funding);
      if (!next?.ok || next.state.prompt || next.state.priority !== player) break;
      path.push({ state: paid, action: funding });
      paid = next.state;
      result = probe(paid, player, action);
    }
    if (!result) return;
    if (!result.ok) continue;
    const resolved = projectPasses(result.state, probe);
    if (!resolved) continue;
    const removed = defenders.filter(
      (c) =>
        resolved.position.cards[c.id]?.zone !== "board" ||
        resolved.position.cards[c.id]?.location !== c.location,
    );
    if (!removed.length || resolved.position.winner === enemy) continue;
    const cleared = removed.some((unit) => !units(resolved.position, enemy, unit.location).length);
    if (!cleared && (!closing || !removed.some((unit) => might(state, unit) >= 3))) continue;
    const ownLoss = units(state, player).some(
      (c) => resolved.position.cards[c.id]?.zone !== "board",
    );
    if (ownLoss) continue;
    path.push({ state: paid, action });
    return {
      action: path[0]!.action,
      depth: path.length + resolved.depth - 1,
      score: removed.reduce((n, c) => n + might(state, c), 0),
      paymentPlan: path,
    };
  }
}

/** Turn a reachable battlefield into points before its next hold. A native
 * pass-line is conditional: after the move, the bot replans for the actual reply. */
export function findScoringAttack(
  state: GameState,
  player: PlayerId,
  probe: Probe,
  stageWhileAhead = false,
) {
  if (state.phase !== "main" || state.priority !== player || state.prompt || state.chain.length)
    return;
  const enemy = other(player);
  if (state.showdown) {
    // Stop an unopposed conquest while its units are still in the contest.
    if (state.showdown.attacker === enemy && !units(state, player, state.showdown.location).length)
      return findFieldRemoval(state, player, probe);
    return;
  }
  if (state.turnPlayer !== player) return;
  const fields = state.battlefields.filter((field) => field.controller !== player);
  if (!fields.length) return;
  const army = units(state, player);
  const ready = army.filter((unit) => unit.ready && !unit.attachedTo);

  const target = victoryScore(state);
  const losingOnHold =
    state.players[enemy].points + fields.filter((field) => field.controller === enemy).length >=
    target;
  const material = (position: GameState, seat: PlayerId) =>
    units(position, seat).reduce((total, card) => total + Math.max(1, might(position, card)), 0);
  const mustBreakRace =
    state.players[enemy].points >= state.players[player].points &&
    state.players[enemy].points >= Math.floor(target / 2);
  let best: Plan | undefined;
  // Enemy fields change both players' future score. Check those before neutral fields.
  for (const field of fields.sort(
    (a, b) => Number(b.controller === enemy) - Number(a.controller === enemy),
  )) {
    const defenders = units(state, enemy, field.id);
    // A field with only Temporary defenders may clear at the next beginning
    // phase. The regular search can compare fighting here with the open field.
    if (defenders.length && defenders.every((card) => keyword(state, card, "temporary"))) continue;
    const eligible = ready.filter(
      (card) =>
        card.location !== field.id &&
        standardMoveConnected(state, card, field.id) &&
        moveDestinations(state, card).includes(field.id),
    );
    // A conquest should add control rather than transfer our only holder.
    for (const origin of state.battlefields.filter((f) => f.controller === player)) {
      const holders = army.filter((c) => c.location === origin.id);
      if (holders.length && holders.every((c) => eligible.includes(c))) {
        const keep = holders.reduce((a, b) => (might(state, a) < might(state, b) ? a : b));
        eligible.splice(eligible.indexOf(keep), 1);
      }
    }
    if (!eligible.length) continue;
    const power = (card: (typeof army)[number]) =>
      card.stunned ? 0 : might(state, card) + keyword(state, card, "assault");
    eligible.sort((a, b) => power(b) - power(a));
    const defense = defenders.reduce(
      (n, card) =>
        n + Math.max(1, might(state, card) + keyword(state, card, "shield") - card.damage),
      0,
    );
    // Ignore losing attacks unless clearing this field saves the game. With
    // two neutral fields, preserve the stronger unit for the second conquest.
    const allPower = eligible.reduce((n, card) => n + power(card), 0);
    if (defense > allPower && !losingOnHold) continue;
    let group = eligible;
    if (!defenders.length) {
      const secondForVex =
        hasVexLegend(state, player) &&
        !field.controller &&
        state.battlefields.some((f) => f.controller === player);
      if (
        !secondForVex &&
        (losingOnHold ||
          eligible.length < 2 ||
          fields.some((f) => f.controller) ||
          fields.length < 2)
      )
        continue;
      group = [eligible.at(-1)!];
    } else {
      let total = 0;
      const sufficient = eligible.findIndex((card) => (total += power(card)) > defense + 1);
      if (sufficient >= 0) group = eligible.slice(0, sufficient + 1);
    }
    const action: Action = {
      type: "move",
      cards: group.map((card) => card.id),
      destination: field.id,
    };
    const moved = probe(state, player, action);
    if (!moved?.ok) continue;
    const resolved = projectPasses(moved.state, probe);
    if (!resolved) continue;
    const { position, depth } = resolved;
    const owner = position.battlefields.find((f) => f.id === field.id)?.controller;
    if (
      position.winner === enemy ||
      (owner !== player &&
        !((losingOnHold || mustBreakRace) && field.controller === enemy && !owner))
    )
      continue;
    const gain = position.players[player].points - state.players[player].points;
    const exchange =
      material(position, player) -
      material(state, player) -
      material(position, enemy) +
      material(state, enemy);
    const score =
      position.winner === player
        ? 100000
        : gain * 10 +
          (field.controller === enemy ? 9 : 0) +
          exchange +
          (losingOnHold && field.controller === enemy ? 30 : 0);
    if (score > 0 && (!best || score > best.score)) best = { action, score, depth };
  }
  if (best) return best;
  const removal = findFieldRemoval(state, player, probe);
  if (removal) return removal;
  // Riven can stage while ahead if the remaining holder can withstand the return attack.
  if (
    losingOnHold ||
    fields.length !== 1 ||
    (!stageWhileAhead &&
      (fields[0]!.controller !== enemy ||
        state.players[enemy].points < state.players[player].points))
  )
    return;
  const destination = fields[0]!.id;
  const own = state.battlefields.find((field) => field.controller === player);
  if (!own) return;
  const holders = army.filter((unit) => unit.location === own.id);
  if (holders.length < 2) return;
  const enemyArmy = units(state, enemy);
  const strength = (card: (typeof army)[number]) => Math.max(1, might(state, card));
  const sum = (cards: typeof army) => cards.reduce((n, card) => n + strength(card), 0);
  // Opposing units ready again before they can attack. Shield and Assault
  // estimates are only a staging guard; the engine validates each move.
  const threats = enemyArmy.filter((unit) => standardMoveConnected(state, unit, own.id));
  const defenseNeeded =
    1 + threats.reduce((n, c) => n + strength(c) + keyword(state, c, "assault"), 0);
  const targetStrength = sum(enemyArmy.filter((unit) => unit.location === destination));
  let reserve = sum(
    army.filter(
      (unit) => unit.location !== destination && standardMoveConnected(state, unit, destination),
    ),
  );
  if (reserve > targetStrength + 1) return;
  let coverage = sum(holders);
  const staged = [];
  for (const card of [...holders].sort((a, b) => strength(b) - strength(a))) {
    if (
      !card.ready ||
      keyword(state, card, "temporary") ||
      standardMoveConnected(state, card, destination) ||
      coverage - strength(card) < defenseNeeded ||
      !moveDestinations(state, card).includes(base(player))
    )
      continue;
    staged.push(card.id);
    reserve += strength(card);
    coverage -= strength(card);
    if (reserve > targetStrength + 1 || staged.length + 1 >= holders.length) break;
  }
  if (state.players[player].points > state.players[enemy].points) {
    // The remaining holders must defend this field. Do not count their Might twice.
    const committed = holders.filter((card) => standardMoveConnected(state, card, destination));
    if (reserve - sum(committed) < targetStrength) return;
  }
  if (!staged.length) return;
  const action: Action = { type: "move", cards: staged, destination: base(player) };
  const moved = probe(state, player, action);
  if (moved?.ok) return { action, depth: 1, score: 0 };
}
