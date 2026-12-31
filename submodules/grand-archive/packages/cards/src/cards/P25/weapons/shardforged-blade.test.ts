import { sheenScenario } from "../../../testing/fractured-memories-fixture.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { seepIntoTheMind } from "../actions/seep-into-the-mind.ts";
import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  previewGrandArchiveMaterialization,
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { shardforgedBlade } from "./shardforged-blade.ts";
import { memoriteBlade } from "../../PTM/tokens/memorite-blade.ts";
import { spiritOfFire } from "../../DOA/champions/spirit-of-fire.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import {
  advanceCombatToTrigger,
  passEffectsStack,
  answerDecision,
} from "../../../testing/decisions.ts";

function fixture(memory = false) {
  const game = GrandArchiveTestEngine.startFixture({
    phase: "materialize",
    playerOne: {
      id: "p1",
      champion: spiritOfFire,
      zones: {
        "material-deck": [shardforgedBlade, trainingSword],
        field: [memoriteBlade, woodlandSquirrels],
        hand: [memoriteBlade],
        memory: memory ? [woodlandSquirrels] : [],
      },
    },
    playerTwo: { id: "p2", champion: spiritOfFire, zones: { field: [memoriteBlade] } },
  });
  const p = game.player("p1");
  const source = p.card(shardforgedBlade).objectId;
  const fuel = p.card(memoriteBlade, { zone: "field" }).objectId;
  const contributions = (ids = [fuel]) => [
    {
      ruleId: `static:${source}:Y34Imzlr0n-a1:0`,
      costSelections: [ids],
    },
  ];
  return { game, p, source, fuel, contributions };
}

