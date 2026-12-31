import { showOffChoices } from "./show-off.ts";
import { destinationCount } from "./effect-walk.ts";
import { finalizeAbility, finalizationOptions, chosenPlayAbility } from "./finalization.ts";
import type { Ability, CardCost, TargetSpec } from "@tcg/riftbound-types";
import type {
  GameState,
  Location,
  PlayerId,
  Source,
  Action,
  PendingPlay,
  ChainItem,
  CardInstance,
  CostPaymentStep,
} from "./types.ts";
import {
  dragonRoostLocations,
  units,
  hasCardKind,
  base,
  conditionMet,
  matchingPlayAllowances,
  targetCandidates,
  definition,
  keyword,
  playAbility,
  trashPlayOptions,
  tagChoices,
  pendingPlayLocations,
  targetMaximum,
  targetMinimum,
  targetMatches,
  chainTargetMatches,
  chosenSpellDiscounts,
  optionalCostDiscounts,
  optionalPlayDiscountChoices,
} from "./queries.ts";
import { sourceOf, bindTargets, bindDestinations, IllegalAction } from "./runtime.ts";
import { costCandidates } from "./costs.ts";

export function* subsets<T>(
  items: readonly T[],
  min: number,
  max: number,
  start = 0,
  selected: T[] = [],
): Generator<T[]> {
  if (selected.length >= min) yield selected;
  if (selected.length >= max) return;
  for (let i = start; i < items.length; i++) {
    if (i > start && items[i] === items[i - 1]) continue;
    yield* subsets(items, min, max, i + 1, [...selected, items[i]]);
  }
}
export function* targetsFor(
  state: GameState,
  player: PlayerId,
  source: Source,
  specs: readonly TargetSpec[],
  index = 0,
  selected: string[][] = [],
  finalizedBonus?: number,
): Generator<string[][]> {
  if (index === specs.length) {
    yield selected;
    return;
  }
  const spec = specs[index];
  for (const ids of subsets(
    targetCandidates(state, spec, player, source).filter(
      (id) =>
        (id !== source.id || definition(state.cards[id]).kind !== "spell") &&
        (spec.kind !== "chain" ||
          spec.choosesTarget === undefined ||
          state.chain.some(
            (item) =>
              item.id === id &&
              chainTargetMatches(state, item, spec, player, source, {
                ability: { targets: specs, effects: [] },
                targets: selected.map((ids) =>
                  ids.map((id) => ({ id, version: state.cards[id]?.version ?? 0 })),
                ),
              }),
          )) &&
        ((spec.lessMightThanTarget === undefined &&
          spec.attachedToTarget === undefined &&
          spec.atTargetLocation === undefined &&
          spec.differentLocationFrom === undefined &&
          spec.atBattlefieldTarget === undefined) ||
          targetMatches(
            state,
            state.cards[id],
            { targets: specs, effects: [] },
            index,
            selected.map((ids) =>
              ids.map((id) => ({ id, version: state.cards[id]?.version ?? 0 })),
            ),
            player,
            source,
          )),
    ),
    targetMinimum(state, spec, player, source, selected),
    targetMaximum(state, spec, player, source, finalizedBonus, selected),
  )) {
    yield* targetsFor(state, player, source, specs, index + 1, [...selected, ids], finalizedBonus);
  }
}
export function* destinationsFor(
  state: GameState,
  ability: Ability,
  selected: Location[] = [],
): Generator<Location[]> {
  const count = destinationCount(ability.effects);
  if (selected.length === count) {
    yield selected;
    return;
  }
  for (const location of [base("p1"), base("p2"), ...state.battlefields.map((field) => field.id)])
    yield* destinationsFor(state, ability, [...selected, location]);
}
export function* costsFor(
  state: GameState,
  player: PlayerId,
  source: Source,
  specs: readonly CardCost[] = [],
  index = 0,
  selected: string[][] = [],
): Generator<string[][]> {
  if (index === specs.length) {
    yield selected;
    return;
  }
  const cost = specs[index];
  if (cost.type === "burn") {
    if (
      typeof cost.amount === "number" &&
      (specs.length > 1 || state.players[player].deck.length >= cost.amount)
    )
      yield* costsFor(state, player, source, specs, index + 1, [...selected, []]);
    return;
  }
  // With multiple payments, earlier costs may change zones, readiness or control.
  // Enumerate possible identities; the public reducer validates the complete sequence.
  const candidates =
    specs.length > 1
      ? Object.values(state.cards)
          .filter(
            (card) =>
              (!cost.self || card.id === source.id) &&
              (!cost.other || card.id !== source.id) &&
              (!cost.kinds || cost.kinds.some((kind) => hasCardKind(definition(card), kind))) &&
              ["board", "legend", "trash", "hand"].includes(card.zone) &&
              (card.zone !== "hand" || card.owner === player),
          )
          .map((card) => card.id)
      : costCandidates(state, player, source, cost);
  const options = candidates.flatMap((id) =>
    cost.type === "spendBuff" ? Array<string>(state.cards[id].buff).fill(id) : [id],
  );
  if (cost.optional) yield* costsFor(state, player, source, specs, index + 1, [...selected, []]);
  const min = cost.amount === "any" ? 0 : cost.amount;
  const max = cost.amount === "any" ? options.length : cost.amount;
  for (const ids of subsets(options, min, max))
    yield* costsFor(state, player, source, specs, index + 1, [...selected, ids]);
}

