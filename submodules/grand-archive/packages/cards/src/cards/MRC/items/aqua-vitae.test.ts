import { fraysia } from "../../ALC/tokens/fraysia.ts";
import { springleaf } from "../../ALC/tokens/springleaf.ts";
import { proveBrewPotion } from "../../../testing/brew-potion.ts";
import { describe } from "vitest";
import { aquaVitae } from "./aqua-vitae.ts";

/** @covers y5ttkat9hr-a1 */
describe("Aqua Vitae Brew", () => {
  proveBrewPotion({
    card: aquaVitae,
    reserveCost: 2,
    ingredients: [springleaf],
    wrongIngredients: [fraysia],
  });
});

import { advanceToRecollection, proveAgingPotion } from "../../../testing/aging-potion.ts";
/** @covers y5ttkat9hr-a2 */
describe("aqua-vitae — Class Bonus aging", () =>
  proveAgingPotion({ card: aquaVitae, classBonus: true }));

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";

/** @covers y5ttkat9hr-a3 */
for (const actor of ["p1", "p2"])
  for (const age of [0, 2, 3, 4])
    it(`${actor}: sacrifice remembers ${age} age counters`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(aquaVitae, true, "activation-discount"),
      );
      const deck = Array.from({ length: 20 }, () => woodlandSquirrels);
      const owner = { champion, zones: { field: [aquaVitae], "main-deck": deck } };
      const foe = { champion, zones: { "main-deck": deck } };
      const game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      const p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1"),
        source = p.card(aquaVitae);
      for (let i = 0; i < age; i++) {
        advanceToRecollection(game, actor);
        passEffectsStack(game);
        expect(game.state.objects[source.objectId]!.counters["named:age"]).toBe(i + 1);
        advanceToMain(game, actor);
      }
      const hand = p.zone("hand"),
        top = p.zone("main-deck").slice(0, age >= 3 ? 2 : 1),
        otherHand = q.zone("hand");
      p.activateAbility(source, "y5ttkat9hr-a3");
      expect(game.state.objects[source.objectId]!.zone).toBe("graveyard");
      expect(p.zone("hand")).toEqual(hand);
      passEffectsStack(game);
      expect(p.zone("hand").map((c) => c.objectId)).toEqual([
        ...hand.map((c) => c.objectId),
        ...top.map((c) => c.objectId),
      ]);
      expect(q.zone("hand")).toEqual(otherHand);
    });
