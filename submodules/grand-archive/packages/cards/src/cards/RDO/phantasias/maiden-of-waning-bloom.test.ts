import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { flowerbud } from "../../HVN/tokens/flowerbud.ts";
import { washuru } from "../../HVN/tokens/washuru.ts";
import { nightshade } from "../../HVN/tokens/nightshade.ts";
import { floodbloom } from "../../HVN/tokens/floodbloom.ts";
import { acerbica } from "../../HVN/tokens/acerbica.ts";
import { describe, it, expect } from "vitest";
import { maidenOfWaningBloom } from "./maiden-of-waning-bloom.ts";
import { proveLineageEntrySummon } from "../../../testing/lineage-entry-summon.ts";

/** @covers xkzLY4vWMk-a1 */
describe("maidenOfWaningBloom champion entry bonus", () =>
  proveLineageEntrySummon(maidenOfWaningBloom, "Diao Chan", 2, { optionalTarget: true }));

/** @covers xkzLY4vWMk-a2 */
for (const branch of ["Acerbica", "Floodbloom", "Nightshade", "Washuru", "empty", "no bonus"])
  it(`lets the defender choose the sacrifice and the attacker choose its replacement, ${branch}`, () => {
    const blooms = [acerbica, floodbloom, nightshade, washuru];
    const { p, q, game, object } = cardScenario(maidenOfWaningBloom, {
      name: branch === "no bonus" ? "Other" : "Diao Chan",
      definitions: blooms,
      zones: { field: [maidenOfWaningBloom, flowerbud] },
      opponent: {
        field: branch === "empty" ? [giantTortoise] : [flowerbud, giantTortoise, flowerbud],
      },
    });
    const own = p.card(flowerbud),
      buds = q.cards(flowerbud);
    p.declareAttack(p.card(maidenOfWaningBloom), q.zone("field")[0]!);
    passEffectsStack(game);
    if (branch !== "empty" && branch !== "no bonus") {
      expect(game.state.decision).toMatchObject({ kind: "resolve-effect-choice", playerId: q.id });
      for (const wrong of [own, q.card(giantTortoise)])
        expect(() => answerDecision(game, "resolve-effect-choice", [wrong.objectId])).toThrow();
      answerDecision(game, "resolve-effect-choice", [buds[1]!.objectId]);
      passEffectsStack(game);
      expect(q.cards(flowerbud, { zone: "field" })).toEqual([buds[0]]);
      expect(game.state.decision).toMatchObject({ kind: "resolve-effect-choice", playerId: p.id });
      expect(() => answerDecision(game, "resolve-effect-choice", "Flowerbud")).toThrow();
      answerDecision(game, "resolve-effect-choice", branch);
      passEffectsStack(game);
      const token = q.card(blooms.find((b) => b.slug === branch.toLowerCase())!);
      expect(object(token).isToken).toBe(true);
      expect(object(token).controllerId).toBe(q.id);
    } else {
      expect(q.cards(flowerbud, { zone: "field" })).toEqual(buds);
    }
    expect(object(own).zone).toBe("field");
    game.resolveCombatWithoutRetaliation();
  });
