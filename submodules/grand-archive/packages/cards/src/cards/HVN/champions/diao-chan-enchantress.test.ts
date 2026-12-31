import { describe, expect, it } from "vitest";
import { diaoChanEnchantress } from "./diao-chan-enchantress.ts";
import { proveOnEnterCounter } from "../../../testing/on-enter-counter.ts";
import {
  GrandArchiveTestEngine,
  type GrandArchiveTestCardDefinition,
} from "@tcg/grand-archive-engine/testing";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { criticalRecovery } from "../../MRC/actions/critical-recovery.ts";
import { automatedGardener } from "../../ALC/allies/automated-gardener.ts";
import { cardScenario, resumeScenario } from "../../../testing/card-scenario.ts";
import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { goldenRook } from "../../PTM/allies/golden-rook.ts";
import { freezingGambit } from "../../PTM/actions/freezing-gambit.ts";
import { royalLineDefense } from "../../RDO/actions/royal-line-defense.ts";
import { glimmeringRefusal } from "../../P25/actions/glimmering-refusal.ts";
import { horticounter } from "../../ALC/actions/horticounter.ts";
import { shimmeringRefraction } from "../actions/shimmering-refraction.ts";

/** @covers 00xbh8oc00-a1 */
describe("diaoChanEnchantress — entry counters", () => {
  proveOnEnterCounter({
    card: diaoChanEnchantress,
    abilityId: "00xbh8oc00-a1",
    counter: "named:glimmer",
    amount: 2,
    self: true,
  });
});

/** @covers 00xbh8oc00-a2 */
for (const actor of ["p1", "p2"])
  it(`${actor}: inherited ability activates a memory Reaction by removing glimmer`, () => {
    const starter = lineageTestChampion("Diao Chan", 0),
      active = lineageTestChampion("Diao Chan", 2),
      opponent = lineageTestChampion("Other", 0);
    const setup = entryConditionResponse("enchantress-glimmer", {
      kind: "add-counter",
      subject: { kind: "champion", player: "controller" },
      counter: { named: "glimmer" },
      amount: 2,
    });
    const owner = {
      champion: starter,
      lineage: [diaoChanEnchantress, active],
      zones: {
        field: [automatedGardener],
        hand: [setup, woodlandSquirrels, woodlandSquirrels],
        memory: [criticalRecovery, woodlandSquirrels],
        "main-deck": [woodlandSquirrels],
      },
    };
    const foe = {
      champion: opponent,
      zones: { memory: [criticalRecovery], "main-deck": [woodlandSquirrels] },
    };
    const game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerTwo" : "playerOne",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    const p = game.player(actor),
      q = game.player(actor === "p1" ? "p2" : "p1"),
      hero = p.card(starter),
      source = p.card(diaoChanEnchantress, { zone: "inner-lineage" }),
      target = p.card(automatedGardener);
    const opportunity = () => {
      const w = game.waitState();
      if (w.kind !== "opportunity") throw new Error(`Unexpected ${w.kind}`);
      if (w.playerId !== actor) game.player(w.playerId).pass();
    };
    opportunity();
    p.activate(setup);
    passEffectsStack(game);
    expect(game.state.objects[hero.objectId]!.counters["named:glimmer"]).toBe(2);
    opportunity();
    p.activateAbility(source, "00xbh8oc00-a2");
    expect(game.state.objects[hero.objectId]!.states.has("rested")).toBe(true);
    passEffectsStack(game);
    if (game.state.decision?.kind === "resolve-effect-choice") {
      const reaction = p.card(criticalRecovery, { zone: "memory" });
      const before = structuredClone(game.state);
      const decline = GrandArchiveTestEngine.fromState(game.program, structuredClone(game.state));
      answerDecision(decline, "resolve-effect-choice", []);
      passEffectsStack(decline);
      expect(decline.state.objects[reaction.objectId]!.zone).toBe("memory");
      expect(decline.state.objects[hero.objectId]!.counters["named:glimmer"]).toBe(2);
      expect(decline.state.objects[hero.objectId]!.states.has("rested")).toBe(true);
      for (const invalid of [
        p.card(woodlandSquirrels, { zone: "memory" }),
        q.card(criticalRecovery, { zone: "memory" }),
      ]) {
        expect(() => answerDecision(game, "resolve-effect-choice", [invalid.objectId])).toThrow();
        expect(game.state).toEqual(before);
      }
      answerDecision(game, "resolve-effect-choice", [reaction.objectId]);
      passEffectsStack(game);
    }
    expect(game.state.decision?.kind).toBe("announce-effect-activation");
    const pending = structuredClone(game.state);
    expect(() => answerDecision(game, "announce-effect-activation", {})).toThrow();
    expect(game.state).toEqual(pending);
    answerDecision(game, "announce-effect-activation", {
      targets: { "target-1": [target.objectId] },
    });
    passEffectsStack(game);
    expect(game.state.objects[hero.objectId]!.counters["named:glimmer"] ?? 0).toBe(0);
    expect(game.state.objects[target.objectId]!.counters.buff).toBe(1);
  });

