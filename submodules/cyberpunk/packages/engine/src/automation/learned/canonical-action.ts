import type { CardInstanceId, PlayerId } from "../../types/branded.ts";
import type { MatchState } from "../../types/match-state.ts";
import { defOf } from "../../state/lookups.ts";
import type { ActionEncodingVersion } from "./action-space.ts";

/**
 * Canonical action encoding.
 *
 * OpenSpiel needs a fixed integer action space while Cyberpunk moves are rich
 * structured commands. Each legal command is serialized to a stable canonical
 * string (definition identity + zone, instance bookkeeping stripped) and hashed
 * into a slot of the action space with deterministic linear probing to resolve
 * collisions inside one state's legal set. The same semantic move therefore
 * keeps the same slot across states, decks, and games, which is what makes
 * function approximation over the action space learnable.
 */

export function fnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Stable slot for one canonical string, probing past slots already claimed. */
export function canonicalSlot(canonical: string, spaceSize: number): number {
  return fnv1a(canonical) % spaceSize;
}

export interface SlotAssignment {
  slots: number[];
  /** canonical -> slot for one state's deduplicated legal set. */
  byCanonical: Map<string, number>;
}

export function assignSlots(
  canonicals: readonly string[],
  spaceSize: number,
  fixedSlots: ReadonlyMap<string, number> = new Map(),
): SlotAssignment {
  // A versioned encoder can reserve unchanged legacy rows before assigning
  // new keys. Otherwise a new gig hash could displace an unrelated card row.
  const claims = new Map<number, string>();
  for (const [canonical, slot] of fixedSlots) {
    if (!Number.isInteger(slot) || slot < 0 || slot >= spaceSize || claims.has(slot)) {
      throw new Error("Fixed action slots must be distinct and inside the action space");
    }
    claims.set(slot, canonical);
  }
  const slots: number[] = [];
  const byCanonical = new Map<string, number>();
  for (const canonical of canonicals) {
    const existing = byCanonical.get(canonical);
    if (existing !== undefined) {
      slots.push(existing);
      continue;
    }
    let slot = fixedSlots.get(canonical) ?? canonicalSlot(canonical, spaceSize);
    // Linear probing is bounded by the space itself: a full space of foreign
    // claims must fail loudly (a decoded policy whose numActions is smaller
    // than the state's distinct legal actions), never probe forever.
    let probe = 0;
    for (; probe < spaceSize; probe++) {
      const claimed = claims.get(slot);
      if (claimed === undefined || claimed === canonical) break;
      slot = (slot + 1) % spaceSize;
    }
    if (probe === spaceSize) {
      throw new Error(
        `Action space of ${spaceSize} cannot hold the legal action set (slot exhaustion)`,
      );
    }
    claims.set(slot, canonical);
    byCanonical.set(canonical, slot);
    slots.push(slot);
  }
  return { slots, byCanonical };
}

/** Public identity of a card instance: printed card plus its zone.
 * Two instances of the same printed card in the same zone are strategically
 * interchangeable, so they intentionally share one canonical encoding. */
export function cardIdent(state: MatchState, id: string): string {
  const card = state.G.cardIndex[id as CardInstanceId];
  if (!card) return `?${id}`;
  return `${defOf(card).slug}@${card.zone}`;
}

/** Public die properties, relative to the acting seat. Seed-generated IDs are
 * bookkeeping and cannot identify a reusable policy output. Equal dice may
 * share a decision; different owners, locations, types, or values may not. */
export function gigIdent(state: MatchState, id: string, actor: PlayerId): string {
  const die = state.G.gigDice[id];
  if (!die) throw new Error(`Unknown gig die: ${id}`);
  const owner = die.ownerId === actor ? "self" : "opponent";
  return `gig:${owner}@${die.location}:${die.dieType}:${die.faceValue}`;
}

const identsSorted = (state: MatchState, ids: readonly string[]): string =>
  ids
    .map((id) => cardIdent(state, id))
    .sort()
    .join("+");

const kv = (fields: [string, string | number | boolean | undefined][]): string => {
  const parts: string[] = [];
  for (const [key, value] of fields) {
    if (value === undefined || value === false || value === "") continue;
    parts.push(`${key}=${value}`);
  }
  return parts.join(";");
};

type MoveArgs = Record<string, unknown> | undefined;

const argCard = (args: MoveArgs, keys: string[]): string | undefined => {
  for (const key of keys) {
    const value = args?.[key];
    if (typeof value === "string") return value;
  }
  return undefined;
};

const argStrings = (args: MoveArgs, key: string): string[] => {
  const value = args?.[key];
  return Array.isArray(value)
    ? (value.filter((v): v is string => typeof v === "string") ?? [])
    : [];
};

