import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { trivialTrinket } from "./trivial-trinket.ts";

/** @covers Nym5Y3JsO5-a1 */
for (const actor of ["p1", "p2"])
  for (const size of [0, 1, 2, 3, 5])
    it(`${actor} moves the top three cards of an opponent's ${size}-card deck`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(trivialTrinket, false, "activation-discount"),
      );
      const owner = {
        champion,
        zones: {
          field: [trivialTrinket],
          "main-deck": Array.from({ length: 4 }, () => woodlandSquirrels),
        },
      };
      const foe = {
        champion,
        zones: {
          "main-deck": Array.from({ length: size }, () => woodlandSquirrels),
          graveyard: [woodlandSquirrels],
        },
      };
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      let p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1");
      const source = p.card(trivialTrinket),
        deck = q.zone("main-deck").map((c) => c.objectId),
        ownDeck = p.zone("main-deck").map((c) => c.objectId),
        grave = q.zone("graveyard").map((c) => c.objectId);
      for (const targets of [[], [p.id], [q.id, q.id]]) {
        const before = game.state;
        expect(() =>
          p.activateAbility(source, "Nym5Y3JsO5-a1", { targets: { "target-player": targets } }),
        ).toThrow();
        expect(game.state).toEqual(before);
      }
      p.activateAbility(source, "Nym5Y3JsO5-a1", { targets: { "target-player": [q.id] } });
      expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
      expect(q.zone("main-deck").map((c) => c.objectId)).toEqual(deck);
      game = restoreImbuedEntry(game);
      p = game.player(actor);
      q = game.player(q.id);
      passEffectsStack(game);
      expect(q.zone("main-deck").map((c) => c.objectId)).toEqual(deck.slice(3));
      expect(new Set(q.zone("graveyard").map((c) => c.objectId))).toEqual(
        new Set([...grave, ...deck.slice(0, 3)]),
      );
      expect(p.zone("main-deck").map((c) => c.objectId)).toEqual(ownDeck);
    });
