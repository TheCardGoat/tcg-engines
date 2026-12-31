import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { ominousShadow } from "../../EVP/tokens/ominous-shadow.ts";
import { describe, it, expect } from "vitest";
import { chasingShadows } from "./chasing-shadows.ts";
import { proveEntryAgility, expectAgilityThree } from "../../../testing/entry-agility.ts";

/** @covers CyiA6N2geQ-a1 */
describe("Chasing Shadows — entry agility", () => proveEntryAgility(chasingShadows, 2));

/** @covers CyiA6N2geQ-a2 */
for (const tristan of [true, false])
  it(`buffs friendly Ominous Shadows for this turn on gaining agility, Tristan=${tristan}`, () => {
    const { game, p, q, stat, pay } = cardScenario(chasingShadows, {
      name: tristan ? "Tristan" : "Other",
      reserve: 2,
      zones: { field: [ominousShadow, ominousShadow, giantTortoise], hand: [chasingShadows] },
      opponent: { field: [ominousShadow], "main-deck": copies(3) },
    });
    const own = p.cards(ominousShadow),
      other = q.card(ominousShadow),
      turtle = p.card(giantTortoise),
      base = stat(turtle, "power");
    p.activate(chasingShadows, { reservePayment: pay(2) });
    passEffectsStack(game);
    expect(game.state.players[p.id]!.states.agility).toBe(true);
    for (const ally of own) expect(stat(ally, "power")).toBe(tristan ? 2 : 1);
    expect(stat(other, "power")).toBe(1);
    expect(stat(turtle, "power")).toBe(base);
    expectAgilityThree(game, true);
    advanceToMain(game, q.id);
    for (const ally of own) expect(stat(ally, "power")).toBe(1);
  });
