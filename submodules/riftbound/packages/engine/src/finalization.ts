import { destinationCount } from "./effect-walk.ts";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type {
  Ability,
  CardBehavior,
  Cost,
  Amount,
  Effect,
  RepeatCost,
  EffectPlayer,
  Recipient,
  TargetGroup,
  TargetSpec,
} from "@tcg/riftbound-types";
import type { Action, FinalizationChoices, GameState, PlayerId } from "./types.ts";
import { optionalCostDiscounts } from "./queries.ts";
import { requireLegal } from "./runtime.ts";

/** Compile independently chosen executions into one chain item with distinct target slots. */
export function finalizeAbility(
  template: Ability,
  choices: FinalizationChoices,
  extraEffects: readonly Effect[] = [],
) {
  const repeat = choices.repeat ?? [];
  requireLegal(
    new Set(repeat).size === repeat.length &&
      repeat.every(
        (index) => Number.isInteger(index) && index >= 0 && index < (template.repeat?.length ?? 0),
      ),
    "Choose each available Repeat cost at most once",
  );
  requireLegal(
    (template.modeCount ?? 1) > 1 ||
      !template.distinctModes ||
      new Set(choices.modes ?? []).size === (choices.modes?.length ?? 0),
    "Choose each mode at most once for this play",
  );
  const costs = repeat.map((index) => template.repeat![index]);
  const modeCount = template.modeCount ?? 1;
  const count = (repeat.length + 1) * modeCount;
  if (modeCount > 1)
    requireLegal(
      (choices.modes ?? []).every(
        (mode, index, all) => index % modeCount === 0 || mode > all[index - 1],
      ),
      "Choose distinct modes in printed order for each execution",
    );
  requireLegal(
    template.modes?.length ? choices.modes?.length === count : !choices.modes?.length,
    "Choose one mode for each execution",
  );
  if (!template.repeat?.length && !template.modes?.length)
    return {
      ability: extraEffects.length
        ? { ...template, effects: [...template.effects, ...extraEffects] }
        : template,
      costs,
      cardCosts: [],
    };
  const targets: TargetSpec[] = [],
    targetGroups: TargetGroup[] = [],
    effects: Effect[] = [];
  let destinationOffset = 0;
  for (let execution = 0; execution < count; execution++) {
    const modeIndex = choices.modes?.[execution];
    const mode = modeIndex === undefined ? undefined : template.modes?.[modeIndex];
    requireLegal(
      !template.modes?.length || (Number.isInteger(modeIndex) && !!mode),
      "Invalid mode",
    );
    const specs = [...(mode?.targets ?? []), ...(template.targets ?? [])];
    // Authored modal abilities put targets and effects inside each mode. Shared effects do not
    // introduce independent target slots; nested modes and Repeat belong on the outer ability.
    requireLegal(
      !mode || (!template.targets?.length && !mode.modes && !mode.repeat),
      "Invalid modal definition",
    );
    const offset = targets.length;
    targets.push(
      ...specs.map((spec) => ({
        ...spec,
        ...(typeof spec.max === "object" && "unitDamage" in spec.max
          ? { max: { unitDamage: spec.max.unitDamage + offset } }
          : {}),
        ...(spec.lessMightThanTarget === undefined
          ? {}
          : { lessMightThanTarget: spec.lessMightThanTarget + offset }),
        ...(spec.attachedToTarget === undefined
          ? {}
          : { attachedToTarget: spec.attachedToTarget + offset }),
        ...(spec.choosesTarget === undefined ? {} : { choosesTarget: spec.choosesTarget + offset }),
        ...(spec.atTargetLocation === undefined
          ? {}
          : { atTargetLocation: spec.atTargetLocation + offset }),
        ...(spec.differentLocationFrom === undefined
          ? {}
          : { differentLocationFrom: spec.differentLocationFrom + offset }),
        ...(spec.atBattlefieldTarget === undefined
          ? {}
          : { atBattlefieldTarget: spec.atBattlefieldTarget + offset }),
        ...(spec.differentFrom === undefined ? {} : { differentFrom: spec.differentFrom + offset }),
      })),
    );
    targetGroups.push(
      ...[...(mode?.targetGroups ?? []), ...(template.targetGroups ?? [])].map((group) => ({
        ...group,
        targets: group.targets.map((index) => index + offset),
      })),
    );
    const executionEffects = [
      ...(mode?.effects ?? []),
      ...(execution % modeCount === modeCount - 1 ? [...template.effects, ...extraEffects] : []),
    ];
    effects.push(
      ...executionEffects.map((effect) =>
        shiftEffect(effect, offset, destinationOffset, `${execution}:`),
      ),
    );
    destinationOffset += destinationCount(executionEffects);
  }
  // Preserve activation metadata such as Equip while removing choices already compiled.
  const ability: Ability = { ...template, targets, targetGroups, effects };
  delete ability.repeat;
  delete ability.modes;
  delete ability.modeCount;
  return { ability, costs, cardCosts: costs.flatMap((cost) => cost.cardCosts ?? []) };
}
function recipient(value: Recipient, offset: number, prefix: string): Recipient {
  if (typeof value === "string") return value;
  if ("target" in value) return { target: value.target + offset };
  if ("targets" in value) return { targets: value.targets.map((index) => index + offset) };
  if ("atBattlefield" in value)
    return {
      ...value,
      atBattlefield: value.atBattlefield + offset,
      ...(value.exceptTarget === undefined ? {} : { exceptTarget: value.exceptTarget + offset }),
      lessMightThanTarget:
        value.lessMightThanTarget === undefined ? undefined : value.lessMightThanTarget + offset,
    };
  if ("selected" in value) return { selected: prefix + value.selected };
  if ("all" in value)
    return {
      ...value,
      ...(value.exceptTarget === undefined ? {} : { exceptTarget: value.exceptTarget + offset }),
      ...(value.exceptSelected === undefined
        ? {}
        : { exceptSelected: value.exceptSelected.map((key) => prefix + key) }),
    };
  return value;
}
function amount(value: Amount, offset: number, prefix: string): Amount {
  if (typeof value === "number") return value;
  if ("keyword" in value) return { ...value, of: recipient(value.of, offset, prefix) };
  if ("markedDamage" in value)
    return { markedDamage: recipient(value.markedDamage, offset, prefix) };
  if ("might" in value) return { might: recipient(value.might, offset, prefix) };
  if ("sum" in value) return { sum: value.sum.map((part) => amount(part, offset, prefix)) };
  if ("count" in value && value.at) return { ...value, at: recipient(value.at, offset, prefix) };
  if ("paid" in value) return { paid: prefix + value.paid };
  if ("rememberedCount" in value) return { rememberedCount: prefix + value.rememberedCount };
  if ("selectedCount" in value)
    return { selectedCount: { ...value.selectedCount, key: prefix + value.selectedCount.key } };
  if ("remembered" in value) return { ...value, remembered: prefix + value.remembered };
  if ("inspectedCount" in value)
    return { inspectedCount: { ...value.inspectedCount, key: prefix + value.inspectedCount.key } };
  return value;
}
function effectPlayer(value: EffectPlayer, offset: number, prefix: string): EffectPlayer {
  if (typeof value === "string") return value;
  if ("target" in value) return { target: value.target + offset };
  return "controllerOf" in value
    ? { controllerOf: value.controllerOf + offset }
    : { ...value, remembered: prefix + value.remembered };
}
function shiftEffect(
  effect: Effect,
  offset: number,
  destinationOffset: number,
  prefix: string,
): Effect {
  let result = effect;
  if ("to" in result && result.to) result = { ...result, to: recipient(result.to, offset, prefix) };
  if ("player" in result && result.player)
    result = { ...result, player: effectPlayer(result.player, offset, prefix) };
  switch (result.type) {
    case "token":
    case "draw":
    case "gainXp":
    case "damage":
    case "modify":
    case "increaseMightTo":
    case "keyword":
    case "splitDamage":
      result = { ...result, amount: amount(result.amount, offset, prefix) };
  }
  if (
    (result.type === "token" || result.type === "playCard") &&
    result.battlefieldTarget !== undefined
  )
    result = { ...result, battlefieldTarget: result.battlefieldTarget + offset };
  if (result.type === "damage" && result.bonusDamage !== undefined)
    result = { ...result, bonusDamage: amount(result.bonusDamage, offset, prefix) };
  if (result.type === "ifRemembered" && result.lowestEnergyAmong)
    result = { ...result, lowestEnergyAmong: result.lowestEnergyAmong.map((key) => prefix + key) };
  if ("key" in result) result = { ...result, key: prefix + result.key };
  if ("remember" in result && result.remember)
    result = { ...result, remember: prefix + result.remember };
  if ("effects" in result)
    result = {
      ...result,
      effects: result.effects.map((child) => shiftEffect(child, offset, destinationOffset, prefix)),
    };
  if ("otherwise" in result && result.otherwise)
    result = {
      ...result,
      otherwise: result.otherwise.map((child) =>
        shiftEffect(child, offset, destinationOffset, prefix),
      ),
    };
  switch (result.type) {
    case "attach":
      return { ...result, unit: recipient(result.unit, offset, prefix) };
    case "detach":
      return result.unit ? { ...result, unit: recipient(result.unit, offset, prefix) } : result;
    case "damage":
    case "splitDamage":
    case "onKill":
      return {
        ...result,
        ...(result.source ? { source: recipient(result.source, offset, prefix) } : {}),
      };
    case "damageTogether":
      return {
        ...result,
        groups: result.groups.map((group) => ({
          to: recipient(group.to, offset, prefix),
          amount: amount(group.amount, offset, prefix),
        })),
      };
    case "selectCards":
      return {
        ...result,
        ...("hand" in result.from && result.from.maxMight !== undefined
          ? { from: { ...result.from, maxMight: amount(result.from.maxMight, offset, prefix) } }
          : {}),
        ...(result.moveChoice === undefined
          ? {}
          : { moveChoice: result.moveChoice + destinationOffset }),
        ...(result.moveToLocationOf
          ? { moveToLocationOf: recipient(result.moveToLocationOf, offset, prefix) }
          : {}),
      };
    case "move":
      return { ...result, choice: result.choice + destinationOffset };
    case "ifCount":
    case "moveToLocation":
      return { ...result, of: recipient(result.of, offset, prefix) };
    case "moveToBattlefield":
    case "damageAt":
      return { ...result, battlefieldTarget: result.battlefieldTarget + offset };
    case "swapMight":
    case "exchangeLocations":
      return {
        ...result,
        first: recipient(result.first, offset, prefix),
        second: recipient(result.second, offset, prefix),
      };
    case "fight":
      return {
        ...result,
        first: typeof result.first === "number" ? result.first + offset : result.first,
        second: result.second + offset,
      };
    case "reflexive":
      return {
        ...result,
        ...(result.inheritMemory
          ? { inheritMemory: { ...result.inheritMemory, from: prefix + result.inheritMemory.from } }
          : {}),
        ...(result.selection === undefined ? {} : { selection: prefix + result.selection }),
        ...(result.subject === undefined ? {} : { subject: result.subject + offset }),
        ...(result.destination === undefined
          ? {}
          : { destination: result.destination + destinationOffset }),
      };
    case "copyUnit":
    case "remember":
    case "grantMightAndKeywords":
      return { ...result, from: recipient(result.from, offset, prefix) };
    case "add":
      return {
        ...result,
        ...(result.energy === undefined ? {} : { energy: amount(result.energy, offset, prefix) }),
        ...(result.unitEnergy === undefined
          ? {}
          : { unitEnergy: amount(result.unitEnergy, offset, prefix) }),
        ...(result.showdownEnergy === undefined
          ? {}
          : { showdownEnergy: amount(result.showdownEnergy, offset, prefix) }),
        ...(result.amount === undefined ? {} : { amount: amount(result.amount, offset, prefix) }),
      };
    case "animateGear":
      return { ...result, target: result.target + offset };
    case "playCard":
      return result.energyDiscount === undefined
        ? result
        : { ...result, energyDiscount: amount(result.energyDiscount, offset, prefix) };
    case "recycleUnselected":
      return { ...result, keys: result.keys.map((key) => prefix + key) };
    case "inspectDeck":
      return {
        ...result,
        remainder: prefix + result.remainder,
        ...(result.select
          ? {
              select: {
                ...result.select,
                ...(result.select.key ? { key: prefix + result.select.key } : {}),
                ...(result.select.maxMight === undefined
                  ? {}
                  : { maxMight: amount(result.select.maxMight, offset, prefix) }),
              },
            }
          : {}),
      };
    case "choose":
      return {
        ...result,
        options: result.options.map((option) => ({
          ...option,
          effects: option.effects.map((child) =>
            shiftEffect(child, offset, destinationOffset, prefix),
          ),
        })),
      };
    case "kill":
      return {
        ...result,
        ...(result.ifKilled
          ? {
              ifKilled: result.ifKilled.map((child) =>
                shiftEffect(child, offset, destinationOffset, prefix),
              ),
            }
          : {}),
      };
    default:
      return result;
  }
}