for (const actor of ["p1", "p2"])
  for (const glimmer of [0, 1])
    it(`${actor}: ${glimmer} glimmer cannot pay for a two-cost Reaction`, () => {
      const starter = lineageTestChampion("Diao Chan", 0),
        active = lineageTestChampion("Diao Chan", 2),
        opponent = lineageTestChampion("Other", 0);
      const setup = entryConditionResponse(`enchantress-short-${glimmer}`, {
        kind: "add-counter",
        subject: { kind: "champion", player: "controller" },
        counter: { named: "glimmer" },
        amount: glimmer,
      });
      const owner = {
        champion: starter,
        lineage: [diaoChanEnchantress, active],
        zones: {
          field: [automatedGardener],
          hand: [setup],
          memory: [criticalRecovery, woodlandSquirrels],
          "main-deck": [woodlandSquirrels],
        },
      };
      const foe = { champion: opponent, zones: { "main-deck": [woodlandSquirrels] } };
      const game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerTwo" : "playerOne",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      const p = game.player(actor),
        hero = p.card(starter),
        source = p.card(diaoChanEnchantress, { zone: "inner-lineage" }),
        reaction = p.card(criticalRecovery, { zone: "memory" });
      const opportunity = () => {
        const w = game.waitState();
        if (w.kind !== "opportunity") throw new Error(`Unexpected ${w.kind}`);
        if (w.playerId !== actor) game.player(w.playerId).pass();
      };
      opportunity();
      p.activate(setup);
      passEffectsStack(game);
      opportunity();
      p.activateAbility(source, "00xbh8oc00-a2");
      passEffectsStack(game);
      if (game.state.decision?.kind === "resolve-effect-choice") {
        answerDecision(game, "resolve-effect-choice", [reaction.objectId]);
        passEffectsStack(game);
      }
      expect(game.state.decision?.kind).toBe("announce-effect-activation");
      const pending = structuredClone(game.state);
      expect(() =>
        answerDecision(game, "announce-effect-activation", {
          targets: { "target-1": [p.card(automatedGardener).objectId] },
        }),
      ).toThrow();
      expect(game.state).toEqual(pending);
      answerDecision(game, "announce-effect-activation", false);
      passEffectsStack(game);
      expect(game.state.decision).toBeNull();
      expect(game.state.objects[reaction.objectId]!.zone).toBe("memory");
      expect(game.state.objects[hero.objectId]!.counters["named:glimmer"] ?? 0).toBe(glimmer);
    });

for (const actor of ["p1", "p2"])
  it(`${actor}: inherited ability is unavailable on its controller's turn`, () => {
    const starter = lineageTestChampion("Diao Chan", 0),
      active = lineageTestChampion("Diao Chan", 2),
      opponent = lineageTestChampion("Other", 0);
    const setup = entryConditionResponse("enchantress-own-turn", {
      kind: "add-counter",
      subject: { kind: "champion", player: "controller" },
      counter: { named: "glimmer" },
      amount: 2,
    });
    const owner = {
      champion: starter,
      lineage: [diaoChanEnchantress, active],
      zones: {
        field: [automatedGardener],
        hand: [setup],
        memory: [criticalRecovery],
        "main-deck": [woodlandSquirrels],
      },
    };
    const foe = { champion: opponent, zones: { "main-deck": [woodlandSquirrels] } };
    const game = GrandArchiveTestEngine.startFixture({
      firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
      playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
      playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
    });
    const p = game.player(actor),
      source = p.card(diaoChanEnchantress, { zone: "inner-lineage" });
    p.activate(setup);
    passEffectsStack(game);
    const before = structuredClone(game.state);
    expect(() => p.activateAbility(source, "00xbh8oc00-a2")).toThrow();
    expect(game.state).toEqual(before);
  });

