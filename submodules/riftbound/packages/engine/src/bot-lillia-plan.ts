import { lilliaSpritePlan } from "./bot-sprite-plan.ts";
import { preparePayment, refinePayment } from "./bot-review-tactics.ts";
import {
  base,
  board,
  combatDamageContribution,
  definition,
  keyword,
  might,
  moveDestinations,
  other,
  standardMoveConnected,
  units,
  victoryScore,
} from "./queries.ts";
import type { Action, ActionResult, CardInstance, GameState, Location, PlayerId } from "./types.ts";

type Probe = (state: GameState, player: PlayerId, action: Action) => ActionResult | null;
type Play = Extract<Action, { type: "play" }>;

const bashfulBloom = "unl-189-219";
const jewel = "unl-074-219";
const invigoratingBloom = "rad-035-167";
const fountain = "unl-078-219";
const smokeAndMirrors = "unl-083-219";
const student = "ogn-103-298";
const irelia = "sfd-057-221";
const discipline = "ogn-058-298";
const preparations = "rad-032-167";
const stupefy = "ogn-095-298";
const combatSpells = [discipline, preparations, stupefy, "ven-031-166"];

function defenderHealth(state: GameState, defenders: CardInstance[]) {
  return defenders.reduce(
    (sum, c) => sum + Math.max(1, might(state, c) + keyword(state, c, "shield") - c.damage),
    0,
  );
}

// A Temporary replacement expires before the next hold. A second permanent
// unit at the origin can keep control after the exchange.
function preservesHolder(
  state: GameState,
  player: PlayerId,
  replacement: CardInstance,
  leaving: CardInstance,
) {
  return (
    keyword(state, replacement, "temporary") === 0 ||
    keyword(state, leaving, "temporary") > 0 ||
    units(state, player).some(
      (c) =>
        c.id !== leaving.id &&
        c.location === leaving.location &&
        keyword(state, c, "temporary") === 0,
    )
  );
}

/** Preserve attackers that can still move or exchange to a scoring battlefield. */
export function reserveLilliaAttacker(state: GameState, player: PlayerId, action: Action) {
  if (
    action.type === "play" &&
    state.cards[action.card].cardId === "rad-034-167" &&
    state.turnPlayer === player &&
    state.showdown?.attacker === player &&
    !state.chain.length &&
    state.players[player].points >= victoryScore(state) - 2 &&
    state.players[player].hand.some((id) => state.cards[id].cardId === smokeAndMirrors) &&
    board(state, player).some(
      (c) => c.zone === "legend" && !c.createdBy && c.cardId === bashfulBloom,
    )
  ) {
    // Hunker Down forbids movement by both players. Keep the winning combatant
    // available for Smoke and Mirrors in the next showdown.
    const targetId = action.targets?.[0]?.[0];
    const target = targetId && state.cards[targetId];
    if (
      target &&
      target.controller === player &&
      target.location === state.showdown.location &&
      units(state, player, base(player)).some(
        (c) =>
          c.ready &&
          !c.stunned &&
          (keyword(state, c, "temporary") || keyword(state, target, "temporary")) &&
          preservesHolder(state, player, c, target),
      ) &&
      state.battlefields.some(
        (f) =>
          f.id !== target.location &&
          f.controller === other(player) &&
          defenderHealth(state, units(state, other(player), f.id)) < might(state, target),
      )
    )
      return true;
  }
  if (
    action.type !== "play" ||
    state.cards[action.card].cardId !== "rad-029-167" ||
    state.turnPlayer !== player ||
    state.showdown ||
    state.players[other(player)].points < 3 ||
    !state.battlefields.some((f) => f.controller === other(player)) ||
    !board(state, player).some(
      (c) => c.zone === "legend" && c.cardId === bashfulBloom && !c.createdBy,
    )
  )
    return false;

  const paid = action.costs?.[0]?.[0];
  const attackers = units(state, player).filter(
    (c) => c.ready && !c.stunned && c.location === base(player) && might(state, c) > 0,
  );
  return (
    attackers.length === 1 &&
    attackers[0]!.id === paid &&
    !state.chain.some(
      (item) =>
        item.controller !== player && item.targets.flat().some((target) => target.id === paid),
    )
  );
}

