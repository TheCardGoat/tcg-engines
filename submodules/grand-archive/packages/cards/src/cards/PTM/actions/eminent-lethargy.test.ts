import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { hailfinch } from "../../AMB/allies/hailfinch.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { crosswindCuts } from "../../PRD/attacks/crosswind-cuts.ts";
import { galesMare } from "../../RDO/allies/gales-mare.ts";
import { eminentLethargy } from "./eminent-lethargy.ts";

for (const available of [1, 2, 4]) {
  it(`rechecks a resolved attack after a response adds a reserve cost with ${available} left`, () => {
    const { game, p, q, pay } = cardScenario(crosswindCuts, {
      reserve: 3 + available,
      zones: { hand: [crosswindCuts] },
      opponent: { hand: [eminentLethargy, ...copies(2)], field: [hailfinch] },
    });
    const attackerId = p.zone("field")[0]!.objectId;
    const target = q.zone("field")[0]!.objectId;
    const finch = q.card(hailfinch).objectId;
    p.activate(crosswindCuts, { reservePayment: pay(3), attackAttackerId: attackerId });
    p.pass();
    q.activate(eminentLethargy, {
      reservePayment: q
        .cards(woodlandSquirrels)
        .map(({ objectId }) => ({ kind: "card" as const, cardId: objectId })),
    });
    passEffectsStack(game);
    if (available < 2) {
      expect(game.state.decision).toBeNull();
      expect(game.state.combat).toBeNull();
      expect(p.zone("intent")).toHaveLength(0);
      expect(p.card(crosswindCuts, { zone: "graveyard" })).toBeDefined();
      expect(p.zone("memory")).toHaveLength(3);
      expect(game.waitState()).toMatchObject({ kind: "opportunity", playerId: p.id });
      return;
    }
    const targetIds = available < 4 ? [target] : [target, finch];
    const answer = { attackerId, targetIds, reservePayment: pay(available) };
    const options = game
      .legalCommands(p.id)
      .flatMap(({ command }) => (command.move === "answer-decision" ? [command.answer] : []));
    expect(options).toContainEqual(answer);
    if (available === 2) expect(options).toHaveLength(1);
    const before = game.state;
    expect(() =>
      answerDecision(game, "declare-resolved-attack", {
        ...answer,
        reservePayment: pay(available - 1),
      }),
    ).toThrow();
    expect(game.state).toEqual(before);
    answerDecision(game, "declare-resolved-attack", answer);
    game.resolveCombatWithoutRetaliation();
    expect(p.zone("memory")).toHaveLength(3 + available);
    expect(game.markedDamage(target)).toBe(2);
    expect(game.markedDamage(finch)).toBe(available === 4 ? 2 : 0);
  });
}

/** @covers GGRtLQgaYU-a1 */
/** @covers GGRtLQgaYU-a2 */
for (const own of [true, false])
  for (const interrupt of [true, false])
    it(`charges each later declaration, ending only a live combat, own=${own}, interrupt=${interrupt}`, () => {
      const pending = entryConditionResponse("lethargy-pending", {
        kind: "draw",
        player: "controller",
        amount: 1,
      });
      const zones = {
        hand: [pending, ...copies(7)],
        field: [blitzMage, galesMare, giantTortoise],
        "main-deck": copies(6),
      };
      const { p, q, game, object, activateFor } = cardScenario(eminentLethargy, {
        firstPlayer: own ? "playerOne" : "playerTwo",
        zones: { ...zones, hand: [...zones.hand, eminentLethargy] },
        opponent: zones,
      });
      const actor = own ? p : q,
        foe = (own ? q : p).zone("field")[0]!,
        source = actor.card(pending),
        top = actor.zone("main-deck")[0]!;
      if (interrupt) actor.declareAttack(blitzMage, foe);
      actor.activate(pending);
      if (!own) actor.pass();
      activateFor(eminentLethargy, 2);
      passEffectsStack(game);
      expect(game.state.stack).toHaveLength(0);
      expect(game.state.combat).toBeNull();
      expect(object(foe).damage).toBe(0);
      expect(object(source).zone).toBe(interrupt ? "banishment" : "graveyard");
      expect(object(top).zone).toBe(interrupt ? "main-deck" : "hand");
      expect(game.state.turn.phase).toBe("main");
      for (const ally of [galesMare, giantTortoise]) {
        const n = actor.zone("memory").length;
        const declare = (amount: number) =>
          actor.declareAttack(ally, foe, {
            reservePayment: actor
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, amount)
              .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
          });
        for (const amount of [0, 1, 3]) {
          const before = game.state;
          expect(() => declare(amount)).toThrow();
          expect(game.state).toEqual(before);
        }
        declare(2);
        expect(actor.zone("memory")).toHaveLength(n + 2);
        game.resolveCombatWithoutRetaliation();
      }
      advanceToMain(game, actor.id, game.state.turn.number);
      actor.declareAttack(galesMare, foe);
      game.resolveCombatWithoutRetaliation();
    });

