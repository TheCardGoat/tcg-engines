import { blightroot } from "../../ALC/tokens/blightroot.ts";
import { fraysia } from "../../ALC/tokens/fraysia.ts";
import { manaroot } from "../../ALC/tokens/manaroot.ts";
import { proveBrewPotion } from "../../../testing/brew-potion.ts";
import { describe } from "vitest";
import { essenceOfBlizzards } from "./essence-of-blizzards.ts";

/** @covers k1l75tlzsm-a1 */
describe("Essence of Blizzards Brew", () => {
  proveBrewPotion({
    card: essenceOfBlizzards,
    reserveCost: 4,
    ingredients: [fraysia, blightroot],
    wrongIngredients: [fraysia, manaroot],
  });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  grantTestChampionLevel,
} from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";

/** @covers k1l75tlzsm-a2 */
for (const actor of ["p1", "p2"])
  for (const level of [0, 2])
    for (const rested of [false, true])
      for (const change of [false, true])
        it(`${actor}: level=${level}, rested=${rested}, changed=${change}`, () => {
          const champion = grantTestChampionLevel(
            createClassBonusTestChampion(essenceOfBlizzards, false, "activation-discount"),
            level,
          );
          const status = (name: string, rest: boolean) =>
            entryConditionResponse(name, {
              kind: rest ? "rest" : "wake",
              subject: { kind: "champion", player: "opponent" },
            });
          const initial = status("blizzard-initial", rested),
            response = status("blizzard-response", !rested);
          const summon = entryConditionResponse("blizzard-summon", {
            kind: "generate",
            card: woodlandSquirrels.canonicalId,
            player: "controller",
            destination: { zone: "field" },
          });
          const owner = {
            champion,
            zones: {
              field: [essenceOfBlizzards],
              hand: [initial, response, summon, summon],
              "main-deck": Array.from({ length: 6 }, () => woodlandSquirrels),
            },
          };
          const foe = {
            champion,
            zones: {
              hand: [summon],
              "main-deck": Array.from({ length: 6 }, () => woodlandSquirrels),
            },
          };
          const game = GrandArchiveTestEngine.startFixture({
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1"),
            source = p.card(essenceOfBlizzards),
            target = q.card(champion);
          const opportunity = (id: string) => {
            const wait = game.waitState();
            if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
            if (wait.playerId !== id) game.player(wait.playerId).pass();
          };
          p.activate(initial);
          passEffectsStack(game);
          expect(game.state.objects[target.objectId]!.states.has("rested")).toBe(rested);
          p.activateAbility(source, "k1l75tlzsm-a2", {
            targets: { "target-unit": [target.objectId] },
          });
          expect(game.state.objects[source.objectId]!.zone).toBe("graveyard");
          if (change) {
            opportunity(actor);
            p.activate(response);
          }
          passEffectsStack(game);
          expect(game.markedDamage(target.objectId)).toBe(1 + (rested !== change ? level : 0));
          for (const player of [p, q]) {
            opportunity(player.id);
            const action = player.cards(summon, { zone: "hand" })[0]!;
            player.activate(action);
            passEffectsStack(game);
            expect(
              game.state.objects[
                player.card(woodlandSquirrels, { zone: "field" }).objectId
              ]!.states.has("rested"),
            ).toBe(true);
          }
          advanceToMain(game, actor, game.state.turn.number);
          p.activate(p.card(summon, { zone: "hand" }));
          passEffectsStack(game);
          const squirrels = p.cards(woodlandSquirrels, { zone: "field" });
          expect(squirrels).toHaveLength(2);
          expect(game.state.objects[squirrels[1]!.objectId]!.states.has("rested")).toBe(false);
        });
