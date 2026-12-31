import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
import { cheshireCatImpishGrin } from "../../P26/allies/cheshire-cat-impish-grin.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { tomeOfIgnorance } from "../../DTR/items/tome-of-ignorance.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { numinousMonk } from "./numinous-monk.ts";
import { it, expect } from "vitest";

/** @covers NBf2d3iqXp-a1 */
for (const kind of ["weapon", "item", "lost"])
  it(`grants a Spell ability to controlled regalia, ${kind}`, () => {
    const { game, p, q, object, pay } = cardScenario(numinousMonk, {
      reserve: 2,
      zones: {
        field: [numinousMonk, trainingSword, tomeOfIgnorance, giantTortoise],
        hand: [reclaim],
      },
      opponent: { field: [cheshireCatImpishGrin, trainingSword] },
    });
    const monk = p.card(numinousMonk),
      source = p.card(kind === "item" ? tomeOfIgnorance : trainingSword);
    const foe = q.zone("field")[0]!,
      protectedUnit = q.card(cheshireCatImpishGrin),
      id = "granted-17a3rk8-a1";
    const aim = (target = foe) => ({ targets: { "target-1": [target.objectId] } });
    const before = game.state;
    expect(() => p.activateAbility(source, id, aim(protectedUnit))).toThrow();
    expect(() => p.activateAbility(p.card(giantTortoise), id, aim())).toThrow();
    expect(game.state).toEqual(before);
    if (kind === "lost") {
      p.activate(reclaim, { targets: { "target-1": [monk.objectId] }, reservePayment: pay(2) });
      passEffectsStack(game);
      expect(object(monk).zone).toBe("hand");
      expect(() => p.activateAbility(source, id, aim())).toThrow();
      expect(object(source).states.has("rested")).toBe(false);
      return;
    }
    p.activateAbility(source, id, aim());
    expect(object(source).states.has("rested")).toBe(true);
    expect(object(monk).states.has("rested")).toBe(false);
    passEffectsStack(game);
    expect(object(foe).damage).toBe(1);
    expect(() => p.activateAbility(source, id, aim())).toThrow();
  });
