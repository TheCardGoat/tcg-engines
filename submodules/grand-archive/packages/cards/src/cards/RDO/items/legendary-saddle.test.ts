import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  requireSingleFace,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { blazingDestrier } from "../allies/blazing-destrier.ts";
import { floodwardSteed } from "../allies/floodward-steed.ts";
import { galesMare } from "../allies/gales-mare.ts";
import { legendarySaddle } from "./legendary-saddle.ts";

/** @covers AXE6sCzjZU-a2 */
for (const actor of ["p1", "p2"])
  for (const count of [0, 2, 3, 4])
    it(`${actor}: ${count} controlled Horse allies gate the draw`, () => {
      const champion = createClassBonusTestChampion(legendarySaddle, false, "activation-discount");
      const horses = [blazingDestrier, floodwardSteed, galesMare, blazingDestrier];
      const owner = {
        champion,
        zones: {
          field: [legendarySaddle, ...horses.slice(0, count), woodlandSquirrels],
          "main-deck": [woodlandSquirrels, woodlandSquirrels],
        },
      };
      const foe = {
        champion,
        zones: { field: horses, "main-deck": [woodlandSquirrels, woodlandSquirrels] },
      };
      const game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      const p = game.player(actor),
        q = game.player(actor === "p1" ? "p2" : "p1"),
        source = p.card(legendarySaddle);
      const before = structuredClone(game.state),
        top = p.zone("main-deck")[0]!,
        ownMemory = p.zone("memory"),
        oppositeMemory = q.zone("memory");
      if (count < 3) {
        expect(() => p.activateAbility(source, "AXE6sCzjZU-a2")).toThrow();
        expect(game.state).toEqual(before);
        return;
      }
      p.activateAbility(source, "AXE6sCzjZU-a2");
      expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
      expect(p.zone("memory")).toEqual(ownMemory);
      passEffectsStack(game);
      expect(p.zone("memory").map((c) => c.objectId)).toEqual([
        ...ownMemory.map((c) => c.objectId),
        top.objectId,
      ]);
      expect(q.zone("memory")).toEqual(oppositeMemory);
    });

/** @covers AXE6sCzjZU-a1 */
for (const actor of ["p1", "p2"])
  it(`${actor}: the entry permission survives the Saddle leaving and excludes non-Horses`, () => {
    const champion = createClassBonusTestChampion(legendarySaddle, false, "activation-discount");
    const advancedHorse = {
      ...blazingDestrier,
      canonicalId: "advanced-horse-fixture",
      slug: "advanced-horse-fixture",
      layout: {
        kind: "single-faced" as const,
        face: { ...requireSingleFace(blazingDestrier), elements: ["TERA" as const] },
      },
    };
    const owner = {
      champion,
      zones: {
        "material-deck": [legendarySaddle],
        field: [blazingDestrier, floodwardSteed, galesMare],
        hand: [
          blazingDestrier,
          advancedHorse,
          fireball,
          ...Array.from({ length: 6 }, () => woodlandSquirrels),
        ],
        "main-deck": [woodlandSquirrels, woodlandSquirrels],
      },
    };
    const foe = { champion, zones: { "main-deck": [woodlandSquirrels, woodlandSquirrels] } };
    const game = GrandArchiveTestEngine.startFixture({
      phase: "materialize",
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    const p = game.player(actor),
      q = game.player(actor === "p1" ? "p2" : "p1"),
      source = p.card(legendarySaddle);
    p.materialize(source);
    passEffectsStack(game);
    const wait = game.waitState();
    if (wait.kind === "materialization-choice") p.execute({ move: "skip-materialization" });
    for (let i = 0; i < 20 && game.state.turn.phase !== "main"; i++) {
      const w = game.waitState();
      if (w.kind !== "opportunity") throw new Error(`Unexpected ${w.kind}`);
      game.player(w.playerId).pass();
    }
    p.activateAbility(source, "AXE6sCzjZU-a2");
    passEffectsStack(game);
    const payment = p
      .cards(woodlandSquirrels, { zone: "hand" })
      .slice(0, 3)
      .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
    const before = structuredClone(game.state);
    expect(() =>
      p.activate(fireball, {
        reservePayment: payment,
        targets: { "target-1": [q.card(champion).objectId] },
      }),
    ).toThrow();
    expect(() => p.activate(advancedHorse, { reservePayment: payment })).toThrow();
    expect(game.state).toEqual(before);
    p.activate(p.card(blazingDestrier, { zone: "hand" }), { reservePayment: payment });
    passEffectsStack(game);
    expect(p.cards(blazingDestrier, { zone: "field" })).toHaveLength(2);
  });
