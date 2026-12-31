import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { fabledRubyFatestone } from "../items/fabled-ruby-fatestone.ts";
import { idleFatestone } from "../items/idle-fatestone.ts";
import { describe, it, expect } from "vitest";
import { windsOfDestiny } from "./winds-of-destiny.ts";
import { proveSuppressTargets } from "../../../testing/suppress-targets.ts";

/** @covers nhk5d19n82-a2 */
describe("winds-of-destiny — suppression", () => {
  proveSuppressTargets(windsOfDestiny, "target-1", "object");
});

/** @covers nhk5d19n82-a1 */
for (const rest of [true, false])
  it(`rests two distinct controlled Fatestones in place of the printed cost, alternate=${rest}`, () => {
    const { p, q, pay, game, object } = cardScenario(windsOfDestiny, {
      reserve: 3,
      zones: { field: [idleFatestone, fabledRubyFatestone, giantTortoise], hand: [windsOfDestiny] },
      opponent: { field: [idleFatestone, blitzMage] },
    });
    const first = p.card(idleFatestone),
      second = p.card(fabledRubyFatestone),
      target = q.card(blitzMage),
      targets = { "target-1": [target.objectId] };
    const use = (stones: (typeof first)[]) =>
      p.activate(windsOfDestiny, {
        costOptionIndex: 1,
        costSelections: [stones.map((c) => c.objectId)],
        targets,
      });
    const before = game.state;
    for (const invalid of [
      [first],
      [first, first],
      [first, p.card(giantTortoise)],
      [first, q.card(idleFatestone)],
    ]) {
      expect(() => use(invalid)).toThrow();
      expect(game.state).toEqual(before);
    }
    if (rest) use([first, second]);
    else p.activate(windsOfDestiny, { reservePayment: pay(3), targets });
    expect(p.zone("memory")).toHaveLength(rest ? 0 : 3);
    for (const stone of [first, second]) expect(object(stone).states.has("rested")).toBe(rest);
    expect(object(target).zone).toBe("field");
    passEffectsStack(game);
    expect(object(target).zone).toBe("banishment");
  });