function publicReactions(
  memory: GrandArchiveTestCardDefinition[],
  glimmer: number,
  field: GrandArchiveTestCardDefinition[] = [],
  publicName?: string,
) {
  const starter = lineageTestChampion("Diao Chan", 0);
  const setup = entryConditionResponse("public-reactions", {
    kind: "sequence",
    effects: [
      {
        kind: "add-counter",
        subject: { kind: "champion", player: "controller" },
        counter: { named: "glimmer" },
        amount: glimmer,
      },
      {
        kind: "set-card-facing",
        subject: {
          kind: "each",
          collection: {
            zones: ["memory"],
            player: "controller",
            ...(publicName ? { filter: { kind: "name" as const, value: publicName } } : {}),
          },
        },
        facing: "face-up",
      },
    ],
  });
  const { p, q, game, object } = cardScenario(diaoChanEnchantress, {
    champion: starter,
    opponentChampion: lineageTestChampion("Opponent", 0),
    lineage: [diaoChanEnchantress, enableAllTestElements(lineageTestChampion("Diao Chan", 2))],
    firstPlayer: "playerTwo",
    zones: { field, memory, hand: [setup], "main-deck": [woodlandSquirrels] },
    opponent: { "main-deck": [woodlandSquirrels] },
  });
  q.pass();
  p.activate(setup);
  passEffectsStack(game);
  expect(object(p.card(memory[0]!, { zone: "memory" })).facing).toBe("face-up");
  expect(object(p.card(starter)).counters["named:glimmer"]).toBe(glimmer);
  const wait = game.waitState();
  if (wait.kind === "opportunity" && wait.playerId === q.id) q.pass();
  p.activateAbility(p.card(diaoChanEnchantress, { zone: "inner-lineage" }), "00xbh8oc00-a2");
  passEffectsStack(game);
  return { ...resumeScenario(game), starter };
}

for (const [reaction, glimmer, field, reason] of [
  [criticalRecovery, 1, [automatedGardener], "unpaid glimmer"],
  [criticalRecovery, 2, [], "no ally"],
  [shimmeringRefraction, 1, [], "derived amount and unpaid glimmer"],
  [glimmeringRefusal, 2, [], "derived amount and no activation"],
  [royalLineDefense, 3, [], "no legal mode"],
  [freezingGambit, 2, [], "no Chessman to sacrifice"],
  [freezingGambit, 1, [goldenRook], "unpaid glimmer alongside the sacrifice"],
  [horticounter, 2, [], "no activation for any X or Y"],
] as const) {
  it(`continues past an impossible public Reaction Spell with ${reason}`, () => {
    const { game, p, object, starter } = publicReactions([reaction], glimmer, [...field]);
    expect(game.state.decision).toBeNull();
    expect(game.state.stack).toHaveLength(0);
    expect(p.cards(reaction, { zone: "memory" })).toHaveLength(1);
    for (const ally of field) expect(p.cards(ally, { zone: "field" })).toHaveLength(1);
    expect(object(p.card(starter)).states.has("rested")).toBe(true);
    expect(object(p.card(starter)).counters["named:glimmer"]).toBe(glimmer);
  });
}

it("requires a playable public Reaction when another public card cannot pay its additional cost", () => {
  const { game, p, starter, object } = publicReactions(
    [freezingGambit, criticalRecovery, shimmeringRefraction],
    2,
    [automatedGardener],
  );
  const before = game.state;
  const target = p.card(automatedGardener);
  expect(game.state.decision?.kind).toBe("resolve-effect-choice");
  for (const answer of [[], [p.card(freezingGambit).objectId]]) {
    expect(() => answerDecision(game, "resolve-effect-choice", answer)).toThrow();
    expect(game.state).toEqual(before);
  }
  answerDecision(game, "resolve-effect-choice", [p.card(criticalRecovery).objectId]);
  expect(() => answerDecision(game, "announce-effect-activation", false)).toThrow();
  answerDecision(game, "announce-effect-activation", {
    targets: { "target-1": [target.objectId] },
  });
  passEffectsStack(game);
  expect(object(target).counters.buff).toBe(1);
  expect(object(p.card(starter)).counters["named:glimmer"] ?? 0).toBe(0);
});

it("allows failure to find when the only playable Reaction is private", () => {
  const { game, p, starter, object } = publicReactions(
    [freezingGambit, criticalRecovery],
    2,
    [automatedGardener],
    "Freezing Gambit",
  );
  expect(object(p.card(criticalRecovery)).facing).not.toBe("face-up");
  answerDecision(game, "resolve-effect-choice", []);
  passEffectsStack(game);
  expect(p.zone("memory")).toHaveLength(2);
  expect(object(p.card(starter)).counters["named:glimmer"]).toBe(2);
});

it("pays both the additional Chessman sacrifice and the modified glimmer price for the legal mode", () => {
  const { game, p, starter, object } = publicReactions([freezingGambit], 2, [goldenRook]);
  const rook = p.card(goldenRook),
    hero = p.card(starter);
  expect(game.state.decision?.kind).toBe("announce-effect-activation");
  const before = game.state;
  const announcement = { modeIds: ["mode-2"], targets: { "target-1": [hero.objectId] } };
  expect(() => answerDecision(game, "announce-effect-activation", announcement)).toThrow();
  expect(game.state).toEqual(before);
  answerDecision(game, "announce-effect-activation", {
    ...announcement,
    costSelections: [[rook.objectId]],
  });
  passEffectsStack(game);
  expect(object(rook).zone).toBe("graveyard");
  expect(object(hero).counters["named:glimmer"] ?? 0).toBe(0);
  expect(p.cards(freezingGambit, { zone: "graveyard" })).toHaveLength(1);
});
