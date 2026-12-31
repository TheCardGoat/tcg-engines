import { cardScenario } from "../../../testing/card-scenario.ts";
import { hydroguardRetainer } from "../../AMB/allies/hydroguard-retainer.ts";
import { elucidatePlans } from "../../RDO/actions/elucidate-plans.ts";
import { describe, expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { shadowstrike } from "./shadowstrike.ts";
import { waveriderProtector } from "../../ALC/allies/waverider-protector.ts";
import { acceptedContract } from "../../DOA/actions/accepted-contract.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import {
  declareResolvedAttack,
  passEffectsStack,
  answerDecision,
} from "../../../testing/decisions.ts";

/** @covers o191zv86la-a1
 * @covers o191zv86la-a2
 */
describe("Shadowstrike", () => {
  for (const amount of [0, 1, 2, 3])
    it(`spends ${amount} preparation for ${amount} additional power`, () => {
      const champion = enableAllTestElements(
        createClassBonusTestChampion(shadowstrike, true, "activation-discount"),
      );
      const game = GrandArchiveTestEngine.startFixture({
        playerOne: {
          champion,
          zones: {
            hand: [
              shadowstrike,
              acceptedContract,
              ...Array.from({ length: 7 }, () => woodlandSquirrels),
            ],
          },
        },
        playerTwo: {
          champion: createClassBonusTestChampion(waveriderProtector, true, "activation-discount"),
          zones: { field: [waveriderProtector] },
        },
      });
      const p = game.player("player-one"),
        q = game.player("player-two"),
        hero = p.card(champion),
        foe = q.card(waveriderProtector);
      p.activate(acceptedContract, {
        reservePayment: p
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, 5)
          .map((ref) => ({ kind: "card", cardId: ref.objectId })),
      });
      passEffectsStack(game);
      expect(game.state.objects[hero.objectId]!.counters.preparation).toBe(3);
      const options = {
        reservePayment: p
          .cards(woodlandSquirrels, { zone: "hand" })
          .map((ref) => ({ kind: "card" as const, cardId: ref.objectId })),
        attackAttackerId: hero.objectId,
        prepareAbilityIndexes: [0] as const,
      };
      for (const invalid of [0, 4]) {
        const before = game.state;
        expect(() => p.activate(shadowstrike, { ...options, variables: { X: invalid } })).toThrow();
        expect(game.state).toEqual(before);
      }
      if (amount) p.activate(shadowstrike, { ...options, variables: { X: amount } });
      else
        p.activate(shadowstrike, {
          reservePayment: options.reservePayment,
          attackAttackerId: hero.objectId,
        });
      expect(game.state.objects[hero.objectId]!.counters.preparation).toBe(3 - amount);
      passEffectsStack(game);
      const opposingChampion = q
        .zone("field")
        .find((ref) => ref.objectId !== foe.objectId)!.objectId;
      if (amount === 0) {
        const before = game.state;
        expect(() =>
          declareResolvedAttack(
            game,
            hero.objectId,
            opposingChampion,
            "Cannot ignore taunt without preparation",
          ),
        ).toThrow();
        expect(game.state).toEqual(before);
      }
      const target = amount ? opposingChampion : foe.objectId;
      declareResolvedAttack(game, hero.objectId, target, "Declare Shadowstrike");
      game.resolveCombatWithoutRetaliation();
      expect(game.markedDamage(opposingChampion)).toBe(amount ? 4 + amount : 0);
      expect(game.state.objects[foe.objectId]?.zone).toBe(amount ? "field" : "graveyard");
    });
});

/** @covers o191zv86la-a3 */
for (const matching of [true, false])
  for (const prepare of [true, false])
    it(`ignores Taunt only if prepared with the matching class, prepared=${prepare}, class=${matching}`, () => {
      const { game, p, q, pay, object } = cardScenario(shadowstrike, {
        matching,
        reserve: 4,
        zones: { hand: [shadowstrike, elucidatePlans] },
        opponent: { field: [hydroguardRetainer] },
      });
      const hero = p.zone("field")[0]!,
        foe = q.zone("field")[0]!,
        guard = q.card(hydroguardRetainer);
      p.activate(elucidatePlans, { reservePayment: pay(2) });
      passEffectsStack(game);
      p.activate(shadowstrike, {
        attackAttackerId: hero.objectId,
        reservePayment: pay(2),
        ...(prepare ? { prepareAbilityIndexes: [0], variables: { X: 1 } } : {}),
      });
      passEffectsStack(game);
      const attack = (target: typeof foe) =>
        answerDecision(game, "declare-resolved-attack", {
          attackerId: hero.objectId,
          targetIds: [target.objectId],
        });
      if (matching && prepare) attack(foe);
      else {
        const before = game.state;
        expect(() => attack(foe)).toThrow();
        expect(game.state).toEqual(before);
        attack(guard);
      }
      game.resolveCombatWithoutRetaliation();
      expect(object(foe).damage).toBe(matching && prepare ? 5 : 0);
      expect(object(hero).counters.preparation).toBe(prepare ? 1 : 2);
    });
