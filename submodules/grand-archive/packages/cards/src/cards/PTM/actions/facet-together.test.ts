import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  deriveGrandArchiveNumericProperty,
  type GrandArchiveObjectId,
} from "@tcg/grand-archive-engine/runtime";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { facetTogether } from "./facet-together.ts";
import { fracturedMemories } from "../../P25/masteries/fractured-memories.ts";
import { merlinMemoriteVassal } from "../champions/merlin-memorite-vassal.ts";
import { memoriteBlade } from "../tokens/memorite-blade.ts";
import { memoriteShardwing } from "../tokens/memorite-shardwing.ts";
import { spiritOfWind } from "../../DOA/champions/spirit-of-wind.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";

function fixture(mastery = true) {
  const game = GrandArchiveTestEngine.startFixture({
    definitions: [fracturedMemories],
    phase: mastery ? "materialize" : "main",
    playerOne: {
      id: "p1",
      champion: spiritOfWind,
      zones: {
        "material-deck": [merlinMemoriteVassal],
        field: [memoriteBlade, memoriteShardwing, trainingSword, woodlandSquirrels],
        hand: [facetTogether, ...Array.from({ length: 8 }, () => woodlandSquirrels)],
        memory: [woodlandSquirrels],
        "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
      },
    },
    playerTwo: {
      id: "p2",
      champion: spiritOfWind,
      zones: {
        field: [memoriteBlade, trainingSword],
        "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
      },
    },
  });
  const p = game.player("p1");
  if (mastery) {
    p.materialize(merlinMemoriteVassal);
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", false);
    passEffectsStack(game);
    advanceToMain(game, p.id);
    expect(game.state.players[p.id]?.mastery?.name).toBe("Fractured Memories");
  }
  return game;
}
function power(game: GrandArchiveTestEngine, id: GrandArchiveObjectId) {
  const object = game.state.objects[id]!;
  return deriveGrandArchiveNumericProperty(object, "power", {
    program: game.program,
    state: game.state,
    controllerId: object.controllerId,
    bindings: {},
  });
}
function announcement(game: GrandArchiveTestEngine, target: GrandArchiveObjectId) {
  const p = game.player("p1");
  return {
    move: "activate-card" as const,
    cardId: p.card(facetTogether).objectId,
    targets: { "target-weapon": [target] },
    reservePayment: [
      { kind: "card" as const, cardId: p.cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId },
    ],
  };
}
function begin(game: GrandArchiveTestEngine, target: GrandArchiveObjectId) {
  advanceToMain(game, game.player("p2").id);
  game.player("p2").pass();
  game.player("p1").execute(announcement(game, target));
  passEffectsStack(game);
  expect(game.state.decision?.kind).toBe("resolve-effect-choice");
}

/** @covers XmsEbk19Iu-a1 */
describe("Facet Together — opposing-turn activation", () => {
  it("rejects its controller's turn atomically, then accepts the same target on an opponent's turn", () => {
    const game = fixture(),
      p = game.player("p1"),
      target = p.card(trainingSword).objectId;
    const before = structuredClone(game.state);
    p.expectFailure(announcement(game, target));
    expect(game.state).toEqual(before);
    begin(game, target);
    answerDecision(game, "resolve-effect-choice", []);
    passEffectsStack(game);
    expect(game.state.stack).toHaveLength(0);
    expect(game.state.decision).toBeNull();
  });
});

/** @covers XmsEbk19Iu-a2 */
describe("Facet Together — sacrifice count and next-turn power", () => {
  it.each([0, 1, 2])(
    "counts %s actually sacrificed Memorites for both power and mastery, across restoration",
    (count) => {
      const game = fixture(),
        p = game.player("p1"),
        target = p.card(trainingSword).objectId;
      const ids = [p.card(memoriteBlade).objectId, p.card(memoriteShardwing).objectId];
      begin(game, target);
      const copy = GrandArchiveTestEngine.fromState(
        game.program,
        restoreGrandArchiveMatchSnapshot(
          game.program,
          JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
        ),
      );
      for (const current of [game, copy]) {
        answerDecision(current, "resolve-effect-choice", ids.slice(0, count));
        passEffectsStack(current);
        expect(current.state.stack).toHaveLength(0);
        expect(current.state.decision).toBeNull();
        expect(power(current, target)).toBe(1 + count);
        expect(current.state.players[p.id]?.mastery?.counters["named:sheen"] ?? 0).toBe(count);
        for (let i = 0; i < ids.length; i++)
          expect(current.state.zones[p.id].field.includes(ids[i]!)).toBe(i >= count);
      }
      expect(copy.state).toEqual(game.state);
      const turn = game.state.turn.number;
      advanceToMain(game, p.id, turn);
      expect(power(game, target)).toBe(1 + count);
      advanceToMain(game, game.player("p2").id, turn);
      expect(power(game, target)).toBe(1);
      expect(game.state.players[p.id]?.mastery?.counters["named:sheen"] ?? 0).toBe(count);
    },
  );
  it("can sacrifice the targeted Memorite weapon and still put counters on the mastery", () => {
    const game = fixture(),
      p = game.player("p1"),
      target = p.card(memoriteBlade).objectId;
    begin(game, target);
    answerDecision(game, "resolve-effect-choice", [target]);
    passEffectsStack(game);
    expect(game.state.zones[p.id].field).not.toContain(target);
    expect(game.state.players[p.id]?.mastery?.counters["named:sheen"]).toBe(1);
    expect(game.state.stack).toHaveLength(0);
    expect(game.state.decision).toBeNull();
  });
  it("gives the weapon power without granting a missing mastery", () => {
    const game = fixture(false),
      p = game.player("p1"),
      target = p.card(trainingSword).objectId;
    begin(game, target);
    answerDecision(game, "resolve-effect-choice", [p.card(memoriteShardwing).objectId]);
    passEffectsStack(game);
    expect(power(game, target)).toBe(2);
    expect(game.state.players[p.id]?.mastery).toBeUndefined();
    expect(game.state.stack).toHaveLength(0);
    expect(game.state.decision).toBeNull();
  });
  it("rejects non-Memorites, opposing Memorites, non-field objects and duplicate identities atomically", () => {
    const game = fixture(),
      p = game.player("p1"),
      target = p.card(trainingSword).objectId;
    begin(game, target);
    const fuel = p.card(memoriteShardwing).objectId,
      before = structuredClone(game.state);
    for (const ids of [
      [target],
      [p.card(woodlandSquirrels, { zone: "field" }).objectId],
      [game.player("p2").card(memoriteBlade).objectId],
      [fuel, fuel],
      [p.cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId],
    ]) {
      expect(() => answerDecision(game, "resolve-effect-choice", ids)).toThrow();
      expect(game.state).toEqual(before);
    }
    answerDecision(game, "resolve-effect-choice", [fuel]);
    passEffectsStack(game);
    expect(power(game, target)).toBe(2);
  });
  it("requires a weapon controlled by the caster", () => {
    const game = fixture(),
      p = game.player("p1");
    advanceToMain(game, game.player("p2").id);
    game.player("p2").pass();
    const before = structuredClone(game.state);
    for (const target of [
      game.player("p2").card(trainingSword).objectId,
      p.card(woodlandSquirrels, { zone: "field" }).objectId,
    ]) {
      p.expectFailure(announcement(game, target));
      expect(game.state).toEqual(before);
    }
  });
});
