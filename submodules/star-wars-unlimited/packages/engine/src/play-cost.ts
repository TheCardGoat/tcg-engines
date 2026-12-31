import { resolveTarget } from "./targets.ts";
import type { SwuAspect, SwuCardDefinition, SwuPlayModifier } from "@tcg/star-wars-unlimited-types";
import {
  activeAspects,
  baseFor,
  constantConditionMet,
  deployed,
  effectiveTraits,
  grantedSmuggleCost,
  getDefinition,
  isUnitInPlay,
  visibleAbility,
} from "./state.ts";
import type { MatchState, PlayPayment, RuntimeCard } from "./types.ts";

interface PlayOptions {
  readonly pilot?: boolean;
  readonly smuggle?: boolean;
  readonly free?: boolean;
  readonly discount?: number;
  readonly ignoreAspect?: SwuAspect;
}
function alternateCost(def: SwuCardDefinition, keyword: "smuggle" | "piloting") {
  const text = keyword === "smuggle" ? def.text : def.pilotText;
  const match = text?.match(
    new RegExp(`(?:^|\\n)\\s*${keyword}\\s*\\[(\\d+)\\s+resources?([^\\]]*)\\]`, "i"),
  );
  if (!match) return;
  const aspects =
    match[2].toLowerCase().match(/vigilance|aggression|command|cunning|villainy|heroism/g) ?? [];
  const damage = match[2].match(/deal (\d+) damage to a friendly unit/i);
  return { printed: Number(match[1]), aspects, damage: Number(damage?.[1] ?? 0) };
}

// CR 1.5, 6.2: an icon pays for one matching icon, including duplicates.
// Use the actual leader in play even if deployed or attached as a pilot.
export function aspectPenalty(
  state: MatchState,
  card: RuntimeCard,
  required: readonly string[],
  ignore?: SwuAspect,
) {
  const icons = Object.values(state.cards).flatMap((source) => {
    if (source.controller !== card.controller) return [];
    const def = getDefinition(state, source.instanceId);
    if (
      (def.cardType === "base" && source.zone === "base") ||
      (def.cardType === "leader" && (source.zone === "leader" || deployed(source)))
    )
      return activeAspects(state, source);
    return [];
  });
  let amount = 0;
  for (const aspect of required) {
    if (ignore === aspect) continue;
    const i = icons.findIndex((a) => a === aspect);
    if (i < 0) amount += 2;
    else icons.splice(i, 1);
  }
  return amount;
}