/** Find a funded deployment, exchange or combat trick for Bashful Bloom.
 * Each returned prefix consists of exact states and legal native commands. */
export function lilliaCombatPlan(state: GameState, player: PlayerId, probe: Probe, review = false) {
  const permanents = board(state, player);
  if (!permanents.some((c) => c.zone === "legend" && !c.createdBy && c.cardId === bashfulBloom))
    return;

  const enemy = other(player);
  const home = base(player);
  const allies = units(state, player);
  const enemies = units(state, enemy);
  const field = state.showdown?.location;
  const power = (c: CardInstance) => might(state, c);
  const temporary = (c: CardInstance) => keyword(state, c, "temporary") > 0;
  const targetValue = (c: CardInstance) =>
    power(c) + (c.cardId === irelia ? 3 : 0) + (temporary(c) ? 0 : 2);
  const ready = allies.filter((c) => c.ready && !c.stunned);
  const canReach = (c: CardInstance, location: Location) =>
    standardMoveConnected(state, c, location) && moveDestinations(state, c).includes(location);
  const canAttack = (c: CardInstance) =>
    ready.includes(c) &&
    state.battlefields.some((f) => f.controller !== player && canReach(c, f.id));

  const prompt = state.prompt;
  if (
    prompt?.type === "targets" &&
    prompt.player === player &&
    [jewel, invigoratingBloom].includes(prompt.trigger.source.cardId)
  ) {
    const score = (c: CardInstance) =>
      targetValue(c) +
      (field && field === c.location ? 40 : 0) +
      (state.turnPlayer === player && canAttack(c) ? 24 : 0);
    const target = allies
      .filter((c) => prompt.candidates.flat().includes(c.id))
      .sort((a, b) => score(b) - score(a))[0];
    if (!target) return;
    const action: Action = { type: "chooseTargets", targets: [[target.id]] };
    if (probe(state, player, action)?.ok) return [{ state, action }];
    return;
  }
  if (prompt || state.chain.length || state.priority !== player || state.phase !== "main") return;

  const owner = state.players[player];
  const hand = owner.hand.map((id) => state.cards[id]);
  const runes = permanents.filter((c) => definition(c).kind === "rune");
  const energy = owner.energy + runes.filter((c) => c.ready).length;
  const gear = [...permanents, ...hand].find((c) => definition(c).kind === "gear");
  const mirrors = hand.find((c) => c.cardId === smokeAndMirrors);
  const play = (card: CardInstance, make: (paid: GameState) => Play, accelerate = false) => {
    const cost = { ...definition(card).cost };
    if (accelerate) {
      cost.energy++;
      cost.power++;
    }
    if (cost.energy > energy) return;
    const payment = preparePayment(state, player, cost, probe, true);
    if (!payment) return;
    const action = make(payment.state);
    return refinePayment(state, player, cost, action, payment, probe)?.path;
  };
  const buff = (card: CardInstance, target: CardInstance) =>
    play(card, (paid) => {
      const targets = [[target.id]];
      if (card.cardId !== preparations) return { type: "play", card: card.id, targets };
      const exhausted = gear
        ? runes
            .filter((c) => !paid.cards[c.id].ready)
            .slice(0, 2)
            .map((c) => c.id)
        : [];
      targets.push(exhausted);
      return { type: "play", card: card.id, targets, ...(gear ? { showOff: [[gear.id]] } : {}) };
    });
  const exchange = (card: CardInstance, first: CardInstance, second: CardInstance) =>
    play(card, () => ({ type: "play", card: card.id, targets: [[first.id], [second.id]] }));

  if (field) {
    const ours = allies.filter((c) => c.location === field);
    const theirs = enemies.filter((c) => c.location === field);
    if (!ours.length || !theirs.length) return;
    const damage = (army: CardInstance[]) =>
      army.reduce((sum, c) => sum + combatDamageContribution(state, c), 0);
    const health = (army: CardInstance[]) =>
      army.reduce((sum, c) => sum + Math.max(1, power(c) - c.damage), 0);
    const ourDamage = damage(ours);
    const theirDamage = damage(theirs);
    // A unit on a battlefield we already control can fight a second time by
    // exchanging with the unit that opened this showdown, even while exhausted.
    if (
      mirrors &&
      state.turnPlayer === player &&
      owner.points >= victoryScore(state) - 2 &&
      ourDamage <= theirDamage
    ) {
      for (const front of ours) {
        const reserve = allies
          .filter(
            (c) =>
              c.location &&
              c.location !== field &&
              !c.stunned &&
              state.battlefields.some((f) => f.controller === player && f.id === c.location) &&
              (temporary(c) || temporary(front)) &&
              preservesHolder(state, player, front, c) &&
              moveDestinations(state, c).includes(field) &&
              moveDestinations(state, front).includes(c.location),
          )
          .sort((a, b) => power(b) - power(a))[0];
        if (!reserve || ourDamage - power(front) + power(reserve) <= theirDamage) continue;
        const plan = exchange(mirrors, front, reserve);
        if (plan) return plan;
      }
    }
    if (mirrors && ourDamage <= theirDamage) {
      const sprite = ours.find(temporary);
      const relief = allies
        .filter((c) => c.location !== field && !c.stunned && !temporary(c))
        .sort((a, b) => targetValue(b) - targetValue(a))[0];
      if (
        sprite &&
        relief &&
        ourDamage - power(sprite) + power(relief) + Number(relief.cardId === irelia) > theirDamage
      ) {
        const plan = exchange(mirrors, sprite, relief);
        if (plan) return plan;
      }
    }
    // Preserve the spell when our units already destroy the defenders and survive.
    const shortfall = Math.max(health(theirs) - ourDamage, theirDamage - health(ours) + 1);
    if (shortfall <= 0 || shortfall > 7) return;
    const friendlyValue = (c: CardInstance) =>
      (c.cardId === irelia ? 10 : 0) + (temporary(c) ? 0 : 2) + power(c) / 4;
    const friendly = ours
      .filter((c) => !c.stunned)
      .sort((a, b) => friendlyValue(b) - friendlyValue(a))[0];
    const hostile = theirs
      .filter((c) => !c.stunned && power(c) > 1)
      .sort((a, b) => power(b) - power(a))[0];
    const spellValue = (c: CardInstance) => {
      if (c.cardId === preparations && gear) return 8;
      if (c.cardId === discipline) return 7;
      if (c.cardId === preparations) return 6;
      if (c.cardId === stupefy) return 5;
      return 3;
    };
    const spell = hand
      .filter(
        (c) =>
          combatSpells.includes(c.cardId) &&
          definition(c).cost.energy <= energy &&
          (c.cardId !== stupefy || hostile),
      )
      .sort((a, b) => spellValue(b) - spellValue(a))[0];
    if (spell && friendly) {
      const target = spell.cardId === stupefy ? hostile : friendly;
      if (target) return buff(spell, target);
    }
    return;
  }

  if (state.turnPlayer !== player) return;
  // Develop an affordable permanent before committing the last mobile Sprite.
  const deployable = [
    ...hand,
    ...(owner.chosenChampion ? [state.cards[owner.chosenChampion]] : []),
  ].some(
    (card) =>
      (card.zone === "hand" || card.zone === "champion") &&
      definition(card).kind === "unit" &&
      definition(card).cost.energy <= energy,
  );
  if (
    !deployable &&
    state.battlefields.every((field) => field.controller === player && !field.contested)
  ) {
    const sprite = ready.find((card) => card.location === home && temporary(card));
    if (sprite) {
      let weakest: { location: Location; defense: number } | undefined;
      for (const field of state.battlefields) {
        const holders = allies.filter((card) => card.location === field.id);
        if (
          holders.length !== 1 ||
          temporary(holders[0]!) ||
          power(holders[0]!) <= 0 ||
          !canReach(sprite, field.id)
        )
          continue;
        const defense = defenderHealth(state, holders);
        const incoming = enemies
          .filter((card) => card.location && standardMoveConnected(state, card, field.id))
          .reduce((sum, card) => sum + power(card) + keyword(state, card, "assault"), 0);
        if (
          incoming >= defense &&
          incoming < defense + power(sprite) &&
          (!weakest || defense < weakest.defense)
        )
          weakest = { location: field.id, defense };
      }
      if (weakest) {
        const action: Action = { type: "move", cards: [sprite.id], destination: weakest.location };
        if (probe(state, player, action)?.ok) return [{ state, action }];
      }
    }
  }

  // Ordinary search already tests a scoring move. Spending on development here
  // would give the opponent another response before the last conquest.
  if (owner.points >= victoryScore(state) - 1) {
    const unscored = state.battlefields.filter((f) => !owner.scored.includes(f.id));
    if (unscored.length === 1) {
      const field = unscored[0]!;
      const attackers = ready.filter((c) => canReach(c, field.id));
      const defenders = enemies.filter((c) => c.location === field.id);
      if (
        field.controller !== player &&
        attackers.length &&
        (!defenders.length ||
          attackers.reduce((sum, c) => sum + power(c) + keyword(state, c, "assault"), 0) >
            defenders.reduce(
              (sum, c) => sum + Math.max(1, power(c) + keyword(state, c, "shield") - c.damage),
              0,
            ))
      )
        return;
    }
  }
  const deploy = (card: CardInstance, accelerate = false) =>
    play(
      card,
      () => ({
        type: "play",
        card: card.id,
        location: home,
        ...(accelerate ? { accelerate: true } : {}),
      }),
      accelerate,
    );
  const champion = owner.chosenChampion ? state.cards[owner.chosenChampion] : undefined;
  const availableChampion = champion?.zone === "champion" ? champion : undefined;
  const affordableUnits = hand.filter(
    (c) => definition(c).kind === "unit" && definition(c).cost.energy <= energy,
  );
  if (availableChampion && definition(availableChampion).cost.energy <= energy)
    affordableUnits.push(availableChampion);
  if (mirrors && energy >= 2 && owner.points >= victoryScore(state) - 2) {
    for (const f of state.battlefields.filter((f) => f.controller === enemy)) {
      const defense = defenderHealth(
        state,
        enemies.filter((c) => c.location === f.id),
      );
      if (!defense) continue;
      const reserve = allies.find(
        (c) =>
          !c.stunned &&
          power(c) > defense &&
          state.battlefields.some((h) => h.controller === player && h.id === c.location) &&
          moveDestinations(state, c).includes(f.id),
      );
      if (!reserve) continue;
      // The cheap attacker opens the showdown and later guards the origin
      // of the stronger unit. Either target can supply the Temporary keyword.
      const starter = ready
        .filter(
          (c) =>
            c.location === home &&
            canReach(c, f.id) &&
            (temporary(c) || temporary(reserve)) &&
            preservesHolder(state, player, c, reserve) &&
            power(c) < defense,
        )
        .sort((a, b) => power(a) - power(b))[0];
      if (!starter) continue;
      const action: Action = { type: "move", cards: [starter.id], destination: f.id };
      if (probe(state, player, action)?.ok) return [{ state, action }];
    }
  }
  const enemyFields = state.battlefields.filter((f) => f.controller === enemy);
  // The full review can compare attack and development order when a ready
  // Sprite or a pump puts a defended battlefield within reach this turn.
  const reviewCanContest =
    review &&
    enemyFields.some((f) => {
      const defenders = enemies.filter((c) => c.location === f.id);
      if (!defenders.some((c) => combatDamageContribution(state, c) > 0)) return false;
      const attackers = ready.filter((c) => canReach(c, f.id));
      const attack = attackers.reduce((sum, c) => sum + power(c) + keyword(state, c, "assault"), 0);
      const defense = defenderHealth(state, defenders);
      if (attack > defense) return true;
      const spriteCost = Math.max(0, 4 - allies.filter(temporary).length);
      const canCreateSprite =
        energy >= spriteCost &&
        permanents.some(
          (c) => c.zone === "legend" && c.cardId === bashfulBloom && c.ready && !c.createdBy,
        );
      if (!attackers.length && !canCreateSprite) return false;
      const remaining = energy - (canCreateSprite ? spriteCost : 0);
      const canPump = hand.some(
        (c) =>
          [discipline, preparations].includes(c.cardId) && definition(c).cost.energy <= remaining,
      );
      const pump = canPump ? 2 + attackers.filter((c) => c.cardId === student).length : 0;
      return attack + (canCreateSprite ? 3 : 0) + pump > defense;
    });
  const fawn = ready.find((c) => c.cardId === "unl-082-219" && c.location !== home);
  if (
    fawn &&
    !reviewCanContest &&
    allies.length === 1 &&
    owner.points >= 4 &&
    canReach(fawn, home)
  ) {
    const field = state.battlefields.find((f) => f.controller === player && f.id === fawn.location);
    // Fae Fawn leaves a Sprite at her origin. Against a larger incoming attacker,
    // the Sprite can contest the field while the champion returns to base.
    if (
      field &&
      allies.filter((c) => c.location === field.id).length === 1 &&
      enemies.some(
        (c) =>
          !temporary(c) &&
          c.location === base(enemy) &&
          canReach(c, field.id) &&
          power(c) + keyword(state, c, "assault") >=
            power(fawn) + keyword(state, fawn, "shield") + 2,
      )
    ) {
      const action: Action = { type: "move", cards: [fawn.id], destination: home };
      if (probe(state, player, action)?.ok) return [{ state, action }];
    }
  }
  if (
    !reviewCanContest &&
    state.players[enemy].points + enemyFields.length >= victoryScore(state)
  ) {
    for (const f of enemyFields) {
      const defenders = enemies.filter((c) => c.location === f.id);
      if (!defenders.length || defenders.some((c) => combatDamageContribution(state, c) > 0))
        continue;
      const health = defenderHealth(state, defenders);
      // Keep another unit ready for the second conquest when one attacker
      // can clear the holders without taking damage.
      const attacker = ready
        .filter(
          (c) =>
            c.location === home &&
            canReach(c, f.id) &&
            power(c) + keyword(state, c, "assault") >= health,
        )
        .sort((a, b) => Number(temporary(b)) - Number(temporary(a)) || power(b) - power(a))[0];
      if (!attacker) continue;
      // With two enemy holds and one attacker, a funded trick can break the
      // stronger field. Do not spend that attacker on the harmless field first.
      if (
        !review &&
        enemyFields.some(
          (otherField) =>
            otherField.id !== f.id &&
            !ready.some((c) => c.id !== attacker.id && canReach(c, otherField.id)),
        )
      )
        continue;
      const action: Action = { type: "move", cards: [attacker.id], destination: f.id };
      if (probe(state, player, action)?.ok) return [{ state, action }];
    }
  }
  const charm = hand.find((c) => c.cardId === "ogn-043-298");
  const victim = enemies.length === 1 ? enemies[0] : undefined;
  // Drawing the last opposing unit into a losing fight also removes its
  // next attack. A unit sent back to base can return on the next turn.
  if (
    charm &&
    victim &&
    !temporary(victim) &&
    power(victim) > 0 &&
    Math.max(owner.points, state.players[enemy].points) >= 4 &&
    state.battlefields.some((f) => f.controller === enemy && f.id === victim.location)
  ) {
    const reach = moveDestinations(state, victim, undefined, "resolution", enemy, player);
    const trap = state.battlefields.find((otherField) => {
      if (otherField.controller !== player || !reach.includes(otherField.id)) return false;
      const defenders = allies.filter((c) => c.location === otherField.id);
      const guard = defenders.reduce((n, c) => n + combatDamageContribution(state, c), 0);
      const health = defenders.reduce(
        (n, c) => n + Math.max(1, power(c) + keyword(state, c, "shield") - c.damage),
        0,
      );
      return (
        guard >= Math.max(1, power(victim) - victim.damage) + 2 &&
        health > power(victim) + keyword(state, victim, "assault")
      );
    });
    if (trap) {
      const plan = play(charm, () => ({
        type: "play",
        card: charm.id,
        targets: [[victim.id]],
        destinations: [trap.id],
      }));
      if (plan) return plan;
    }
  }
  const nextFountain = hand.find((c) => c.cardId === fountain);
  const sprites = ready.filter((c) => temporary(c) && c.location === home);
  if (owner.points >= victoryScore(state) - 3 && sprites.length >= 2) {
    const nextBloom = hand.find((c) => c.cardId === invigoratingBloom);
    const inPlayBloom = permanents.some((c) => c.cardId === invigoratingBloom);
    for (const f of state.battlefields.filter((f) => f.controller === enemy)) {
      const pair = sprites
        .filter((c) => canReach(c, f.id))
        .sort((a, b) => power(b) - power(a))
        .slice(0, 2);
      if (pair.length < 2) continue;
      const defense = enemies
        .filter((c) => c.location === f.id)
        .reduce((sum, c) => sum + power(c) + keyword(state, c, "shield") - c.damage, 0);
      if (defense < 5) continue;
      const strongest = power(pair[0]!);
      const attack = strongest + power(pair[1]!);
      // A two-Might response can turn a narrow conquest into a trade. Bloom's
      // gear trigger strengthens the pair before the defending player can fight.
      if (nextBloom && energy >= 3 && attack > defense && attack <= defense + 2) {
        const plan = deploy(nextBloom);
        if (plan) return plan;
      }
      if (inPlayBloom && strongest >= defense && strongest <= defense + 2 && attack > defense + 2) {
        const action: Action = { type: "move", cards: pair.map((c) => c.id), destination: f.id };
        if (probe(state, player, action)?.ok) return [{ state, action }];
      }
    }
  }
  const enemyHolds = state.battlefields.filter((f) => f.controller === enemy).length;
  // A ready Sprite can take back a battlefield before the opponent scores.
  // Fountain creates one first and reduces Bashful Bloom's activation cost.
  const projectedHolds = state.players[enemy].points + enemyHolds;
  const hasCharm = hand.some((c) => c.cardId === "ogn-043-298");
  const existingAttack = () =>
    hand.some(
      (c) => [discipline, preparations].includes(c.cardId) && definition(c).cost.energy <= energy,
    ) &&
    state.battlefields.some((f) => {
      if (f.controller !== enemy) return false;
      const attack = ready.filter((c) => canReach(c, f.id)).reduce((sum, c) => sum + power(c), 0);
      const defense = enemies
        .filter((c) => c.location === f.id)
        .reduce((sum, c) => sum + power(c) + keyword(state, c, "shield") - c.damage, 0);
      return attack > 0 && attack + 2 > defense;
    });
  const reviewFountainRescue =
    review &&
    owner.points < state.players[enemy].points &&
    allies.every(temporary) &&
    (!!nextFountain || allies.length > 0 || permanents.some((c) => c.cardId === fountain));
  // Charm can clear one field while a permanent unit or an existing attacker contests the other.
  if (
    enemyHolds &&
    projectedHolds >= victoryScore(state) - (review ? Number(reviewFountainRescue) : 2) &&
    (projectedHolds >= victoryScore(state) ||
      !hasCharm ||
      (state.players[enemy].points > owner.points && !existingAttack()))
  ) {
    if (nextFountain && energy >= 2) {
      const plan = deploy(nextFountain);
      if (plan) return plan;
    }
    const plan = lilliaSpritePlan(state, player, probe, true);
    if (plan) return plan;
  }
  const softField = state.battlefields.some(
    (f) =>
      f.controller !== player &&
      enemies.filter((c) => c.location === f.id).reduce((sum, c) => sum + power(c), 0) < 3,
  );
  if (softField && availableChampion && energy >= 4 && !ready.some((c) => c.location === home)) {
    const plan = deploy(availableChampion, true);
    if (plan) return plan;
  }
  const inPlayJewels = permanents.filter((c) => c.cardId === jewel).length;
  const nextJewel = hand.find((c) => c.cardId === jewel);
  const cheapest = Math.min(...affordableUnits.map((c) => definition(c).cost.energy));
  if (
    nextJewel &&
    energy >= 2 &&
    allies.length &&
    (!inPlayJewels || energy >= 5) &&
    (!affordableUnits.length || energy >= 2 + cheapest)
  ) {
    const plan = deploy(nextJewel);
    if (plan) return plan;
  }
  if (
    nextFountain &&
    energy >= 2 &&
    !affordableUnits.length &&
    (softField || !allies.length || state.players[enemy].points >= owner.points)
  ) {
    const plan = deploy(nextFountain);
    if (plan) return plan;
  }
  // If a Sprite is our only holder, Smoke and Mirrors can replace it
  // with a permanent at base before we lose the hold. Keep two Energy
  // for that exchange during the opponent's turn.
  if (
    mirrors &&
    owner.points >= victoryScore(state) - 2 &&
    projectedHolds === victoryScore(state) - 1 &&
    allies.length > 0 &&
    allies.every(temporary) &&
    state.battlefields.some(
      (f) => f.controller === player && allies.some((c) => c.location === f.id),
    )
  ) {
    const relief = affordableUnits
      .filter((c) => !temporary(c) && definition(c).cost.energy + 2 <= energy)
      .sort((a, b) => targetValue(b) - targetValue(a));
    for (const card of relief) {
      const plan = deploy(card);
      if (plan) return plan;
    }
  }
  if (mirrors && energy >= 2) {
    // The permanent stays for the hold when its temporary substitute expires.
    const sprite = allies.find(
      (c) =>
        temporary(c) &&
        c.location !== home &&
        state.battlefields.some((f) => f.id === c.location && f.controller === player) &&
        !allies.some((u) => u.location === c.location && !temporary(u)),
    );
    const relief = allies
      .filter((c) => c.location === home && !temporary(c) && !c.ready)
      .sort((a, b) => targetValue(b) - targetValue(a))[0];
    if (sprite && relief) {
      const plan = exchange(mirrors, sprite, relief);
      if (plan) return plan;
    }
  }

  // Set up a conquest when one cast lifts the reachable army over the defenders.
  const attacks = ready.filter(canAttack);
  if (!attacks.length) return;
  const priority = (c: CardInstance) =>
    (c.cardId === preparations && gear ? 8 : 0) + (c.cardId === discipline ? 4 : 0);
  const spell = hand
    .filter(
      (c) =>
        [discipline, preparations, stupefy].includes(c.cardId) &&
        definition(c).cost.energy <= energy,
    )
    .sort((a, b) => priority(b) - priority(a))[0];
  if (!spell) return;
  for (const field of state.battlefields.filter((f) => f.controller === enemy)) {
    const attackers = attacks.filter((c) => canReach(c, field.id));
    const defenders = enemies.filter((c) => c.location === field.id);
    if (!attackers.length || !defenders.length) continue;
    const attack = attackers.reduce((sum, c) => sum + power(c), 0);
    const defense = defenders.reduce((sum, c) => sum + power(c) + keyword(state, c, "shield"), 0);
    if (attack > defense) continue;
    const friendly = attackers.sort((a, b) => targetValue(b) - targetValue(a))[0]!;
    const hostile = defenders.sort((a, b) => power(b) - power(a))[0]!;
    const drawBonus =
      owner.cardsDrawnThisTurn === 1 && spell.cardId !== preparations ? 2 * inPlayJewels : 0;
    const bonus =
      (spell.cardId === stupefy ? 1 : 2 + Number(friendly.cardId === irelia)) +
      attackers.filter((c) => c.cardId === student).length +
      drawBonus;
    if (attack + bonus <= defense) continue;
    const plan = buff(spell, spell.cardId === stupefy ? hostile : friendly);
    if (plan) return plan;
  }
}
