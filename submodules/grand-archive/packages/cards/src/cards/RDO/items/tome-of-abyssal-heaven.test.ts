import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack, advanceToPhase } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { crimsonRupture } from "../actions/crimson-rupture.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import {
  GrandArchiveTestEngine,
  grandArchiveObjectActiveKeywords,
} from "@tcg/grand-archive-engine/testing";
import { describe, expect, it } from "vitest";
import { tomeOfAbyssalHeaven } from "./tome-of-abyssal-heaven.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  grantTestChampionLevel,
} from "../../../testing/class-bonus-test-champion.ts";

/** @covers igmC01eEZn-a1 */
describe("Tome of Abyssal Heaven — page counters at entry", () => {
  for (const damage of [0, 1, 8, 10])
    it(`uses ${damage} current champion damage, including damage dealt after announcement`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(tomeOfAbyssalHeaven, true, "activation-discount"),
      );
      const opponent = enableAllTestElements(
        grantTestChampionLevel(
          createClassBonusTestChampion(fireball, true, "activation-discount"),
          Math.max(0, damage - 1),
        ),
      );
      const game = GrandArchiveTestEngine.startFixture({
        phase: "materialize",
        playerOne: {
          champion,
          zones: {
            "material-deck": [tomeOfAbyssalHeaven],
            memory: [woodlandSquirrels],
            "main-deck": [woodlandSquirrels],
          },
        },
        playerTwo: {
          champion: opponent,
          zones: { hand: [fireball, woodlandSquirrels, woodlandSquirrels] },
        },
      });
      const p = game.player("player-one"),
        q = game.player("player-two");
      const tome = p.card(tomeOfAbyssalHeaven),
        hero = p.card(champion);
      p.materialize(tome);
      expect(game.state.objects[hero.objectId]!.damage).toBe(0);
      expect(game.state.objects[tome.objectId]!.counters["named:page"] ?? 0).toBe(0);
      if (damage) {
        p.pass();
        q.activate(fireball, {
          targets: { "target-1": [hero.objectId] },
          reservePayment: q
            .cards(woodlandSquirrels, { zone: "hand" })
            .map((c) => ({ kind: "card", cardId: c.objectId })),
        });
      }
      for (let step = 0; step < 12 && game.state.objects[tome.objectId]!.zone !== "field"; step++) {
        const wait = game.waitState();
        if (wait.kind !== "opportunity") throw new Error(`Unexpected wait ${wait.kind}`);
        game.player(wait.playerId).pass();
      }
      expect(game.state.objects[tome.objectId]!.zone).toBe("field");
      expect(game.state.objects[hero.objectId]!.damage).toBe(damage);
      expect(game.state.objects[tome.objectId]!.counters["named:page"] ?? 0).toBe(damage);
      expect(game.state.objects[q.card(opponent).objectId]!.damage).toBe(0);
    });
});

/** @covers igmC01eEZn-a2 */
it("protects the other friendly objects from Spells, then stops protecting them on removal", () => {
  const { p, q, game, object, pay } = cardScenario(tomeOfAbyssalHeaven, {
    reserve: 6,
    zones: {
      field: [tomeOfAbyssalHeaven, giantTortoise, trainingSword],
      hand: [crimsonRupture, nascentBlast],
    },
    opponent: { field: [giantTortoise] },
  });
  const hero = p.zone("field")[0]!,
    ally = p.card(giantTortoise),
    source = p.card(tomeOfAbyssalHeaven);
  const blast = (target: typeof source) =>
    p.activate(nascentBlast, {
      reservePayment: pay(3),
      targets: { "target-1": [target.objectId] },
    });
  for (const target of [hero, ally]) expect(() => blast(target)).toThrow();
  expect(
    grandArchiveObjectActiveKeywords(game.program, game.state, object(q.card(giantTortoise))).some(
      (k) => k.name === "spellshroud",
    ),
  ).toBe(false);
  const destroy = (target: typeof source) =>
    p.activate(crimsonRupture, {
      reservePayment: pay(3),
      targets: { "target-1": [target.objectId] },
    });
  expect(() => destroy(p.card(trainingSword))).toThrow();
  destroy(source);
  passEffectsStack(game);
  expect(object(source).zone).toBe("banishment");
  blast(ally);
  passEffectsStack(game);
  expect(game.markedDamage(ally.objectId)).toBe(3);
});

/** @covers igmC01eEZn-a3 */
for (const n of [0, 7, 8, 9, 16])
  it(`requires eight pages to draw and survive the recollection, pages=${n}`, () => {
    const setup = entryConditionResponse("tome-pages", {
      kind: "add-counter",
      subject: {
        kind: "each",
        collection: {
          zones: ["field"],
          player: "controller",
          filter: { kind: "type", oneOf: ["ITEM"] },
        },
      },
      counter: { named: "page" },
      amount: n,
    });
    const { p, game, object } = cardScenario(tomeOfAbyssalHeaven, {
      zones: { field: [tomeOfAbyssalHeaven], hand: [setup], "main-deck": copies(4) },
      opponent: { "main-deck": copies(4) },
    });
    const source = p.card(tomeOfAbyssalHeaven),
      draw = p.zone("main-deck")[0]!;
    p.activate(setup);
    passEffectsStack(game);
    expect(object(source).counters["named:page"] ?? 0).toBe(n);
    advanceToPhase(game, p.id, "recollection", game.state.turn.number);
    passEffectsStack(game);
    expect(game.state.players[p.id]!.lost).toBe(n < 8);
    expect(object(draw).zone).toBe(n < 8 ? "main-deck" : "hand");
    if (n >= 8) expect(object(source).counters["named:page"] ?? 0).toBe(n - 8);
  });
