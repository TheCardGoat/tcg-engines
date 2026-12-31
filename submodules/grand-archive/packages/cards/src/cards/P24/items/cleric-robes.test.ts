import { describe } from "vitest";
import { clericRobes } from "./cleric-robes.ts";
import { proveOnEnterDraw } from "../../../testing/on-enter-draw.ts";
/** @covers pv4n1n3gyg-a1 */
describe("clericRobes — Class Bonus entry draw", () => {
  proveOnEnterDraw({
    card: clericRobes,
    abilityId: "pv4n1n3gyg-a1",
    cost: { kind: "memory", amount: 1 },
    destination: "hand",
    classBonus: true,
  });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { sparkAlight } from "../../DOA/actions/spark-alight.ts";
import { demolition } from "../../HVN/actions/demolition.ts";

/** @covers pv4n1n3gyg-a2 */
for (const actor of ["p1", "p2"])
  for (const expired of [false, true])
    it(`${actor}: prevents only the next one preventable damage to own champion, expired=${expired}`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(clericRobes, false, "activation-discount"),
      );
      const deck = Array.from({ length: 8 }, () => woodlandSquirrels);
      const owner = {
        champion,
        zones: {
          field: [clericRobes],
          hand: [
            sparkAlight,
            demolition,
            demolition,
            demolition,
            ...Array.from({ length: 12 }, () => woodlandSquirrels),
          ],
          "main-deck": deck,
        },
      };
      const foe = { champion, zones: { "main-deck": deck } };
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      let p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1");
      const source = p.card(clericRobes),
        own = p.card(champion),
        other = q.card(champion);
      const pay = (n: number) =>
        game
          .player(actor)
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, n)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
      const before = structuredClone(game.state);
      expect(() => p.activateAbility(source, "pv4n1n3gyg-a2", { reservePayment: [] })).toThrow();
      expect(game.state).toEqual(before);
      p.activateAbility(source, "pv4n1n3gyg-a2", { reservePayment: pay(1) });
      expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
      game = restoreImbuedEntry(game);
      p = game.player(actor);
      q = game.player(q.id);
      passEffectsStack(game);
      if (expired) advanceToMain(game, actor, game.state.turn.number);
      p.activate(sparkAlight, { reservePayment: pay(2), targets: { "target-1": [own.objectId] } });
      passEffectsStack(game);
      expect(game.markedDamage(own.objectId)).toBe(2);
      const fire = (target: typeof own.objectId) => {
        p.activate(p.cards(demolition, { zone: "hand" })[0]!, {
          reservePayment: pay(3),
          targets: { "target-1": [target] },
        });
        passEffectsStack(game);
      };
      fire(other.objectId);
      expect(game.markedDamage(other.objectId)).toBe(3);
      fire(own.objectId);
      expect(game.markedDamage(own.objectId)).toBe(expired ? 5 : 4);
      fire(own.objectId);
      expect(game.markedDamage(own.objectId)).toBe(expired ? 8 : 7);
    });