export function* paymentChoices(
  state: GameState,
  player: PlayerId,
  source: Source,
  specs: readonly CardCost[] = [],
  exhaust = false,
  xpCost = 0,
) {
  const steps: CostPaymentStep[] = [
    ...(exhaust ? ["exhaust" as const] : []),
    ...(xpCost ? ["xp" as const] : []),
    ...specs.map((_, i) => i),
  ];
  for (const costs of costsFor(state, player, source, specs)) {
    let first = true;
    for (const costOrder of permutations(steps)) {
      yield first ? { costs } : { costs, costOrder };
      first = false;
    }
  }
}

export function* abilityChoices(
  state: GameState,
  player: PlayerId,
  source: Source,
  template: Ability & { exhaust?: boolean; xpCost?: number },
  cardCosts: readonly CardCost[] = [],
) {
  for (const choice of finalizationOptions(template)) {
    const finalized = finalizeAbility(template, choice);
    for (const targets of targetsFor(state, player, source, finalized.ability.targets ?? []))
      for (const destinations of destinationsFor(state, finalized.ability))
        for (const payment of paymentChoices(
          state,
          player,
          source,
          [...cardCosts, ...finalized.cardCosts],
          template.exhaust,
          template.xpCost,
        ))
          yield { ...choice, targets, destinations, ...payment };
  }
}

