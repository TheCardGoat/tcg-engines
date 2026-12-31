import { showOffChoices } from "./show-off.ts";
import { hasAddEffect } from "./effect-walk.ts";
import { chosenPlayAbility } from "./finalization.ts";
import {
  activatedAbilities,
  availableTriggerModes,
  battlefieldActivatedAbilities,
} from "./abilities.ts";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { Action, CardInstance, GameState, Location, PlayerId } from "./types.ts";
import { applyAction, inspectActionPayment } from "./reducer.ts";
import {
  dragonRoostLocations,
  activationChoiceDiscount,
  hasCardKind,
  damageImmune,
  availableEnergy,
  base,
  board,
  definition,
  keyword,
  units,
  playLocations,
  standardMoveConnected,
  moveDestinations,
  nextUnitAnyBattlefield,
  playAbility,
  trashPlayCost,
  trashPlayOptions,
  canPlayBanished,
  damageRanks,
} from "./queries.ts";
import { sourceOf } from "./runtime.ts";
import {
  targetSubsets,
  abilityChoices,
  permutations,
  subsets,
  targetsFor,
  destinationsFor,
  paymentChoices,
  pendingPlayChoices,
  playCostChoices,
  spellChoiceOptions,
  variablePowerChoices,
} from "./choices.ts";

function* splitAllocations(targets: string[], amount: number): Generator<Record<string, number>> {
  if (amount < targets.length) {
    for (const kept of subsets(targets, amount, amount))
      yield Object.fromEntries(kept.map((id) => [id, 1]));
    return;
  }
  if (targets.length === 1) {
    yield { [targets[0]]: amount };
    return;
  }
  for (let first = 1; first <= amount - targets.length + 1; first++)
    for (const rest of splitAllocations(targets.slice(1), amount - first))
      yield { [targets[0]]: first, ...rest };
}
function* resourceActions(state: GameState, player: PlayerId): Generator<Action> {
  const runes = board(state, player).filter((card) => definition(card).kind === "rune");
  for (const card of runes.filter((card) => card.ready))
    yield { type: "rune", card: card.id, mode: "energy" };
  for (const card of runes) yield { type: "rune", card: card.id, mode: "power" };
}
export function* playActions(
  state: GameState,
  player: PlayerId,
  card: CardInstance,
): Generator<Action> {
  const behavior = playAbility(state, card);
  if (!behavior) return;
  const ordinaryLocations: Location[] =
    card.zone === "hidden" && card.location
      ? definition(card).kind === "unit" && nextUnitAnyBattlefield(state, player)
        ? playLocations(state, player, definition(card)).filter((location) =>
            state.battlefields.some((field) => field.id === location),
          )
        : [card.location]
      : definition(card).kind === "unit" || (behavior.keywords?.deploy ?? 0) > 0
        ? playLocations(state, player, definition(card))
        : [base(player)];
  const locations = [
    ...new Set([...ordinaryLocations, ...dragonRoostLocations(state, definition(card))]),
  ];
  const trashOptions = trashPlayOptions(state, player, card);
  const permissions = trashOptions.length
    ? trashOptions.map((permission, trashOption) => ({ permission, trashOption }))
    : [{ permission: undefined, trashOption: undefined }];
  for (const { permission, trashOption } of permissions)
    for (const payAdditional of behavior.additionalCost || behavior.additionalXpCost
      ? [false, true]
      : [false])
      for (const additionalPower of variablePowerChoices(state, player, card))
        for (const { showOff, shownOff } of showOffChoices(state, player, card))
          for (const choice of abilityChoices(
            state,
            player,
            { ...sourceOf(card), shownOff },
            chosenPlayAbility(
              behavior,
              payAdditional,
              card.zone === "hidden",
              card.zone === "hand",
              !!showOff,
              additionalPower,
            ),
            [...(behavior.cardCosts ?? []), ...(permission?.cost.cardCosts ?? [])],
          ))
            for (const location of locations) {
              if (keyword(state, card, "accelerate"))
                yield* playCostChoices(state, player, {
                  type: "play",
                  card: card.id,
                  trashOption,
                  ...choice,
                  location,
                  accelerate: true,
                  payAdditional,
                  additionalPower,
                  showOff,
                });
              yield* playCostChoices(state, player, {
                type: "play",
                card: card.id,
                trashOption,
                ...choice,
                location,
                payAdditional,
                additionalPower,
                showOff,
              });
            }
}

