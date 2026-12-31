import { describe, expect, it } from "vitest";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { polarisTwinklingCauldron } from "./polaris-twinkling-cauldron.ts";
import { arisannaHerbalistProdigy } from "../../ALC/champions/arisanna-herbalist-prodigy.ts";
import { manaroot } from "../../ALC/tokens/manaroot.ts";
import { cosmicBolt } from "../../SP4/actions/cosmic-bolt.ts";
import { spiritOfFire } from "../../DOA/champions/spirit-of-fire.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { grayWolf } from "../../DOA/allies/gray-wolf.ts";
import { crystalOfEmpowerment } from "../../DOA/items/crystal-of-empowerment.ts";
import { soothingPotion } from "../../RDO/items/soothing-potion.ts";

/** @covers 41t71u4bzz-a1 */
describe("Polaris — Arisanna activation permission and rested entry", () => {
  it.each([true, false])("activates from the material deck only with Arisanna: %s", (bonus) => {
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        id: "p1",
        champion: spiritOfFire,
        lineage: bonus ? [arisannaHerbalistProdigy] : [],
        zones: {
          "material-deck": [polarisTwinklingCauldron],
          memory: [woodlandSquirrels, grayWolf],
        },
      },
      playerTwo: { id: "p2", champion: spiritOfFire },
    });
    const p = game.player("p1");
    const source = p.card(polarisTwinklingCauldron);
    const before = structuredClone(game.state);
    const command = { move: "activate-card", cardId: source.objectId } as const;
    if (!bonus) {
      p.expectFailure(command);
      expect(game.state).toEqual(before);
      return;
    }
    p.execute(command);
    expect(game.state.stack.at(-1)?.kind).toBe("card-activation");
    expect(p.zone("memory")).toHaveLength(1);
    passEffectsStack(game);
    expect(game.state.stack).toHaveLength(0);
    expect(game.state.objects[source.objectId]?.zone).toBe("field");
    expect(game.state.objects[source.objectId]?.states.has("rested")).toBe(true);
  });
  it.each([true, false])("natural materialization enters awake, Arisanna=%s", (bonus) => {
    const game = GrandArchiveTestEngine.startFixture({
      phase: "materialize",
      playerOne: {
        id: "p1",
        champion: spiritOfFire,
        lineage: bonus ? [arisannaHerbalistProdigy] : [],
        zones: {
          "material-deck": [polarisTwinklingCauldron],
          memory: [woodlandSquirrels],
        },
      },
      playerTwo: { id: "p2", champion: spiritOfFire },
    });
    const p = game.player("p1");
    const source = p.card(polarisTwinklingCauldron);
    p.materialize(source);
    passEffectsStack(game);
    expect(game.state.stack).toHaveLength(0);
    expect(p.zone("memory")).toHaveLength(0);
    expect(game.state.objects[source.objectId]?.zone).toBe("field");
    expect(game.state.objects[source.objectId]?.states.has("rested")).toBe(false);
  });
  it.each(["unpaid", "graveyard"] as const)("rejects %s activation atomically", (mode) => {
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        id: "p1",
        champion: spiritOfFire,
        lineage: [arisannaHerbalistProdigy],
        zones: {
          [mode === "graveyard" ? "graveyard" : "material-deck"]: [polarisTwinklingCauldron],
          memory: mode === "unpaid" ? [] : [woodlandSquirrels],
        },
      },
      playerTwo: { id: "p2", champion: spiritOfFire },
    });
    const before = structuredClone(game.state);
    const p = game.player("p1");
    p.expectFailure({ move: "activate-card", cardId: p.card(polarisTwinklingCauldron).objectId });
    expect(game.state).toEqual(before);
  });
});

/** @covers 41t71u4bzz-a2 */
describe("Polaris — age from sacrificed Herbs", () => {
  it("does not count sacrificing a non-Herb item", () => {
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        id: "p1",
        champion: spiritOfFire,
        zones: {
          field: [polarisTwinklingCauldron, soothingPotion],
          "main-deck": [woodlandSquirrels],
        },
      },
      playerTwo: { id: "p2", champion: spiritOfFire },
    });
    const p = game.player("p1");
    const source = p.card(polarisTwinklingCauldron);
    p.activateAbility(soothingPotion, "gnYM2V6TTw-a2");
    expect(game.state.stack.filter((item) => item.kind === "triggered-ability")).toHaveLength(0);
    passEffectsStack(game);
    expect(game.state.stack).toHaveLength(0);
    expect(game.state.objects[source.objectId]?.counters["named:age"] ?? 0).toBe(0);
  });
  it.each([
    { actor: "p1", inactive: false, banish: false, expected: 1 },
    { actor: "p2", inactive: false, banish: false, expected: 0 },
    { actor: "p1", inactive: true, banish: false, expected: 0 },
    { actor: "p1", inactive: false, banish: true, expected: 0 },
  ])(
    "checks sacrifice controller, event, and source zone: %o",
    ({ actor, inactive, banish, expected }) => {
      const game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p2" ? "playerTwo" : "playerOne",
        playerOne: {
          id: "p1",
          champion: spiritOfFire,
          zones: {
            field: [
              ...(inactive ? [] : [polarisTwinklingCauldron]),
              manaroot,
              crystalOfEmpowerment,
            ],
            graveyard: inactive ? [polarisTwinklingCauldron] : [],
          },
        },
        playerTwo: { id: "p2", champion: spiritOfFire, zones: { field: [manaroot] } },
      });
      const source = game.player("p1").card(polarisTwinklingCauldron);
      game
        .player(actor)
        .activateAbility(
          banish ? crystalOfEmpowerment : manaroot,
          banish ? "dmfoA7jOjy-a1" : "5joh300z2s-a1",
        );
      expect(game.state.objects[source.objectId]?.counters["named:age"] ?? 0).toBe(0);
      expect(
        game.state.stack.filter(
          (entry) => entry.kind === "triggered-ability" && entry.ability.id === "41t71u4bzz-a2",
        ),
      ).toHaveLength(expected);
      passEffectsStack(game);
      expect(game.state.stack).toHaveLength(0);
      expect(game.state.objects[source.objectId]?.counters["named:age"] ?? 0).toBe(expected);
    },
  );
});

