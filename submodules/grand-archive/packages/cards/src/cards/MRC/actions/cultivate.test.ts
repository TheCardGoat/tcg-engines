import { herbs, gatheredHerbs } from "../../../testing/gather.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { speedPotion } from "../../RDO/items/speed-potion.ts";
import { favorableWinds } from "../../DOA/actions/favorable-winds.ts";
import { describe, it } from "vitest";
import { proveImbueKeyword } from "../../../testing/imbue-keyword.ts";
import { cultivate } from "./cultivate.ts";

/** @covers cy3gme0xxw-a1 */
describe("Cultivate — Imbue keyword", () => {
  proveImbueKeyword({
    card: cultivate,
    cost: { kind: "reserve", amount: 2 },
    threshold: 1,
    requirement: "source-elements",
  });
});

/** @covers cy3gme0xxw-a2 */
for (const count of [2, 3, 5, 6])
  for (const reveal of [true, false])
    it(`gathers once per full group of three, then once for Imbue, herbs=${count}, reveal=${reveal}`, () => {
      const { p, game, pay } = cardScenario(cultivate, {
        reserve: 1,
        definitions: herbs,
        zones: {
          hand: [cultivate, favorableWinds],
          field: [speedPotion, ...herbs.slice(0, count)],
        },
        opponent: { field: herbs.slice(0, 3) },
      });
      p.activate(cultivate, {
        reservePayment: [...pay(1), { kind: "card", cardId: p.card(favorableWinds).objectId }],
        revealForImbue: reveal,
      });
      passEffectsStack(game);
      gatheredHerbs(game, count + Math.floor(count / 3) + Number(reveal));
    });
