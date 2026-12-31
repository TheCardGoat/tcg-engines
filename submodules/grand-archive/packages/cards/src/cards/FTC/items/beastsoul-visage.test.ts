import { deriveGrandArchiveCharacteristics } from "@tcg/grand-archive-engine/runtime";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { potionOfHealing } from "../../ALC/items/potion-of-healing.ts";
import { proveIntrinsicLink } from "../../../testing/intrinsic-link.ts";
import { beastsoulVisage } from "./beastsoul-visage.ts";

/** @covers 8asbierp5k-a1 */
describe("Beastsoul Visage — Link", () => {
  proveIntrinsicLink({
    card: beastsoulVisage,
    host: woodlandSquirrels,
    invalidHost: potionOfHealing,
  });
});

/** @covers 8asbierp5k-a2 */
for (const level of [2, 3])
  it(`adds Beast while keeping Animal, grants Pride 3 and two power, level=${level}`, () => {
    const { game, p, q, object, stat } = cardScenario(beastsoulVisage, {
      level,
      phase: "materialize",
      zones: {
        "material-deck": [beastsoulVisage],
        field: [giantTortoise, blitzMage],
        "main-deck": copies(3),
      },
    });
    const host = p.card(giantTortoise),
      other = p.card(blitzMage),
      foe = q.zone("field")[0]!;
    p.materialize(beastsoulVisage, { targets: { "intrinsic-link-target": [host.objectId] } });
    passEffectsStack(game);
    advanceToMain(game, p.id);
    const types = (c: typeof host) =>
      deriveGrandArchiveCharacteristics(object(c), {
        program: game.program,
        state: game.state,
        controllerId: p.id,
        bindings: {},
      }).subtypes;
    expect(types(host)).toEqual(expect.arrayContaining(["ANIMAL", "BEAST"]));
    expect(types(other)).not.toContain("BEAST");
    expect(stat(host, "power")).toBe(3);
    expect(stat(other, "power")).toBe(3);
    if (level < 3) expect(() => p.declareAttack(host, foe)).toThrow();
    else {
      p.declareAttack(host, foe);
      game.resolveCombatWithoutRetaliation();
      expect(object(foe).damage).toBe(3);
    }
  });
