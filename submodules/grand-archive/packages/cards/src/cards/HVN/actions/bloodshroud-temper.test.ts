import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { reduceToAsh } from "../../P24/actions/reduce-to-ash.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { damageScenario } from "../../../testing/damage-scenario.ts";
import { passEffectsStack, advanceToMain } from "../../../testing/decisions.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { bloodshroudTemper } from "./bloodshroud-temper.ts";
import { it, expect } from "vitest";

/** @covers 6vzr7yc6vi-a2 */
for (const amount of [19, 20, 21])
  for (const enemy of [true, false])
    it(`puts durability only on the designated weapon at 20 damage, damage=${amount}, enemy=${enemy}`, () => {
      const { game, p, q, object, activateFor } = damageScenario(bloodshroudTemper, amount, {
        reserve: 3,
        zones: { field: [trainingSword], hand: [bloodshroudTemper] },
        opponent: { field: [trainingSword] },
      });
      const target = (enemy ? q : p).card(trainingSword),
        other = (enemy ? p : q).card(trainingSword);
      activateFor(bloodshroudTemper, 2, { targets: { "target-1": [target.objectId] } });
      passEffectsStack(game);
      expect(object(target).counters.durability).toBe(amount >= 20 ? 4 : 2);
      expect(object(other).counters.durability).toBe(2);
    });

/** @covers 6vzr7yc6vi-a1 */
for (const own of [true, false])
  it(`protects either player's weapon from a pending destruction and any further targeting for the turn, own=${own}`, () => {
    const { game, p, q, object, pay } = cardScenario(bloodshroudTemper, {
      reserve: 8,
      zones: {
        hand: [bloodshroudTemper, reduceToAsh, reduceToAsh],
        field: [trainingSword, giantTortoise],
        "main-deck": copies(6),
      },
      opponent: { field: [trainingSword], "main-deck": copies(6) },
    });
    const weapon = (own ? p : q).card(trainingSword),
      target = { "target-1": [weapon.objectId] };
    const remove = () =>
      p.activate(p.cards(reduceToAsh, { zone: "hand" })[0]!, {
        targets: target,
        reservePayment: pay(3),
      });
    expect(() =>
      p.activate(bloodshroudTemper, {
        targets: { "target-1": [p.card(giantTortoise).objectId] },
        reservePayment: pay(2),
      }),
    ).toThrow();
    remove();
    p.activate(bloodshroudTemper, { targets: target, reservePayment: pay(2) });
    passEffectsStack(game);
    const protectedWeapon = () =>
      grandArchiveObjectActiveKeywords(game.program, game.state, object(weapon)).some(
        (k) => k.name === "omnishroud",
      );
    expect(object(weapon).zone).toBe("field");
    expect(protectedWeapon()).toBe(true);
    expect(() => remove()).toThrow();
    advanceToMain(game, p.id, game.state.turn.number);
    expect(protectedWeapon()).toBe(false);
    remove();
    passEffectsStack(game);
    expect(object(weapon).zone).toBe("banishment");
  });
