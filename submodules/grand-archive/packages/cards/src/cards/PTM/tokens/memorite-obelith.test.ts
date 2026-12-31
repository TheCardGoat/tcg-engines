import { sheenScenario } from "../../../testing/fractured-memories-fixture.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { reclaim } from "../../DOA/actions/reclaim.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { galesMare } from "../../RDO/allies/gales-mare.ts";
import { crystalveinAwakening } from "../actions/crystalvein-awakening.ts";
import { memoriteObelith } from "./memorite-obelith.ts";
import { describe, it, expect } from "vitest";
import { proveMemoriteAccretion } from "../../../testing/memorite-accretion.ts";

/** @covers fdnlbJm3hr-a1 */
describe("Memorite Obelith", () => {
  proveMemoriteAccretion();
});

/** @covers fdnlbJm3hr-a2 */
for (const imbued of [false, true])
  for (const destroy of [false, true])
    it(`copies the token's last sheen count onto the mastery when it leaves, imbued=${imbued}, destroy=${destroy}`, () => {
      const { p, game, pay, object, count } = sheenScenario(0, {
        definitions: [memoriteObelith],
        zones: { hand: [crystalveinAwakening, galesMare, galesMare, nascentBlast, reclaim] },
      });
      p.activate(crystalveinAwakening, {
        revealForImbue: imbued,
        reservePayment: p
          .cards(galesMare)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      });
      passEffectsStack(game);
      const token = p.card(memoriteObelith);
      expect(object(token).counters["named:sheen"]).toBe(imbued ? 2 : 1);
      expect(count()).toBe(0);
      p.activate(destroy ? nascentBlast : reclaim, {
        reservePayment: pay(destroy ? 3 : 2),
        targets: { "target-1": [token.objectId] },
      });
      passEffectsStack(game);
      expect(p.cards(memoriteObelith, { zone: "field" })).toHaveLength(0);
      expect(count()).toBe(imbued ? 2 : 1);
    });