export function* finalizationOptions(
  template: Ability,
  fixedRepeat?: number[],
): Generator<FinalizationChoices> {
  function* repeats(index = 0, selected: number[] = []): Generator<number[]> {
    if (index === (template.repeat?.length ?? 0)) {
      yield selected;
      return;
    }
    yield* repeats(index + 1, selected);
    yield* repeats(index + 1, [...selected, index]);
  }
  function* modes(count: number, selected: number[] = []): Generator<number[] | undefined> {
    if (!template.modes?.length) {
      yield undefined;
      return;
    }
    if (selected.length === count) {
      yield selected;
      return;
    }
    for (let index = 0; index < template.modes.length; index++)
      if (
        (template.modeCount ?? 1) > 1
          ? selected.length % (template.modeCount ?? 1) === 0 ||
            index > selected[selected.length - 1]
          : !template.distinctModes || !selected.includes(index)
      )
        yield* modes(count, [...selected, index]);
  }
  for (const repeat of fixedRepeat ? [fixedRepeat] : repeats())
    for (const selectedModes of modes((repeat.length + 1) * (template.modeCount ?? 1)))
      yield {
        ...(template.repeat?.length ? { repeat } : {}),
        ...(selectedModes ? { modes: selectedModes } : {}),
      };
}

export function repeatEnergy(
  state: GameState,
  player: PlayerId,
  costs: readonly RepeatCost[],
): number {
  const reduction = state.battlefields.filter(
    (field) =>
      field.controller === player &&
      getGameplayCard(field.cardId).behavior?.passive === "repeatDiscount",
  ).length;
  return costs.reduce((sum, entry) => sum + Math.max(0, entry.cost.energy - reduction), 0);
}
export function hiddenAbility(ability: Ability): Ability {
  const targets = ability.targets?.reduce<TargetSpec[]>((result, spec) => {
    const exempt =
      spec.kind === "player" ||
      spec.kind === "battlefield" ||
      spec.zone === "trash" ||
      spec.elsewhere ||
      (spec.differentLocationFrom !== undefined && result[spec.differentLocationFrom]?.playedHere);
    result.push(
      spec.differentLocationFrom !== undefined &&
        ability.targets?.[spec.differentLocationFrom]?.kind === "battlefield"
        ? { ...spec, playedHereUnlessTarget: spec.differentLocationFrom }
        : exempt
          ? spec
          : { ...spec, playedHere: true },
    );
    return result;
  }, []);
  return {
    ...ability,
    targets,
    ...(ability.modes
      ? { modes: ability.modes.map((mode) => ({ ...hiddenAbility(mode), label: mode.label })) }
      : {}),
  };
}

