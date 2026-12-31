import { nobleDissolution } from "../../PRD/actions/noble-dissolution.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { argusAllseeingGiant } from "../../RDO/allies/argus-allseeing-giant.ts";
import { maidenOfShimmeringAir } from "../../HVN/phantasias/maiden-of-shimmering-air.ts";
import { chillToTheBone } from "./chill-to-the-bone.ts";
import { it, expect } from "vitest";

/** @covers p00ghqhcpb-a1 */
for (const count of [0, 1, 2, 3])
  it(`applies just one reduction to an attacking ally until end of turn, friendly phantasias=${count}`, () => {
    const { p, q, game, stat, pay } = cardScenario(chillToTheBone, {
      reserve: 4,
      zones: {
        field: copies(count, maidenOfShimmeringAir),
        hand: [chillToTheBone, nobleDissolution],
        "main-deck": copies(3),
      },
      opponent: {
        field: [argusAllseeingGiant, ...copies(2, maidenOfShimmeringAir)],
        "main-deck": copies(3),
      },
      firstPlayer: "playerTwo",
    });
    const attacker = q.card(argusAllseeingGiant),
      hero = p.zone("field")[0]!,
      other = q.cards(maidenOfShimmeringAir)[0]!;
    q.declareAttack(attacker, hero);
    q.pass();
    const cast = (ref: typeof hero) =>
      p.activate(chillToTheBone, {
        reservePayment: pay(2),
        targets: { "target-attacking-ally": [ref.objectId] },
      });
    expect(() => cast(hero)).toThrow();
    expect(() => cast(other)).toThrow();
    cast(attacker);
    passEffectsStack(game);
    const change = count >= 2 ? 4 : 2;
    expect([stat(attacker, "power"), stat(attacker, "life")]).toEqual([4 - change, 10 - change]);
    if (count === 2) {
      q.pass();
      const phantasia = p.cards(maidenOfShimmeringAir)[0]!;
      p.activate(nobleDissolution, {
        reservePayment: pay(2),
        targets: { "target-1": [phantasia.objectId] },
      });
      passEffectsStack(game);
      expect(p.cards(maidenOfShimmeringAir, { zone: "field" })).toHaveLength(1);
      expect([stat(attacker, "power"), stat(attacker, "life")]).toEqual([0, 6]);
    }
    game.resolveCombatWithoutRetaliation();
    expect(game.markedDamage(hero.objectId)).toBe(4 - change);
    advanceToMain(game, p.id);
    expect([stat(attacker, "power"), stat(attacker, "life")]).toEqual([4, 10]);
  });
