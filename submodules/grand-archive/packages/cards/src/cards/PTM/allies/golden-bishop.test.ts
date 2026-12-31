import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { castFireball, fireballFixture } from "../../../testing/activated-prevention.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { babyBlueSlime } from "../../P24/allies/baby-blue-slime.ts";
import { goldenBishop } from "./golden-bishop.ts";
import { goldenKnight } from "./golden-knight.ts";
import { goldenRook } from "./golden-rook.ts";

/** @covers s4oelWMRJE-a2 */
for (const expires of [true, false])
  it(`spends a charge to prevent two damage on a friendly Chessman, expired=${expires}`, () => {
    const { game, p, q, object, pay } = cardScenario(goldenBishop, {
      reserve: 3,
      zones: {
        field: [goldenBishop, goldenKnight, giantTortoise],
        hand: [nascentBlast],
        "main-deck": copies(2),
      },
      opponent: { field: [goldenKnight], "main-deck": copies(2) },
    });
    const bishop = p.card(goldenBishop),
      knight = p.card(goldenKnight),
      foe = q.zone("field")[0]!;
    const prevent = (id: typeof knight.objectId) =>
      p.activateAbility(bishop, "s4oelWMRJE-a2", { targets: { "target-1": [id] } });
    expect(() => prevent(knight.objectId)).toThrow();
    p.declareAttack(bishop, foe);
    game.resolveCombatWithoutRetaliation();
    expect(object(bishop).counters["named:charge"]).toBe(1);
    for (const invalid of [p.card(giantTortoise), q.card(goldenKnight)])
      expect(() => prevent(invalid.objectId)).toThrow();
    prevent(knight.objectId);
    passEffectsStack(game);
    expect(object(bishop).counters["named:charge"] ?? 0).toBe(0);
    if (expires) advanceToMain(game, p.id, game.state.turn.number);
    p.activate(nascentBlast, {
      targets: { "target-1": [knight.objectId] },
      reservePayment: pay(3),
    });
    passEffectsStack(game);
    if (expires) expect(object(knight).zone).toBe("graveyard");
    else expect(game.markedDamage(knight.objectId)).toBe(1);
  });

/** @covers s4oelWMRJE-a1 */
for (const odd of [false, true])
  it(`awards at most one charge for repeated hits, odd life=${odd}`, () => {
    const wake = entryConditionResponse("wake", {
      kind: "wake",
      subject: { kind: "each", collection: { zones: ["field"], player: "controller" } },
    });
    const { p, q, game, object } = cardScenario(goldenBishop, {
      life: odd ? 21 : 20,
      zones: { field: [goldenBishop], hand: [wake] },
    });
    const ally = p.card(goldenBishop),
      target = q.zone("field")[0]!;
    for (let i = 1; i <= 2; i++) {
      p.declareAttack(ally, target);
      game.resolveCombatWithoutRetaliation();
      expect(object(target).damage).toBe(i);
      expect(object(ally).counters["named:charge"] ?? 0).toBe(Number(odd));
      if (i === 1) {
        p.activate(wake);
        passEffectsStack(game);
      }
    }
  });

for (const bonus of [true, false]) {
  it(`Golden Bishop checks modified life, ignores damage and holds at most one charge (Class Bonus=${bonus})`, () => {
    const deck = [woodlandSquirrels, woodlandSquirrels, woodlandSquirrels];
    const game = GrandArchiveTestEngine.startFixture({
      playerOne: {
        champion: createClassBonusTestChampion(goldenBishop, false, "activation-discount"),
        zones: { field: [goldenBishop], "main-deck": deck },
      },
      playerTwo: {
        champion: createClassBonusTestChampion(babyBlueSlime, bonus, "activation-discount"),
        zones: { field: [babyBlueSlime], "main-deck": deck },
      },
    });
    const owner = game.player("player-one"),
      other = game.player("player-two");
    const bishop = owner.card(goldenBishop),
      slime = other.card(babyBlueSlime);
    for (let i = 0; i < 2; i++) {
      if (i) advanceToMain(game, owner.id, game.state.turn.number);
      owner.declareAttack(bishop, slime);
      game.resolveCombatWithoutRetaliation();
      expect(game.markedDamage(slime.objectId)).toBe(1);
      expect(game.state.objects[bishop.objectId]!.counters["named:charge"] ?? 0).toBe(
        bonus ? 1 : 0,
      );
    }
  });
}

for (const self of [true, false])
  for (const expired of [true, false]) {
    it(`spends its only charge before protecting a friendly Chessman (self=${self}, expired=${expired})`, () => {
      const mage = fireballFixture(1, 3);
      let game = GrandArchiveTestEngine.startFixture({
        playerOne: {
          champion: createClassBonusTestChampion(goldenBishop, false, "activation-discount"),
          zones: {
            field: [goldenBishop, goldenRook, giantTortoise],
            "main-deck": [woodlandSquirrels],
          },
        },
        playerTwo: { ...mage, zones: { ...mage.zones, field: [goldenRook] } },
      });
      const p = game.player("player-one"),
        q = game.player("player-two");
      const bishop = p.card(goldenBishop),
        target = self ? bishop : p.card(goldenRook);
      const protect = (ref: typeof bishop) =>
        p.activateAbility(bishop, "s4oelWMRJE-a2", { targets: { "target-1": [ref.objectId] } });
      const before = game.state;
      expect(() => protect(target)).toThrow();
      expect(game.state).toEqual(before);
      p.declareAttack(bishop, q.card(mage.champion));
      game.resolveCombatWithoutRetaliation();
      expect(game.state.objects[bishop.objectId]!.counters["named:charge"]).toBe(1);
      for (const invalid of [p.card(giantTortoise), q.card(goldenRook)]) {
        const charged = game.state;
        expect(() => protect(invalid)).toThrow();
        expect(game.state).toEqual(charged);
      }
      protect(target);
      expect(game.state.objects[bishop.objectId]!.counters["named:charge"] ?? 0).toBe(0);
      expect(game.state.stack).toHaveLength(1);
      expect(() => protect(target)).toThrow();
      passEffectsStack(game);
      if (expired) advanceToMain(game, q.id);
      for (let hit = 1; hit <= (expired ? 1 : 3); hit++) {
        castFireball(game, q.id, target.objectId);
        expect(game.markedDamage(target.objectId)).toBe(expired ? 1 : Math.max(hit - 2, 0));
        if (hit === 1) game = restoreImbuedEntry(game);
      }
    });
  }