/** Select paid/unpaid instructions before choosing targets and compiling Repeat. */
export function chosenPlayAbility(
  behavior: CardBehavior,
  payAdditional = false,
  fromHidden = false,
  fromHand = false,
  showedOff = false,
  additionalPower = 0,
): Ability & { xpCost?: number } {
  const paid =
    payAdditional && behavior.additionalCostAbility
      ? { ...behavior, ...behavior.additionalCostAbility }
      : behavior;
  const selected = paid;
  const targeted = behavior.variablePowerCost
    ? {
        ...selected,
        targets: selected.targets?.map((spec, index) =>
          index === behavior.variablePowerCost?.target
            ? { ...spec, min: additionalPower, max: additionalPower }
            : spec,
        ),
      }
    : selected;
  return {
    ...(fromHidden ? hiddenAbility(targeted) : targeted),
    effects: [...selected.effects, ...(fromHand ? (selected.handPlayEffects ?? []) : [])],
    xpCost: payAdditional ? behavior.additionalXpCost?.amount : undefined,
  };
}

/** Component discounts are floored before components join the total cost (Core 356.4.c). */
export function optionalPlayCosts(
  state: GameState,
  player: PlayerId,
  behavior: CardBehavior,
  domains: Cost["domains"],
  action: Extract<Action, { type: "play" }>,
  repeats: readonly RepeatCost[],
): { energy: number; power: Cost["domains"][] } {
  const components: Cost[] = [
    ...(action.accelerate ? [{ energy: 1, power: 1, domains }] : []),
    ...(action.payAdditional && behavior.additionalCost
      ? [
          {
            energy: behavior.additionalCost?.energy ?? 0,
            power: behavior.additionalCost?.power ?? 0,
            domains,
          },
        ]
      : []),
    ...repeats.map((entry) => ({ ...entry.cost, energy: repeatEnergy(state, player, [entry]) })),
    ...(action.dragonRoost === undefined
      ? []
      : typeof action.dragonRoost === "string"
        ? [action.dragonRoost]
        : action.dragonRoost
    ).map((location) => ({
      energy: 0,
      power:
        getGameplayCard(state.battlefields.find((field) => field.id === location)!.cardId).behavior
          ?.dragonPlayPowerCost ?? 0,
      domains: [],
    })),
  ];
  const discounts = optionalCostDiscounts(state, player);
  const allocations = action.optionalCostPower ?? components.map(() => 0);
  requireLegal(
    allocations.length === components.length &&
      allocations.every((value) => Number.isInteger(value) && value >= 0 && value <= discounts),
    "Invalid optional-cost discount allocation",
  );
  const reduced = components.map((cost, index) => ({
    ...cost,
    energy: Math.max(0, cost.energy - (discounts - allocations[index])),
    power: Math.max(0, cost.power - allocations[index]),
  }));
  return {
    energy: reduced.reduce((sum, cost) => sum + cost.energy, 0),
    power: reduced.flatMap((cost) => Array.from({ length: cost.power }, () => cost.domains)),
  };
}
