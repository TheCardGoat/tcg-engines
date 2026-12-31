import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { proveBorrowedAllyReturn } from "../../../testing/return-ally-action.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { reboundingGust } from "./rebounding-gust.ts";

/** @covers 9e0z7hb9id-a1 */
proveBorrowedAllyReturn(reboundingGust, 3, "memory", false, false);

for (const hit of [true, false])
  for (const own of [true, false])
    it(`discounts only the attacking target, attacking=${hit}, our attack=${own}`, () => {
      const { game, p, q, object, activateFor } = cardScenario(reboundingGust, {
        firstPlayer: own ? "playerOne" : "playerTwo",
        reserve: 4,
        zones: { hand: [reboundingGust], field: [giantTortoise] },
        opponent: { field: [giantTortoise] },
      });
      const player = own ? p : q,
        second = own ? q : p,
        source = player.card(giantTortoise),
        defender = second.card(giantTortoise);
      player.declareAttack(source, defender);
      if (!own) player.pass();
      const target = hit ? source : defender;
      activateFor(reboundingGust, hit ? 1 : 3, { targets: { "target-1": [target.objectId] } });
      passEffectsStack(game);
      if (game.state.combat) game.resolveCombatWithoutRetaliation();
      expect(object(target).zone).toBe("memory");
      expect((hit ? player : second).zone("memory")).toContainEqual(target);
      expect(game.markedDamage(defender.objectId)).toBe(0);
    });

for (const own of [true, false])
  for (const target of ["attacker", "defender", "other", "idle"]) {
    it(`Rebounding Gust checks its own target for the discount (target=${target},own turn=${own})`, () => {
      const champion = createClassBonusTestChampion(reboundingGust, false, "activation-discount");
      const hand = [reboundingGust, ...Array.from({ length: 4 }, () => woodlandSquirrels)];
      let game = GrandArchiveTestEngine.startFixture({
        playerOne: {
          champion,
          zones: { field: [giantTortoise, woodlandSquirrels], hand: own ? hand : [] },
        },
        playerTwo: { champion, zones: { field: [giantTortoise], hand: own ? [] : hand } },
      });
      const first = game.player("player-one"),
        second = game.player("player-two");
      const attacker = first.card(giantTortoise),
        defender = second.card(giantTortoise);
      const selected =
        target === "attacker"
          ? attacker
          : target === "defender"
            ? defender
            : first.card(woodlandSquirrels, { zone: "field" });
      if (target !== "idle") first.declareAttack(attacker, defender);
      if (!own) first.pass();
      const p = own ? first : second;
      const cost = target === "attacker" ? 1 : 3;
      const pay = p.cards(woodlandSquirrels, { zone: "hand" });
      const use = (n: number) =>
        p.activate(reboundingGust, {
          targets: { "target-1": [selected.objectId] },
          reservePayment: pay.slice(0, n).map((c) => ({ kind: "card", cardId: c.objectId })),
        });
      const before = game.state;
      expect(() => use(cost - 1)).toThrow();
      expect(() => use(cost + 1)).toThrow();
      expect(game.state).toEqual(before);
      use(cost);
      expect(p.zone("memory")).toEqual(pay.slice(0, cost));
      expect(game.state.objects[selected.objectId]!.zone).toBe("field");
      game = restoreImbuedEntry(game);
      passEffectsStack(game);
      const owner = game.player(target === "defender" ? second.id : first.id);
      expect(owner.zone("memory")).toContainEqual(selected);
      expect(
        game.player(owner.id === first.id ? second.id : first.id).zone("memory"),
      ).not.toContainEqual(selected);
      if (game.state.combat) game.resolveCombatWithoutRetaliation();
      expect(game.markedDamage(defender.objectId)).toBe(target === "other" ? 1 : 0);
    });
  }
