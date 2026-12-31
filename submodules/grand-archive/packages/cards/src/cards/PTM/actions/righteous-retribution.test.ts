import { fireball } from "../../DOA/actions/fireball.ts";
import {
  createClassBonusTestChampion,
  grantTestChampionLevel,
} from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";
import { righteousRetribution } from "./righteous-retribution.ts";

/** @covers TO9qqKHakv-a1 */
describe("Righteous Retribution — Class Bonus activation discount", () => {
  proveClassBonusActivationDiscount({ card: righteousRetribution, discount: 2 });
});

/** @covers TO9qqKHakv-a2 */
for (const damage of [1, 5, 6])
  it(`uses actual prevention on the first champion attack of the next turn, damage=${damage}`, () => {
    const opponentChampion = grantTestChampionLevel(
      createClassBonusTestChampion(fireball, false, "activation-discount"),
      damage - 1,
    );
    const { game, p, q, activateFor, object } = cardScenario(righteousRetribution, {
      firstPlayer: "playerTwo",
      reserve: 3,
      zones: {
        field: [trainingSword, blitzMage],
        hand: [righteousRetribution],
        "main-deck": copies(4),
      },
      opponentChampion,
      opponent: {
        field: [woodlandSquirrels],
        hand: [fireball, ...copies(4)],
        "main-deck": copies(3),
      },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!;
    q.activate(fireball, {
      reservePayment: q
        .cards(woodlandSquirrels, { zone: "hand" })
        .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      targets: { "target-1": [hero.objectId] },
    });
    q.pass();
    activateFor(righteousRetribution, 2);
    passEffectsStack(game);
    expect(object(hero).damage).toBe(Math.max(0, damage - 5));
    q.declareAttack(woodlandSquirrels, hero);
    game.resolveCombatWithoutRetaliation();
    expect(object(hero).damage).toBe(1 + Math.max(0, damage - 5));
    advanceToMain(game, p.id);
    p.declareAttack(blitzMage, foe);
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(3);
    p.declareAttack(hero, foe, { weaponIds: [p.card(trainingSword).objectId] });
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(4 + Math.min(5, damage));
    advanceToMain(game, p.id, game.state.turn.number);
    p.declareAttack(hero, foe, { weaponIds: [p.card(trainingSword).objectId] });
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(5 + Math.min(5, damage));
  });
