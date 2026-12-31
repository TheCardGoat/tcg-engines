import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { punishingCartridge } from "./punishing-cartridge.ts";
import { frameworkSidearm } from "../weapons/framework-sidearm.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";

function fixture(matching = true, allies = 2, handSize = 3) {
  const champion = createClassBonusTestChampion(
    punishingCartridge,
    matching,
    "activation-discount",
  );
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: {
      id: "p1",
      champion,
      zones: {
        field: [
          punishingCartridge,
          punishingCartridge,
          frameworkSidearm,
          trainingSword,
          giantTortoise,
        ],
        hand: Array.from({ length: handSize }, () => woodlandSquirrels),
        "main-deck": [woodlandSquirrels, woodlandSquirrels],
      },
    },
    playerTwo: {
      id: "p2",
      champion,
      zones: {
        field: [frameworkSidearm, ...Array.from({ length: allies }, () => giantTortoise)],
        hand: [woodlandSquirrels],
        "main-deck": [woodlandSquirrels, woodlandSquirrels],
      },
    },
  });
  const p = game.player("p1"),
    q = game.player("p2"),
    bullet = p.cards(punishingCartridge)[0]!,
    gun = p.card(frameworkSidearm),
    attacker = p.card(champion),
    target = q.card(champion);
  const load = () => {
    p.activateAbility(bullet, "XgzTexcCSA-a2", { targets: { "target-weapon": [gun.objectId] } });
    passEffectsStack(game);
  };
  return { game, p, q, bullet, gun, attacker, target, load };
}
/** @covers XgzTexcCSA-a2 */
describe("Punishing Cartridge — class-bonus loading", () => {
  it("rests before loading and restores the pending load", () => {
    const { game, p, bullet, gun } = fixture();
    p.activateAbility(bullet, "XgzTexcCSA-a2", { targets: { "target-weapon": [gun.objectId] } });
    expect(game.state.objects[bullet.objectId]?.states.has("rested")).toBe(true);
    expect(game.state.objects[bullet.objectId]?.zone).toBe("field");
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      passEffectsStack(current);
      expect(current.state.objects[bullet.objectId]).toMatchObject({
        zone: "loaded",
        hostId: gun.objectId,
      });
    }
    expect(copy.state).toEqual(game.state);
  });
  it("requires Ranger class bonus", () => {
    const { game, load } = fixture(false),
      before = structuredClone(game.state);
    expect(load).toThrow();
    expect(game.state).toEqual(before);
  });
  it("rejects a foreign Gun, non-Gun weapon, non-weapon and an already-loaded Gun", () => {
    const { game, p, q, bullet, gun, load } = fixture();
    for (const id of [
      q.card(frameworkSidearm).objectId,
      p.card(trainingSword).objectId,
      bullet.objectId,
    ]) {
      const before = structuredClone(game.state);
      expect(() =>
        p.activateAbility(bullet, "XgzTexcCSA-a2", { targets: { "target-weapon": [id] } }),
      ).toThrow();
      expect(game.state).toEqual(before);
    }
    load();
    const before = structuredClone(game.state);
    expect(() =>
      p.activateAbility(p.card(punishingCartridge, { zone: "field" }), "XgzTexcCSA-a2", {
        targets: { "target-weapon": [gun.objectId] },
      }),
    ).toThrow();
    expect(game.state).toEqual(before);
  });
});
/** @covers XgzTexcCSA-a1 */
describe("Punishing Cartridge — discarded cards and modes", () => {
  it("can fire without discarding and returns to the material deck through Renewable", () => {
    const { game, p, bullet, gun, attacker, target, load } = fixture();
    load();
    p.declareAttack(attacker, target, { weaponIds: [gun.objectId] });
    passEffectsStack(game);
    expect(game.state.decision?.kind).toBe("resolve-effect-choice");
    answerDecision(game, "resolve-effect-choice", []);
    game.resolveCombatWithoutRetaliation();
    expect(game.state.objects[target.objectId]?.damage).toBe(3);
    expect(game.state.objects[bullet.objectId]?.zone).toBe("material-deck");
  });
});

