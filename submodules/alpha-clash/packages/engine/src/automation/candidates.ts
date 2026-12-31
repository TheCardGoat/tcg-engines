import { canActivateSetCard } from "../commands.ts";
import { readyResourcePermissions } from "../play-permissions.ts";
import { constructedName } from "../constructed.ts";
import type { AcEffect } from "@tcg/alpha-clash-types";
import { attachmentPrices, optionalSendPartnerIds, resolveEffectTargets } from "../effects.ts";
import {
  canCounterWithGraft,
  conditionMet,
  actionModeCount,
  abilitiesOf,
  grantedActivatedAbilities,
  effectiveDefense,
} from "../state.ts";
import {
  combineModeEffects,
  collectChosenSelectorEntries,
  activationSelectorEntries,
} from "../target-declarations.ts";
import { manifestCandidates, manifestOptions, manifestPaymentSize } from "../manifest.ts";
import { resourceColors } from "../resources.ts";
import { alphaClashCardValue } from "./evaluate.ts";
import { alphaClashSearchActor } from "./search-state.ts";
import type { AcCommand, MatchState, PlayerId, RuntimeCard } from "../types.ts";

/** Bounded, deterministic combinations; native dispatch remains the legality authority. */
function combinations<T extends string>(ids: readonly T[], count: number, limit = 24): T[][] {
  const out: T[][] = [];
  const visit = (start: number, selected: T[]) => {
    if (out.length >= limit) return;
    if (selected.length === count) {
      out.push([...selected]);
      return;
    }
    for (let n = start; n < ids.length; n++) {
      selected.push(ids[n]);
      visit(n + 1, selected);
      selected.pop();
      if (out.length >= limit) break;
    }
  };
  if (count >= 0 && count <= ids.length) visit(0, []);
  return out;
}

/** Bounded alternatives for all bots. Native dispatch checks the remaining play costs. */
export function manifestPayments(state: MatchState, seat: PlayerId, cardId: string) {
  if (state.manifestedThisTurn[seat]) return [];
  return manifestOptions(state, seat, cardId).flatMap((price, index) => {
    const available = manifestCandidates(state, seat, cardId, price);
    return combinations(available, manifestPaymentSize(price), 8).map((manifestCardIds) => ({
      manifest: true as const,
      manifestCardIds,
      ...(index ? { manifestIndex: index } : {}),
    }));
  });
}

function orders(ids: readonly string[]): string[][] {
  if (ids.length <= 1) return [[...ids]];
  const out = [[...ids], [...ids].reverse()];
  // Vary the first resolution without enumerating factorially many orders.
  for (const id of ids) out.push([id, ...ids.filter((other) => other !== id)]);
  return out.slice(0, 12);
}

function targetOptions(
  state: MatchState,
  seat: PlayerId,
  sourceId: string,
  effects: readonly AcEffect[],
  entries = collectChosenSelectorEntries(effects),
): string[][] {
  const slots = new Map<number, Set<string>>();
  for (const { target, index } of entries) {
    const candidates =
      target.type === "declared"
        ? resolveEffectTargets(
            state,
            { ...target.selector, chosen: false },
            { state, playerId: seat, sourceId },
          )
        : resolveEffectTargets(state, "chosen" in target ? { ...target, chosen: false } : target, {
            state,
            playerId: seat,
            sourceId,
          });
    const ids = slots.get(index) ?? new Set<string>();
    for (const id of candidates) ids.add(id);
    slots.set(index, ids);
  }
  let out: string[][] = [[]];
  for (const [, ids] of [...slots].sort(([a], [b]) => a - b)) {
    out = out.flatMap((prior) => [...ids].map((id) => [...prior, id])).slice(0, 32);
  }
  return out;
}

