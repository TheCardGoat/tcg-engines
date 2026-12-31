import { fraysia } from "../../ALC/tokens/fraysia.ts";
import { springleaf } from "../../ALC/tokens/springleaf.ts";
import { proveBrewPotion } from "../../../testing/brew-potion.ts";
import { describe } from "vitest";
import { soothingPotion } from "./soothing-potion.ts";

/** @covers gnYM2V6TTw-a1 */
describe("Soothing Potion Brew", () => {
  proveBrewPotion({
    card: soothingPotion,
    reserveCost: 6,
    ingredients: [fraysia, fraysia],
    wrongIngredients: [fraysia, springleaf],
  });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";

/** @covers gnYM2V6TTw-a2 */
describe("Soothing Potion — sacrifice draw and recovery order", () => {
  for (const actor of ["p1", "p2"])
    for (const brewed of [false, true])
      for (const damage of [0, 2, 5])
        for (const deckSize of [0, 1, 3])
          it(`${actor}: brewed=${brewed}, damage=${damage}, deck=${deckSize}`, () => {
            const other = actor === "p1" ? "p2" : "p1";
            const champion = createClassBonusTestChampion(
              soothingPotion,
              false,
              "activation-discount",
            );
            // Explicit setup action wounds both champions without changing potion behavior.
            const injury = entryConditionResponse(`soothing-injury-${damage}`, {
              kind: "deal-damage",
              source: { kind: "source" },
              recipient: {
                kind: "each",
                collection: { zones: ["field"], filter: { kind: "type", oneOf: ["CHAMPION"] } },
              },
              amount: damage,
            });
            let game = GrandArchiveTestEngine.startFixture({
              playerOne: {
                id: actor,
                champion,
                zones: {
                  field: [fraysia, fraysia],
                  hand: [
                    soothingPotion,
                    injury,
                    ...Array.from({ length: 6 }, () => woodlandSquirrels),
                  ],
                  "main-deck": Array.from({ length: deckSize }, () => woodlandSquirrels),
                },
              },
              playerTwo: {
                id: other,
                champion,
                zones: { field: [fraysia], "main-deck": [woodlandSquirrels] },
              },
            });
            const hero = game.player(actor).card(champion).objectId;
            const foe = game.player(other).card(champion).objectId;
            const source = game.player(actor).card(soothingPotion).objectId;
            game.player(actor).activate(injury);
            passEffectsStack(game);
            expect(game.markedDamage(hero)).toBe(damage);
            game.player(actor).activate(
              soothingPotion,
              brewed
                ? {
                    activationMethod: "brew",
                    brewIngredientIds: game
                      .player(actor)
                      .cards(fraysia, { zone: "field" })
                      .map((ref) => ref.objectId),
                  }
                : {
                    reservePayment: game
                      .player(actor)
                      .cards(woodlandSquirrels, { zone: "hand" })
                      .map((ref) => ({ kind: "card", cardId: ref.objectId })),
                  },
            );
            passEffectsStack(game);
            const hand = game.player(actor).zone("hand");
            const memory = game.player(actor).zone("memory");
            const deck = game.player(actor).zone("main-deck");
            const otherHand = game.player(other).zone("hand");
            game.player(actor).activateAbility(soothingPotion, "gnYM2V6TTw-a2");
            expect(game.state.objects[source]!.zone).toBe("graveyard");
            expect(game.markedDamage(hero)).toBe(damage);
            expect(game.player(actor).zone("hand")).toEqual(hand);
            const before = game.state;
            expect(() =>
              game.player(actor).activateAbility(soothingPotion, "gnYM2V6TTw-a2"),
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
            const requested = brewed ? 2 : 1;
            const drawn = Math.min(requested, deckSize);
            expect(game.player(actor).zone("hand")).toEqual([...hand, ...deck.slice(0, drawn)]);
            expect(game.player(actor).zone("main-deck")).toEqual(deck.slice(drawn));
            expect(game.player(actor).zone("memory")).toEqual(memory);
            expect(game.player(other).zone("hand")).toEqual(otherHand);
            // Ending the Game 2: game-ending checks occur before the next Opportunity.
            // The current resolution still recovers after an empty-deck draw attempt.
            expect(game.markedDamage(hero)).toBe(Math.max(0, damage - 3));
            expect(game.markedDamage(foe)).toBe(damage);
            expect(game.state.winnerIds).toEqual(
              deckSize < requested ? [game.player(other).id] : [],
            );
          });
});
