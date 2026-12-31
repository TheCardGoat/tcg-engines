import { describe } from "vitest";

import { proveKeywordGroup } from "../../../testing/keyword-group.ts";
import { fabledAzuriteFatestone } from "./fabled-azurite-fatestone.ts";

/** @covers 6ce5rzrjd9-a1 */
describe("Fabled Azurite Fatestone — printed keywords (6ce5rzrjd9-a1)", () => {
  proveKeywordGroup({
    card: fabledAzuriteFatestone,
    keywords: [{ name: "immortality" }, { name: "spellshroud" }],
  });
});

import { proveFatestoneTransform } from "../../../testing/fatestone-transform.ts";

/** @covers fcfxhkqda6-a1 */
describe("Fatestone — transformed keywords", () => {
  proveFatestoneTransform({
    card: fabledAzuriteFatestone,
    counters: 10,
    keywords: [{ name: "spellshroud" }, { name: "taunt" }],
  });
});

import { proveFatestoneTransformPayment } from "../../../testing/fatestone-transform.ts";
/** @covers 6ce5rzrjd9-a4 */
describe("fabledAzuriteFatestone transform payment", () =>
  proveFatestoneTransformPayment(fabledAzuriteFatestone, 10));

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { whirlwindThreads } from "../../HVN/actions/whirlwind-threads.ts";
import { arcaneBlast } from "../../PRD/actions/arcane-blast.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { cremationRitual } from "../../DOA/actions/cremation-ritual.ts";
import { chillingTouch } from "../../DOA/actions/chilling-touch.ts";
import { topsyDecree } from "../../PTM/actions/topsy-decree.ts";

