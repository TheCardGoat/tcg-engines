import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { cosmicBolt } from "../../SP4/actions/cosmic-bolt.ts";
import { agnisSignet } from "./agnis-signet.ts";

/** @covers yIozXMrdqr-a2 */
for (const actor of ["p1", "p2"])
  for (const own of [false, true])
    it(`${actor}: destroys a damaged ${own ? "friendly" : "opposing"} ally as a Spell`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(agnisSignet, false, "activation-discount"),
      );
      const owner = {
        champion,
        zones: {
          field: [agnisSignet, giantTortoise],
          hand: [cosmicBolt, ...Array.from({ length: 8 }, () => woodlandSquirrels)],
          "main-deck": [woodlandSquirrels],
        },
      };
      const foe = { champion, zones: { field: [giantTortoise], "main-deck": [woodlandSquirrels] } };
      const game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      const p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1"),
        source = p.card(agnisSignet),
        target = (own ? p : q).card(giantTortoise),
        untouched = (own ? q : p).card(giantTortoise);
      const pay = (count: number) =>
        p
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, count)
          .map((card) => ({ kind: "card" as const, cardId: card.objectId }));
      const activate = (id: typeof target.objectId, payment = pay(2)) =>
        p.activateAbility(source, "yIozXMrdqr-a2", {
          targets: { "target-1": [id] },
          reservePayment: payment,
        });
      const before = structuredClone(game.state);
      expect(() => activate(target.objectId)).toThrow();
      expect(game.state).toEqual(before);
      p.activate(cosmicBolt, {
        targets: { "target-1": [target.objectId] },
        reservePayment: pay(3),
      });
      passEffectsStack(game);
      expect(game.markedDamage(target.objectId)).toBe(4);
      const damaged = structuredClone(game.state);
      expect(() => activate(untouched.objectId)).toThrow();
      expect(() => activate(target.objectId, pay(1))).toThrow();
      expect(game.state).toEqual(damaged);
      activate(target.objectId);
      expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
      expect(game.state.objects[target.objectId]!.zone).toBe("field");
      passEffectsStack(game);
      expect(game.state.objects[target.objectId]!.zone).toBe("graveyard");
      expect(game.state.objects[untouched.objectId]!.zone).toBe("field");
    });
