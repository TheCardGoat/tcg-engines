import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { shuffle } from "./random.ts";

export interface MainZones {
  hand: string[];
  deck: string[];
  trash: string[];
}
export interface RuneZones {
  exhausted?: string[];
  deck: string[];
  ready: string[];
}
export function spendReadyRuneEnergy(
  runes: RuneZones,
  slots: readonly number[],
  cost: number,
): RuneZones {
  if (
    slots.length !== cost ||
    new Set(slots).size !== slots.length ||
    slots.some((i) => !Number.isInteger(i) || !runes.ready[i])
  )
    throw new Error("Choose ready runes to pay the Energy cost");
  return {
    ...runes,
    ready: runes.ready.filter((_, i) => !slots.includes(i)),
    exhausted: [...(runes.exhausted ?? []), ...slots.map((i) => runes.ready[i])],
  };
}

export type RuneSlot = { zone: "ready" | "exhausted"; slot: number };
export function recycleRunePower(
  runes: RuneZones,
  payment: readonly RuneSlot[],
  cost: number,
): RuneZones {
  const spent = payment.map(({ zone, slot }) => runes[zone]?.[slot]);
  if (
    payment.length !== cost ||
    new Set(payment.map((p) => p.zone + p.slot)).size !== payment.length ||
    payment.some(
      (p) => (p.zone !== "ready" && p.zone !== "exhausted") || !Number.isInteger(p.slot),
    ) ||
    spent.some((r) => !r)
  )
    throw new Error("Recycle the required separate runes");
  const keep = (zone: "ready" | "exhausted") =>
    (runes[zone] ?? []).filter((_, i) => !payment.some((p) => p.zone === zone && p.slot === i));
  return {
    ready: keep("ready"),
    exhausted: keep("exhausted"),
    deck: [...runes.deck, ...payment.map((p) => runes[p.zone]![p.slot])],
  };
}

/** Unit Power paid with runes after Energy payment, including newly exhausted runes. */
export function payMultiplayerUnitPower(
  runes: RuneZones,
  payment: readonly RuneSlot[],
  cardId: string,
): RuneZones {
  const cost = getGameplayCard(cardId).cost;
  const remaining = recycleRunePower(runes, payment, cost.power);
  for (const { zone, slot } of payment)
    if (
      !getGameplayCard(runes[zone]![slot]).domains.some((domain) => cost.domains.includes(domain))
    )
      throw new Error("Recycle a rune matching the unit's Power cost");
  return remaining;
}

export function dealOpeningHand(rng: { rng: number }, registered: readonly string[]): MainZones {
  const deck = shuffle(rng, registered);
  return { deck, hand: deck.splice(0, 4), trash: [] };
}
export function openingRuneDeck(rng: { rng: number }, registered: readonly string[]): RuneZones {
  return { deck: shuffle(rng, registered), ready: [] };
}

/** Core 117. Set selected copies aside until their replacements have been drawn. */
export function exchangeOpeningCards(
  rng: { rng: number },
  zones: MainZones,
  slots: readonly number[],
): MainZones {
  if (
    slots.length > 2 ||
    new Set(slots).size !== slots.length ||
    Array.from(slots).some(
      (slot) => !Number.isInteger(slot) || slot < 0 || slot >= zones.hand.length,
    )
  )
    throw new Error("Choose up to two distinct opening hand slots");
  const returned = zones.hand.filter((_, index) => slots.includes(index));
  const hand = [
    ...zones.hand.filter((_, index) => !slots.includes(index)),
    ...zones.deck.slice(0, slots.length),
  ];
  const deck = [...zones.deck.slice(slots.length), ...shuffle(rng, returned)];
  return { ...zones, deck, hand };
}

/** 489.7, 490.7 and 491.7 apply the same first-turn adjustments. */
export function multiplayerTurnResources(
  zones: RuneZones,
  firstTurn: boolean,
  firstSeat: boolean,
  lastSeat: boolean,
) {
  const amount = firstTurn && lastSeat ? 3 : 2;
  return {
    draw: !(firstTurn && firstSeat),
    runes: {
      deck: zones.deck.slice(amount),
      ready: [...zones.ready, ...zones.deck.slice(0, amount)],
    },
  };
}

/** A draw from an empty deck must award the burnout point before retrying the transfer. */
export function attemptMultiplayerDraw(rng: { rng: number }, zones: MainZones) {
  if (!zones.deck.length)
    return { burnout: true, zones: { ...zones, deck: shuffle(rng, zones.trash), trash: [] } };
  return {
    burnout: false,
    zones: { ...zones, deck: zones.deck.slice(1), hand: [...zones.hand, zones.deck[0]] },
  };
}
