import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { atmosArmorTypeHermes } from "../../PRD/allies/atmos-armor-type-hermes.ts";
import { slimeSwarm } from "../../RDO/allies/slime-swarm.ts";
import { blueSlime } from "../../DOA/allies/blue-slime.ts";
import { babyGraySlime } from "../../PRD/allies/baby-gray-slime.ts";
import { removeAllies } from "../../../testing/entry-condition-response.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies, resumeScenario } from "../../../testing/card-scenario.ts";
import { grayWolf } from "../../DOA/allies/gray-wolf.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { stormSlime } from "./storm-slime.ts";
import { provePrideAlly } from "../../../testing/pride-ally.ts";

/** @covers blqryebvwj-a1 */
describe("Storm Slime Pride", () => {
  provePrideAlly({ card: stormSlime, power: 3, pride: 3 });
});

/** @covers blqryebvwj-a3 */
for (const amount of [0, 1, 2, 4])
  for (const branch of ["pay", "decline", "no class"])
    it(`banishes two random memory cards as one optional action before drawing two, memory=${amount}, ${branch}`, () => {
      const kill = removeAllies();
      const { game, p, q, object } = cardScenario(stormSlime, {
        matching: branch !== "no class",
        zones: {
          field: [stormSlime],
          hand: [kill],
          memory: copies(amount, giantTortoise),
          "main-deck": [blitzMage, giantTortoise, grayWolf],
        },
        opponent: { memory: copies(2) },
      });
      const deck = p.zone("main-deck");
      p.activate(kill);
      passEffectsStack(game);
      const paid = branch === "pay" && amount >= 2;
      if (amount >= 2 && branch !== "no class") {
        expect(p.zone("memory")).toHaveLength(amount);
        const resumed = resumeScenario(game);
        for (const current of [game, resumed.game]) {
          answerDecision(current, "resolve-optional-effect", paid);
          passEffectsStack(current);
        }
        expect(resumed.p.zone("banishment")).toEqual(p.zone("banishment"));
      }
      expect(game.state.decision).toBeNull();
      expect(p.zone("memory")).toHaveLength(amount - (paid ? 2 : 0));
      expect(q.zone("memory")).toHaveLength(2);
      expect(p.zone("banishment")).toHaveLength(paid ? 2 : 0);
      expect(deck.map((c) => object(c).zone)).toEqual(
        paid ? ["hand", "hand", "main-deck"] : ["main-deck", "main-deck", "main-deck"],
      );
    });

/** @covers blqryebvwj-a2 */
for (const count of [0, 1, 3])
  it(`counts only the controller's banished Slime cards and respects Spellshroud, Slimes=${count}`, () => {
    const { p, q, game, activateFor, object } = cardScenario(stormSlime, {
      reserve: 3,
      zones: {
        hand: [stormSlime],
        field: [babyGraySlime],
        banishment: [...copies(count, slimeSwarm), blitzMage],
        graveyard: [blueSlime],
      },
      opponent: { field: [atmosArmorTypeHermes], banishment: [slimeSwarm] },
    });
    const hero = q.zone("field")[0]!;
    activateFor(stormSlime, 2);
    passEffectsStack(game);
    announceTrigger(game, [hero], [[q.card(atmosArmorTypeHermes)], [p.card(blueSlime)], []]);
    passEffectsStack(game);
    expect(object(hero).damage).toBe(count);
    expect(object(p.card(babyGraySlime)).zone).toBe("field");
    expect(p.zone("banishment")).toHaveLength(1 + count);
  });