const argBool = (args: MoveArgs, key: string): boolean | undefined => {
  const value = args?.[key];
  return typeof value === "boolean" ? value : undefined;
};

const argNumber = (args: MoveArgs, key: string): number | undefined => {
  const value = args?.[key];
  return typeof value === "number" ? value : undefined;
};

const argString = (args: MoveArgs, key: string): string | undefined => {
  const value = args?.[key];
  return typeof value === "string" ? value : undefined;
};

const scryDestText = (state: MatchState, args: MoveArgs): string | undefined => {
  const destinations = args?.destinations;
  if (!Array.isArray(destinations)) return undefined;
  return destinations
    .map((entry) => {
      const record = entry as Record<string, unknown>;
      const zone = String(record.zone);
      const cards = Array.isArray(record.cardIds)
        ? identsSorted(state, record.cardIds as string[])
        : "";
      return `${zone}:${cards || "-"}`;
    })
    .join("|");
};

/**
 * Canonical string for one concrete command. Bookkeeping that the engine
 * resolves itself (eddie payment splits, trigger ordering internals) is
 * intentionally excluded; deliberately chosen values (adjust-gig amounts,
 * scry partitions, chosen targets) are kept.
 */
export function canonicalAction(
  state: MatchState,
  move: string,
  args: MoveArgs,
  actionEncodingVersion: ActionEncodingVersion = 1,
  actor?: PlayerId,
): string {
  const dieIdent = (id: string): string => {
    if (actionEncodingVersion === 1) return id;
    if (!actor) throw new Error("Semantic gig actions require the acting player");
    return gigIdent(state, id, actor);
  };
  const targetIdent = (id: string): string =>
    actionEncodingVersion === 2 && state.G.gigDice[id] ? dieIdent(id) : cardIdent(state, id);

  switch (move) {
    case "playCard": {
      const attach = argCard(args, ["attachToId"]);
      return `playCard;${kv([
        [
          "card",
          argCard(args, ["cardId"]) ? cardIdent(state, argCard(args, ["cardId"])!) : undefined,
        ],
        ["attach", attach ? cardIdent(state, attach) : undefined],
      ])}`;
    }
    case "activateAbility":
      return `activateAbility;${kv([
        [
          "card",
          argCard(args, ["cardId"]) ? cardIdent(state, argCard(args, ["cardId"])!) : undefined,
        ],
        ["ability", argNumber(args, "abilityIndex")],
      ])}`;
    case "attackUnit":
      return `attackUnit;${kv([
        [
          "from",
          argCard(args, ["attackerId"])
            ? cardIdent(state, argCard(args, ["attackerId"])!)
            : undefined,
        ],
        [
          "to",
          argCard(args, ["defenderId"])
            ? cardIdent(state, argCard(args, ["defenderId"])!)
            : undefined,
        ],
      ])}`;
    case "resolveScry":
      return `resolveScry;${kv([["dest", scryDestText(state, args)]])}`;
    case "resolveAdjustGig":
      return `resolveAdjustGig;${kv([
        ["kind", argString(args, "kind")],
        ["die", argString(args, "dieId") ? dieIdent(argString(args, "dieId")!) : undefined],
        ["value", argNumber(args, "value")],
      ])}`;
    case "resolveDiscardFromHand":
      return `resolveDiscardFromHand;${kv([
        ["cards", identsSorted(state, argStrings(args, "cardIds"))],
        ["pass", argBool(args, "pass")],
      ])}`;
    case "resolveEffectTarget":
      return `resolveEffectTarget;${kv([
        ["tgt", argStrings(args, "targetIds").map(targetIdent).sort().join("+")],
        ["pass", argBool(args, "pass")],
      ])}`;
    case "resolveStealGigs":
      return `resolveStealGigs;${kv([["dies", argStrings(args, "dieIds").map(dieIdent).sort().join(",")]])}`;
    case "resolveTrigger":
      return `resolveTrigger;${kv([
        ["id", argString(args, "triggerId")],
        ["pass", argBool(args, "pass")],
      ])}`;
    case "resolvePreventGigSteal":
      return `resolvePreventGigSteal;${kv([
        ["pass", argBool(args, "pass")],
        ["prev", argStrings(args, "preventions").sort().join(",")],
      ])}`;
    case "resolveChooseEffect":
      return `resolveChooseEffect;${kv([["opt", argString(args, "optionId")]])}`;
    case "resolveCardTypeChoice":
      return `resolveCardTypeChoice;${kv([["type", argString(args, "cardType")]])}`;
    case "resolveRedirectDefeat":
      return `resolveRedirectDefeat;${kv([["pass", argBool(args, "pass")]])}`;
    case "resolveFirstPlayer":
      return `resolveFirstPlayer;${kv([["goFirst", argBool(args, "goFirst")]])}`;
    case "gainGig":
      return `gainGig;${kv([["die", argString(args, "dieId") ? dieIdent(argString(args, "dieId")!) : undefined]])}`;
    case "resolveRevealDestination":
      return `resolveRevealDestination;${kv([["dest", argString(args, "destination")]])}`;
    case "resolveAttack":
      return `resolveAttack;${kv([["pass", argBool(args, "pass")]])}`;
    case "resolveCardToMove":
      return `resolveCardToMove;${kv([
        [
          "card",
          argCard(args, ["cardId"]) ? cardIdent(state, argCard(args, ["cardId"])!) : undefined,
        ],
        ["pass", argBool(args, "pass")],
      ])}`;
    case "mulligan":
    case "keepHand":
    case "passPhase":
    case "concede":
      return `${move}`;
    default: {
      // Card-picking single-target moves and anything added later: card
      // identity where the conventional arg names put it, stable kv for the
      // pass flag, raw JSON tail for unknown args (moves are a closed
      // registry, so this path is a guard, not a design path).
      const card = argCard(args, ["cardId", "legendId", "attackerId", "blockerId"]);
      const known: [string, string | number | boolean | undefined][] = [
        ["card", card ? cardIdent(state, card) : undefined],
        ["pass", argBool(args, "pass")],
      ];
      const knownKeys = new Set(["cardId", "legendId", "attackerId", "blockerId", "pass"]);
      const tail = Object.entries(args ?? {})
        .filter(([key]) => !knownKeys.has(key))
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, value]) => `${key}=${JSON.stringify(value)}`)
        .join(",");
      return `${move};${kv(known)}${tail ? `;${tail}` : ""}`;
    }
  }
}

