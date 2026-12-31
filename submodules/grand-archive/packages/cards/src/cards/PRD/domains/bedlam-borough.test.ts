import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { powercell } from "../../MRC/tokens/powercell.ts";
import { bedlamBorough } from "./bedlam-borough.ts";

/** @covers GXNyEp2Fju-a1 */
for (const actor of ["p1", "p2"])
  for (const emptyDeck of [false, true])
    it(`${actor}: three rested Powercells, then sacrifice and draw; empty=${emptyDeck}`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(bedlamBorough, false, "activation-discount"),
      );
      const wake = entryConditionResponse("bedlam-wake-domain", {
        kind: "wake",
        subject: {
          kind: "each",
          collection: {
            zones: ["field"],
            player: "controller",
            filter: { kind: "type", oneOf: ["DOMAIN"] },
          },
        },
      });
      const owner = {
        champion,
        zones: {
          field: [bedlamBorough],
          hand: [wake, wake, wake, ...Array.from({ length: 8 }, () => woodlandSquirrels)],
          "main-deck": emptyDeck ? [] : [woodlandSquirrels, woodlandSquirrels],
        },
      };
      const foe = { champion, zones: { field: [powercell], "main-deck": [woodlandSquirrels] } };
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      let p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1");
      const source = p.card(bedlamBorough),
        pay = (n: number) =>
          game
            .player(actor)
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, n)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
      const before = structuredClone(game.state);
      expect(() =>
        p.activateAbility(source, "GXNyEp2Fju-a1", { reservePayment: pay(1) }),
      ).toThrow();
      expect(game.state).toEqual(before);
      for (let n = 1; n <= 4; n++) {
        p.activateAbility(source, "GXNyEp2Fju-a1", { reservePayment: pay(2) });
        expect(game.state.objects[source.objectId]!.cascadeCounts["GXNyEp2Fju-a1"]).toBe(n);
        expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
        expect(p.cards(powercell, { zone: "field" })).toHaveLength(n - 1);
        const top = p.zone("main-deck")[0];
        game = restoreImbuedEntry(game);
        p = game.player(actor);
        q = game.player(q.id);
        passEffectsStack(game);
        expect(q.cards(powercell, { zone: "field" })).toHaveLength(1);
        if (n < 4) {
          expect(p.cards(powercell, { zone: "field" })).toHaveLength(n);
          for (const cell of p.cards(powercell, { zone: "field" }))
            expect(game.state.objects[cell.objectId]!.states.has("rested")).toBe(true);
          expect(game.state.objects[source.objectId]!.zone).toBe("field");
          p.activate(p.cards(wake, { zone: "hand" })[0]!);
          passEffectsStack(game);
          expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(false);
        } else {
          expect(game.state.objects[source.objectId]!.zone).toBe("graveyard");
          expect(game.state.players[p.id]!.lost).toBe(emptyDeck);
          if (top) expect(game.state.objects[top.objectId]!.zone).toBe("hand");
        }
      }
    });
