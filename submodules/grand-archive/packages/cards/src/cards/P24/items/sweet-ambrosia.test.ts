import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { sweetAmbrosia } from "./sweet-ambrosia.ts";

/** @covers dgyduwh84p-a1 */
for (const actor of ["p1", "p2"])
  for (const damage of [0, 1, 3, 5])
    it(`${actor} recovers up to three from ${damage} damage`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(sweetAmbrosia, false, "activation-discount"),
      );
      const hit = entryConditionResponse("ambrosia-hit", {
        kind: "deal-damage",
        source: { kind: "source" },
        recipient: { kind: "champion", player: "opponent" },
        amount: damage,
      });
      const owner = { champion, zones: { field: [sweetAmbrosia] } };
      const foe = { champion, zones: { hand: [hit] } };
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerTwo" : "playerOne",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      let p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1");
      const source = p.card(sweetAmbrosia),
        hero = p.card(champion),
        opposingHero = q.card(champion);
      q.activate(hit);
      passEffectsStack(game);
      expect(game.markedDamage(hero.objectId)).toBe(damage);
      const wait = game.waitState();
      if (wait.kind === "opportunity" && wait.playerId !== p.id) game.player(wait.playerId).pass();
      p.activateAbility(source, "dgyduwh84p-a1");
      expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
      expect(game.markedDamage(hero.objectId)).toBe(damage);
      game = restoreImbuedEntry(game);
      p = game.player(actor);
      q = game.player(q.id);
      passEffectsStack(game);
      expect(game.markedDamage(hero.objectId)).toBe(Math.max(0, damage - 3));
      expect(game.markedDamage(opposingHero.objectId)).toBe(0);
      expect(() => p.activateAbility(source, "dgyduwh84p-a1")).toThrow();
    });