function basicChampion(name: string): GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> {
  const card = lineageTestChampion(name, 0);
  if (card.layout.kind !== "single-faced") throw new Error("Expected single face");
  return {
    ...card,
    layout: {
      kind: "single-faced",
      face: { ...card.layout.face, elements: ["WIND", "FIRE", "WATER"] },
    },
  };
}
function pay(game: GrandArchiveTestEngine, actor: string, count: number) {
  return game
    .player(actor)
    .cards(woodlandSquirrels, { zone: "hand" })
    .slice(0, count)
    .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
}
function opportunity(game: GrandArchiveTestEngine, actor: string) {
  const wait = game.waitState();
  if (wait.kind !== "opportunity") throw new Error(`Expected Opportunity, found ${wait.kind}`);
  if (wait.playerId !== actor) game.player(wait.playerId).pass();
}
function reachEnd(game: GrandArchiveTestEngine) {
  for (let step = 0; game.state.turn.phase !== "end" && step < 64; step++) {
    const wait = game.waitState();
    if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
    game.player(wait.playerId).pass();
  }
  expect(game.state.turn.phase).toBe("end");
}
function transformedFixture(matching = true, arcaneCount = 0) {
  const champion = basicChampion(matching ? "Guo Jia" : "Other"),
    foe = basicChampion("Opponent");
  const game = GrandArchiveTestEngine.startFixture({
    definitions: [arcaneBlast],
    playerOne: {
      id: "p1",
      champion,
      zones: {
        field: [fabledAzuriteFatestone, giantTortoise],
        hand: [
          ...Array.from({ length: 10 }, () => whirlwindThreads),
          arcaneBlast,
          fireball,
          fireball,
          topsyDecree,
          cremationRitual,
          ...Array.from({ length: 45 }, () => woodlandSquirrels),
        ],
        memory: [arcaneBlast],
        graveyard: [arcaneBlast],
        banishment: [...Array.from({ length: arcaneCount }, () => arcaneBlast), woodlandSquirrels],
        "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
      },
    },
    playerTwo: {
      id: "p2",
      champion: foe,
      zones: {
        field: [giantTortoise],
        hand: [fireball, ...Array.from({ length: 11 }, () => woodlandSquirrels)],
        banishment: [arcaneBlast, arcaneBlast, arcaneBlast],
        "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
      },
    },
  });
  const p = game.player("p1"),
    source = p.card(fabledAzuriteFatestone);
  for (let i = 0; i < 10; i++) {
    p.activate(p.cards(whirlwindThreads, { zone: "hand" })[0]!, {
      reservePayment: pay(game, "p1", 1),
    });
    passEffectsStack(game);
  }
  expect(game.state.objects[p.card(champion).objectId]?.counters["named:quest"]).toBe(10);
  p.activateAbility(source, "6ce5rzrjd9-a4");
  passEffectsStack(game);
  answerDecision(game, "resolve-optional-effect", true);
  passEffectsStack(game);
  expect(game.state.objects[source.objectId]?.face).toBe("transformed");
  expect(game.state.objects[source.objectId]?.states.has("rested")).toBe(false);
  return { game, champion, foe, source };
}
function startAttack(game: GrandArchiveTestEngine, foe: ReturnType<typeof basicChampion>) {
  game.player("p1").declareAttack(fabledAzuriteFatestone, game.player("p2").card(foe));
  expect(game.state.decision).toMatchObject({ kind: "announce-triggered-ability", playerId: "p1" });
}
function chooseAttackMode(game: GrandArchiveTestEngine, mode: string) {
  const decision = game.state.decision;
  if (decision?.kind !== "announce-triggered-ability")
    throw new Error("Expected attack declaration choice");
  const before = structuredClone(game.state);
  expect(() =>
    game.player("p2").execute({
      move: "answer-decision",
      decisionId: decision.id,
      stateVersion: decision.stateVersion,
      answer: { modeIds: [mode] },
    }),
  ).toThrow();
  expect(game.state).toEqual(before);
  for (const modeIds of [[], ["unknown"], ["empower", "generate-arcane-blast"], [mode, mode]]) {
    expect(() => answerDecision(game, "announce-triggered-ability", { modeIds })).toThrow();
    expect(game.state).toEqual(before);
  }
  answerDecision(game, "announce-triggered-ability", { modeIds: [mode] });
}
/** @covers fcfxhkqda6-a2 */
describe("Seiryuu — generated-card permission and current banishment Empower", () => {
  for (const delay of [false, true])
    for (const removeSource of [false, true])
      it(`generated Arcane Blast retains only its own permission, later turn=${delay}, source removed=${removeSource}`, () => {
        const { game, foe, source } = transformedFixture(true, 1),
          p = game.player("p1"),
          old = p.cards(arcaneBlast, { zone: "banishment" })[0]!.objectId;
        startAttack(game, foe);
        chooseAttackMode(game, "generate-arcane-blast");
        expect(p.cards(arcaneBlast, { zone: "banishment" })).toHaveLength(1);
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          passEffectsStack(current);
          const player = current.player("p1"),
            generated = player
              .cards(arcaneBlast, { zone: "banishment" })
              .find((c) => c.objectId !== old)!;
          expect(generated).toBeDefined();
          expect(generated.ownerId).toBe(player.id);
          const options = {
            reservePayment: pay(current, "p1", 11),
            targets: { "target-1": [current.player("p2").card(foe).objectId] },
          };
          const during = structuredClone(current.state);
          expect(() => player.activate(generated, options)).toThrow();
          expect(current.state).toEqual(during);
          current.resolveCombatWithoutRetaliation();
          if (delay) {
            advanceToMain(current, "p2");
            advanceToMain(current, "p1");
          }
          if (removeSource) {
            player.activate(cremationRitual, {
              reservePayment: pay(current, "p1", 3),
              costSelections: [[source.objectId]],
            });
            passEffectsStack(current);
            expect(current.state.objects[source.objectId]?.zone).toBe("banishment");
            expect(current.state.objects[source.objectId]?.face).toBe("default");
          }
          opportunity(current, "p1");
          const before = structuredClone(current.state);
          for (const ref of [
            player.cards(arcaneBlast, { zone: "hand" })[0]!,
            player.card(arcaneBlast, { zone: "banishment", objectId: old }),
          ]) {
            expect(() =>
              player.activate(ref, { ...options, reservePayment: pay(current, "p1", 11) }),
            ).toThrow();
            expect(current.state).toEqual(before);
          }
          for (const count of [10, 12]) {
            expect(() =>
              player.activate(generated, { ...options, reservePayment: pay(current, "p1", count) }),
            ).toThrow();
            expect(current.state).toEqual(before);
          }
          expect(() =>
            current.player("p2").execute({
              move: "activate-card",
              cardId: generated.objectId,
              reservePayment: pay(current, "p2", 11),
              targets: options.targets,
            }),
          ).toThrow();
          expect(current.state).toEqual(before);
          player.activate(generated, { ...options, reservePayment: pay(current, "p1", 11) });
          passEffectsStack(current);
          expect(current.markedDamage(current.player("p2").card(foe).objectId)).toBe(15);
          expect(current.state.objects[generated.objectId]?.zone).toBe("graveyard");
          player.activate(topsyDecree, {
            modeIds: ["banish-graveyard"],
            reservePayment: pay(current, "p1", 3),
          });
          passEffectsStack(current);
          answerDecision(current, "resolve-effect-choice", [generated.objectId]);
          passEffectsStack(current);
          expect(current.state.objects[generated.objectId]?.zone).toBe("banishment");
          expect(pay(current, "p1", 11)).toHaveLength(11);
          const ended = structuredClone(current.state);
          expect(() =>
            player.activate(generated, { ...options, reservePayment: pay(current, "p1", 11) }),
          ).toThrow();
          expect(current.state).toEqual(ended);
        }
        expect(copy.state).toEqual(game.state);
      });
  for (const count of [0, 1, 3])
    it(`Empower counts only ${count} own arcane banished cards and applies to exactly one Spell`, () => {
      const { game, foe } = transformedFixture(true, count);
      startAttack(game, foe);
      chooseAttackMode(game, "empower");
      passEffectsStack(game);
      game.resolveCombatWithoutRetaliation();
      const copy = restoreImbuedEntry(game);
      for (const current of [game, copy])
        for (let cast = 0; cast < 2; cast++) {
          const p = current.player("p1");
          p.activate(p.cards(fireball, { zone: "hand" })[0]!, {
            reservePayment: pay(current, "p1", 4),
            targets: { "target-1": [current.player("p2").card(foe).objectId] },
          });
          expect(current.state.stack.at(-1)?.activationStates.includes("empowered")).toBe(
            cast === 0,
          );
          passEffectsStack(current);
          expect(current.markedDamage(current.player("p2").card(foe).objectId)).toBe(
            7 + count + cast,
          );
        }
      expect(copy.state).toEqual(game.state);
    });
  it("counts an arcane card banished in response when Empower resolves", () => {
    const { game, foe } = transformedFixture(),
      p = game.player("p1"),
      added = p.card(arcaneBlast, { zone: "graveyard" }).objectId;
    startAttack(game, foe);
    chooseAttackMode(game, "empower");
    opportunity(game, "p1");
    p.activate(topsyDecree, { modeIds: ["banish-graveyard"], reservePayment: pay(game, "p1", 3) });
    passEffectsStack(game);
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      answerDecision(current, "resolve-effect-choice", [added]);
      passEffectsStack(current);
      current.resolveCombatWithoutRetaliation();
      current.player("p1").activate(current.player("p1").cards(fireball, { zone: "hand" })[0]!, {
        reservePayment: pay(current, "p1", 4),
        targets: { "target-1": [current.player("p2").card(foe).objectId] },
      });
      passEffectsStack(current);
      expect(current.markedDamage(current.player("p2").card(foe).objectId)).toBe(8);
    }
    expect(copy.state).toEqual(game.state);
  });
  it("does not affect a response Spell before its Empower mode resolves", () => {
    const { game, foe } = transformedFixture();
    startAttack(game, foe);
    chooseAttackMode(game, "empower");
    opportunity(game, "p1");
    const p = game.player("p1");
    p.activate(p.cards(fireball, { zone: "hand" })[0]!, {
      reservePayment: pay(game, "p1", 4),
      targets: { "target-1": [game.player("p2").card(foe).objectId] },
    });
    expect(game.state.stack.at(-1)?.activationStates.includes("empowered")).toBe(false);
    passEffectsStack(game);
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(game.player("p2").card(foe).objectId)).toBe(5);
    p.activate(p.cards(fireball, { zone: "hand" })[0]!, {
      reservePayment: pay(game, "p1", 4),
      targets: { "target-1": [game.player("p2").card(foe).objectId] },
    });
    passEffectsStack(game);
    expect(game.markedDamage(game.player("p2").card(foe).objectId)).toBe(8);
  });
  it("unused Empower expires at the end of the turn", () => {
    const { game, foe } = transformedFixture(true, 3);
    startAttack(game, foe);
    chooseAttackMode(game, "empower");
    passEffectsStack(game);
    game.resolveCombatWithoutRetaliation();
    advanceToMain(game, "p2");
    advanceToMain(game, "p1");
    const p = game.player("p1");
    p.activate(p.cards(fireball, { zone: "hand" })[0]!, {
      reservePayment: pay(game, "p1", 4),
      targets: { "target-1": [game.player("p2").card(foe).objectId] },
    });
    expect(game.state.stack.at(-1)?.activationStates.includes("empowered")).toBe(false);
    passEffectsStack(game);
    expect(game.markedDamage(game.player("p2").card(foe).objectId)).toBe(5);
  });
  it("transforms but offers no attack mode without Guo Jia's name", () => {
    const { game, foe } = transformedFixture(false);
    game.player("p1").declareAttack(fabledAzuriteFatestone, game.player("p2").card(foe));
    expect(game.state.decision?.kind).not.toBe("announce-triggered-ability");
    game.resolveCombatWithoutRetaliation();
    expect(game.player("p1").cards(arcaneBlast, { zone: "banishment" })).toHaveLength(0);
    expect(game.markedDamage(game.player("p2").card(foe).objectId)).toBe(4);
  });
});

