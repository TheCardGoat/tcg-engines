import { expect, it } from "vite-plus/test";
import { getCard } from "@tcg/alpha-clash-cards";
import { Spec } from "../testing/index.ts";
import { matchesCharacterName } from "../character-names.ts";
import { canPayCost, payCost } from "../resources.ts";
import { red, green, black, blue, white, spent } from "./nexus-helpers.ts";

// CR 115. Count the diamonds underneath the hexagon once. The engine
// must reject a full row that is short a specific color, without tapping it.
it.each([
  ["ac2-006", 1, [black]],
  ["ac2-007", 1, [black]],
  ["ac2-009", 2, [black]],
  ["ac2-010", 6, [black, black, black, black]],
  ["ac2-025", 1, [green]],
  ["ac2-031", 4, [green, green]],
  ["ac2-034", 2, [green]],
  ["ac2-100", 1, [red]],
  ["ac2-101", 3, [red, red]],
  ["ac2-102", 1, [red]],
  ["ac2-112", 4, [red, red]],
  ["ac2-113", 3, [red, red]],
  ["ac2-117", 1, [red]],
  ["ac2-120", 2, [red, red]],
  ["ac2-121", 6, [black, white, white]],
  ["ac2-123", 4, [red, red, red]],
  ["ac6-051", 4, [green, green, green, green]],
  ["sotv-021", 5, [white, white, white]],
] as const)("%s pays its printed total with each required color", (id, total, pips) => {
  const card = getCard("ac-" + id);
  if (!("cost" in card)) throw new Error("Missing printed cost");
  expect(card.cost.total).toBe(total);
  const pool = [...pips, ...Array.from({ length: total - pips.length }, () => blue)];
  const game = Spec.fromFixture({ playerOne: { resource: pool } });
  expect(canPayCost(game.state, "player-one", card.cost)).toBe(true);
  expect(payCost(game.state, "player-one", card.cost)).toBeNull();
  expect(spent(game)).toHaveLength(total);
  for (const pip of new Set(pips)) {
    const wrong = pool.slice();
    wrong[wrong.indexOf(pip)] = blue;
    const bad = Spec.fromFixture({ playerOne: { resource: wrong } });
    expect(canPayCost(bad.state, "player-one", card.cost)).toBe(false);
    expect(payCost(bad.state, "player-one", card.cost)).toMatch(/resources/);
    expect(spent(bad)).toHaveLength(0);
  }
});

it.each([
  ["ac4-001", "Kilimanjaro", "Earth"],
  ["ac4-008", "Death", "Bardaga"],
  ["ac4-067", "Clarity", "Earth"],
  ["ac4-146", "Apex", "Earth"],
  ["ac4-147", "Conquest", "Arghor"],
  ["ac4-149", "Haven", "Earth"],
  ["ac4-151", "Kilimanjaro", "Earth"],
  ["ac4-152", "Krung", "Bardaga"],
  ["ac4-154", "Moxie", "Earth"],
  ["ac4-155", "Shadowlight", "Earth"],
  ["vtd1-001-p-black", "Death", "Evelon"],
])("%s supports its printed character and planet restrictions", (id, character, planet) => {
  const definition = getCard("ac-" + id);
  expect(matchesCharacterName(definition, character)).toBe(true);
  expect(matchesCharacterName(definition, definition.name)).toBe(false);
  expect(definition.planet).toBe(planet);
});
it("distinguishes no planet from a named location", () => {
  expect(getCard("ac-ac4-004")).toMatchObject({ planet: "Earth", locationName: "Tanzania" });
  expect(getCard("ac-ac4-006").planet).toBeUndefined();
});
