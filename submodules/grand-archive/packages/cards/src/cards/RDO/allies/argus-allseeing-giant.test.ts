import { describe, expect, it } from "vitest";
import {
  grandArchiveObjectActiveKeywords,
  GrandArchiveTestEngine,
} from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { proveKeywordGroup } from "../../../testing/keyword-group.ts";
import { activateFromBanishment } from "../../../testing/mandatory-activation.ts";
import { squirrelPayment } from "../../../testing/squirrel-payment.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { crystalOfArgus } from "../../DOA/items/crystal-of-argus.ts";
import { eyeOfArgus } from "../../DOA/items/eye-of-argus.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { argusAllseeingGiant } from "./argus-allseeing-giant.ts";

/** @covers 4GFKcHg9NU-a2 */
describe("Argus, All-Seeing Giant — printed keywords", () => {
  proveKeywordGroup({
    card: argusAllseeingGiant,
    keywords: [
      {
        name: "taunt",
      },
      {
        name: "true-sight",
      },
      {
        name: "vigor",
      },
    ],
  });
});

/** @covers 4GFKcHg9NU-a1 */
/** @covers 4GFKcHg9NU-a3 */
for (const named of [[], [crystalOfArgus], [eyeOfArgus], [crystalOfArgus, eyeOfArgus]])
  it(`contributes three per selected Argus relic, then loses omnishroud on rest, payment=${named.map((x) => x.slug)}`, () => {
    const { game, p, q, object, pay } = cardScenario(argusAllseeingGiant, {
      reserve: 10,
      zones: {
        hand: [argusAllseeingGiant],
        "material-deck": [crystalOfArgus, eyeOfArgus, trainingSword],
        "main-deck": copies(3),
      },
      opponent: {
        hand: [nascentBlast, ...copies(3)],
        "material-deck": [eyeOfArgus],
        "main-deck": copies(3),
      },
    });
    const source = p.card(argusAllseeingGiant),
      cost = 10 - 3 * named.length;
    const activate = (cards: (typeof source)[], n: number) =>
      p.activate(source, {
        reservePayment: pay(n),
        ...(cards.length
          ? {
              paymentContributions: [
                {
                  ruleId: `static:${source.objectId}:4GFKcHg9NU-a1:0`,
                  costSelections: [cards.map((c) => c.objectId)],
                },
              ],
            }
          : {}),
      });
    const selected = named.map((c) => p.card(c)),
      before = game.state;
    expect(() => activate(selected, cost - 1)).toThrow();
    for (const wrong of [
      [q.card(eyeOfArgus)],
      [p.card(trainingSword)],
      [p.card(eyeOfArgus), p.card(eyeOfArgus)],
    ]) {
      expect(() => activate(wrong, 10 - 3 * wrong.length)).toThrow();
      expect(game.state).toEqual(before);
    }
    activate(selected, cost);
    expect(p.zone("memory")).toHaveLength(cost);
    for (const ref of selected) expect(object(ref).zone).toBe("banishment");
    expect(object(source).zone).toBe("effects-stack");
    passEffectsStack(game);
    const hidden = () =>
      grandArchiveObjectActiveKeywords(game.program, game.state, object(source)).some(
        (k) => k.name === "omnishroud",
      );
    expect(hidden()).toBe(true);
    const hit = () =>
      q.activate(nascentBlast, {
        targets: { "target-1": [source.objectId] },
        reservePayment: q
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, 3)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      });
    p.pass();
    expect(() => hit()).toThrow();
    q.pass();
    advanceToMain(game, p.id, game.state.turn.number);
    p.declareAttack(source, q.zone("field")[0]!);
    expect(hidden()).toBe(false);
    p.pass();
    hit();
    passEffectsStack(game);
    expect(game.markedDamage(source.objectId)).toBe(3);
    game.resolveCombatWithoutRetaliation();
  });

const champion = enableAllTestElements(
  createClassBonusTestChampion(argusAllseeingGiant, true, "activation-discount"),
);

const deck = Array.from({ length: 11 }, () => woodlandSquirrels);

