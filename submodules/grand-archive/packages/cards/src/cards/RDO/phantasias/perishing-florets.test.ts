import { answerDecision, advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { flowerbud } from "../../HVN/tokens/flowerbud.ts";
import { describe, it, expect } from "vitest";
import { perishingFlorets } from "./perishing-florets.ts";
import { proveEntryCostDestruction } from "../../../testing/entry-cost-destruction.ts";

/** @covers Vwc52lmFvi-a1 */
describe("Perishing Florets — entry destruction", () =>
  proveEntryCostDestruction(perishingFlorets, 2, 3, 0));

/** @covers Vwc52lmFvi-a2 */
for (const bonus of [true, false])
  for (const choose of [true, false])
    it(`offers one opponent a Flowerbud only on Diao Chan's recollection, bonus=${bonus}, chosen=${choose}`, () => {
      const { game, p, q, object } = cardScenario(perishingFlorets, {
        definitions: [flowerbud],
        name: bonus ? "Diao Chan" : "Other",
        firstPlayer: "playerTwo",
        zones: { field: [perishingFlorets], "main-deck": copies(4) },
        opponent: { "main-deck": copies(4) },
      });
      advanceToPhase(game, p.id, "recollection");
      if (bonus) {
        const select = (ids: (typeof p.id)[]) =>
          answerDecision(game, "announce-triggered-ability", {
            targets: { "target-opponent": ids },
          });
        expect(() => select([p.id])).toThrow();
        select(choose ? [q.id] : []);
      }
      passEffectsStack(game);
      expect(p.cards(flowerbud, { zone: "field" })).toHaveLength(0);
      expect(q.cards(flowerbud, { zone: "field" })).toHaveLength(Number(bonus && choose));
      if (bonus && choose)
        expect(object(q.card(flowerbud))).toMatchObject({ controllerId: q.id, isToken: true });
    });
