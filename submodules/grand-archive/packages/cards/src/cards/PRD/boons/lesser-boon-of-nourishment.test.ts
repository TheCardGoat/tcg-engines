import { copies } from "../../../testing/card-scenario.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { cooktechKnife } from "../items/cooktech-knife.ts";
import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import type { GrandArchivePantheonPlayerSetup } from "@tcg/grand-archive-engine/runtime";
import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { greaterBoonOfHorses } from "../../PP1/boons/greater-boon-of-horses.ts";
import { pantheonBarrier } from "../../PP1/tokens/pantheon-barrier.ts";
import { hotCake } from "../items/hot-cake.ts";
import { lesserBoonOfNourishment } from "./lesser-boon-of-nourishment.ts";

/** @covers TEAB07h5C8-a2 */
for (const actor of ["player-one", "player-two", "player-three"])
  for (const targetIndex of [0, 1])
    it(`${actor}: gives Food to opponent ${targetIndex + 1} and draws into memory`, () => {
      const champion = enableAllTestElements(lineageTestChampion("Nourishment test", 0));
      const setup = (id: string): GrandArchivePantheonPlayerSetup => ({
        id,
        name: id,
        startingChampionDefinitionId: champion.canonicalId,
        mainDeck: [
          { definitionId: woodlandSquirrels.canonicalId, count: 30 },
          { definitionId: hotCake.canonicalId, count: 30 },
        ],
        materialDeck: [{ definitionId: champion.canonicalId, count: 1 }],
        pantheon: {
          lesserBoonDefinitionId: lesserBoonOfNourishment.canonicalId,
          greaterBoonDefinitionId: greaterBoonOfHorses.canonicalId,
          barrierDefinitionId: pantheonBarrier.canonicalId,
        },
      });
      const ids = ["player-one", "player-two", "player-three"];
      const game = GrandArchiveTestEngine.start(
        [
          champion,
          woodlandSquirrels,
          hotCake,
          lesserBoonOfNourishment,
          greaterBoonOfHorses,
          pantheonBarrier,
        ],
        {
          mode: "pantheon",
          firstPlayerId: actor,
          randomSeed: 23,
          players: [setup(ids[0]!), setup(ids[1]!), setup(ids[2]!)],
        },
        { validateDeckConstruction: false, skipPregameForTests: true },
      );
      const p = game.player(actor),
        q = game.player(ids.filter((id) => id !== actor)[targetIndex]!);
      for (let n = 0; n < 15 && p.zone("hand").length < 11; n++)
        advanceToMain(game, actor, game.state.turn.number);
      expect(p.zone("hand").length).toBeGreaterThanOrEqual(11);
      const pay = (n: number, exclude?: string) =>
        p
          .zone("hand")
          .filter((c) => c.objectId !== exclude)
          .slice(0, n)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
      const source = p.card(lesserBoonOfNourishment, { zone: "pantheon" });
      p.execute({ move: "bestow-boon", cardId: source.objectId, reservePayment: pay(4) });
      passEffectsStack(game);
      expect(game.state.decision).toBeNull();
      const food = p.cards(hotCake, { zone: "hand" })[0]!;
      expect(food).toBeDefined();
      p.activate(food, { reservePayment: pay(3, food.objectId) });
      passEffectsStack(game);
      expect(game.state.objects[food.objectId]!.zone).toBe("field");
      while (p.zone("hand").length < 3) advanceToMain(game, actor, game.state.turn.number);
      const opts = {
        reservePayment: pay(2),
        targets: { "target-opponent": [q.id], "target-food": [food.objectId] },
      };
      const before = structuredClone(game.state);
      for (const bad of [
        { ...opts, targets: { ...opts.targets, "target-opponent": [p.id] } },
        { ...opts, targets: { ...opts.targets, "target-food": [p.card(champion).objectId] } },
        { ...opts, reservePayment: pay(1) },
        { ...opts, reservePayment: pay(3) },
      ]) {
        expect(() => p.activateAbility(source, "TEAB07h5C8-a2", bad)).toThrow();
        expect(game.state).toEqual(before);
      }
      const top = p.zone("main-deck")[0]!,
        memory = p.zone("memory").length;
      p.activateAbility(source, "TEAB07h5C8-a2", opts);
      expect(game.state.objects[food.objectId]!.controllerId).toBe(p.id);
      expect(p.zone("memory")).toHaveLength(memory + 2);
      passEffectsStack(game);
      expect(game.state.objects[food.objectId]!.controllerId).toBe(q.id);
      expect(p.zone("memory")).toHaveLength(memory + 3);
      expect(p.zone("memory").at(-1)!.objectId).toBe(top.objectId);
    });

/** @covers TEAB07h5C8-a1 */
for (const [probe, index] of [
  [hotCake, 0],
  [cooktechKnife, 12],
  [cooktechKnife, 13],
  [woodlandSquirrels, 0],
] as const)
  it(`scavenges through the first thirteen only for Kitchen or Food, ${probe.slug} at ${index + 1}`, () => {
    const { p, q, bestow } = pantheon(lesserBoonOfNourishment, {
      reserve: 4,
      zones: {
        "main-deck": [...copies(index), probe, ...copies(15 - index)],
      },
    });
    const initial = p.zone("main-deck"),
      opponent = q.zone("main-deck");
    bestow(4);
    const found = index < 13 && probe !== woodlandSquirrels;
    const revealed = found ? index + 1 : 13;
    expect(p.zone("hand")).toEqual(found ? [initial[index]] : []);
    expect(p.zone("main-deck").slice(0, initial.length - revealed)).toEqual(
      initial.slice(revealed),
    );
    expect(
      p
        .zone("main-deck")
        .slice(initial.length - revealed)
        .map((c) => c.objectId)
        .sort(),
    ).toEqual(
      initial
        .slice(0, found ? index : revealed)
        .map((c) => c.objectId)
        .sort(),
    );
    expect(q.zone("main-deck")).toEqual(opponent);
  });
