import { describe } from "vitest";
import { heirloomOfNatura } from "./heirloom-of-natura.ts";
import { proveBanishItemDraw } from "../../../testing/banish-item-draw.ts";
/** @covers drIdaGpPJ2-a2 */
describe("heirloomOfNatura — banish to draw", () => {
  proveBanishItemDraw({
    card: heirloomOfNatura,
    abilityId: "drIdaGpPJ2-a2",
    cost: 3,
    destination: "memory",
  });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry, resolveEntryTop } from "../../../testing/imbued-entry.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { rootsOfTomorrow } from "../actions/roots-of-tomorrow.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { slateWhetstone } from "../../P24/items/slate-whetstone.ts";

function fixture(regaliaCount = 2) {
  const champion = enableAllTestElements(
    createClassBonusTestChampion(heirloomOfNatura, true, "activation-discount"),
  );
  const zones = (count: number) => ({
    field: [heirloomOfNatura],
    hand: [
      ...Array.from({ length: 4 }, () => rootsOfTomorrow),
      ...Array.from({ length: 8 }, () => woodlandSquirrels),
    ],
    banishment: [
      ...Array.from({ length: count }, (_, i) => (i % 2 === 0 ? trainingSword : slateWhetstone)),
      fireball,
    ],
    "material-deck": [trainingSword, slateWhetstone],
    "main-deck": Array.from({ length: 20 }, () => fireball),
  });
  const game = GrandArchiveTestEngine.startFixture({
    playerOne: { id: "p1", champion, zones: zones(2) },
    playerTwo: { id: "p2", champion, zones: zones(regaliaCount) },
  });
  return game;
}
function opportunity(game: GrandArchiveTestEngine, player: string) {
  const wait = game.waitState();
  if (wait.kind !== "opportunity") throw new Error(`Expected Opportunity, found ${wait.kind}`);
  if (wait.playerId !== game.player(player).id) game.player(wait.playerId).pass();
}
function preserve(game: GrandArchiveTestEngine, player: string) {
  opportunity(game, player);
  const p = game.player(player),
    top = p.zone("main-deck")[0]!;
  const source = p.cards(rootsOfTomorrow, { zone: "hand" })[0]!;
  p.activate(source, {
    reservePayment: [
      { kind: "card", cardId: p.cards(woodlandSquirrels, { zone: "hand" })[0]!.objectId },
    ],
  });
  while (game.state.stack.some((item) => item.sourceId === source.objectId)) resolveEntryTop(game);
  expect(game.state.objects[top.objectId]?.zone).toBe("material-deck");
  expect(game.state.objects[top.objectId]?.states.has("preserved")).toBe(true);
  return top.objectId;
}
function activateMode(game: GrandArchiveTestEngine, mode: string) {
  opportunity(game, "p1");
  const source = game.player("p1").card(heirloomOfNatura);
  game.player("p1").activateAbility(source, "drIdaGpPJ2-a1", { modeIds: [mode] });
  expect(game.state.objects[source.objectId]?.zone).toBe("banishment");
}
/** @covers drIdaGpPJ2-a1 */
describe("Heirloom of Natura — opponent banishment and preserved material", () => {
  for (const available of [0, 1, 3])
    for (const count of [...new Set([0, Math.min(1, available), available])])
      it(`controller returns ${count} of ${available} opposing Regalia to their owner's material deck`, () => {
        const game = fixture(available),
          p = game.player("p1"),
          q = game.player("p2"),
          ownMaterial = p.zone("material-deck"),
          otherMaterial = q.zone("material-deck"),
          regalia = q.zone("banishment").filter((c) => c.definitionId !== fireball.canonicalId),
          selected = regalia.slice(0, count).map((c) => c.objectId),
          nonregalia = q.card(fireball, { zone: "banishment" }).objectId;
        activateMode(game, "restore-regalia");
        passEffectsStack(game);
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          if (available) {
            const decision = current.state.decision;
            expect(decision).toMatchObject({ kind: "resolve-effect-choice", playerId: p.id });
            if (decision?.kind !== "resolve-effect-choice")
              throw new Error("Expected Regalia choice");
            const before = structuredClone(current.state);
            expect(() =>
              current.player(q.id).execute({
                move: "answer-decision",
                decisionId: decision.id,
                stateVersion: decision.stateVersion,
                answer: selected,
              }),
            ).toThrow();
            expect(current.state).toEqual(before);
            for (const invalid of [
              [nonregalia],
              [p.card(trainingSword, { zone: "banishment" }).objectId],
              [otherMaterial[0]!.objectId],
              [regalia[0]!.objectId, regalia[0]!.objectId],
            ]) {
              expect(() => answerDecision(current, "resolve-effect-choice", invalid)).toThrow();
              expect(current.state).toEqual(before);
            }
            answerDecision(current, "resolve-effect-choice", selected);
            passEffectsStack(current);
          }
          expect(current.state.decision).toBeNull();
          expect(current.player(p.id).zone("material-deck")).toEqual(ownMaterial);
          expect(
            current
              .player(q.id)
              .zone("material-deck")
              .map((c) => c.objectId),
          ).toEqual([...otherMaterial.map((c) => c.objectId), ...selected]);
          for (const ref of regalia)
            expect(current.state.objects[ref.objectId]?.zone).toBe(
              selected.includes(ref.objectId) ? "material-deck" : "banishment",
            );
          expect(current.state.objects[nonregalia]?.zone).toBe("banishment");
          for (const id of selected)
            expect(current.state.objects[id]?.states.has("preserved")).toBe(false);
        }
        expect(copy.state).toEqual(game.state);
      });
  it("offers Regalia that enter opposing banishment in response", () => {
    const game = fixture(0),
      q = game.player("p2"),
      target = q.card(heirloomOfNatura).objectId;
    activateMode(game, "restore-regalia");
    opportunity(game, "p2");
    q.activateAbility(heirloomOfNatura, "drIdaGpPJ2-a2", {
      reservePayment: q
        .cards(woodlandSquirrels, { zone: "hand" })
        .slice(0, 3)
        .map((c) => ({ kind: "card", cardId: c.objectId })),
    });
    passEffectsStack(game);
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      expect(current.state.decision?.kind).toBe("resolve-effect-choice");
      answerDecision(current, "resolve-effect-choice", [target]);
      passEffectsStack(current);
      expect(current.state.objects[target]?.zone).toBe("material-deck");
      expect(
        current
          .player("p2")
          .zone("material-deck")
          .some((c) => c.objectId === target),
      ).toBe(true);
    }
    expect(copy.state).toEqual(game.state);
  });
  it.each([0, 1, 2, 3, 4])(
    "opponent banishes two preserved cards, or all %s available on shortfall",
    (available) => {
      const game = fixture(),
        p = game.player("p1"),
        q = game.player("p2"),
        own = preserve(game, "p1"),
        preserved = Array.from({ length: available }, () => preserve(game, "p2")),
        selected = preserved.slice(-2);
      activateMode(game, "banish-preserved");
      passEffectsStack(game);
      const copy = restoreImbuedEntry(game);
      for (const current of [game, copy]) {
        if (current.state.decision?.kind === "resolve-effect-choice") {
          const decision = current.state.decision,
            before = structuredClone(current.state);
          expect(decision.playerId).toBe(q.id);
          expect(() =>
            current.player(p.id).execute({
              move: "answer-decision",
              decisionId: decision.id,
              stateVersion: decision.stateVersion,
              answer: selected,
            }),
          ).toThrow();
          expect(current.state).toEqual(before);
          for (const invalid of [
            [],
            [own],
            [q.card(trainingSword, { zone: "material-deck" }).objectId],
            ...(available > 1 ? [[preserved[0]!]] : []),
            ...(available > 2 ? [preserved] : []),
            [preserved[0]!, preserved[0]!],
          ]) {
            expect(() => answerDecision(current, "resolve-effect-choice", invalid)).toThrow();
            expect(current.state).toEqual(before);
          }
          answerDecision(current, "resolve-effect-choice", selected);
          passEffectsStack(current);
        }
        expect(current.state.decision).toBeNull();
        for (const id of preserved)
          expect(current.state.objects[id]?.zone).toBe(
            selected.includes(id) ? "banishment" : "material-deck",
          );
        expect(current.state.objects[own]?.zone).toBe("material-deck");
        expect(current.player(q.id).cards(trainingSword, { zone: "material-deck" })).toHaveLength(
          1,
        );
        expect(current.player(q.id).cards(slateWhetstone, { zone: "material-deck" })).toHaveLength(
          1,
        );
      }
      expect(copy.state).toEqual(game.state);
    },
  );
  it("uses preserved cards added in response to the announced mode", () => {
    const game = fixture(),
      q = game.player("p2");
    preserve(game, "p2");
    activateMode(game, "banish-preserved");
    const second = preserve(game, "p2");
    const copy = restoreImbuedEntry(game);
    for (const current of [game, copy]) {
      passEffectsStack(current);
      if (current.state.decision?.kind === "resolve-effect-choice") {
        const ids = current
          .player(q.id)
          .cards(fireball, { zone: "material-deck" })
          .map((c) => c.objectId);
        answerDecision(current, "resolve-effect-choice", ids);
        passEffectsStack(current);
      }
      expect(current.state.objects[second]?.zone).toBe("banishment");
      expect(current.player(q.id).cards(fireball, { zone: "material-deck" })).toHaveLength(0);
      expect(current.player(q.id).cards(fireball, { zone: "banishment" })).toHaveLength(3);
    }
    expect(copy.state).toEqual(game.state);
  });
  it("rejects invalid modes and opposing ownership atomically", () => {
    const game = fixture(),
      p = game.player("p1"),
      q = game.player("p2"),
      before = structuredClone(game.state);
    for (const modeIds of [
      [],
      ["unknown"],
      ["restore-regalia", "banish-preserved"],
      ["restore-regalia", "restore-regalia"],
    ]) {
      expect(() => p.activateAbility(heirloomOfNatura, "drIdaGpPJ2-a1", { modeIds })).toThrow();
      expect(game.state).toEqual(before);
    }
    expect(() =>
      p.activateAbility(q.card(heirloomOfNatura), "drIdaGpPJ2-a1", {
        modeIds: ["restore-regalia"],
      }),
    ).toThrow();
    expect(game.state).toEqual(before);
  });
});
