import { activatedAbilities } from "./abilities.ts";
import { preparePayment } from "./bot-review-tactics.ts";
import { base, board, definition, keyword, might, other, units, victoryScore } from "./queries.ts";
import type { Action, ActionResult, CardInstance, GameState, PlayerId } from "./types.ts";
import type { Cost } from "@tcg/riftbound-types";

type EquipmentChoice = { score: number; cost: Cost; action: Action };
type Probe = (state: GameState, player: PlayerId, action: Action) => ActionResult | null;

function equipmentChoices(
  state: GameState,
  player: PlayerId,
  legendId?: string,
  canQuote = false,
): EquipmentChoice[] {
  if (
    state.phase !== "main" ||
    state.prompt ||
    state.chain.length ||
    state.showdown ||
    state.turnPlayer !== player ||
    state.priority !== player
  )
    return [];
  const own = board(state, player);
  const legend = own.find((c) => c.zone === "legend" && !c.createdBy);
  if (!legend || (legendId !== undefined && legend.cardId !== legendId)) return [];
  const hand = state.players[player].hand.map((id) => state.cards[id]);
  const isRiven = legendId === "rad-149-167";
  const eligible = (card: CardInstance) =>
    isRiven ? card.cardId === "rad-150-167" : definition(card).tags.includes("Equipment");
  const equipment = own.filter((c) => !c.attachedTo && eligible(c));
  const inHand = hand.filter(eligible);
  if (!equipment.length && !inHand.length) return [];

  const isIrelia = legend.cardId === "sfd-195-221";
  const army = units(state, player).filter((c) => !keyword(state, c, "temporary"));
  const enemy = units(state, other(player));
  const runes = own.filter((c) => definition(c).kind === "rune");
  const capacity = state.players[player].energy + runes.filter((r) => r.ready).length;
  const championId = state.players[player].chosenChampion;
  const champion = championId && state.cards[championId];
  const deployments = champion && champion.zone === "champion" ? [...hand, champion] : hand;
  const canDeploy = deployments.some(
    (c) => definition(c).kind === "unit" && definition(c).cost.energy <= capacity,
  );
  // Keep the resources for a second unit before spending them on equipment.
  if (legendId === "sfd-195-221" && army.length < 2 && canDeploy) return [];
  // A prepared hold can win at the next beginning phase. Commit surplus
  // resources to its carriers only when a unit cannot enter this turn.
  if (!legendId) {
    const fields = state.battlefields.filter((field) => field.controller === player).length;
    const enemy = other(player);
    const enemyFields = state.battlefields.filter((field) => field.controller === enemy).length;
    if (
      canDeploy ||
      !army.some((unit) => unit.location !== base(player)) ||
      state.players[player].points + fields < victoryScore(state) ||
      state.players[enemy].points + enemyFields >= victoryScore(state)
    )
      return [];
  }
  const score = (gear: CardInstance, unit?: CardInstance) => {
    const def = definition(gear);
    const bonus = def.mightBonus ?? 0;
    const benefits = def.behavior?.attachment;
    const protection = benefits?.deathReplacement ? 2 : 0;
    if (!unit) return 2 + bonus + protection;
    const atField = unit.location !== base(player);
    const strength = might(state, unit);
    const overcomes = (enemyUnit: CardInstance, gain: number) => {
      const opposing = might(state, enemyUnit);
      return strength <= opposing && strength + gain > opposing;
    };
    const breaksTie =
      unit.ready &&
      enemy.some(
        (c) =>
          c.location !== base(other(player)) &&
          overcomes(c, bonus + (benefits?.attachedThisTurnMight ?? 0)),
      );
    const survives =
      atField &&
      enemy.some((c) => c.ready && overcomes(c, bonus + (benefits?.keywords?.shield ?? 0)));
    // A defender with Boots can contest the other field. Targeting an exhausted
    // carrier can also trigger a ready Irelia legend.
    const mobility =
      atField && benefits?.keywords?.ganking && !keyword(state, unit, "ganking") ? 4 : 0;
    const ready = isIrelia && !unit.ready && legend.ready ? 4 : 0;
    return (
      bonus +
      Math.min(strength, 6) * 0.3 +
      (breaksTie ? 7 : 0) +
      (survives ? 5 : 0) +
      (atField ? 3 : 0) +
      mobility +
      protection +
      ready
    );
  };
  const choices: EquipmentChoice[] = [];
  for (const gear of equipment) {
    const equip = activatedAbilities(state, gear).find((a) => a.ability.keyword === "equip");
    if (!equip?.ability.cost) continue;
    for (const unit of army) {
      if (!legendId && unit.location === base(player)) continue;
      const value = score(gear, unit);
      if (isIrelia && runes.length < 4 && value < 8) continue;
      choices.push({
        score: value + 4,
        cost: equip.ability.cost,
        action: { type: "activate", card: gear.id, ability: equip.id, targets: [[unit.id]] },
      });
    }
  }
  // With no carrier, stage gear only if a unit cannot enter this turn.
  if (equipment.length < 2 && (army.length || !canDeploy)) {
    for (const gear of inHand) {
      const def = definition(gear);
      if (
        (!canQuote && def.cost.energy > capacity) ||
        (isIrelia && def.cost.power && runes.length < 5)
      )
        continue;
      const value = army.length ? Math.max(...army.map((c) => score(gear, c))) : score(gear);
      choices.push({
        score: value - def.cost.power * 2,
        cost: def.cost,
        action: { type: "play", card: gear.id, location: base(player) },
      });
    }
  }
  return choices.sort((a, b) => b.score - a.score);
}

export function ornnEquipmentProposal(state: GameState, player: PlayerId) {
  return equipmentChoices(state, player, "sfd-189-221")[0]?.action;
}

type Quote = (
  action: Extract<Action, { type: "play" }>,
) => Pick<Cost, "energy" | "power"> | undefined;

function paidEquipmentPlan(
  state: GameState,
  player: PlayerId,
  probe: Probe,
  legendId: string | undefined,
  quote: Quote,
) {
  for (const choice of equipmentChoices(state, player, legendId, true).slice(0, 2)) {
    const gearPower = state.players[player].gearPower?.universal ?? 0;
    const price = choice.action.type === "play" ? quote(choice.action) : choice.cost;
    if (!price) continue;
    const cost = { ...choice.cost, ...price, power: Math.max(0, price.power - gearPower) };
    const paid = preparePayment(state, player, cost, probe, true);
    if (!paid) continue;
    const played = probe(paid.state, player, choice.action);
    if (!played) return;
    if (played.ok) return [...paid.path, { state: paid.state, action: choice.action }];
  }
}

export function ireliaEquipmentPlan(
  state: GameState,
  player: PlayerId,
  probe: Probe,
  quote: Quote,
) {
  return paidEquipmentPlan(state, player, probe, "sfd-195-221", quote);
}

export function reviewHoldEquipmentPlan(
  state: GameState,
  player: PlayerId,
  probe: Probe,
  quote: Quote,
) {
  return paidEquipmentPlan(state, player, probe, undefined, quote);
}

/** Give Riven's field defenders Ganking and enough Might to retake an opposing hold. */
export function rivenBladePlan(state: GameState, player: PlayerId, probe: Probe, quote: Quote) {
  return paidEquipmentPlan(state, player, probe, "rad-149-167", quote);
}