/** Human-readable one-liner for logs and action_to_string. */
export function describeAction(
  state: MatchState,
  move: string,
  args: MoveArgs,
  actor: PlayerId | string,
): string {
  const card = (key: string): string => {
    const id = argCard(args, [key]);
    return id ? cardIdent(state, id) : "?";
  };
  switch (move) {
    case "playCard": {
      const attach = argCard(args, ["attachToId"]);
      return `play ${card("cardId")}${attach ? ` on ${cardIdent(state, attach)}` : ""} (${actor})`;
    }
    case "activateAbility":
      return `activate ${card("cardId")} ability ${argNumber(args, "abilityIndex") ?? 0} (${actor})`;
    case "attackUnit":
      return `attack ${card("defenderId")} with ${card("attackerId")} (${actor})`;
    case "attackRival":
      return `direct attack with ${card("attackerId")} (${actor})`;
    case "useBlocker":
      return `block with ${card("blockerId")} (${actor})`;
    case "sellCard":
      return `sell ${card("cardId")} (${actor})`;
    case "callLegend":
      return `call legend ${card("legendId")} (${actor})`;
    case "goSolo":
      return `go solo ${card("cardId")} (${actor})`;
    case "mulligan":
      return `mulligan (${actor})`;
    case "keepHand":
      return `keep hand (${actor})`;
    case "passPhase":
      return `pass (${actor})`;
    case "concede":
      return `concede (${actor})`;
    case "resolveAdjustGig":
      return argString(args, "kind") === "noAdjustment"
        ? `keep gig value as is (${actor})`
        : `adjust gig ${argString(args, "dieId") ?? "?"} to ${argNumber(args, "value") ?? "?"} (${actor})`;
    case "resolveScry":
      return `scry ${scryDestText(state, args) ?? ""} (${actor})`;
    case "resolveEffectTarget":
      return `choose target ${identsSorted(state, argStrings(args, "targetIds")) || "pass"} (${actor})`;
    case "resolveDiscardFromHand":
      return `discard ${identsSorted(state, argStrings(args, "cardIds")) || "pass"} (${actor})`;
    case "resolveFirstPlayer":
      return `${argBool(args, "goFirst") ? "take" : "give"} first player (${actor})`;
    case "gainGig":
      return `gain gig die ${argString(args, "dieId") ?? "?"} (${actor})`;
    case "resolveStealGigs":
      return `steal gigs ${argStrings(args, "dieIds").join(",")} (${actor})`;
    case "resolveTrigger":
      return `resolve trigger ${argString(args, "triggerId") ?? "pass"} (${actor})`;
    case "resolveAttack":
      return `resolve attack (${actor})`;
    default:
      return `${move} ${JSON.stringify(args ?? {})} (${actor})`;
  }
}