for (const caster of ["player-one", "player-two"])
  for (const inCombat of [false, true]) {
    it(`${caster} taxes every later attack and clears the stack only in combat (inCombat=${inCombat})`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(eminentLethargy, false, "activation-discount"),
      );
      const deck = Array.from({ length: 12 }, () => woodlandSquirrels);
      const player = {
        champion,
        zones: {
          hand: [eminentLethargy, fireball, ...deck],
          field: [giantTortoise, woodlandSquirrels, woodlandSquirrels],
          "main-deck": deck,
        },
      };
      let game = GrandArchiveTestEngine.startFixture({ playerOne: player, playerTwo: player });
      let p = game.player("player-one"),
        q = game.player("player-two");
      const target = q.card(champion),
        pending = p.card(fireball);
      const pay = (id: string, count: number) =>
        game
          .player(id)
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, count)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
      if (inCombat) p.declareAttack(p.card(giantTortoise), target);
      p.activate(pending, {
        targets: { "target-1": [target.objectId] },
        reservePayment: pay(p.id, 4),
      });
      const wait = game.waitState();
      if (wait.kind !== "opportunity") throw new Error("Missing response window");
      if (wait.playerId !== caster) game.player(wait.playerId).pass();
      game.player(caster).activate(eminentLethargy, { reservePayment: pay(caster, 2) });
      game = restoreImbuedEntry(game);
      p = game.player("player-one");
      q = game.player("player-two");
      passEffectsStack(game);
      expect(game.state.stack).toHaveLength(0);
      expect(game.state.turn.phase).toBe("main");
      expect(game.state.combat).toBeFalsy();
      expect(game.state.objects[pending.objectId]!.zone).toBe(
        inCombat ? "banishment" : "graveyard",
      );
      const previous = inCombat ? 0 : 1;
      expect(game.markedDamage(target.objectId)).toBe(previous);
      for (const [index, attacker] of p.cards(woodlandSquirrels, { zone: "field" }).entries()) {
        const before = game.state,
          memory = p.zone("memory");
        const attack = (n: number) =>
          p.declareAttack(attacker, target, { reservePayment: pay(p.id, n) });
        for (const n of [0, 1, 3]) expect(() => attack(n)).toThrow();
        expect(game.state).toEqual(before);
        const payment = p.cards(woodlandSquirrels, { zone: "hand" }).slice(0, 2);
        attack(2);
        expect(p.zone("memory")).toEqual([...memory, ...payment]);
        game.resolveCombatWithoutRetaliation();
        expect(game.markedDamage(target.objectId)).toBe(previous + index + 1);
      }
      advanceToMain(game, q.id);
      const hand = q.zone("hand");
      q.declareAttack(q.card(giantTortoise), p.card(champion));
      game.resolveCombatWithoutRetaliation();
      expect(q.zone("hand")).toEqual(hand);
      expect(game.markedDamage(p.card(champion).objectId)).toBe(1);
    });
  }
