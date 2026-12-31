import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { fraysia } from "../../ALC/tokens/fraysia.ts";
import { proveBrewPotion } from "../../../testing/brew-potion.ts";
import { describe } from "vitest";
import { distilledWater } from "./distilled-water.ts";

/** @covers O1OU62Zx2Y-a1 */
describe("Distilled Water Brew", () => {
  proveBrewPotion({
    card: distilledWater,
    reserveCost: 0,
    ingredients: [fraysia],
    wrongIngredients: [woodlandSquirrels],
  });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { aellaZephyrsHand } from "../../RDO/allies/aella-zephyrs-hand.ts";

/** @covers O1OU62Zx2Y-a2 */
describe("Distilled Water — sacrifice uses brewed state", () => {
  for (const actor of ["p1", "p2"])
    for (const brewed of [false, true])
      for (const mode of ["normal", "empty-deck", "suppressed"] as const)
        it(`${actor}: brewed=${brewed}, mode=${mode}`, () => {
          const other = actor === "p1" ? "p2" : "p1";
          const champion = createClassBonusTestChampion(
            distilledWater,
            false,
            "activation-discount",
          );
          let game = GrandArchiveTestEngine.startFixture({
            playerOne: {
              id: actor,
              champion,
              zones: {
                hand: [distilledWater],
                field: [fraysia, aellaZephyrsHand],
                "main-deck":
                  mode === "empty-deck" ? [] : Array.from({ length: 6 }, () => woodlandSquirrels),
              },
            },
            playerTwo: {
              id: other,
              champion,
              zones: {
                field: [fraysia],
                "main-deck": Array.from({ length: 6 }, () => woodlandSquirrels),
              },
            },
          });
          const source = game.player(actor).card(distilledWater).objectId;
          const ingredient = game.player(actor).card(fraysia).objectId;
          game
            .player(actor)
            .activate(
              distilledWater,
              brewed ? { activationMethod: "brew", brewIngredientIds: [ingredient] } : {},
            );
          passEffectsStack(game);
          expect(game.state.objects[ingredient]?.zone === "field").toBe(!brewed);
          if (mode === "suppressed") {
            const incarnation = game.state.objects[source]!.incarnation;
            game.player(actor).activateAbility(aellaZephyrsHand, "G8pN8Hackq-a2", {
              targets: { "target-1": [source] },
            });
            passEffectsStack(game);
            expect(game.state.objects[source]!.zone).toBe("banishment");
            advanceToMain(game, actor, game.state.turn.number);
            expect(game.state.objects[source]!.zone).toBe("field");
            expect(game.state.objects[source]!.incarnation).toBeGreaterThan(incarnation);
          }
          const hand = game.player(actor).zone("hand");
          const deck = game.player(actor).zone("main-deck");
          const otherHand = game.player(other).zone("hand");
          game.player(actor).activateAbility(distilledWater, "O1OU62Zx2Y-a2");
          expect(game.state.objects[source]!.zone).toBe("graveyard");
          expect(game.player(actor).zone("hand")).toEqual(hand);
          const before = game.state;
          expect(() =>
            game.player(actor).activateAbility(distilledWater, "O1OU62Zx2Y-a2"),
          ).toThrow();
          expect(game.state).toEqual(before);
          game = GrandArchiveTestEngine.fromState(
            game.program,
            restoreGrandArchiveMatchSnapshot(
              game.program,
              JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
            ),
          );
          passEffectsStack(game);
          const draws = brewed && mode !== "suppressed";
          expect(game.player(actor).zone("hand")).toEqual(
            draws && deck.length ? [...hand, deck[0]!] : hand,
          );
          expect(game.player(actor).zone("main-deck")).toEqual(draws ? deck.slice(1) : deck);
          expect(game.player(other).zone("hand")).toEqual(otherHand);
          expect(game.state.objects[source]!.zone).toBe("graveyard");
          if (mode === "empty-deck")
            expect(game.state.winnerIds).toEqual(draws ? [game.player(other).id] : []);
        });
});