function frontFixture(
  memoryCount = 3,
  matching = true,
  opponentTurn = false,
  bothFatestones = false,
) {
  const champion = basicChampion(matching ? "Guo Jia" : "Other"),
    foe = basicChampion(bothFatestones ? "Guo Jia" : "Opponent");
  const game = GrandArchiveTestEngine.startFixture({
    firstPlayer: opponentTurn ? "playerTwo" : "playerOne",
    randomSeed: 1801,
    playerOne: {
      id: "p1",
      champion,
      zones: {
        field: [fabledAzuriteFatestone],
        memory: [arcaneBlast, fireball, woodlandSquirrels].slice(0, memoryCount),
        hand: [topsyDecree, woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
        graveyard: [arcaneBlast],
        "main-deck": [woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
      },
    },
    playerTwo: {
      id: "p2",
      champion: foe,
      zones: {
        field: bothFatestones ? [fabledAzuriteFatestone] : [],
        hand: [chillingTouch, woodlandSquirrels],
        memory: [arcaneBlast],
        "main-deck": [woodlandSquirrels, woodlandSquirrels, woodlandSquirrels],
      },
    },
  });
  return { game, champion, foe };
}
/** @covers 6ce5rzrjd9-a2
 * @covers 6ce5rzrjd9-a3
 */
describe("Fabled Azurite Fatestone — optional random banishment and controller's quest", () => {
  for (const count of [1, 3])
    for (const accept of [false, true])
      it(`own end-phase choice with ${count} memory cards, accept=${accept}`, () => {
        const { game, champion, foe } = frontFixture(count);
        reachEnd(game);
        passEffectsStack(game);
        expect(game.state.decision).toMatchObject({
          kind: "resolve-optional-effect",
          playerId: "p1",
        });
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          const p = current.player("p1"),
            q = current.player("p2");
          const memory = Object.values(current.state.objects)
            .filter((c) => c.zone === "memory" && c.ownerId === p.id)
            .map((c) => c.id);
          const hand = Object.values(current.state.objects).filter(
            (c) => c.zone === "hand" && c.ownerId === p.id,
          ).length;
          const random = current.state.random,
            before = structuredClone(current.state),
            decision = current.state.decision!;
          expect(() =>
            q.execute({
              move: "answer-decision",
              decisionId: decision.id,
              stateVersion: decision.stateVersion,
              answer: accept,
            }),
          ).toThrow();
          expect(current.state).toEqual(before);
          answerDecision(current, "resolve-optional-effect", accept);
          passEffectsStack(current);
          expect(
            memory.filter((id) => current.state.objects[id]?.zone === "banishment"),
          ).toHaveLength(accept ? 1 : 0);
          expect(memory.filter((id) => current.state.objects[id]?.zone === "memory")).toHaveLength(
            count - (accept ? 1 : 0),
          );
          expect(
            Object.values(current.state.objects).filter(
              (c) => c.zone === "hand" && c.ownerId === p.id,
            ),
          ).toHaveLength(hand + (accept ? 1 : 0));
          expect(p.cards(woodlandSquirrels, { zone: "main-deck" })).toHaveLength(
            3 - (accept ? 1 : 0),
          );
          expect(
            current.state.objects[p.card(champion).objectId]?.counters["named:quest"] ?? 0,
          ).toBe(accept ? 1 : 0);
          expect(current.state.objects[q.card(foe).objectId]?.counters["named:quest"] ?? 0).toBe(0);
          expect(q.cards(arcaneBlast, { zone: "memory" })).toHaveLength(1);
          if (!accept) expect(current.state.random).toEqual(random);
          const settled = structuredClone(current.state);
          expect(() =>
            p.execute({
              move: "answer-decision",
              decisionId: decision.id,
              stateVersion: decision.stateVersion,
              answer: accept,
            }),
          ).toThrow();
          expect(current.state).toEqual(settled);
        }
        expect(copy.state).toEqual(game.state);
      });
  it("cannot draw or gain a quest counter with empty memory", () => {
    const { game, champion } = frontFixture(0);
    reachEnd(game);
    passEffectsStack(game);
    const before = structuredClone(game.state);
    if (game.state.decision?.kind === "resolve-optional-effect") {
      expect(() => answerDecision(game, "resolve-optional-effect", true)).toThrow();
      expect(game.state).toEqual(before);
      answerDecision(game, "resolve-optional-effect", false);
      passEffectsStack(game);
    }
    expect(game.player("p1").cards(woodlandSquirrels, { zone: "main-deck" })).toHaveLength(3);
    expect(
      game.state.objects[game.player("p1").card(champion).objectId]?.counters["named:quest"] ?? 0,
    ).toBe(0);
    expect(game.state.random).toEqual(before.random);
  });
  for (const opponentTurn of [false, true])
    it(`does not offer a trigger with name matching=${opponentTurn}, opponent turn=${opponentTurn}`, () => {
      const { game, champion } = frontFixture(3, opponentTurn, opponentTurn);
      reachEnd(game);
      passEffectsStack(game);
      expect(game.state.decision).toBeNull();
      expect(game.state.stack).toHaveLength(0);
      expect(game.player("p1").cards(arcaneBlast, { zone: "memory" })).toHaveLength(1);
      expect(game.player("p1").cards(woodlandSquirrels, { zone: "main-deck" })).toHaveLength(3);
      expect(
        game.state.objects[game.player("p1").card(champion).objectId]?.counters["named:quest"] ?? 0,
      ).toBe(0);
    });
  it("an opponent's Chilling Touch banishing from your memory grants no quest counter", () => {
    const { game, champion, foe } = frontFixture(3, true, true, true);
    const p = game.player("p1"),
      q = game.player("p2");
    q.activate(chillingTouch, {
      reservePayment: pay(game, "p2", 1),
      targets: { "target-opponent": [p.id] },
    });
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      passEffectsStack(current);
      expect(
        Object.values(current.state.objects).filter(
          (c) => c.zone === "banishment" && c.ownerId === p.id,
        ),
      ).toHaveLength(1);
      expect(
        Object.values(current.state.objects).filter(
          (c) => c.zone === "memory" && c.ownerId === p.id,
        ),
      ).toHaveLength(2);
      expect(
        current.state.objects[current.player("p1").card(champion).objectId]?.counters[
          "named:quest"
        ] ?? 0,
      ).toBe(0);
      expect(
        current.state.objects[current.player("p2").card(foe).objectId]?.counters["named:quest"] ??
          0,
      ).toBe(0);
      expect(current.player("p1").cards(woodlandSquirrels, { zone: "main-deck" })).toHaveLength(3);
    }
    expect(copy.state).toEqual(game.state);
  });
  it("banishing your own graveyard card does not grant a quest counter", () => {
    const { game, champion } = frontFixture();
    const p = game.player("p1"),
      card = p.card(arcaneBlast, { zone: "graveyard" });
    p.activate(topsyDecree, { modeIds: ["banish-graveyard"], reservePayment: pay(game, "p1", 3) });
    passEffectsStack(game);
    answerDecision(game, "resolve-effect-choice", [card.objectId]);
    passEffectsStack(game);
    expect(game.state.objects[card.objectId]?.zone).toBe("banishment");
    expect(game.state.objects[p.card(champion).objectId]?.counters["named:quest"] ?? 0).toBe(0);
  });
});
