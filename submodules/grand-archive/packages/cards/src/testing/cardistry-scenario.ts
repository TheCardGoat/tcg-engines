import { hoarfrostHold } from "../cards/RDO/phantasias/hoarfrost-hold.ts";
import { fourOfSpades } from "../cards/DTR/allies/four-of-spades.ts";
import { diamondRibbon } from "../cards/RDO/items/diamond-ribbon.ts";
import { giantTortoise } from "../cards/DOA/allies/giant-tortoise.ts";
import { lineageTestChampion } from "./champion-lineage.ts";
import { expect } from "vitest";
import type {
  GrandArchiveTestCardDefinition as Card,
  GrandArchiveTestPlayerFixture,
} from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "./card-scenario.ts";
import { fiveOfSpades } from "../cards/DTR/allies/five-of-spades.ts";
import { twoOfHearts } from "../cards/DTR/allies/two-of-hearts.ts";
import { woodlandSquirrels } from "../cards/DOA/allies/woodland-squirrels.ts";
import { passEffectsStack } from "./decisions.ts";

/** The source and both copies of Five of Spades represent two distinct Suited costs. */
export function cardistryScenario(
  card: Card,
  abilityId: string,
  base: number,
  options: {
    zones?: GrandArchiveTestPlayerFixture["zones"];
    definitions?: readonly Card[];
  } = {},
) {
  const handles = cardScenario(card, {
    reserve: base * 2 + 2,
    definitions: options.definitions,
    zones: {
      "main-deck": copies(6),
      ...options.zones,
      field: [card, fiveOfSpades, fiveOfSpades, woodlandSquirrels],
    },
    opponentChampion: lineageTestChampion("Rival", 0),
    opponent: { field: [twoOfHearts, fiveOfSpades, woodlandSquirrels], "main-deck": copies(6) },
  });
  const { p, game, pay } = handles;
  const source = p.card(card, { zone: "field" }),
    price = base - 2;
  const use = (n = price) => p.activateAbility(source, abilityId, { reservePayment: pay(n) });
  function activate() {
    const before = game.state,
      paid = p.zone("memory").length;
    if (price > 0) expect(() => use(price - 1)).toThrow();
    expect(() => use(price + 1)).toThrow();
    expect(game.state).toEqual(before);
    use();
    expect(p.zone("memory")).toHaveLength(paid + price);
    expect(game.state.stack.at(-1)?.sourceId).toBe(source.objectId);
    passEffectsStack(game);
  }
  function used() {
    expect(game.state.decision).toBeNull();
    const before = game.state;
    expect(() => use()).toThrow();
    expect(game.state).toEqual(before);
  }
  return { ...handles, source, activate, used };
}

/** Friendly totals include the one-cost Ace itself and non-ally Suited objects. */
export const suitedTotals = [
  { total: 5, count: 0, field: [fourOfSpades] },
  { total: 6, count: 1, field: [fiveOfSpades] },
  { total: 7, count: 0, field: [fourOfSpades, hoarfrostHold, diamondRibbon] },
  { total: 9, count: 0, field: [fourOfSpades, fourOfSpades] },
  { total: 10, count: 2, field: [fiveOfSpades, fourOfSpades] },
  { total: 11, count: 0, field: [fiveOfSpades, fiveOfSpades] },
  { total: 20, count: 0, field: [...copies(3, fiveOfSpades), fourOfSpades] },
  {
    total: 21,
    count: 4,
    field: [...copies(2, fiveOfSpades), fourOfSpades, fourOfSpades, hoarfrostHold, diamondRibbon],
  },
  {
    total: 22,
    count: 0,
    field: [...copies(3, fiveOfSpades), fourOfSpades, hoarfrostHold, diamondRibbon],
  },
];

export function playSuitedAce(
  card: Card,
  field: readonly Card[],
  definitions: readonly Card[] = [],
) {
  const scenario = cardScenario(card, {
    reserve: 2,
    definitions,
    zones: { field: [...field, giantTortoise], hand: [card] },
    opponent: { field: [fiveOfSpades] },
  });
  const { game, p, activateFor } = scenario;
  const source = p.card(card);
  activateFor(card, 1);
  passEffectsStack(game);
  expect(scenario.object(source).zone).toBe("field");
  return { ...scenario, source };
}
