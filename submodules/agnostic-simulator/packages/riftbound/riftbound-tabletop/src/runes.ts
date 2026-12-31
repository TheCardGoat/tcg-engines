import type { RiftboundClientCardDefinitionV1, RiftboundClientMatchStateV1 } from "./state.js";

export const RIFTBOUND_RUNE_DOMAINS = ["Fury", "Calm", "Mind", "Body", "Chaos", "Order"] as const;
export type RiftboundRuneDomain = (typeof RIFTBOUND_RUNE_DOMAINS)[number];
export const RIFTBOUND_POWER_TYPES = [...RIFTBOUND_RUNE_DOMAINS, "Universal"] as const;
export type RiftboundPowerType = (typeof RIFTBOUND_POWER_TYPES)[number];
export interface RiftboundRunePool {
  energy: number;
  power: Partial<Record<RiftboundPowerType, number>>;
}
export type RiftboundRuneAction =
  | { type: "channel_runes"; count: number; exhausted?: boolean }
  | { type: "use_rune"; cardId: string; resource: "energy" | "power" }
  | { type: "ready_runes" }
  | {
      type: "spend_rune_resources";
      energy: number;
      power: RiftboundRunePool["power"];
    }
  | {
      type: "add_rune_resources";
      energy: number;
      power: RiftboundRunePool["power"];
    }
  | { type: "clear_rune_pool" };

/** Basic abilities only: nonbasic runes must not silently receive invented text. */
export function basicRuneDomain(definition: RiftboundClientCardDefinitionV1 | undefined) {
  if (!definition || !["rune", "basic rune"].includes(definition.cardType.toLowerCase()))
    return undefined;
  return RIFTBOUND_RUNE_DOMAINS.find(
    (domain) =>
      definition.name === `${domain} Rune` &&
      definition.domains.some((value) => value.toLowerCase() === domain.toLowerCase()),
  );
}

function amount(value: number) {
  if (!Number.isSafeInteger(value) || value < 0)
    throw new Error("Resource amounts must be nonnegative integers");
}

/** Manual tabletop primitives, not turn/priority automation. Core 164, 417, 431.
 * Zone arrays store the top at the end; recycling inserts at index zero.
 * Called on the reducer's clone, so invalid payments are atomic.
 */