// Printed sequencing makes this a resolution choice after the discard, not an announcement mode.
/** @covers XgzTexcCSA-a3 */
describe("Punishing Cartridge — discard-dependent resolution choices", () => {
  for (const discardCount of [1, 2])
    for (const targetChampion of [false, true])
      it(`discards ${discardCount}, final target is champion=${targetChampion}`, () => {
        const { game, p, q, bullet, gun, attacker, target, load } = fixture();
        load();
        const ally = q.cards(giantTortoise)[0]!,
          sacrifice = q.cards(giantTortoise)[1]!;
        const initial =
          discardCount === 2 ? (targetChampion ? ally : target) : targetChampion ? target : ally;
        p.declareAttack(attacker, initial, { weaponIds: [gun.objectId] });
        passEffectsStack(game);
        const discards = p
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, discardCount)
          .map((c) => c.objectId);
        expect(game.state.decision).toMatchObject({
          kind: "resolve-effect-choice",
          selection: { id: "discarded-cards" },
        });
        answerDecision(game, "resolve-effect-choice", discards);
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          answerDecision(
            current,
            "resolve-effect-choice",
            discardCount === 2
              ? ["change-target", "gain-on-champion-hit"]
              : ["gain-on-champion-hit"],
          );
          if (discardCount === 2)
            answerDecision(current, "resolve-effect-choice", [
              (targetChampion ? target : ally).objectId,
            ]);
          for (let step = 0; step < 32 && current.state.combat; step++) {
            const decision = current.state.decision;
            if (decision?.kind === "resolve-effect-choice") {
              expect(targetChampion).toBe(true);
              expect(decision).toMatchObject({
                playerId: q.id,
                selection: { id: "sacrificed-ally" },
              });
              answerDecision(current, "resolve-effect-choice", [sacrifice.objectId]);
            } else if (decision?.kind === "choose-retaliators")
              answerDecision(current, "choose-retaliators", []);
            else {
              const wait = current.waitState();
              if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
              current.player(wait.playerId).pass();
            }
          }
          passEffectsStack(current);
          expect(current.state.combat).toBeNull();
          expect(current.state.decision).toBeNull();
          expect(current.state.objects[target.objectId]?.damage).toBe(targetChampion ? 3 : 0);
          expect(current.state.objects[sacrifice.objectId]?.zone).toBe(
            targetChampion ? "graveyard" : "field",
          );
          expect(current.state.objects[bullet.objectId]?.zone).toBe("material-deck");
          for (const id of discards) expect(current.state.objects[id]?.zone).toBe("graveyard");
        }
        expect(copy.state).toEqual(game.state);
      });
});

