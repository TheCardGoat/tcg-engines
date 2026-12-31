import { directionTriggerFixture } from "../../../testing/currents-card-fixture.ts";
import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { resolveEntryTop } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { rootsOfTomorrow } from "../actions/roots-of-tomorrow.ts";
import { verdureOfPreservation } from "./verdure-of-preservation.ts";

/** @covers wCAIuvPOAT-a2 */
for (const actor of ["p1", "p2"])
  for (const count of [0, 4, 5, 6])
    it(`${actor}: ${count} preserved cards determine admission and Empower`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(verdureOfPreservation, false, "activation-discount"),
      );
      const owner = {
        champion,
        zones: {
          field: [verdureOfPreservation],
          hand: [
            ...Array.from({ length: count }, () => rootsOfTomorrow),
            ...Array.from({ length: 10 }, () => woodlandSquirrels),
          ],
          "main-deck": Array.from({ length: 15 }, () => woodlandSquirrels),
        },
      };
      const foe = {
        champion,
        zones: { "main-deck": Array.from({ length: 15 }, () => woodlandSquirrels) },
      };
      const game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      const p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1"),
        source = p.card(verdureOfPreservation);
      const pay = (n: number) =>
        p
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, n)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
      for (let i = 0; i < count; i++) {
        const root = p.cards(rootsOfTomorrow, { zone: "hand" })[0]!,
          top = p.zone("main-deck")[0]!;
        const wait = game.waitState();
        if (wait.kind !== "opportunity") throw new Error(`Expected opportunity, got ${wait.kind}`);
        if (wait.playerId !== actor) game.player(wait.playerId).pass();
        p.activate(root, { reservePayment: pay(1) });
        while (game.state.stack.some((item) => item.sourceId === root.objectId))
          resolveEntryTop(game);
        expect(game.state.objects[top.objectId]!.zone).toBe("material-deck");
        expect(game.state.objects[top.objectId]!.states.has("preserved")).toBe(true);
      }
      const wait = game.waitState();
      if (wait.kind !== "opportunity") throw new Error(`Expected opportunity, got ${wait.kind}`);
      if (wait.playerId !== actor) game.player(wait.playerId).pass();
      const before = structuredClone(game.state);
      if (count < 5) {
        expect(() =>
          p.activateAbility(source, "wCAIuvPOAT-a2", { reservePayment: pay(3) }),
        ).toThrow();
        expect(game.state).toEqual(before);
        return;
      }
      for (const n of [2, 4])
        expect(() =>
          p.activateAbility(source, "wCAIuvPOAT-a2", { reservePayment: pay(n) }),
        ).toThrow();
      expect(game.state).toEqual(before);
      p.activateAbility(source, "wCAIuvPOAT-a2", { reservePayment: pay(3) });
      expect(game.state.objects[source.objectId]!.zone).toBe("graveyard");
      expect(game.state.players[p.id]!.states.empower ?? 0).toBe(0);
      passEffectsStack(game);
      expect(game.state.players[p.id]!.states.empower).toBe(count * 2);
      expect(game.state.players[q.id]!.states.empower ?? 0).toBe(0);
    });

/** @covers wCAIuvPOAT-a1 */
for (const bonus of [true, false])
  for (const direction of ["east", "south", "west"] as const)
    it(`preserves only the top card on the next clockwise direction, Kongming=${bonus}, direction=${direction}`, () => {
      const { p, game, object, changeDirection } = directionTriggerFixture(
        { field: [verdureOfPreservation] },
        bonus,
      );
      const [top, next] = p.zone("main-deck"),
        preserved = bonus && direction === "east";
      changeDirection(direction);
      passEffectsStack(game);
      expect(game.state.decision).toBeNull();
      expect(object(top!).zone).toBe(preserved ? "material-deck" : "main-deck");
      expect(object(top!).states.has("preserved")).toBe(preserved);
      expect(object(next!).zone).toBe("main-deck");
    });