export function playPrice(
  state: MatchState,
  card: RuntimeCard,
  payment: PlayPayment = {},
  options: PlayOptions = {},
) {
  const def = getDefinition(state, card.instanceId);
  const player = state.players[card.controller];
  const alternative = options.pilot
    ? "piloting"
    : (options.smuggle ?? card.zone === "resource")
      ? "smuggle"
      : undefined;
  if (payment.smuggleCost !== undefined && alternative !== "smuggle")
    return { error: "Smuggle requires a resource." };
  const printedAlternative = alternative ? alternateCost(def, alternative) : undefined;
  const alternate =
    alternative === "smuggle" &&
    (payment.smuggleCost === "granted" ||
      (!printedAlternative && payment.smuggleCost !== "printed"))
      ? grantedSmuggleCost(state, card)
      : printedAlternative;
  if (alternative && !alternate)
    return {
      error: "Missing " + (payment.smuggleCost ?? "printed") + " " + alternative + " cost.",
    };
  const printed = alternate?.printed ?? def.cost ?? 0;
  let penalties = aspectPenalty(
    state,
    card,
    alternate?.aspects ?? def.aspects ?? [],
    options.ignoreAspect,
  );
  let increase = 0,
    discount = (options.discount ?? 0) + (player.nextPlayDiscount ?? 0);
  let perDefeated = 0,
    perDamaged = 0;
  const unit = def.cardType === "unit" && !options.pilot;
  if (unit) discount += player.nextUnitDiscount ?? 0;
  const cards = Object.values(state.cards);
  for (const source of cards) {
    const same = source === card,
      friendly = source.controller === card.controller;
    const active =
      isUnitInPlay(state, source) || source.zone === "leader" || source.zone === "base";
    if (!same && !active && source.zone !== "discard") continue;
    for (const a of getDefinition(state, source.instanceId).abilities ?? []) {
      if (
        a.kind !== "constant" ||
        !visibleAbility(source, a) ||
        !a.effects?.some((e) => e.type === "playCost")
      )
        continue;
      if (a.conditions && !a.conditions.every((c) => constantConditionMet(state, source, c)))
        continue;
      for (const effect of a.effects) {
        if (effect.type !== "playCost") continue;
        const amount = effect.amount ?? 0;
        switch (effect.rule) {
          case "self":
            if (same) discount += amount;
            break;
          case "defeatResources":
            if (same) perDefeated = amount;
            break;
          case "damageUnits":
            if (same) perDamaged = amount;
            break;
          case "opponent":
            if (!friendly && active) increase += amount;
            break;
          case "baseFortify":
            if (
              friendly &&
              active &&
              def.cardType === "upgrade" &&
              card.keywords.includes("fortify")
            )
              penalties = 0;
            break;
          case "namedFromDiscard":
            if (friendly && source.zone === "discard" && def.title === effect.title) penalties = 0;
            break;
          case "unitNumber": {
            const n = (player.unitsPlayed ?? 0) + 1;
            if (friendly && active && unit && n <= 3) discount += n;
            break;
          }
          case "perTrait":
            if (same)
              discount +=
                amount *
                cards.filter(
                  (c) =>
                    c.controller === card.controller &&
                    (c.zone === "leader" || isUnitInPlay(state, c)) &&
                    effectiveTraits(state, c).some((t) => t.toLowerCase() === effect.trait),
                ).length;
            break;
        }
      }
    }
  }
  const ready = cards.filter(
    (c) => c.zone === "resource" && c.controller === card.controller && !c.exhausted,
  );
  const copy = payment.copyFromDiscard ?? [];
  if (
    copy.length &&
    (!def.abilities?.some((a) =>
      a.effects?.some((e) => e.type === "playCost" && e.rule === "borrowWhenPlayed"),
    ) ||
      copy.length > 2 ||
      new Set(copy).size !== copy.length ||
      !copy.every((id) => {
        const other = state.cards[id];
        if (!other || other.zone !== "discard" || other.owner !== card.controller) return false;
        const def = getDefinition(state, id);
        return def.cardType === "unit" && (def.cost ?? 0) <= 5;
      }))
  )
    return { error: "Choose up to two units costing 5 or less from your discard pile." };
  const resourceIds = payment.defeatResources ?? [],
    unitIds = payment.damageUnits ?? [],
    exploited = payment.exploit ?? [];
  const sacrificed = [...resourceIds, ...unitIds, ...exploited];
  if (new Set(sacrificed).size !== sacrificed.length) return { error: "A card cannot pay twice." };
  if (
    resourceIds.length &&
    (!perDefeated || resourceIds.some((id) => !ready.includes(state.cards[id])))
  )
    return { error: "Choose only your ready resources for this cost." };
  const friendly = (id: string) =>
    state.cards[id]?.controller === card.controller && isUnitInPlay(state, state.cards[id]);
  if (unitIds.length && (!perDamaged || !unitIds.every(friendly)))
    return { error: "Choose friendly units for this cost." };
  const exploit = card.keywords.includes("exploit")
    ? Number(def.text?.match(/\bExploit\s+(\d+)/i)?.[1] ?? 0)
    : 0;
  if (exploited.length > exploit || !exploited.every(friendly))
    return { error: "Invalid units for Exploit." };
  const smuggleDamage = alternate?.damage ?? 0;
  if (
    smuggleDamage
      ? !payment.smuggleDamageTarget || !friendly(payment.smuggleDamageTarget)
      : payment.smuggleDamageTarget !== undefined
  )
    return { error: "Check the damage cost for Smuggle." };
  discount += perDefeated * resourceIds.length + perDamaged * unitIds.length + 2 * exploited.length;
  const total = options.free ? 0 : Math.max(0, printed + penalties + increase - discount);
  const credits = payment.credits ?? 0;
  if (!Number.isInteger(credits) || credits < 0 || credits > Math.min(player.credits, total))
    return { error: "Invalid Credit payment." };
  const due = total - credits;
  const available = ready.filter((c) => !resourceIds.includes(c.instanceId));
  const exhaust = payment.exhaust ?? available.slice(0, due).map((c) => c.instanceId);
  if (
    payment.exhaust &&
    (new Set(exhaust).size !== due ||
      exhaust.length !== due ||
      !exhaust.every((id) => available.includes(state.cards[id])))
  )
    return { error: "Choose exactly the required ready resources." };
  return {
    printed,
    penalties,
    increase,
    discount,
    total,
    due,
    credits,
    exhaust,
    resourceIds,
    unitIds,
    exploited,
    smuggleDamage,
    canPay: available.length >= due && player.readyResources >= due + resourceIds.length,
    unit,
  };
}

export function legalHosts(state: MatchState, card: RuntimeCard) {
  const def = getDefinition(state, card.instanceId);
  const playerId = card.controller;
  if (card.keywords.includes("fortify")) {
    const base = baseFor(state, playerId);
    return base ? [base] : [];
  }
  const filter = def.abilities?.find(
    (a) => a.kind === "constant" && /^Attach to /i.test(a.text),
  )?.target;
  if (!filter) return Object.values(state.cards).filter((c) => isUnitInPlay(state, c));
  // The limit describes how many hosts to select, not which host is legal.
  return resolveTarget(filter.type === "card" ? { ...filter, limit: undefined } : filter, {
    state,
    playerId,
    sourceId: card.instanceId,
  });
}

export function canPlayByEffect(state: MatchState, card: RuntimeCard, modifier: SwuPlayModifier) {
  if (!["deck", "discard", "hand", "resource"].includes(card.zone)) return false;
  const def = getDefinition(state, card.instanceId);
  if (!["unit", "upgrade", "event"].includes(def.cardType) || def.types.includes("token"))
    return false;
  if (def.cardType === "upgrade" && !legalHosts(state, card).length) return false;
  const price = playPrice(state, card, {}, { ...modifier, smuggle: false });
  return !("error" in price) && price.canPay;
}