/** @covers 41t71u4bzz-a3 */
describe("Polaris — last-known age damage and Cosmic Bolt generation", () => {
  it("cannot pay REST immediately after material-deck activation", () => {
    const game = GrandArchiveTestEngine.startFixture({
      definitions: [cosmicBolt],
      playerOne: {
        id: "p1",
        champion: spiritOfFire,
        lineage: [arisannaHerbalistProdigy],
        zones: {
          "material-deck": [polarisTwinklingCauldron],
          memory: [woodlandSquirrels],
        },
      },
      playerTwo: { id: "p2", champion: spiritOfFire },
    });
    const p = game.player("p1"),
      source = p.card(polarisTwinklingCauldron);
    p.activate(source);
    passEffectsStack(game);
    expect(game.state.objects[source.objectId]?.states.has("rested")).toBe(true);
    const before = structuredClone(game.state);
    const failure = p.expectFailure({
      move: "activate-ability",
      sourceId: source.objectId,
      abilityId: "41t71u4bzz-a3",
      variables: { Y: 0 },
    });
    expect(failure.message).toMatch(/rest/i);
    expect(game.state).toEqual(before);
  });
  it.each([
    { age: 0, generated: 0 },
    { age: 1, generated: 0 },
    { age: 2, generated: 1 },
    { age: 2, generated: 2 },
  ])("resolves after restore: %o", ({ age, generated }) => {
    let game = GrandArchiveTestEngine.startFixture({
      definitions: [cosmicBolt],
      playerOne: {
        id: "p1",
        champion: spiritOfFire,
        lineage: [arisannaHerbalistProdigy],
        zones: {
          field: [
            polarisTwinklingCauldron,
            giantTortoise,
            ...Array.from({ length: age }, () => manaroot),
          ],
          "main-deck": [woodlandSquirrels],
        },
      },
      playerTwo: { id: "p2", champion: spiritOfFire, zones: { field: [giantTortoise, grayWolf] } },
    });
    for (const herb of game.player("p1").cards(manaroot)) {
      game.player("p1").activateAbility(herb, "5joh300z2s-a1");
      passEffectsStack(game);
      expect(game.state.stack).toHaveLength(0);
    }
    const source = game.player("p1").card(polarisTwinklingCauldron);
    expect(game.state.objects[source.objectId]?.counters["named:age"] ?? 0).toBe(age);
    const before = structuredClone(game.state);
    game.player("p1").expectFailure({
      move: "activate-ability",
      sourceId: source.objectId,
      abilityId: "41t71u4bzz-a3",
      variables: { Y: age + 1 },
    });
    expect(game.state).toEqual(before);
    game.player("p1").activateAbility(source, "41t71u4bzz-a3", { variables: { Y: generated } });
    expect(game.state.objects[source.objectId]?.zone).toBe("banishment");
    expect(game.player("p1").cards(cosmicBolt)).toHaveLength(0);
    game = GrandArchiveTestEngine.fromState(
      game.program,
      restoreGrandArchiveMatchSnapshot(
        game.program,
        JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
      ),
    );
    passEffectsStack(game);
    expect(game.state.stack).toHaveLength(0);
    for (const id of ["p1", "p2"]) {
      const p = game.player(id);
      expect(game.markedDamage(p.card(giantTortoise).objectId)).toBe(age);
      expect(game.markedDamage(p.card(spiritOfFire).objectId)).toBe(0);
    }
    const wolf = game.player("p2").card(grayWolf);
    expect(game.state.objects[wolf.objectId]?.zone).toBe(age === 2 ? "graveyard" : "field");
    expect(game.player("p1").cards(cosmicBolt, { zone: "main-deck" })).toHaveLength(generated);
    expect(game.player("p1").zone("main-deck")).toHaveLength(1 + generated);
  });
  it("requires the Cleric class bonus", () => {
    const game = GrandArchiveTestEngine.startFixture({
      definitions: [cosmicBolt],
      playerOne: { id: "p1", champion: spiritOfFire, zones: { field: [polarisTwinklingCauldron] } },
      playerTwo: { id: "p2", champion: spiritOfFire },
    });
    const before = structuredClone(game.state);
    game.player("p1").expectFailure({
      move: "activate-ability",
      sourceId: game.player("p1").card(polarisTwinklingCauldron).objectId,
      abilityId: "41t71u4bzz-a3",
      variables: { Y: 0 },
    });
    expect(game.state).toEqual(before);
  });
});