/** Unvalidated stream for bounded engine search. Consumers must use applyAction. */
export function* candidateActions(
  state: GameState,
  player: PlayerId,
  options: { interleavePlays?: boolean } = {},
): Generator<Action> {
  if (state.winner) return;
  if (state.phase === "mulligan") {
    if (state.priority === player && !state.mulligans.includes(player))
      for (const cards of subsets(state.players[player].hand, 0, 2))
        yield { type: "mulligan", cards };
    return;
  }
  const prompt = state.prompt;
  if (prompt) {
    if (prompt.player !== player) return;
    if (prompt.type === "equipPayment") {
      yield { type: "payEquip", pay: false };
      const gear = state.cards[prompt.gear.id];
      if (gear?.zone === "board" && gear.version === prompt.gear.version)
        for (const option of prompt.options)
          for (const payment of paymentChoices(
            state,
            player,
            sourceOf(gear),
            option.cardCosts,
            option.exhaust,
            option.xpCost,
          ))
            yield { type: "payEquip", pay: true, ability: option.ability, ...payment };
    }
    if (prompt.type === "replacementPayment") {
      yield { type: "payDeathReplacement", pay: false };
      yield { type: "payDeathReplacement", pay: true };
    }
    if (prompt.type === "harmReplacement")
      for (const option of prompt.options)
        yield { type: "chooseHarmReplacement", replacement: option.id };
    if (prompt.type === "damageReplacement")
      for (const option of prompt.options)
        yield { type: "chooseDamageReplacement", replacement: option.id };
    if (prompt.type === "deathReplacement")
      for (const option of prompt.options)
        yield { type: "chooseDeathReplacement", unit: option.unit, replacement: option.id };
    if (prompt.type === "inspectReplacement")
      for (const card of prompt.cards)
        for (const decision of ["keep", "banish", "play"] as const)
          yield { type: "inspectReplacement", card, decision };
    if (prompt.type === "inspectDeck")
      for (const cards of subsets(prompt.options, prompt.optional ? 0 : 1, prompt.max)) {
        if (prompt.orderRemainder)
          for (const order of permutations(prompt.cards.filter((id) => !cards.includes(id))))
            yield { type: "chooseCards", cards, order };
        else yield { type: "chooseCards", cards };
      }
    if (prompt.type === "triggerSubject")
      for (const card of prompt.cards) yield { type: "chooseCards", cards: [card] };
    if (prompt.type === "targetSubset")
      for (const targets of targetSubsets(prompt.targets))
        yield { type: "chooseTargetSubset", targets };
    if (prompt.type === "choice")
      for (let option = 0; option < prompt.options.length; option++)
        yield { type: "chooseOption", option };
    if (prompt.type === "token" || prompt.type === "showdown")
      for (const location of prompt.locations) yield { type: "chooseLocation", location };
    if (prompt.type === "cards" || prompt.type === "selectCards")
      for (const cards of subsets(prompt.options, prompt.min, prompt.max))
        yield { type: "chooseCards", cards };
    // Ordering permutations remain available through chooseCards without factorial suggestions.
    if (prompt.type === "playOrder") yield { type: "chooseCards", cards: [...prompt.cards] };
    if (prompt.type === "recycleOrder") yield { type: "chooseCards", cards: [...prompt.cards] };
    if (prompt.type === "orderTriggers") yield { type: "orderTriggers", ids: [...prompt.ids] };
    if (prompt.type === "splitDamage")
      for (const allocations of splitAllocations(prompt.targets, prompt.amount))
        yield { type: "assignSplitDamage", allocations };
    if (prompt.type === "damage")
      yield {
        type: "assignDamage",
        order: prompt.targets
          .filter((id) => !damageImmune(state, state.cards[id]))
          .sort(
            (a, b) =>
              damageRanks(state, state.cards[a], player)[0] -
              damageRanks(state, state.cards[b], player)[0],
          ),
      };
    if (prompt.type === "spellChoices") {
      yield { type: "keepChoices" };
      const item = state.chain.find((entry) => entry.id === prompt.chainItem);
      if (item) yield* spellChoiceOptions(state, item);
    }
    if (prompt.type === "finalizePlay") {
      yield* pendingPlayChoices(state, prompt.pending);
    }
    if (prompt.type === "targets") {
      const { trigger } = prompt;
      for (const choice of abilityChoices(
        state,
        player,
        trigger.source,
        trigger.ability,
        trigger.ability.cardCosts,
      )) {
        if (
          trigger.ability.modesOncePerTurn &&
          (!choice.modes ||
            !choice.modes.every((mode) => availableTriggerModes(state, trigger).includes(mode)) ||
            new Set(choice.modes).size !== choice.modes.length)
        )
          continue;
        yield { type: "chooseTargets", ...choice };
      }
      if (
        trigger.ability.optional ||
        trigger.ability.cost ||
        trigger.ability.xpCost ||
        trigger.ability.exhaust ||
        trigger.ability.cardCosts?.length
      )
        yield { type: "chooseTargets", targets: [], payCost: false };
      for (const targets of targetsFor(
        state,
        player,
        trigger.source,
        trigger.ability.targets ?? [],
      ))
        for (const destinations of destinationsFor(state, trigger.ability))
          yield { type: "chooseTargets", targets, payCost: false, destinations };
    }
    if (prompt.type === "effectPayment") {
      yield { type: "payEffect", pay: true };
      yield { type: "payEffect", pay: false };
    }
    if (prompt.type === "payEnergy")
      for (let amount = 0; amount <= availableEnergy(state, player); amount++)
        yield { type: "payEnergy", amount };
    if (prompt.type === "payPower") {
      const gearAbility =
        state.resolution &&
        hasCardKind(getGameplayCard(state.resolution.item.source.cardId), "gear");
      const available = [
        ...Object.values(state.players[player].power),
        ...Object.values(gearAbility ? (state.players[player].gearPower ?? {}) : {}),
      ].reduce((sum, amount) => sum + amount, 0);
      for (let amount = 0; amount <= available; amount++) yield { type: "payPower", amount };
    }
    if (
      prompt.type === "targets" ||
      prompt.type === "finalizePlay" ||
      prompt.type === "payPower" ||
      prompt.type === "payEnergy" ||
      prompt.type === "effectPayment" ||
      prompt.type === "equipPayment" ||
      prompt.type === "replacementPayment"
    ) {
      yield* resourceActions(state, player);
      for (const card of board(state, player)) {
        for (const { id: index, ability } of activatedAbilities(state, card)) {
          if (ability.timing === "reaction" && hasAddEffect(ability.effects))
            for (const payment of paymentChoices(
              state,
              player,
              sourceOf(card),
              ability.cardCosts,
              ability.exhaust,
              ability.xpCost,
            ))
              yield { type: "activate", card: card.id, ability: index, ...payment };
        }
      }
    }
    if (prompt.type === "finalizePlay") yield { type: "cancelPlay" };
    return;
  }
  if (state.priority !== player) return;
  const playable = Object.values(state.cards).filter(
    (card) =>
      (card.controller === player &&
        (["hand", "champion", "hidden"].includes(card.zone) ||
          trashPlayCost(state, player, card))) ||
      canPlayBanished(state, player, card),
  );
  if (options.interleavePlays) {
    // A large target product on one card must not hide every later card from
    // bounded search. Keep each stream lazy and visit one option per card.
    let streams = playable.map((card) => playActions(state, player, card));
    while (streams.length) {
      const pending: Generator<Action>[] = [];
      for (const stream of streams) {
        const next = stream.next();
        if (!next.done) {
          yield next.value;
          pending.push(stream);
        }
      }
      streams = pending;
    }
  } else {
    for (const card of playable) yield* playActions(state, player, card);
  }
  for (const card of board(state, player)) {
    for (const { id: index, ability } of activatedAbilities(state, card)) {
      for (const choice of abilityChoices(
        state,
        player,
        sourceOf(card),
        ability,
        ability.cardCosts,
      ))
        for (
          let discountPower = 0;
          discountPower <= activationChoiceDiscount(state, card, ability);
          discountPower++
        )
          yield {
            type: "activate",
            card: card.id,
            ability: index,
            ...choice,
            ...(discountPower ? { discountPower } : {}),
          };
    }
  }
  for (const field of state.battlefields)
    for (const { id, ability } of battlefieldActivatedAbilities(state, player, field))
      for (const choice of abilityChoices(
        state,
        player,
        { id: field.id, cardId: field.cardId, location: field.id, version: 0 },
        ability,
        ability.cardCosts,
      ))
        yield { type: "activate", card: field.id, ability: id, ...choice };
  if (!state.showdown && !state.chain.length) {
    const ready = units(state, player).filter((card) => card.ready);
    for (const field of [{ id: base(player), controller: player }, ...state.battlefields].sort(
      (a, b) => Number(a.controller === player) - Number(b.controller === player),
    )) {
      const eligible = ready.filter(
        (card) =>
          card.location !== field.id &&
          standardMoveConnected(state, card, field.id) &&
          moveDestinations(state, card).includes(field.id),
      );
      // Enumerating every possible group is exponential. Offer the full group and singles;
      // callers may submit any other grouping through applyAction.
      if (eligible.length > 1)
        yield { type: "move", cards: eligible.map((card) => card.id), destination: field.id };
      for (const card of eligible) yield { type: "move", cards: [card.id], destination: field.id };
    }
  }
  yield* resourceActions(state, player);
  for (const card of Object.values(state.cards).filter(
    (card) =>
      card.controller === player &&
      ["hand", "champion"].includes(card.zone) &&
      keyword(state, card, "hidden"),
  )) {
    for (const field of state.battlefields.filter((field) => field.controller === player)) {
      yield { type: "hide", card: card.id, location: field.id };
      if (
        !state.players[player].freeHide &&
        board(state, player).some((card) => definition(card).behavior?.passive === "energyHide")
      )
        yield { type: "hide", card: card.id, location: field.id, payment: "energy" };
    }
  }
  if (state.chain.length || state.showdown) yield { type: "pass" };
  else yield { type: "endTurn" };
}
/** Lazy, validated suggestions for headless clients. Not an exhaustive move search:
 * arbitrary movement groups, trigger order, damage order and power allocations remain
 * available through applyAction. Does not inspect opponents' hands or deck order. */
export function* suggestedActions(state: GameState, player: PlayerId): Generator<Action> {
  for (const action of candidateActions(state, player))
    if (applyAction(state, player, action).ok) yield action;
}

/** Human drafts include plays/activations awaiting rune funding, not promises of legality. */
export function* paymentActionDrafts(
  state: GameState,
  player: PlayerId,
  options: { accepts?: (action: Action) => boolean } = {},
): Generator<Action> {
  for (const action of candidateActions(state, player)) {
    // UI selection constraints can reject a candidate before costly payment inspection.
    // Accepted candidates still go through the same engine validation below.
    if (options.accepts && !options.accepts(action)) continue;
    if (action.type === "play" || action.type === "activate" || action.type === "hide") {
      const { result, shortfall } = inspectActionPayment(state, player, action);
      if (result.ok || shortfall) yield action;
    } else if (applyAction(state, player, action).ok) yield action;
  }
}