describe("Punishing Cartridge — invalid declarations", () => {
  it("rejects invalid discards, wrong mode counts, duplicate modes and foreign decision actors atomically", () => {
    const { game, p, q, gun, attacker, target, load } = fixture();
    load();
    p.declareAttack(attacker, target, { weaponIds: [gun.objectId] });
    passEffectsStack(game);
    const cards = p.cards(woodlandSquirrels, { zone: "hand" }).map((c) => c.objectId);
    const before = structuredClone(game.state);
    for (const ids of [
      cards,
      [cards[0], cards[0]],
      [q.card(woodlandSquirrels).objectId],
      [gun.objectId],
    ]) {
      expect(() => answerDecision(game, "resolve-effect-choice", ids)).toThrow();
      expect(game.state).toEqual(before);
    }
    answerDecision(game, "resolve-effect-choice", [cards[0]]);
    const pending = structuredClone(game.state),
      decision = game.state.decision!;
    expect(() =>
      q.execute({
        move: "answer-decision",
        decisionId: decision.id,
        stateVersion: decision.stateVersion,
        answer: ["gain-on-champion-hit"],
      }),
    ).toThrow();
    expect(game.state).toEqual(pending);
    for (const ids of [
      [],
      ["gain-on-champion-hit", "change-target"],
      ["change-target", "change-target"],
      ["unknown-mode"],
    ]) {
      expect(() => answerDecision(game, "resolve-effect-choice", ids)).toThrow();
      expect(game.state).toEqual(pending);
    }
    answerDecision(game, "resolve-effect-choice", ["change-target"]);
    const beforeTarget = structuredClone(game.state);
    for (const ids of [[target.objectId], [gun.objectId], []]) {
      expect(() => answerDecision(game, "resolve-effect-choice", ids)).toThrow();
      expect(game.state).toEqual(beforeTarget);
    }
    answerDecision(game, "resolve-effect-choice", [q.cards(giantTortoise)[0]!.objectId]);
    game.resolveCombatWithoutRetaliation();
    expect(game.state.objects[target.objectId]?.damage).toBe(0);
    expect(q.cards(giantTortoise, { zone: "field" })).toHaveLength(2);
  });
  it("the hit opponent chooses only their own ally; restoration preserves that pending choice", () => {
    const { game, p, q, gun, attacker, target, load } = fixture();
    load();
    p.declareAttack(attacker, target, { weaponIds: [gun.objectId] });
    passEffectsStack(game);
    answerDecision(game, "resolve-effect-choice", [p.cards(woodlandSquirrels)[0]!.objectId]);
    answerDecision(game, "resolve-effect-choice", ["gain-on-champion-hit"]);
    for (let step = 0; step < 32 && !game.state.decision; step++) {
      const wait = game.waitState();
      if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
      game.player(wait.playerId).pass();
    }
    if (game.state.decision?.kind === "choose-retaliators") {
      answerDecision(game, "choose-retaliators", []);
      for (let step = 0; step < 32 && !game.state.decision; step++) {
        const wait = game.waitState();
        if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
        game.player(wait.playerId).pass();
      }
    }
    expect(game.state.decision).toMatchObject({
      kind: "resolve-effect-choice",
      playerId: q.id,
      selection: { id: "sacrificed-ally" },
    });
    const copy = restoreImbuedEntry(game),
      allies = q.cards(giantTortoise).map((c) => c.objectId);
    for (const current of [game, copy]) {
      const before = structuredClone(current.state),
        decision = current.state.decision!;
      for (const ids of [[], [p.card(giantTortoise).objectId], [target.objectId], allies]) {
        expect(() => answerDecision(current, "resolve-effect-choice", ids)).toThrow();
        expect(current.state).toEqual(before);
      }
      expect(() =>
        current.player(p.id).execute({
          move: "answer-decision",
          decisionId: decision.id,
          stateVersion: decision.stateVersion,
          answer: [allies[0]],
        }),
      ).toThrow();
      expect(current.state).toEqual(before);
      answerDecision(current, "resolve-effect-choice", [allies[1]]);
      current.resolveCombatWithoutRetaliation();
      expect(current.player(q.id).cards(giantTortoise, { zone: "graveyard" })).toHaveLength(1);
    }
    expect(copy.state).toEqual(game.state);
  });
});

it("can fire with no hand and asks for no modes", () => {
  const { game, p, gun, attacker, target, load } = fixture(true, 2, 0);
  load();
  p.declareAttack(attacker, target, { weaponIds: [gun.objectId] });
  passEffectsStack(game);
  if (game.state.decision?.kind === "resolve-effect-choice")
    answerDecision(game, "resolve-effect-choice", []);
  game.resolveCombatWithoutRetaliation();
  expect(game.state.objects[target.objectId]?.damage).toBe(3);
  expect(game.state.decision).toBeNull();
});
it("finishes a champion hit when the hit player has no ally to sacrifice", () => {
  const { game, p, gun, attacker, target, load } = fixture(true, 0);
  load();
  p.declareAttack(attacker, target, { weaponIds: [gun.objectId] });
  passEffectsStack(game);
  answerDecision(game, "resolve-effect-choice", [p.cards(woodlandSquirrels)[0]!.objectId]);
  answerDecision(game, "resolve-effect-choice", ["gain-on-champion-hit"]);
  game.resolveCombatWithoutRetaliation();
  expect(game.state.objects[target.objectId]?.damage).toBe(3);
  expect(game.state.decision).toBeNull();
  expect(game.state.stack).toHaveLength(0);
});