/** Enumerate total-cost and per-component choices independently, including pending plays. */
export function* playCostChoices(
  state: GameState,
  player: PlayerId,
  action: Extract<Action, { type: "play" }>,
): Generator<Extract<Action, { type: "play" }>> {
  const trashOptions = trashPlayOptions(state, player, state.cards[action.card]);
  if (trashOptions.length > 1 && action.trashOption === undefined) {
    for (let trashOption = 0; trashOption < trashOptions.length; trashOption++)
      yield* playCostChoices(state, player, { ...action, trashOption });
    return;
  }
  const discounts = optionalPlayDiscountChoices(state, player, state.cards[action.card]);
  if (discounts.length && action.playDiscounts === undefined) {
    for (const playDiscounts of subsets(
      discounts.map((entry) => entry.id),
      0,
      discounts.length,
    ))
      yield* playCostChoices(state, player, { ...action, playDiscounts });
    return;
  }
  const paidDiscounts = discounts.filter(
    (entry) =>
      action.playDiscounts?.includes(entry.id) && entry.discount.exhaustUnits !== undefined,
  );
  if (paidDiscounts.length && action.playDiscountPayments === undefined) {
    const readyUnits = units(state, player)
      .filter((unit) => unit.ready)
      .map((unit) => unit.id);
    function* payments(
      index = 0,
      selected: Record<string, string[]> = {},
    ): Generator<Record<string, string[]>> {
      if (index === paidDiscounts.length) {
        yield selected;
        return;
      }
      const entry = paidDiscounts[index],
        count = entry.discount.exhaustUnits ?? 0;
      for (const cards of subsets(readyUnits, count, count))
        yield* payments(index + 1, { ...selected, [entry.id]: cards });
    }
    for (const playDiscountPayments of payments())
      yield* playCostChoices(state, player, { ...action, playDiscountPayments });
    return;
  }
  const behavior = playAbility(state, state.cards[action.card]);
  if (behavior?.chooseTag && action.chosenTag === undefined) {
    for (const chosenTag of tagChoices(behavior))
      yield* playCostChoices(state, player, { ...action, chosenTag });
    return;
  }
  const total =
    definition(state.cards[action.card]).kind === "spell"
      ? chosenSpellDiscounts(state, player, action.targets ?? [])
      : 0;
  const optional = optionalCostDiscounts(state, player);
  const count =
    Number(!!action.accelerate) +
    Number(
      !!action.payAdditional && !!playAbility(state, state.cards[action.card])?.additionalCost,
    ) +
    (action.repeat?.length ?? 0);
  function* allocations(totalCount: number, values: number[] = []): Generator<number[]> {
    if (values.length === totalCount) {
      yield values;
      return;
    }
    for (let value = 0; value <= optional; value++)
      yield* allocations(totalCount, [...values, value]);
  }
  const allowances = [
    undefined,
    ...matchingPlayAllowances(state, player, state.cards[action.card]).map((entry) => entry.id),
  ];
  const alternate = playAbility(state, state.cards[action.card])?.alternateCost;
  const alternateCosts =
    alternate && conditionMet(state, alternate.condition, player, state.cards[action.card])
      ? [false, true]
      : [false];
  for (const alternateCost of alternateCosts)
    for (let discountPower = 0; discountPower <= total; discountPower++)
      for (const allowance of allowances)
        for (const dragonRoost of subsets(
          dragonRoostLocations(state, definition(state.cards[action.card])),
          0,
          dragonRoostLocations(state, definition(state.cards[action.card])).length,
        )) {
          const chosen = {
            ...action,
            ...(dragonRoost.length
              ? { dragonRoost: dragonRoost.length === 1 ? dragonRoost[0] : dragonRoost }
              : {}),
            ...(alternateCost ? { alternateCost } : {}),
            ...(total ? { discountPower } : {}),
            ...(allowance ? { allowance } : {}),
          };
          if (optional && count + dragonRoost.length)
            for (const optionalCostPower of allocations(count + dragonRoost.length))
              yield { ...chosen, optionalCostPower };
          else yield chosen;
        }
}

/** The selected target group bounds useful variable-cost choices before resource validation. */
export function* variablePowerChoices(
  state: GameState,
  player: PlayerId,
  card: CardInstance,
): Generator<number | undefined> {
  const behavior = playAbility(state, card);
  if (!behavior?.variablePowerCost) {
    yield undefined;
    return;
  }
  const spec = behavior.targets?.[behavior.variablePowerCost.target];
  if (!spec) return;
  const maximum = targetCandidates(state, spec, player, sourceOf(card)).length;
  for (let amount = 0; amount <= maximum; amount++) yield amount;
}

