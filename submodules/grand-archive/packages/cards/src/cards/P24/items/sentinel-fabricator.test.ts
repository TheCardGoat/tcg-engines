import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { automatonDrone } from "../../ALC/tokens/automaton-drone.ts";
import { sentinelFabricator } from "./sentinel-fabricator.ts";

/** @covers j68m69iq4d-a1 */
for (const actor of ["p1", "p2"])
  for (const existing of [false, true])
    it(`${actor}: summons awake Drones with one buff counter, existing=${existing}`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(sentinelFabricator, false, "activation-discount"),
      );
      const deck = Array.from({ length: 8 }, () => woodlandSquirrels);
      const owner = {
        champion,
        zones: {
          field: [sentinelFabricator, ...(existing ? [automatonDrone] : [])],
          hand: Array.from({ length: 6 }, () => woodlandSquirrels),
          "main-deck": deck,
        },
      };
      const foe = { champion, zones: { field: [automatonDrone], "main-deck": deck } };
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      let p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1");
      const source = p.card(sentinelFabricator),
        old = p.cards(automatonDrone, { zone: "field" }).map((c) => c.objectId),
        opposing = q.card(automatonDrone);
      const pay = (n: number) =>
        game
          .player(actor)
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, n)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
      const before = structuredClone(game.state);
      expect(() =>
        p.activateAbility(source, "j68m69iq4d-a1", { reservePayment: pay(2) }),
      ).toThrow();
      expect(game.state).toEqual(before);
      for (let n = 1; n <= 2; n++) {
        p.activateAbility(source, "j68m69iq4d-a1", { reservePayment: pay(3) });
        expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
        expect(p.cards(automatonDrone, { zone: "field" })).toHaveLength(old.length + n - 1);
        game = restoreImbuedEntry(game);
        p = game.player(actor);
        q = game.player(q.id);
        passEffectsStack(game);
        const tokens = p
          .cards(automatonDrone, { zone: "field" })
          .filter((c) => !old.includes(c.objectId));
        expect(tokens).toHaveLength(n);
        for (const token of tokens) {
          expect(game.state.objects[token.objectId]!.isToken).toBe(true);
          expect(game.state.objects[token.objectId]!.states.has("rested")).toBe(false);
          expect(game.state.objects[token.objectId]!.counters.buff).toBe(1);
        }
        for (const id of old) expect(game.state.objects[id]!.counters.buff ?? 0).toBe(0);
        expect(game.state.objects[opposing.objectId]!.counters.buff ?? 0).toBe(0);
        if (n === 1) {
          const rested = structuredClone(game.state);
          expect(() =>
            p.activateAbility(source, "j68m69iq4d-a1", { reservePayment: pay(3) }),
          ).toThrow();
          expect(game.state).toEqual(rested);
          advanceToMain(game, actor, game.state.turn.number);
        }
      }
    });
