import type { Action, GameState, PlayerId } from "../../../packages/engine/src/index.ts";

/**
 * Canonical action encoding.
 *
 * OpenSpiel needs a fixed integer action space while Riftbound moves are rich
 * structured commands. Each legal move is serialized to a stable canonical
 * string (public identities only, payment minutiae stripped) and hashed into a
 * slot of the action space with deterministic linear probing to resolve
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

export function assignSlots(canonicals: readonly string[], spaceSize: number): SlotAssignment {
  const claims = new Map<number, string>();
  const slots: number[] = [];
  const byCanonical = new Map<string, number>();
  for (const canonical of canonicals) {
    const existing = byCanonical.get(canonical);
    if (existing !== undefined) {
      slots.push(existing);
      continue;
    }
    let slot = canonicalSlot(canonical, spaceSize);
    while (true) {
      const claimed = claims.get(slot);
      if (claimed === undefined) break;
      if (claimed === canonical) break;
      slot = (slot + 1) % spaceSize;
    }
    claims.set(slot, canonical);
    byCanonical.set(canonical, slot);
    slots.push(slot);
  }
  return { slots, byCanonical };
}

const locationText = (value: unknown): string => String(value);

/** Public identity of a card instance: printed card plus its public place.
 * Two instances of the same printed card in the same place are strategically
 * interchangeable, so they intentionally share one canonical encoding. */
export function cardIdent(state: GameState, id: string): string {
  const card = state.cards[id];
  if (!card) return `?${id}`;
  const place = card.location ?? card.zone;
  return `${card.cardId}@${place}`;
}

const idents = (state: GameState, ids: readonly string[]): string =>
  ids.map((id) => cardIdent(state, id)).join("+");

const identsSorted = (state: GameState, ids: readonly string[]): string =>
  ids
    .map((id) => cardIdent(state, id))
    .sort()
    .join("+");

const groups = (state: GameState, targetGroups: readonly string[][] | undefined): string =>
  (targetGroups ?? []).map((group) => idents(state, group)).join(">");

const list = (values: readonly (string | number)[] | undefined): string => (values ?? []).join(",");

const kv = (fields: [string, string | number | boolean | undefined][]): string => {
  const parts: string[] = [];
  for (const [key, value] of fields) {
    if (value === undefined || value === false || value === "") continue;
    parts.push(`${key}=${value}`);
  }
  return parts.join(";");
};

/**
 * Canonical string for one action. Payment bookkeeping (which rune instance
 * funded what, explicit cost orderings, payment pool splits) is intentionally
 * excluded: the reducer resolves those details, and they must not fragment the
 * action space. Payment *amounts* that a player deliberately chooses
 * (additionalPower, discountPower, payEnergy/payPower) are kept.
 */
