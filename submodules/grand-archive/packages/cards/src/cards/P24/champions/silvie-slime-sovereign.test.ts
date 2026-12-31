import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { astralSeal } from "../../P26/actions/astral-seal.ts";
import { bannerSlime } from "../../RDO/allies/banner-slime.ts";
import { deliveryDroid } from "../../PRD/allies/delivery-droid.ts";
import { describe, it, expect } from "vitest";
import { proveChampionLineage, lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { silvieSlimeSovereign } from "./silvie-slime-sovereign.ts";
import { proveSubtypeElementPermission } from "../../../testing/subtype-element-permission.ts";
import { vampiricSlime } from "../../MRC/allies/vampiric-slime.ts";
import { twilightSlime } from "../../MRC/allies/twilight-slime.ts";
import { convokingSlime } from "../../MRC/allies/convoking-slime.ts";
import { redSlime } from "../../FTC/allies/red-slime.ts";
import { blueSlime } from "../../DOA/allies/blue-slime.ts";
import { greenSlime } from "../../FTC/allies/green-slime.ts";
import { spirelleSchwartzQueen } from "../../DTR/allies/spirelle-schwartz-queen.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";

/** @covers mdwbkuhtjm-a1 */
describe("Silvie, Slime Sovereign — Lineage restriction", () => {
  proveChampionLineage({
    card: silvieSlimeSovereign,
    lineageName: "Silvie",
    level: 3,
    memoryCost: 3,
  });
});

/** @covers mdwbkuhtjm-a3 */
describe("Silvie advanced Slime elements", () => {
  proveSubtypeElementPermission(
    silvieSlimeSovereign,
    [
      [vampiricSlime, true],
      [twilightSlime, true],
      [convokingSlime, true],
      [redSlime, false],
      [blueSlime, false],
      [greenSlime, false],
      [spirelleSchwartzQueen, false],
      [woodlandSquirrels, false],
    ],
    false,
  );
});

/** @covers mdwbkuhtjm-a2 */
for (const branch of ["first", "negated", "expired"])
  it(`ties the discount and counters to the same next Slime activation, ${branch}`, () => {
    const { game, p, q, object, pay } = cardScenario(silvieSlimeSovereign, {
      phase: "materialize",
      name: "Silvie",
      lineage: [lineageTestChampion("Silvie", 1), lineageTestChampion("Silvie", 2)],
      reserve: 8,
      zones: {
        hand: [deliveryDroid, twilightSlime, bannerSlime],
        memory: copies(3),
        "material-deck": [silvieSlimeSovereign],
        "main-deck": copies(6),
      },
      opponent: { hand: [astralSeal, ...copies(3)], "main-deck": copies(5) },
    });
    p.materialize(silvieSlimeSovereign);
    passEffectsStack(game);
    advanceToMain(game, p.id, branch === "expired" ? game.state.turn.number : -1);
    p.activate(deliveryDroid, { reservePayment: pay(1) });
    passEffectsStack(game);
    const first = p.card(twilightSlime),
      second = p.card(bannerSlime);
    const cost = branch === "expired" ? 3 : 1;
    expect(() => p.activate(first, { reservePayment: pay(cost - 1) })).toThrow();
    p.activate(first, { reservePayment: pay(cost) });
    if (branch === "negated") {
      p.pass();
      q.activate(astralSeal, {
        targets: { "target-stack-item": [game.state.stack[0]!.id] },
        reservePayment: q
          .cards(woodlandSquirrels)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      });
    }
    passEffectsStack(game);
    expect(object(first).zone).toBe(branch === "negated" ? "banishment" : "field");
    expect(object(first).counters.buff ?? 0).toBe(branch === "first" ? 2 : 0);
    expect(() => p.activate(second, { reservePayment: [] })).toThrow();
    p.activate(second, { reservePayment: pay(2) });
    passEffectsStack(game);
    expect(object(second).counters.buff ?? 0).toBe(0);
  });
