import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { deriveGrandArchiveCharacteristics } from "@tcg/grand-archive-engine/runtime";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { apotheosisRite } from "./apotheosis-rite.ts";

/** @covers df594Qoszn-a2 */
for (const actor of ["p1", "p2"])
  for (const ownTurn of [false, true])
    for (const deckSize of [0, 1, 3])
      it(`${actor}: gain Ascendant and draw with ${deckSize} cards on ${ownTurn ? "own" : "opposing"} turn`, () => {
        const champion = createClassBonusTestChampion(apotheosisRite, false, "activation-discount");
        const owner = {
          champion,
          zones: {
            field: [apotheosisRite],
            "main-deck": Array.from({ length: deckSize }, () => woodlandSquirrels),
          },
        };
        const foe = {
          champion,
          zones: {
            field: [apotheosisRite],
            "main-deck": Array.from({ length: 4 }, () => woodlandSquirrels),
          },
        };
        let game = GrandArchiveTestEngine.startFixture({
          firstPlayer: (actor === "p1") === ownTurn ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        let p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1");
        if (!ownTurn) q.pass();
        const source = p.card(apotheosisRite),
          hero = p.card(champion),
          enemy = q.card(champion),
          top = p.zone("main-deck")[0];
        const characteristics = (id: typeof hero.objectId) =>
          deriveGrandArchiveCharacteristics(game.state.objects[id]!, {
            program: game.program,
            state: game.state,
            controllerId: game.player(actor).id,
            bindings: {},
          });
        const original = characteristics(hero.objectId);
        p.activateAbility(source, "df594Qoszn-a2");
        expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
        expect(characteristics(hero.objectId).subtypes).not.toContain("ASCENDANT");
        game = restoreImbuedEntry(game);
        p = game.player(actor);
        q = game.player(q.id);
        passEffectsStack(game);
        expect(characteristics(hero.objectId).subtypes).toContain("ASCENDANT");
        expect(characteristics(hero.objectId).types).toEqual(original.types);
        expect(characteristics(enemy.objectId).subtypes).not.toContain("ASCENDANT");
        expect(game.state.players[p.id]!.lost).toBe(deckSize === 0);
        if (top) expect(game.state.objects[top.objectId]!.zone).toBe("hand");
        if (deckSize >= 3) {
          advanceToMain(game, actor, game.state.turn.number);
          expect(characteristics(hero.objectId).subtypes).toContain("ASCENDANT");
        }
      });
