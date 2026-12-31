import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { returnToTheArchive } from "./return-to-the-archive.ts";
import { spiritOfFire } from "../../DOA/champions/spirit-of-fire.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { billChimneySweep } from "../../PTM/allies/bill-chimney-sweep.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { crystalOfEmpowerment } from "../../DOA/items/crystal-of-empowerment.ts";
import { powercell } from "../../MRC/tokens/powercell.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";

function fixture(damage: 0 | 1 | 4 = 4, available = true, emptyAfterTurnDraw = false) {
  const attacker = damage === 1 ? woodlandSquirrels : billChimneySweep;
  const game = GrandArchiveTestEngine.startFixture({
    firstPlayer: "playerTwo",
    playerOne: {
      id: "p1",
      champion: spiritOfFire,
      zones: {
        field: [powercell, ...(available ? [trainingSword, crystalOfEmpowerment] : [])],
        hand: [returnToTheArchive, trainingSword, woodlandSquirrels, woodlandSquirrels],
        "material-deck": [trainingSword],
        "main-deck": emptyAfterTurnDraw
          ? [giantTortoise]
          : [giantTortoise, giantTortoise, woodlandSquirrels],
      },
    },
    playerTwo: {
      id: "p2",
      champion: spiritOfFire,
      zones: { field: [attacker, trainingSword], "main-deck": [woodlandSquirrels] },
    },
  });
  const p = game.player("p1"),
    q = game.player("p2"),
    hero = p.card(spiritOfFire).objectId;
  if (damage > 0) {
    q.declareAttack(q.card(attacker), p.card(spiritOfFire));
    game.resolveCombatWithoutRetaliation();
  }
  expect(game.state.objects[hero]?.damage).toBe(damage);
  advanceToMain(game, p.id);
  p.activate(returnToTheArchive, {
    reservePayment: p
      .cards(woodlandSquirrels, { zone: "hand" })
      .slice(0, 2)
      .map((ref) => ({ kind: "card", cardId: ref.objectId })),
  });
  const before = { hand: p.zone("hand"), deck: p.zone("main-deck"), memory: p.zone("memory") };
  passEffectsStack(game);
  return { game, p, hero, before };
}

/** @covers aIbBhTilEN-a1 */
describe("Return to the Archive — optional Regalia sacrifice", () => {
  it("still draws after sacrificing with no damage to recover", () => {
    const { game, p, hero, before } = fixture(0);
    answerDecision(game, "resolve-optional-effect", true);
    answerDecision(game, "resolve-effect-choice", [
      p.card(trainingSword, { zone: "field" }).objectId,
    ]);
    passEffectsStack(game);
    expect(game.state.objects[hero]?.damage).toBe(0);
    expect(p.zone("hand")).toEqual([...before.hand, before.deck[0]!]);
    expect(game.state.decision).toBeNull();
    expect(game.state.stack).toHaveLength(0);
  });
  it.each([false, true])("only an accepted sacrifice draws from an empty deck: %s", (accept) => {
    const { game, p, hero } = fixture(4, true, true);
    expect(p.zone("main-deck")).toHaveLength(0);
    const source = p.card(trainingSword, { zone: "field" }).objectId;
    answerDecision(game, "resolve-optional-effect", accept);
    if (accept) answerDecision(game, "resolve-effect-choice", [source]);
    passEffectsStack(game);
    expect(game.state.objects[hero]?.damage).toBe(accept ? 2 : 4);
    expect(game.state.objects[source]?.zone).toBe(accept ? "banishment" : "field");
    expect(game.state.players[p.id]?.lost).toBe(accept);
  });

  for (const damage of [1, 4] as const)
    for (const equipment of [trainingSword, crystalOfEmpowerment])
      it(`recovers at most two of ${damage} damage and draws exactly one after sacrificing ${equipment.slug}`, () => {
        const { game, p, hero, before } = fixture(damage);
        answerDecision(game, "resolve-optional-effect", true);
        const chosen = p.card(equipment, { zone: "field" }).objectId;
        const copy = restoreImbuedEntry(game);
        for (const current of [game, copy]) {
          answerDecision(current, "resolve-effect-choice", [chosen]);
          passEffectsStack(current);
          expect(current.state.objects[chosen]?.zone).toBe("banishment");
          expect(current.state.objects[hero]?.damage).toBe(damage === 1 ? 0 : 2);
          expect(current.player("p1").zone("hand")).toEqual([...before.hand, before.deck[0]!]);
          expect(current.player("p1").zone("main-deck")).toEqual(before.deck.slice(1));
          expect(current.player("p1").zone("memory")).toEqual(before.memory);
          expect(current.state.decision).toBeNull();
          expect(current.state.stack).toHaveLength(0);
        }
        expect(copy.state).toEqual(game.state);
      });
  it("declines without healing, drawing or sacrificing", () => {
    const { game, p, hero, before } = fixture();
    answerDecision(game, "resolve-optional-effect", false);
    passEffectsStack(game);
    expect(game.state.objects[hero]?.damage).toBe(4);
    expect(p.zone("hand")).toEqual(before.hand);
    expect(p.zone("main-deck")).toEqual(before.deck);
    expect(p.card(trainingSword, { zone: "field" })).toBeDefined();
    expect(p.card(crystalOfEmpowerment, { zone: "field" })).toBeDefined();
    expect(game.state.decision).toBeNull();
    expect(game.state.stack).toHaveLength(0);
  });
  it("cannot obtain the reward without a controlled Regalia on the field", () => {
    const { game, p, hero, before } = fixture(4, false);
    if (game.state.decision?.kind === "resolve-optional-effect") {
      expect(() => answerDecision(game, "resolve-optional-effect", true)).toThrow();
      answerDecision(game, "resolve-optional-effect", false);
      passEffectsStack(game);
    }
    expect(game.state.objects[hero]?.damage).toBe(4);
    expect(p.zone("hand")).toEqual(before.hand);
    expect(p.zone("main-deck")).toEqual(before.deck);
    expect(game.state.decision).toBeNull();
    expect(game.state.stack).toHaveLength(0);
  });
  it("rejects a non-Regalia item, a champion, opposing or non-field Regalia, and invalid counts", () => {
    const { game, p, hero } = fixture();
    answerDecision(game, "resolve-optional-effect", true);
    const valid = p.card(trainingSword, { zone: "field" }).objectId,
      before = structuredClone(game.state);
    for (const ids of [
      [],
      [valid, valid],
      [valid, p.card(crystalOfEmpowerment).objectId],
      [p.card(powercell).objectId],
      [hero],
      [game.player("p2").card(trainingSword).objectId],
      [p.card(trainingSword, { zone: "hand" }).objectId],
      [p.card(trainingSword, { zone: "material-deck" }).objectId],
    ]) {
      expect(() => answerDecision(game, "resolve-effect-choice", ids)).toThrow();
      expect(game.state).toEqual(before);
    }
    answerDecision(game, "resolve-effect-choice", [valid]);
    passEffectsStack(game);
    expect(game.state.objects[hero]?.damage).toBe(2);
  });
});