export function applyRuneAction(
  state: RiftboundClientMatchStateV1,
  player: string,
  action: RiftboundRuneAction,
): string {
  const deck = (state.zoneOrder[`${player}:runeDeck`] ??= []);
  const runes = (state.zoneOrder[`${player}:runes`] ??= []);
  const pools = (state.runePools ??= {});
  const pool = (pools[player] ??= { energy: 0, power: {} });
  switch (action.type) {
    case "channel_runes": {
      if (!Number.isSafeInteger(action.count) || action.count < 1 || action.count > 100)
        throw new Error("Channel count must be between 1 and 100");
      if (action.exhausted !== undefined && typeof action.exhausted !== "boolean")
        throw new Error("Invalid channel readiness");
      let count = 0;
      while (count < action.count && deck.length) {
        const id = deck.pop()!;
        const card = state.cards[id];
        if (!card || card.ownerId !== player || card.zone !== "runeDeck")
          throw new Error("Rune deck contains an invalid source");
        card.zone = "runes";
        card.controllerId = player;
        card.locationId = player;
        card.face = "up";
        card.rotation = action.exhausted ? 90 : 0;
        card.counters = {};
        delete card.stackId;
        delete card.mightOverride;
        delete card.buff;
        delete card.labels;
        delete card.animationOverride;
        delete card.legendChoice;
        delete card.sourceId;
        delete card.attachedTo;
        card.revealedTo = [];
        runes.push(id);
        count++;
      }
      return `channeled ${count} rune${count === 1 ? "" : "s"}${action.exhausted ? " exhausted" : ""}`;
    }
    case "use_rune": {
      const card = state.cards[action.cardId];
      if (
        !card ||
        (card.controllerId ?? card.ownerId) !== player ||
        card.zone !== "runes" ||
        card.face !== "up"
      )
        throw new Error("Choose your own face-up rune on the board");
      const domain = basicRuneDomain(state.cardDefinitions[card.cardId]);
      if (!domain) throw new Error("This rune does not have the basic rune abilities");
      if (action.resource === "energy") {
        if (card.rotation % 180 !== 0) throw new Error("An exhausted rune cannot add Energy");
        card.rotation = 90;
        pool.energy++;
        return `exhausted ${domain} Rune for 1 Energy`;
      }
      if (action.resource !== "power") throw new Error("Unknown rune resource");
      const index = runes.indexOf(card.id);
      if (index < 0) throw new Error("Rune is missing from its zone");
      runes.splice(index, 1);
      (state.zoneOrder[`${card.ownerId}:runeDeck`] ??= []).unshift(card.id);
      card.controllerId = card.ownerId;
      card.locationId = card.ownerId;
      card.zone = "runeDeck";
      card.face = "down";
      card.rotation = 0;
      card.counters = {};
      delete card.stackId;
      delete card.mightOverride;
      delete card.buff;
      delete card.labels;
      delete card.animationOverride;
      delete card.legendChoice;
      delete card.sourceId;
      delete card.attachedTo;
      card.revealedTo = [];
      for (const child of Object.values(state.cards))
        if (child.attachedTo === card.id) delete child.attachedTo;
      pool.power[domain] = (pool.power[domain] ?? 0) + 1;
      return `recycled ${domain} Rune for 1 ${domain} Power`;
    }
    case "ready_runes":
      for (const id of runes) {
        const card = state.cards[id];
        if (card && (card.controllerId ?? card.ownerId) === player && card.zone === "runes")
          card.rotation = 0;
      }
      return "readied runes";
    case "add_rune_resources":
    case "spend_rune_resources": {
      const adding = action.type === "add_rune_resources";
      amount(action.energy);
      if (!adding && action.energy > pool.energy) throw new Error("Not enough Energy");
      if (!action.power || typeof action.power !== "object" || Array.isArray(action.power))
        throw new Error("Invalid Power payment");
      for (const key of Object.keys(action.power))
        if (!RIFTBOUND_POWER_TYPES.some((domain) => domain === key))
          throw new Error("Unknown Power domain");
      for (const domain of RIFTBOUND_POWER_TYPES) {
        const count = action.power[domain] ?? 0;
        amount(count);
        if (!adding && count > (pool.power[domain] ?? 0))
          throw new Error(`Not enough ${domain} Power`);
        const next = (pool.power[domain] ?? 0) + (adding ? count : -count);
        amount(next);
        if (count) pool.power[domain] = next;
      }
      pool.energy += adding ? action.energy : -action.energy;
      amount(pool.energy);
      return adding ? "added resources from an effect" : "spent rune resources";
    }
    case "clear_rune_pool":
      pools[player] = { energy: 0, power: {} };
      return "cleared unspent rune resources";
  }
}

/** Public, conservative capacity: only the printed basic-rune abilities are counted.
 * Universal Power stays separate, never added once to every domain.
 */
export function summarizeRuneResources(state: RiftboundClientMatchStateV1, player: string) {
  const pool = state.runePools?.[player] ?? { energy: 0, power: {} };
  const runes = Object.values(state.cards).filter(
    (card) => (card.controllerId ?? card.ownerId) === player && card.zone === "runes",
  );
  const domains = RIFTBOUND_RUNE_DOMAINS.map((domain) => ({
    domain,
    count: 0,
    ready: 0,
    exhausted: 0,
    recyclable: 0,
  }));
  let readyBasic = 0;
  let other = 0;
  for (const card of runes) {
    if (card.face !== "up") {
      other++;
      continue;
    }
    const definition = state.cardDefinitions[card.cardId];
    const basic = basicRuneDomain(definition);
    const ready = card.rotation % 180 === 0;
    if (basic && ready) readyBasic++;
    if (!basic) other++;
    for (const entry of domains) {
      if (!definition?.domains.some((value) => value.toLowerCase() === entry.domain.toLowerCase()))
        continue;
      entry.count++;
      if (ready) entry.ready++;
      else entry.exhausted++;
      if (basic === entry.domain) entry.recyclable++;
    }
  }
  return {
    pool,
    domains,
    readyBasic,
    availableEnergy: readyBasic + pool.energy,
    totalRunes: runes.length,
    other,
  };
}
