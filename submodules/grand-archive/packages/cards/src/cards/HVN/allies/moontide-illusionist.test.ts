import { removeAllies } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { proveImbueKeyword } from "../../../testing/imbue-keyword.ts";
import { moontideIllusionist } from "./moontide-illusionist.ts";

/** @covers flzvpkc0ni-a1 */
describe("Moontide Illusionist — Imbue keyword", () => {
  proveImbueKeyword({
    card: moontideIllusionist,
    cost: { kind: "reserve", amount: 2 },
    threshold: 2,
    requirement: "source-elements",
  });
});

/** @covers flzvpkc0ni-a3 */
for (const imbued of [true, false])
  for (const count of [1, 3])
    it(`remembers Imbue on death and mills up to two available cards in order, imbued=${imbued}, available=${count}`, () => {
      const kill = removeAllies();
      const { p, game, object } = cardScenario(moontideIllusionist, {
        zones: {
          hand: [moontideIllusionist, giantTortoise, giantTortoise, kill],
          "main-deck": copies(count),
        },
      });
      const deck = p.zone("main-deck");
      p.activate(moontideIllusionist, {
        revealForImbue: imbued,
        reservePayment: p
          .cards(giantTortoise)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      });
      passEffectsStack(game);
      expect(p.zone("main-deck")).toEqual(deck);
      p.activate(kill);
      passEffectsStack(game);
      expect(object(p.card(moontideIllusionist)).zone).toBe("graveyard");
      expect(p.zone("main-deck")).toEqual(deck.slice(imbued ? 2 : 0));
      for (const card of deck.slice(0, imbued ? 2 : 0)) expect(object(card).zone).toBe("graveyard");
    });
