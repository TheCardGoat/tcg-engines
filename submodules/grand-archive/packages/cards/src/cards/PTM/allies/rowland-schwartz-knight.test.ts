import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { stalwartShieldmate } from "../../FTC/allies/stalwart-shieldmate.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { babyGraySlime } from "../../PRD/allies/baby-gray-slime.ts";
import { describe, it, expect } from "vitest";
import { rowlandSchwartzKnight } from "./rowland-schwartz-knight.ts";
import { proveCommandedWill } from "../../../testing/commanded-will.ts";

/** @covers bGmutHfgMl-a1 */
describe("rowlandSchwartzKnight — Commanded Will", () => {
  proveCommandedWill(rowlandSchwartzKnight, 1);
});

/** @covers bGmutHfgMl-a2 */
for (const kind of ["intercept", "taunt", "plain", "no bonus"])
  it(`wakes once per turn after a qualifying kill, ${kind}`, () => {
    const target =
      kind === "intercept"
        ? babyGraySlime
        : kind === "plain"
          ? woodlandSquirrels
          : stalwartShieldmate;
    const { p, q, game, object } = cardScenario(rowlandSchwartzKnight, {
      name: kind === "no bonus" ? "Other" : "Alice",
      zones: { field: [rowlandSchwartzKnight] },
      opponent: { field: kind === "taunt" ? copies(2, target) : [target] },
    });
    const ally = p.card(rowlandSchwartzKnight),
      victim = q.cards(target)[0]!;
    p.declareAttack(ally, victim);
    game.resolveCombatWithoutRetaliation();
    expect(object(victim).zone).toBe("graveyard");
    expect(object(ally).states.has("rested")).toBe(kind === "plain" || kind === "no bonus");
    if (kind === "taunt") {
      p.declareAttack(ally, q.card(stalwartShieldmate, { zone: "field" }));
      game.resolveCombatWithoutRetaliation();
      expect(q.cards(target, { zone: "graveyard" })).toHaveLength(2);
      expect(object(ally).states.has("rested")).toBe(true);
    }
  });
