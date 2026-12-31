import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { proveBanishItemDraw } from "../../../testing/banish-item-draw.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { reorderGlimpse } from "../../../testing/glimpse-play.ts";
import { arrangeGlimpse, glimpseDeck } from "../../../testing/glimpse-resolution.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { strategicPlanning } from "../../DOA/actions/strategic-planning.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { cosmicAstroscope } from "../../P24/items/cosmic-astroscope.ts";
import { undercurrentVantage } from "../../P25/actions/undercurrent-vantage.ts";
import { orbitingCosmos } from "./orbiting-cosmos.ts";

/** @covers qM9yzxQbfF-a2 */
describe("orbitingCosmos — banish to draw", () => {
  proveBanishItemDraw({
    card: orbitingCosmos,
    abilityId: "qM9yzxQbfF-a2",
    cost: 3,
    destination: "memory",
  });
});

/** @covers qM9yzxQbfF-a1 */
for (const own of [true, false])
  for (const n of [2, 3])
    it(`adds one to each friendly glimpse only, own=${own}, base=${n}`, () => {
      const spell = n === 2 ? strategicPlanning : undercurrentVantage;
      const { game, p, pay } = cardScenario(orbitingCosmos, {
        reserve: 4,
        zones: {
          field: own ? [orbitingCosmos] : [],
          hand: copies(2, spell),
          "main-deck": copies(6),
        },
        opponent: { field: own ? [] : [orbitingCosmos] },
      });
      for (const action of p.cards(spell)) {
        p.activate(action, { reservePayment: pay(2) });
        passEffectsStack(game);
        const deck = reorderGlimpse(game, p.id, n + Number(own));
        expect(p.zone("main-deck")).toEqual(deck);
      }
    });

for (const controller of [true, false])
  for (const printed of [2, 3]) {
    it(`adds one only to its controller's glimpse (controller=${controller}, printed=${printed})`, () => {
      const champion = createClassBonusTestChampion(
        strategicPlanning,
        false,
        "activation-discount",
      );
      let game = GrandArchiveTestEngine.startFixture({
        playerOne: {
          champion,
          zones: {
            field: [cosmicAstroscope, ...(controller ? [orbitingCosmos] : [])],
            hand: [strategicPlanning, woodlandSquirrels, woodlandSquirrels],
            "main-deck": glimpseDeck(),
          },
        },
        playerTwo: {
          champion,
          zones: { field: controller ? [] : [orbitingCosmos], "main-deck": glimpseDeck() },
        },
      });
      const p = game.player("player-one"),
        other = game.player("player-two").zone("main-deck");
      if (printed === 2)
        p.activate(strategicPlanning, {
          reservePayment: p
            .cards(woodlandSquirrels, { zone: "hand" })
            .map((c) => ({ kind: "card", cardId: c.objectId })),
        });
      else p.activateAbility(cosmicAstroscope, "qj5bbae3z4-a2");
      passEffectsStack(game);
      game = restoreImbuedEntry(game);
      const expected = arrangeGlimpse(game, p.id, printed + Number(controller));
      passEffectsStack(game);
      expect(game.player(p.id).zone("main-deck")).toEqual(expected);
      expect(game.player("player-two").zone("main-deck")).toEqual(other);
      expect(game.state.stack).toHaveLength(0);
      expect(game.state.decision).toBeFalsy();
    });
  }
