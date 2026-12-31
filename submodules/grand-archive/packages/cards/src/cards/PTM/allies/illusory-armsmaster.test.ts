import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { reduceToAsh } from "../../P24/actions/reduce-to-ash.ts";
import { prototypePistol } from "../../P24/weapons/prototype-pistol.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { proveClassBonusFastActivation } from "../../../testing/class-bonus-fast-activation.ts";
import { describe, it, expect } from "vitest";
import { illusoryArmsmaster } from "./illusory-armsmaster.ts";

/** @covers LnVEY7nVXn-a1 */
describe("Illusory Armsmaster Fast Activation", () => {
  proveClassBonusFastActivation(illusoryArmsmaster, "none");
});

/** @covers LnVEY7nVXn-a2 */
for (const matching of [true, false])
  it(`protects only a friendly Warrior weapon and leaves the two extra durability counters after expiry, matching=${matching}`, () => {
    const { game, p, q, object, activateFor, pay } = cardScenario(illusoryArmsmaster, {
      matching,
      reserve: 6,
      zones: {
        hand: [illusoryArmsmaster, reduceToAsh],
        field: [trainingSword, prototypePistol],
        "main-deck": copies(4),
      },
      opponent: { field: [trainingSword], "main-deck": copies(4) },
    });
    const weapon = p.card(trainingSword),
      ally = p.card(illusoryArmsmaster),
      durability = () => object(weapon).counters.durability ?? 0;
    const destroy = () =>
      p.activate(reduceToAsh, {
        targets: { "target-1": [weapon.objectId] },
        reservePayment: pay(3),
      });
    const before = durability();
    activateFor(illusoryArmsmaster, 2);
    passEffectsStack(game);
    if (matching) {
      announceTrigger(
        game,
        [weapon],
        [[], [ally], [q.card(trainingSword)], [p.card(prototypePistol)]],
      );
      passEffectsStack(game);
      expect(destroy).toThrow();
    }
    expect(durability()).toBe(before + (matching ? 2 : 0));
    expect(object(ally).counters.durability ?? 0).toBe(0);
    advanceToMain(game, p.id, game.state.turn.number);
    expect(durability()).toBe(before + (matching ? 2 : 0));
    destroy();
    passEffectsStack(game);
    expect(object(weapon).zone).toBe("banishment");
  });
