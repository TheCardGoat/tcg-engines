import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  grantTestChampionLevel,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { enragedBoars } from "../../DOA/allies/enraged-boars.ts";
import { windriderMage } from "../../DOA/allies/windrider-mage.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { maChaoLupineHuntress } from "./ma-chao-lupine-huntress.ts";

type Support = "none" | "animal" | "beast" | "other" | "opposing-animal";
function setup(actor = "p1", support: Support = "none", graveCount = 6) {
  const champion = enableAllTestElements(
    grantTestChampionLevel(
      createClassBonusTestChampion(maChaoLupineHuntress, false, "activation-discount"),
      2,
    ),
  );
  const target = actor === "p1" ? "p2" : "p1";
  const ownField =
    support === "animal"
      ? [woodlandSquirrels]
      : support === "beast"
        ? [enragedBoars]
        : support === "other"
          ? [windriderMage]
          : [];
  const owner = {
    id: actor,
    champion,
    zones: {
      field: ownField,
      hand: [maChaoLupineHuntress, ...Array.from({ length: 7 }, () => woodlandSquirrels)],
      graveyard: Array.from({ length: 6 }, () => fireball),
      "main-deck": [woodlandSquirrels, woodlandSquirrels],
    },
  };
  const opponent = {
    id: target,
    champion,
    zones: {
      field: support === "opposing-animal" ? [woodlandSquirrels] : [],
      hand: [fireball, ...Array.from({ length: 4 }, () => woodlandSquirrels)],
      graveyard: Array.from({ length: graveCount }, () => woodlandSquirrels),
      "main-deck": [woodlandSquirrels, woodlandSquirrels],
    },
  };
  const game = GrandArchiveTestEngine.startFixture({
    firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
    playerOne: actor === "p1" ? owner : opponent,
    playerTwo: actor === "p1" ? opponent : owner,
  });
  const p = game.player(actor),
    q = game.player(target),
    source = p.card(maChaoLupineHuntress);
  p.activate(source, {
    reservePayment: p
      .cards(woodlandSquirrels, { zone: "hand" })
      .slice(0, 3)
      .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
  });
  passEffectsStack(game);
  expect(game.state.decision).toMatchObject({ kind: "announce-triggered-ability", playerId: p.id });
  return { game, champion, actor, target, source };
}
function announce(game: GrandArchiveTestEngine, actor: string, target: string) {
  const before = structuredClone(game.state),
    decision = game.state.decision!;
  expect(() =>
    game.player(target).execute({
      move: "answer-decision",
      decisionId: decision.id,
      stateVersion: decision.stateVersion,
      answer: { targets: { "target-opponent": [game.player(target).id] } },
    }),
  ).toThrow();
  expect(game.state).toEqual(before);
  for (const ids of [
    [],
    [game.player(actor).id],
    [game.player(actor).id, game.player(target).id],
  ]) {
    expect(() =>
      answerDecision(game, "announce-triggered-ability", { targets: { "target-opponent": ids } }),
    ).toThrow();
    expect(game.state).toEqual(before);
  }
  answerDecision(game, "announce-triggered-ability", {
    targets: { "target-opponent": [game.player(target).id] },
  });
}
function chooseBanishment(
  game: GrandArchiveTestEngine,
  actor: string,
  target: string,
  amount: number,
) {
  passEffectsStack(game);
  const q = game.player(target),
    p = game.player(actor);
  const available = q.zone("graveyard");
  if (!game.state.decision) return;
  expect(game.state.decision).toMatchObject({ kind: "resolve-effect-choice", playerId: q.id });
  const selected = available.slice(-amount).map((c) => c.objectId),
    decision = game.state.decision!;
  const before = structuredClone(game.state);
  expect(() =>
    p.execute({
      move: "answer-decision",
      decisionId: decision.id,
      stateVersion: decision.stateVersion,
      answer: selected,
    }),
  ).toThrow();
  expect(game.state).toEqual(before);
  for (const invalid of [
    [],
    selected.slice(1),
    [...selected, available.find((c) => !selected.includes(c.objectId))!.objectId],
    [selected[0]!, ...selected.slice(1).map(() => selected[0]!)],
    [p.zone("graveyard")[0]!.objectId, ...selected.slice(1)],
    [q.zone("field")[0]!.objectId, ...selected.slice(1)],
  ]) {
    expect(() => answerDecision(game, "resolve-effect-choice", invalid)).toThrow();
    expect(game.state).toEqual(before);
  }
  answerDecision(game, "resolve-effect-choice", selected);
  passEffectsStack(game);
  const after = structuredClone(game.state);
  expect(() =>
    q.execute({
      move: "answer-decision",
      decisionId: decision.id,
      stateVersion: decision.stateVersion,
      answer: selected,
    }),
  ).toThrow();
  expect(game.state).toEqual(after);
}
/** @covers fw8yvhf3mz-a2 */
describe("Ma Chao — targeted opponent chooses the conditional graveyard banishment", () => {
  for (const actor of ["p1", "p2"])
    for (const support of ["none", "animal", "beast", "other", "opposing-animal"] as const)
      for (const count of [0, 1, 3, 6])
        it(`controller=${actor}, support=${support}, graveyard=${count}`, () => {
          const { game, target } = setup(actor, support, count);
          const original = game
              .player(target)
              .zone("graveyard")
              .map((c) => c.objectId),
            own = game.player(actor).zone("graveyard");
          const amount = support === "animal" || support === "beast" ? 4 : 2;
          announce(game, actor, target);
          const copy = restoreImbuedEntry(game);
          for (const current of [game, copy]) {
            chooseBanishment(current, actor, target, amount);
            expect(
              original.filter((id) => current.state.objects[id]?.zone === "banishment"),
            ).toHaveLength(Math.min(count, amount));
            expect(current.player(target).zone("graveyard")).toHaveLength(
              Math.max(0, count - amount),
            );
            expect(current.player(actor).zone("graveyard")).toEqual(own);
            for (const id of original.filter(
              (id) => current.state.objects[id]?.zone === "banishment",
            ))
              expect(
                current.state.eventHistory.findLast(
                  (e) => e.type === "object-moved" && e.objectId === id && e.to === "banishment",
                ),
              ).toMatchObject({ actorId: current.player(target).id });
          }
          expect(copy.state).toEqual(game.state);
        });
  it("restores the opponent's pending four-card choice with the same candidates and authority", () => {
    const { game, actor, target } = setup("p2", "beast");
    announce(game, actor, target);
    passEffectsStack(game);
    expect(game.state.decision).toMatchObject({
      kind: "resolve-effect-choice",
      playerId: game.player(target).id,
    });
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      chooseBanishment(current, actor, target, 4);
      expect(current.player(target).zone("banishment")).toHaveLength(4);
      expect(current.player(actor).zone("banishment")).toHaveLength(0);
    }
    expect(copy.state).toEqual(game.state);
  });
  for (const remove of ["animal", "source"] as const)
    it(`checks supporting allies on resolution after the opponent removes the ${remove}`, () => {
      const { game, actor, target, source } = setup("p1", "animal");
      announce(game, actor, target);
      const p = game.player(actor),
        q = game.player(target),
        victim = remove === "animal" ? p.card(woodlandSquirrels, { zone: "field" }) : source;
      const wait = game.waitState();
      if (wait.kind !== "opportunity") throw new Error("Expected Opportunity");
      if (wait.playerId !== q.id) p.pass();
      q.activate(fireball, {
        reservePayment: q
          .cards(woodlandSquirrels, { zone: "hand" })
          .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
        targets: { "target-1": [victim.objectId] },
      });
      const copy = restoreImbuedEntry(game);
      for (const current of [game, copy]) {
        chooseBanishment(current, actor, target, remove === "animal" ? 2 : 4);
        expect(current.state.objects[victim.objectId]?.zone).toBe("graveyard");
        expect(current.player(target).zone("banishment")).toHaveLength(remove === "animal" ? 2 : 4);
        expect(current.player(actor).zone("banishment")).toHaveLength(0);
      }
      expect(copy.state).toEqual(game.state);
    });
});
/** @covers fw8yvhf3mz-a1 */
describe("Ma Chao — class and level jointly enable power and Vigor", () => {
  for (const matching of [false, true])
    for (const level of [0, 1, 2, 3])
      it(`matching=${matching}, level=${level}`, () => {
        const champion = grantTestChampionLevel(
          createClassBonusTestChampion(maChaoLupineHuntress, matching, "activation-discount"),
          level,
        );
        const game = GrandArchiveTestEngine.startFixture({
          playerOne: {
            champion,
            zones: {
              field: [maChaoLupineHuntress],
              "main-deck": [woodlandSquirrels, woodlandSquirrels],
            },
          },
          playerTwo: { champion, zones: { "main-deck": [woodlandSquirrels, woodlandSquirrels] } },
        });
        const p = game.player("player-one"),
          q = game.player("player-two"),
          ally = p.card(maChaoLupineHuntress),
          enabled = matching && level >= 2;
        p.declareAttack(ally, q.card(champion));
        game.resolveCombatWithoutRetaliation();
        expect(game.markedDamage(q.card(champion).objectId)).toBe(enabled ? 2 : 1);
        expect(game.state.objects[ally.objectId]?.states.has("rested")).toBe(true);
        advanceToMain(game, q.id);
        expect(game.state.objects[ally.objectId]?.states.has("rested")).toBe(!enabled);
      });
});