/** @covers Y34Imzlr0n-a1 */
describe("Shardforged Blade — Memorite memory payment", () => {
  it("also pays its own memory cost when the card is activated from hand", () => {
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        id: "p1",
        champion: spiritOfFire,
        zones: {
          hand: [shardforgedBlade],
          field: [memoriteBlade],
        },
      },
      playerTwo: { id: "p2", champion: spiritOfFire },
    });
    const p = game.player("p1"),
      source = p.card(shardforgedBlade).objectId,
      fuel = p.card(memoriteBlade).objectId;
    p.execute({
      move: "activate-card",
      cardId: source,
      paymentContributions: [
        {
          ruleId: `static:${source}:Y34Imzlr0n-a1:0`,
          costSelections: [[fuel]],
        },
      ],
    });
    expect(game.state.zones[p.id].field).not.toContain(fuel);
    passEffectsStack(game);
    expect(game.state.objects[source]?.zone).toBe("field");
    expect(game.state.decision).toBeNull();
    expect(game.state.stack).toHaveLength(0);
  });
  it("offers its contribution and a controlled Memorite choice without mutating the preview state", () => {
    const { game, p, source, fuel, contributions } = fixture();
    const before = structuredClone(game.state);
    const command = { move: "materialize", cardId: source } as const;
    const preview = previewGrandArchiveMaterialization(game.program, game.state, {
      playerId: p.id,
      expectedStateVersion: game.state.stateVersion,
      command,
    });
    expect(preview.status).toBe("incomplete");
    expect(preview.paymentSteps.at(-1)).toMatchObject({
      kind: "contribution-choice",
      options: [{ ruleId: contributions()[0]!.ruleId }],
    });
    const selection = previewGrandArchiveMaterialization(game.program, game.state, {
      playerId: p.id,
      expectedStateVersion: game.state.stateVersion,
      command: { ...command, paymentContributions: [{ ruleId: contributions()[0]!.ruleId }] },
    });
    expect(selection.status).toBe("incomplete");
    expect(selection.paymentSteps.at(-1)).toMatchObject({
      kind: "cost-selection",
      candidateIds: [fuel],
      minimum: 1,
      maximum: 1,
    });
    const ready = previewGrandArchiveMaterialization(game.program, game.state, {
      playerId: p.id,
      expectedStateVersion: game.state.stateVersion,
      command: { ...command, paymentContributions: contributions() },
    });
    expect(ready.status).toBe("ready");
    expect(game.state).toEqual(before);
    if (ready.status !== "ready") throw new Error(JSON.stringify(ready));
    p.execute(ready.command);
    expect(game.state.zones[p.id].field).not.toContain(fuel);
  });
  it("sacrifices a Memorite before stacking, without memory, and survives restoration", () => {
    const { game, p, source, fuel, contributions } = fixture();
    p.execute({ move: "materialize", cardId: source, paymentContributions: contributions() });
    expect(game.state.zones[p.id].field).not.toContain(fuel);
    expect(game.state.stack.some((item) => item.kind === "materialization")).toBe(true);
    expect(p.zone("memory")).toHaveLength(0);
    const copy = GrandArchiveTestEngine.fromState(
      game.program,
      restoreGrandArchiveMatchSnapshot(
        game.program,
        JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
      ),
    );
    for (const current of [game, copy]) {
      passEffectsStack(current);
      expect(current.state.decision).toBeNull();
      expect(current.state.stack).toHaveLength(0);
      expect(current.state.objects[source]?.zone).toBe("field");
      expect(current.state.objects[source]?.counters.durability).toBe(3);
    }
    expect(copy.state).toEqual(game.state);
  });
  it("can use ordinary memory without sacrificing or receiving a sacrifice prompt", () => {
    const { game, p, source, fuel } = fixture(true);
    p.execute({ move: "materialize", cardId: source });
    expect(p.zone("memory")).toHaveLength(0);
    passEffectsStack(game);
    expect(game.state.decision).toBeNull();
    expect(game.state.stack).toHaveLength(0);
    expect(game.state.objects[source]?.zone).toBe("field");
    expect(game.state.objects[fuel]?.zone).toBe("field");
  });
  it("keeps existing memory when electing the sacrifice contribution", () => {
    const { game, p, source, fuel, contributions } = fixture(true);
    p.execute({ move: "materialize", cardId: source, paymentContributions: contributions() });
    expect(p.zone("memory")).toHaveLength(1);
    expect(game.state.zones[p.id].field).not.toContain(fuel);
    passEffectsStack(game);
    expect(game.state.objects[source]?.zone).toBe("field");
    expect(game.state.decision).toBeNull();
  });
  it("rejects wrong ownership, zone, type, count, duplicate use and an unpaid cost atomically", () => {
    const { game, p, source, fuel, contributions } = fixture();
    const before = structuredClone(game.state);
    for (const ids of [
      [],
      [fuel, fuel],
      [p.card(woodlandSquirrels).objectId],
      [p.card(memoriteBlade, { zone: "hand" }).objectId],
      [game.player("p2").card(memoriteBlade).objectId],
    ]) {
      p.expectFailure({
        move: "materialize",
        cardId: source,
        paymentContributions: contributions(ids),
      });
      expect(game.state).toEqual(before);
    }
    p.expectFailure({
      move: "materialize",
      cardId: source,
      paymentContributions: [...contributions(), ...contributions()],
    });
    p.expectFailure({ move: "materialize", cardId: source });
    expect(game.state).toEqual(before);
  });
  it("does not contribute to another material card's payment", () => {
    const { game, p, contributions } = fixture();
    const before = structuredClone(game.state);
    p.expectFailure({
      move: "materialize",
      cardId: p.card(trainingSword).objectId,
      paymentContributions: contributions(),
    });
    expect(game.state).toEqual(before);
  });
});

/** @covers Y34Imzlr0n-a2 */
for (const marked of [true, false])
  for (const ally of [true, false])
    it(`gets two extra power only against a marked ally, marked=${marked}, ally=${ally}`, () => {
      const { game, p, q, hero, foe, pay, stat } = sheenScenario(0, {
        zones: { field: [shardforgedBlade], hand: [seepIntoTheMind] },
        opponent: { field: [giantTortoise] },
      });
      const target = ally ? q.card(giantTortoise) : foe,
        weapon = p.card(shardforgedBlade);
      if (marked) {
        p.activate(seepIntoTheMind, {
          reservePayment: pay(3),
          targets: { "target-player": [q.id] },
        });
        passEffectsStack(game);
        answerDecision(game, "resolve-effect-choice", [target.objectId]);
        passEffectsStack(game);
      }
      expect(stat(weapon, "power")).toBe(1);
      p.declareAttack(hero, target, { weaponIds: [weapon.objectId] });
      const expected = ally && marked ? 3 : 1;
      expect(stat(weapon, "power")).toBe(expected);
      if (!ally) {
        advanceCombatToTrigger(game, "UAJGQFbXjs-a11001");
        passEffectsStack(game);
        answerDecision(game, "resolve-optional-effect", false);
      }
      game.resolveCombatWithoutRetaliation();
      expect(game.markedDamage(target.objectId)).toBe(expected);
      expect(stat(weapon, "power")).toBe(1);
    });