/** Raw proposals, not a claim that every command is legal or every combination is searched. */
export function alphaClashExpertCandidates(state: MatchState, seat: PlayerId): AcCommand[] {
  if (alphaClashSearchActor(state) !== seat) return [];
  const cards = Object.values(state.cards);
  const own = (zone: RuntimeCard["zone"]) =>
    cards.filter((card) => card.controller === seat && card.zone === zone);
  const hand = own("hand");
  const commands: AcCommand[] = [];
  const addActivations = () => {
    for (const source of cards.filter(
      (card) =>
        card.controller === seat &&
        ["contender", "clash", "clashground", "accessory", "hand", "oblivion"].includes(card.zone),
    )) {
      for (const [abilityIndex, ability] of [
        ...abilitiesOf(state.definitions[source.definitionId]),
        ...grantedActivatedAbilities(state, source.instanceId),
      ].entries()) {
        if (ability.kind !== "activated") continue;
        const counterKind =
          ability.counter === "play"
            ? "counter-play"
            : ability.counter === "trap"
              ? "counter-trap"
              : "counter-attack";
        if (state.responseWindow) {
          if (
            (!ability.counter && !(ability.graft && canCounterWithGraft(state, seat))) ||
            state.responseWindow.kind !== counterKind ||
            state.standby.at(-1)?.controller === seat
          )
            continue;
        } else {
          if (ability.counter) continue;
          if (ability.phase === "resource") {
            if (state.phase.name !== "expansion" || state.phase.step !== "resource") continue;
          } else if (
            state.phase.name !== "primary" &&
            !(
              state.clash?.step === "beforeDamage" &&
              state.activePlayer === seat &&
              ability.phase !== "primary"
            )
          )
            continue;
        }
        const soleEffect = ability.effects.length === 1 ? ability.effects[0] : undefined;
        // Do not spend search or turn progress on a free activation with no effect.
        if (
          soleEffect?.type === "optionalSendSourceAndCard" &&
          !optionalSendPartnerIds(state, soleEffect, {
            state,
            playerId: seat,
            sourceId: source.instanceId,
          }).length
        )
          continue;
        for (let costIndex = 0; costIndex <= (ability.alternateCosts?.length ?? 0); costIndex++) {
          const cost = costIndex === 0 ? ability.cost : ability.alternateCosts?.[costIndex - 1];
          const fromHand = cost?.kind === "discardSelf" || ability.activation === "hand";
          const zone = fromHand
            ? "hand"
            : ability.activation === "oblivion"
              ? "oblivion"
              : undefined;
          if (
            zone
              ? source.zone !== zone
              : !["contender", "clash", "clashground", "accessory"].includes(source.zone)
          )
            continue;
          const targets = ability.requiredTargets
            ? combinations(
                resolveEffectTargets(state, ability.requiredTargets.target, {
                  state,
                  playerId: seat,
                  sourceId: source.instanceId,
                }),
                (state.portalOpen ? ability.requiredTargets.portalAmount : undefined) ??
                  ability.requiredTargets.amount,
              )
            : targetOptions(
                state,
                seat,
                source.instanceId,
                ability.effects,
                activationSelectorEntries(ability.effects, cost),
              );
          const send = ability.sendCost;
          const sendOptions = send
            ? combinations(
                resolveEffectTargets(state, send.target, {
                  state,
                  playerId: seat,
                  sourceId: source.instanceId,
                }),
                send.amount,
                8,
              )
            : [undefined];
          const discard = ability.discardCost;
          const available = discard
            ? hand.filter((c) => c.instanceId !== source.instanceId).map((c) => c.instanceId)
            : [];
          const discardOptions = discard
            ? [...new Set([discard.min, Math.min(discard.max ?? Infinity, available.length)])]
                .filter((n) => n >= discard.min)
                .flatMap((n) => combinations(available, n, 8))
            : [undefined];
          for (const ids of targets)
            for (const sendCostCardIds of sendOptions)
              for (const discardCostIds of discardOptions) {
                const command = {
                  type: "activateAbility" as const,
                  playerId: seat,
                  cardId: source.instanceId,
                  abilityIndex,
                  costIndex,
                  targetId: ids[0],
                  targetIds: ids.slice(1),
                  ...(discardCostIds ? { discardCostIds } : {}),
                  ...(sendCostCardIds ? { sendCostCardIds } : {}),
                };
                commands.push(command);
                if (ability.action && source.freeActionTurn === state.turnNumber)
                  commands.push({ ...command, useFreeAction: true });
              }
        }
      }
    }
  };
  const choice = state.pendingChoices[0];
  if (choice) {
    const base = { type: "resolveChoice" as const, playerId: seat, choiceId: choice.id };
    switch (choice.kind) {
      case "ordering":
        commands.push(
          ...orders(choice.candidates.map((item) => item.id)).map((orderedIds) => ({
            ...base,
            orderedIds,
          })),
        );
        break;
      case "option":
      case "modal":
        if (choice.kind === "modal" && choice.triggerOrder) {
          const order = choice.triggerOrder;
          commands.push(
            ...orders(
              order.batch
                .filter(
                  (entry) => entry.controller === seat && !order.orderedIds.includes(entry.id),
                )
                .map((entry) => entry.id),
            ).map((orderedIds) => ({ ...base, orderedIds })),
          );
        } else commands.push(...choice.options.map(({ id: optionId }) => ({ ...base, optionId })));
        break;
      case "target":
        commands.push(...choice.candidates.map((optionId) => ({ ...base, optionId })));
        break;
      case "count":
        for (let n = 0; n <= choice.max; n++) commands.push({ ...base, optionId: String(n) });
        break;
      case "division": {
        commands.push({ ...base, division: {} });
        for (const id of choice.candidates)
          commands.push({ ...base, division: { [id]: choice.total } });
        if (choice.maxTargets >= 2)
          for (const [a, b] of combinations(choice.candidates, 2, 12)) {
            for (let n = 1; n < choice.total; n++) {
              commands.push({ ...base, division: { [a]: n, [b]: choice.total - n } });
              if (commands.length >= 64) break;
            }
          }
        // Distribute to defeat thresholds, including three or more recipients.
        const ranked = [...choice.candidates].sort(
          (a, b) =>
            (state.cards[a] ? effectiveDefense(state, a) : 1) -
            (state.cards[b] ? effectiveDefense(state, b) : 1),
        );
        const division: Record<string, number> = {};
        let left = choice.total;
        for (const id of ranked.slice(0, choice.maxTargets)) {
          const amount = Math.min(
            left,
            Math.max(1, state.cards[id] ? effectiveDefense(state, id) : 1),
          );
          if (amount > 0) division[id] = amount;
          left -= amount;
        }
        if (ranked[0] && left) division[ranked[0]] = (division[ranked[0]] ?? 0) + left;
        commands.push({ ...base, division });
        break;
      }
    }
  } else if (state.phase.name === "setup") {
    if (state.mulligansResolved) commands.push({ type: "startGame" });
    else if (state.mulliganDeclarations[seat] === undefined)
      commands.push({ type: "declareMulligan", playerId: seat, take: false });
    else commands.push({ type: "mulligan", playerId: seat, cardIds: [] });
  } else if (state.phase.name === "expansion" && state.phase.step === "resource") {
    addActivations();
    commands.push(
      ...hand
        // Stat evaluation scans active effects. Compute it once per card,
        // rather than repeating it for every comparison in the stable sort.
        .map((card) => ({ card, value: alphaClashCardValue(state, card) }))
        .sort((a, b) => a.value - b.value)
        .map(({ card }) => ({
          type: "deployResource" as const,
          playerId: seat,
          cardId: card.instanceId,
        })),
    );
    commands.push({ type: "pass", playerId: seat });
  } else {
    const pass: AcCommand = {
      type:
        state.phase.name === "primary" && !state.responseWindow && !state.clash
          ? "endTurn"
          : "pass",
      playerId: seat,
    };
    // Always consider passing, including declining a response which would cost a better future play.
    commands.push(pass);
    const primary = state.phase.name === "primary" && !state.responseWindow && !state.clash;
    const playing =
      primary ||
      (!state.responseWindow &&
        !!state.clash &&
        ["attackerBuff", "defenderBuff"].includes(state.clash.step));
    if (primary || state.responseWindow || state.clash?.step === "beforeDamage") addActivations();
    if (playing || state.responseWindow) {
      const playable = playing
        ? [
            ...hand,
            ...own("banished"),
            ...own("oblivion").filter(
              (card) =>
                "replay" in state.definitions[card.definitionId] ||
                state.playPermissions.some((permission) => permission.cardId === card.instanceId),
            ),
          ]
        : [
            ...hand,
            ...own("accessory").filter((card) => canActivateSetCard(state, card.instanceId)),
            ...own("oblivion").filter((card) =>
              state.playPermissions.some(
                (permission) =>
                  permission.cardId === card.instanceId && permission.playerId === seat,
              ),
            ),
          ];
      for (const permission of readyResourcePermissions(state, seat))
        playable.push(state.cards[permission.cardId]);
      const plays: AcCommand[][] = [];
      for (const card of playable) {
        const def = state.definitions[card.definitionId];
        const ambush = "ambush" in def ? def.ambush : undefined;
        if (state.responseWindow) {
          const tags = ambush?.counterTags ?? ("counterTags" in def ? def.counterTags : []) ?? [];
          if (
            !tags.includes(state.responseWindow.kind) ||
            state.standby.at(-1)?.controller === seat ||
            (card.zone === "accessory" && card.setOnTurn === state.turnNumber)
          )
            continue;
        } else if (!primary && (def.cardType !== "action" || def.subtype !== "clash-buff"))
          continue;
        const group: AcCommand[] = [];
        const modes =
          def.cardType === "action" || (def.cardType === "accessory" && def.subtype === "trap")
            ? def.modes
            : undefined;
        const selections = modes
          ? combinations(
              modes.map((_, index) => String(index)),
              actionModeCount(state, def, card),
            ).map((ids) => ids.map(Number))
          : [undefined];
        for (const modeIndices of selections) {
          const counterEffects =
            def.cardType === "accessory" && def.subtype === "trap" ? def.counterEffects : undefined;
          const effects =
            state.responseWindow && def.cardType === "clash" && def.ambushCost?.onEntry
              ? def.ambushCost.onEntry
              : state.responseWindow && ambush
                ? ambush.effects
                : state.responseWindow && counterEffects
                  ? (counterEffects[state.responseWindow.kind] ?? [])
                  : modeIndices && modes
                    ? combineModeEffects(modeIndices.map((index) => modes[index]))
                    : "effects" in def
                      ? (def.effects ?? [])
                      : [];
          let targets = targetOptions(state, seat, card.instanceId, effects);
          if (def.cardType === "action" && def.targetDeclaration) {
            const declaration = def.targetDeclaration;
            const ids = resolveEffectTargets(
              state,
              { ...declaration.target, chosen: false },
              { state, playerId: seat, sourceId: card.instanceId },
            );
            targets = [];
            const active =
              !declaration.condition || conditionMet(state, declaration.condition, card);
            const min = !active || declaration.countX ? 0 : declaration.min;
            const max = !active
              ? 0
              : declaration.countX
                ? Math.min(16, own("resource").filter((r) => r.ready).length)
                : declaration.max;
            for (let count = min; count <= Math.min(max, ids.length); count++) {
              const batches = combinations(ids, count);
              if (declaration.pairedTarget) {
                const ends = resolveEffectTargets(
                  state,
                  { ...declaration.pairedTarget, chosen: false },
                  { state, playerId: seat, sourceId: card.instanceId },
                );
                const pairs = combinations(ends, count);
                for (const batch of batches)
                  for (const pair of pairs)
                    if (!pair.some((id) => batch.includes(id))) targets.push([...batch, ...pair]);
              } else if (declaration.finalTarget) {
                const ends = resolveEffectTargets(
                  state,
                  { ...declaration.finalTarget, chosen: false },
                  { state, playerId: seat, sourceId: card.instanceId, xValue: count },
                );
                for (const batch of batches)
                  for (const id of ends.slice(0, 8))
                    if (!batch.includes(id)) targets.push([...batch, id]);
              } else targets.push(...batches);
            }
          }
          if (
            primary &&
            card.zone === "hand" &&
            ((def.cardType === "accessory" && def.subtype === "trap") ||
              ("keywords" in def && def.keywords?.includes("ambush")))
          )
            group.push({ type: "setCard", playerId: seat, cardId: card.instanceId });
          const discards: (string[] | undefined)[] = def.additionalDiscard
            ? combinations(
                hand.filter((other) => other !== card).map((other) => other.instanceId),
                def.additionalDiscard,
                8,
              )
            : [undefined];
          if (def.cardType === "action" && def.discardCostReduction) {
            const discount = def.discardCostReduction;
            const payments = hand
              .filter(
                (other) =>
                  other !== card &&
                  (!discount.perCopy ||
                    constructedName(state.definitions[other.definitionId].name) ===
                      constructedName(def.name)),
              )
              .map((c) => c.instanceId);
            // Iterate a snapshot because each combination adds to discards.
            const mandatoryDiscards = discards.slice();
            for (const mandatory of mandatoryDiscards) {
              const available = payments.filter((id) => !mandatory?.includes(id));
              for (
                let count = discount.perCopy ? 1 : discount.amount;
                count <= discount.amount;
                count++
              ) {
                for (const extra of combinations(available, count, 8))
                  discards.push([...(mandatory ?? []), ...extra]);
              }
            }
          }
          for (const ids of targets)
            for (const discardCostIds of discards) {
              if (playing) {
                if (
                  primary &&
                  ((def.cardType === "action" && ["quick", "clash-buff"].includes(def.subtype)) ||
                    (def.cardType === "accessory" && def.subtype === "trap"))
                )
                  continue;
                const base = {
                  type: "playCard" as const,
                  playerId: seat,
                  cardId: card.instanceId,
                  targetId: ids[0],
                  targetIds: ids.slice(1),
                  discardCostIds,
                  modeIndices,
                };
                group.push(base);
              } else {
                const base = {
                  type: "respond" as const,
                  playerId: seat,
                  cardId: card.instanceId,
                  targetId: ids[0],
                  targetIds: ids.slice(1),
                  discardCostIds,
                  modeIndices,
                };
                group.push(base);
                if (def.cardType === "action" && def.healthCostReduction)
                  for (let n = 1; n <= def.healthCostReduction.max; n++)
                    group.push({ ...base, healthReduction: n });
                if (
                  def.cardType === "accessory" &&
                  def.subtype === "trap" &&
                  def.sacrificeCostReduction &&
                  state.portalOpen
                )
                  for (let count = 1; count <= 2; count++)
                    for (const costReductionSacrificeIds of combinations(
                      own("clash").map((ally) => ally.instanceId),
                      count,
                      8,
                    ))
                      group.push({ ...base, costReductionSacrificeIds });
              }
            }
        }
        const expanded: AcCommand[] = [];
        for (const command of group) {
          if (
            (command.type === "playCard" || command.type === "respond") &&
            "cost" in def &&
            def.cost?.x
          ) {
            if (def.cardType === "action" && def.targetDeclaration?.countX) {
              const count = (command.targetIds?.length ?? 0) + Number(!!command.targetId);
              expanded.push({
                ...command,
                xValue: count - Number(!!def.targetDeclaration.finalTarget),
              });
              continue;
            }
            for (
              let xValue = 0;
              xValue <= Math.min(16, own("resource").filter((resource) => resource.ready).length);
              xValue++
            )
              expanded.push({ ...command, xValue });
          } else expanded.push(command);
          const grant = state.nextClashPipSubstitution?.[seat];
          if (
            grant &&
            def.cardType === "clash" &&
            (command.type === "playCard" || command.type === "respond")
          ) {
            const pips = ["white", "blue", "black", "red", "green"] as const;
            const colors = pips.flatMap((color) =>
              Array.from(
                { length: color === grant.color ? 0 : (def.cost.pips?.[color] ?? 0) },
                () => color,
              ),
            );
            for (let n = 1; n <= colors.length; n++)
              for (const substitutePips of combinations(colors, n, 8))
                expanded.push({ ...command, substitutePips });
          }
          if (command.type === "playCard" || command.type === "respond")
            for (const payment of manifestPayments(state, seat, card.instanceId))
              expanded.push({ ...command, ...payment });
          if (
            (command.type === "playCard" || command.type === "respond") &&
            def.cardType === "clash" &&
            def.alternateCost
          ) {
            let payments: string[][] = [[]];
            for (const payment of def.alternateCost.payments) {
              const ids = resolveEffectTargets(state, payment.target, {
                state,
                playerId: seat,
                sourceId: card.instanceId,
              });
              payments = payments
                .flatMap((prior) =>
                  combinations(ids, payment.amount, 8).map((selection) => [...prior, ...selection]),
                )
                .slice(0, 8);
            }
            for (const alternateCostCardIds of payments)
              expanded.push({ ...command, alternateCostCardIds });
          }
        }
        plays.push(expanded);
      }
      // Interleave cards so target-rich cards cannot consume the whole candidate budget.
      for (let index = 0; plays.some((group) => index < group.length); index++)
        for (const group of plays) if (group[index]) commands.push(group[index]);
    }
    if (primary) {
      for (const weapon of [...own("accessory"), ...own("clash")].filter(
        (card) => !card.faceDown && (card.zone === "accessory" || card.attachedTo),
      )) {
        const weaponId = weapon.instanceId;
        for (const price of attachmentPrices(state, weaponId, seat)) {
          if (!price.payable) continue;
          for (const host of [...own("clash"), ...own("contender")]) {
            if (host.instanceId === weapon.attachedTo) continue;
            commands.push({
              type: "attachWeapon",
              playerId: seat,
              weaponId,
              targetId: host.instanceId,
              costOption: price.option,
              spendTemper: price.spendTemper,
              spendTemperCount: price.spendTemperCount,
              ...(price.spendCounters ? { spendCounters: price.spendCounters } : {}),
              ...(price.diminishForAttach ? { diminishForAttach: price.diminishForAttach } : {}),
              ...(price.sendForAttachId ? { sendForAttachId: price.sendForAttachId } : {}),
              ...(price.banishForAttachIds ? { banishForAttachIds: price.banishForAttachIds } : {}),
            });
          }
        }
        if (weapon.attachedTo)
          for (const price of attachmentPrices(state, weaponId, seat, false)) {
            if (price.payable)
              commands.push({
                type: "detachWeapon",
                playerId: seat,
                weaponId,
                costOption: price.option,
                ...(price.sendForAttachId ? { sendForAttachId: price.sendForAttachId } : {}),
                ...(price.banishForAttachIds
                  ? { banishForAttachIds: price.banishForAttachIds }
                  : {}),
              });
          }
      }
      for (const attacker of [...own("clash"), ...own("contender")].filter((card) => card.ready))
        for (const target of cards.filter(
          (card) => card.controller !== seat && ["clash", "contender"].includes(card.zone),
        ))
          commands.push({
            type: "initiateClash",
            playerId: seat,
            attackerId: attacker.instanceId,
            targetId: target.instanceId,
          });
      commands.push({ type: "activatePortal", playerId: seat });
    }
    if (!state.responseWindow && state.clash?.step === "obstruct") {
      const ids = [
        ...own("clash"),
        ...own("contender").filter((card) =>
          abilitiesOf(state.definitions[card.definitionId]).some(
            (a) => a.kind === "static" && a.canObstructAsContender,
          ),
        ),
      ]
        .filter((card) => card.ready)
        .map((card) => card.instanceId);
      for (let n = 1; n <= Math.min(ids.length, 4); n++)
        for (const obstructorIds of combinations(ids, n, 20))
          commands.push({ type: "declareObstructors", playerId: seat, obstructorIds });
      if (ids.length > 4)
        commands.push({ type: "declareObstructors", playerId: seat, obstructorIds: ids });
    }
  }
  const seen = new Set<string>();
  return commands.filter((command) => {
    const key = JSON.stringify(command);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Alternative explicit payments based on the resources the native command actually spent. */
export function alphaClashPaymentVariants(
  from: MatchState,
  command: AcCommand,
  after: MatchState,
): AcCommand[] {
  if ((command.type !== "playCard" && command.type !== "respond") || command.resourcePayment)
    return [];
  const available = Object.values(from.cards).filter(
    (card) => card.controller === command.playerId && card.zone === "resource" && card.ready,
  );
  const spent = available.filter((card) => after.cards[card.instanceId]?.ready === false).length;
  // Spending the whole pool can still leave a meaningful generated-color choice.
  if (
    !spent ||
    (spent === available.length &&
      available.every((card) => resourceColors(from, card).length <= 1))
  )
    return [];
  const out: AcCommand[] = [];
  for (const ids of combinations(
    available.map((card) => card.instanceId),
    spent,
    8,
  )) {
    let payments: import("../types.ts").AcResourcePayment[][] = [[]];
    for (const id of ids) {
      const colors = resourceColors(from, from.cards[id]);
      const options: readonly import("../types.ts").AcResourcePayment["color"][] = colors.length
        ? colors
        : ["colorless"];
      payments = payments
        .flatMap((prior) => options.map((color) => [...prior, { cardId: id, color }]))
        .slice(0, 8);
    }
    for (const resourcePayment of payments) out.push({ ...command, resourcePayment });
  }
  return out.slice(0, 16);
}