for (const choices of [[], [crystalOfArgus], [eyeOfArgus], [eyeOfArgus, crystalOfArgus]]) {
  it(`pays three reserve per named material card (${choices.map((c) => c.slug).join(", ") || "decline"})`, () => {
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        champion,
        zones: {
          hand: [argusAllseeingGiant, ...deck],
          "material-deck": [trainingSword, eyeOfArgus, crystalOfArgus],
          graveyard: [eyeOfArgus],
        },
      },
      playerTwo: { champion, zones: { "material-deck": [crystalOfArgus] } },
    });
    const p = game.player("player-one"),
      q = game.player("player-two");
    const source = p.card(argusAllseeingGiant);
    const ids = choices.map((c) => p.card(c, { zone: "material-deck" }).objectId);
    const activate = (count: number, selected: readonly (typeof source.objectId)[]) =>
      p.activate(source, {
        reservePayment: squirrelPayment(game, p.id, count),
        ...(selected.length
          ? {
              paymentContributions: [
                { ruleId: `static:${source.objectId}:4GFKcHg9NU-a1:0`, costSelections: [selected] },
              ],
            }
          : {}),
      });
    const due = 10 - 3 * ids.length;
    const before = game.state,
      own = p.card(crystalOfArgus);
    for (const invalid of [
      [p.card(trainingSword).objectId],
      [q.card(crystalOfArgus).objectId],
      [p.card(eyeOfArgus, { zone: "graveyard" }).objectId],
      [own.objectId, own.objectId],
    ]) {
      expect(() => activate(10 - 3 * invalid.length, invalid)).toThrow();
    }
    for (const cost of [due - 1, due + 1]) expect(() => activate(cost, ids)).toThrow();
    expect(game.state).toEqual(before);
    activate(due, ids);
    expect(p.zone("memory")).toHaveLength(due);
    expect(p.zone("banishment").map((c) => c.objectId)).toEqual(ids);
    expect(p.zone("material-deck")).toHaveLength(3 - ids.length);
    const copy = restoreImbuedEntry(game);
    passEffectsStack(copy);
    expect(copy.state.objects[source.objectId]!.zone).toBe("field");
    expect(copy.player(p.id).zone("memory")).toHaveLength(due);
  });
}

for (const controller of [true, false]) {
  it(`only a resting Argus can be targeted by Fireball (controller=${controller})`, () => {
    const player = { champion, zones: { hand: [fireball, fireball, ...deck], "main-deck": deck } };
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: { champion, zones: { ...player.zones, field: [argusAllseeingGiant] } },
      playerTwo: player,
    });
    const p = game.player("player-one"),
      q = game.player("player-two"),
      caster = controller ? p : q;
    const target = p.card(argusAllseeingGiant);
    function cast() {
      caster.activate(caster.cards(fireball, { zone: "hand" })[0]!, {
        targets: { "target-1": [target.objectId] },
        reservePayment: squirrelPayment(game, caster.id, 4),
      });
    }
    function opportunity() {
      const w = game.waitState();
      if (w.kind !== "opportunity") throw new Error("Missing response window");
      if (w.playerId !== caster.id) game.player(w.playerId).pass();
    }
    if (!controller)
      p.activate(p.cards(fireball, { zone: "hand" })[0]!, {
        targets: { "target-1": [q.card(champion).objectId] },
        reservePayment: squirrelPayment(game, p.id, 4),
      });
    opportunity();
    const before = game.state;
    expect(cast).toThrow();
    expect(game.state).toEqual(before);
    passEffectsStack(game);
    p.declareAttack(target, q.card(champion));
    opportunity();
    cast();
    passEffectsStack(game);
    expect(game.markedDamage(target.objectId)).toBe(1);
    game.resolveCombatWithoutRetaliation();
    advanceToMain(game, q.id);
    opportunity();
    const after = game.state;
    expect(cast).toThrow();
    expect(game.state).toEqual(after);
  });
}

for (const count of [0, 1, 2])
  for (const short of [true, false]) {
    it(`requires a playable Argus from banishment (material=${count},short=${short})`, () => {
      const due = 10 - count * 3;
      const game = GrandArchiveTestEngine.startFixture({
        playerOne: {
          champion,
          zones: {
            hand: [activateFromBanishment, ...deck.slice(0, due - Number(short))],
            banishment: [argusAllseeingGiant],
            "material-deck": [trainingSword, ...[crystalOfArgus, eyeOfArgus].slice(0, count)],
          },
        },
        playerTwo: { champion, zones: { "material-deck": [crystalOfArgus] } },
      });
      const p = game.player("player-one"),
        source = p.card(argusAllseeingGiant);
      p.activate(activateFromBanishment);
      const before = game.state.random;
      passEffectsStack(game);
      expect(game.state.random).toEqual(before);
      if (short) {
        expect(game.state.decision).toBeNull();
        expect(game.state.stack).toHaveLength(0);
        expect(p.zone("banishment")).toEqual([source]);
        expect(p.zone("memory")).toHaveLength(0);
        return;
      }
      answerDecision(game, "resolve-effect-choice", [source.objectId]);
      const copy = restoreImbuedEntry(game);
      expect(() => answerDecision(copy, "announce-effect-activation", false)).toThrow();
      const ids = [crystalOfArgus, eyeOfArgus].slice(0, count).map((c) => p.card(c).objectId);
      answerDecision(copy, "announce-effect-activation", {
        reservePayment: squirrelPayment(copy, p.id, due),
        ...(count
          ? {
              paymentContributions: [
                { ruleId: `static:${source.objectId}:4GFKcHg9NU-a1:0`, costSelections: [ids] },
              ],
            }
          : {}),
      });
      passEffectsStack(copy);
      expect(copy.state.objects[source.objectId]!.zone).toBe("field");
      expect(copy.player(p.id).zone("memory")).toHaveLength(due);
    });
  }