export function canonicalAction(state: GameState, action: Action): string {
  const state_ = state;
  switch (action.type) {
    case "play":
      return `play;${kv([
        ["card", cardIdent(state_, action.card)],
        ["loc", action.location],
        ["tgt", groups(state_, action.targets)],
        ["dst", list(action.destinations)],
        ["modes", list(action.modes)],
        ["repeat", list(action.repeat)],
        ["acc", action.accelerate],
        ["add", action.payAdditional],
        ["addp", action.additionalPower],
        ["disc", action.discountPower],
        ["alt", action.alternateCost],
        ["trash", action.trashOption],
        ["tag", action.chosenTag],
        ["roost", locationText(action.dragonRoost)],
        ["show", (action.showOff ?? []).map((show) => identsSorted(state_, show)).join(">")],
      ])}`;
    case "activate":
      return `activate;${kv([
        ["card", cardIdent(state_, action.card)],
        ["ability", String(action.ability)],
        ["tgt", groups(state_, action.targets)],
        ["dst", list(action.destinations)],
        ["modes", list(action.modes)],
        ["repeat", list(action.repeat)],
        ["disc", action.discountPower],
      ])}`;
    case "move":
      return `move;${kv([
        ["cards", identsSorted(state_, action.cards)],
        ["to", action.destination],
      ])}`;
    case "hide":
      return `hide;${kv([
        ["card", cardIdent(state_, action.card)],
        ["loc", action.location],
        ["pay", action.payment],
      ])}`;
    case "rune":
      return `rune;${kv([
        ["card", cardIdent(state_, action.card)],
        ["mode", action.mode],
      ])}`;
    case "mulligan":
      return `mulligan;${kv([["cards", identsSorted(state_, action.cards)]])}`;
    case "chooseTargets":
      return `chooseTargets;${kv([
        ["tgt", groups(state_, action.targets)],
        ["pay", action.payCost],
        ["modes", list(action.modes)],
        ["repeat", list(action.repeat)],
        ["dst", list(action.destinations)],
      ])}`;
    case "chooseCards":
      return `chooseCards;${kv([
        ["cards", identsSorted(state_, action.cards)],
        ["order", action.order ? identsSorted(state_, action.order) : undefined],
      ])}`;
    case "chooseOption":
      return `chooseOption;${kv([["option", action.option]])}`;
    case "chooseLocation":
      return `chooseLocation;${kv([["loc", action.location]])}`;
    case "chooseTargetSubset":
      return `chooseTargetSubset;${kv([
        ["tgt", (action.targets ?? []).map((group) => identsSorted(state_, group)).join(">")],
      ])}`;
    case "orderTriggers":
      return `orderTriggers;${kv([["ids", list(action.ids)]])}`;
    case "assignDamage":
      return `assignDamage;${kv([["order", idents(state_, action.order)]])}`;
    case "assignSplitDamage":
      return `assignSplitDamage;${kv([
        [
          "alloc",
          Object.entries(action.allocations)
            .map(([id, amount]) => `${cardIdent(state_, id)}:${amount}`)
            .sort()
            .join(","),
        ],
      ])}`;
    case "chooseHarmReplacement":
      return `chooseHarmReplacement;${kv([["id", action.replacement]])}`;
    case "chooseDamageReplacement":
      return `chooseDamageReplacement;${kv([["id", action.replacement]])}`;
    case "chooseDeathReplacement":
      return `chooseDeathReplacement;${kv([
        ["unit", cardIdent(state_, action.unit)],
        ["id", action.replacement],
      ])}`;
    case "inspectReplacement":
      return `inspectReplacement;${kv([
        ["card", cardIdent(state_, action.card)],
        ["do", action.decision],
      ])}`;
    case "payEffect":
      return `payEffect;${kv([["pay", action.pay]])}`;
    case "payEquip":
      return `payEquip;${kv([
        ["pay", action.pay],
        ["ability", action.pay ? String(action.ability) : undefined],
      ])}`;
    case "payDeathReplacement":
      return `payDeathReplacement;${kv([["pay", action.pay]])}`;
    case "payPower":
      return `payPower;${kv([["amount", action.amount]])}`;
    case "payEnergy":
      return `payEnergy;${kv([["amount", action.amount]])}`;
    case "keepChoices":
      return "keepChoices";
    case "remakeChoices":
      return `remakeChoices;${kv([
        ["tgt", (action.targets ?? []).map((group) => identsSorted(state_, group)).join(">")],
      ])}`;
    case "cancelPlay":
      return "cancelPlay";
    case "pass":
      return "pass";
    case "endTurn":
      return "endTurn";
    case "concede":
      return "concede";
    case "setPriority":
      return `setPriority;${kv([
        ["mode", action.mode],
        ["hold", action.holdNext],
      ])}`;
    case "manualCorrection":
      return `manualCorrection;${JSON.stringify(action.command)}`;
    default: {
      const exhaustive: never = action;
      throw new Error(`Unhandled action type: ${JSON.stringify(exhaustive)}`);
    }
  }
}

export const actorOf = (state: GameState): PlayerId => state.prompt?.player ?? state.priority;