export function* pendingPlayChoices(
  state: GameState,
  pending: PendingPlay,
): Generator<Extract<Action, { type: "play" }>> {
  const card = state.cards[pending.card];
  const printedBehavior = playAbility(state, card);
  const behavior =
    pending.ignoreCost === "all" && printedBehavior
      ? { ...printedBehavior, cardCosts: [] }
      : printedBehavior;
  if (!behavior) return;
  const locations = [
    ...new Set([
      ...pendingPlayLocations(state, pending),
      ...dragonRoostLocations(state, definition(card)),
    ]),
  ];
  const optionalCosts = (printedBehavior?.cardCosts ?? []).flatMap((cost, index) =>
    cost.optional ? [index] : [],
  );
  for (const waivedCosts of pending.ignoreCost === "all"
    ? subsets(optionalCosts, 0, optionalCosts.length)
    : [undefined])
    for (const payAdditional of behavior.additionalCost || behavior.additionalXpCost
      ? [false, true]
      : [false])
      for (const additionalPower of variablePowerChoices(state, pending.controller, card))
        for (const { showOff, shownOff } of showOffChoices(state, pending.controller, card))
          for (const choice of abilityChoices(
            state,
            pending.controller,
            { ...sourceOf(card), shownOff },
            chosenPlayAbility(
              behavior,
              payAdditional,
              false,
              pending.original.zone === "hand",
              !!showOff,
              additionalPower,
            ),
            behavior.cardCosts,
          ))
            for (const location of locations) {
              yield* playCostChoices(state, pending.controller, {
                type: "play",
                card: card.id,
                ...(waivedCosts ? { waivedCosts } : {}),
                ...choice,
                location,
                payAdditional,
                additionalPower,
                showOff,
              });
              if (keyword(state, card, "accelerate"))
                yield* playCostChoices(state, pending.controller, {
                  type: "play",
                  card: card.id,
                  ...(waivedCosts ? { waivedCosts } : {}),
                  ...choice,
                  location,
                  accelerate: true,
                  payAdditional,
                  additionalPower,
                  showOff,
                });
            }
}

/** Enumerate candidate subsets lazily; the public reducer checks maximal legality. */
export function* targetSubsets(
  original: readonly (readonly string[])[],
  index = 0,
  selected: string[][] = [],
): Generator<string[][]> {
  if (index === original.length) {
    yield selected;
    return;
  }
  for (const ids of subsets(original[index], 0, original[index].length))
    yield* targetSubsets(original, index + 1, [...selected, ids]);
}

export function* permutations<T>(items: readonly T[]): Generator<T[]> {
  if (!items.length) {
    yield [];
    return;
  }
  for (const [index, item] of items.entries())
    for (const rest of permutations(items.filter((_, i) => i !== index))) yield [item, ...rest];
}

/** New choices obey current restrictions without paying costs or re-finalizing (750–755). */
export function* spellChoiceOptions(
  state: GameState,
  item: ChainItem,
): Generator<Extract<Action, { type: "remakeChoices" }>> {
  const template = item.choiceTemplate ?? item.ability;
  for (const choice of finalizationOptions(template, item.repeat ?? [])) {
    const ability = finalizeAbility(template, choice).ability;
    for (const targets of targetsFor(
      state,
      item.controller,
      item.source,
      ability.targets ?? [],
      0,
      [],
      item.bonusDamage ?? 0,
    )) {
      let bound;
      try {
        bound = bindTargets(
          state,
          ability,
          targets,
          item.controller,
          item.source,
          item.bonusDamage ?? 0,
        );
      } catch (error) {
        if (error instanceof IllegalAction) continue;
        throw error;
      }
      for (const destinations of destinationsFor(state, ability)) {
        try {
          bindDestinations(state, { ...item, ability, targets: bound }, destinations);
        } catch (error) {
          if (error instanceof IllegalAction) continue;
          throw error;
        }
        yield {
          type: "remakeChoices",
          targets,
          destinations,
          ...(choice.modes ? { modes: choice.modes } : {}),
        };
      }
    }
  }
}
