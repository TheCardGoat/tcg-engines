import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { signalGunner } from "../../PRD/allies/signal-gunner.ts";
import { describe, it, expect } from "vitest";
import { imperialRifleman } from "./imperial-rifleman.ts";
import { proveRangedAlly } from "../../../testing/ranged-ally.ts";

/** @covers 17fzcyfrzr-a1 */
describe("Imperial Rifleman Ranged", () => {
  proveRangedAlly({ card: imperialRifleman, power: 1, ranged: 2, classBonus: false });
});

/** @covers 17fzcyfrzr-a2 */
for (const matching of [true, false])
  it(`becomes distant on entry only with Class Bonus and resets after the turn, matching=${matching}`, () => {
    const { game, p, q, object, activateFor } = cardScenario(imperialRifleman, {
      matching,
      reserve: 4,
      zones: { hand: [imperialRifleman], field: [signalGunner] },
      opponent: { "main-deck": copies(3) },
    });
    const ally = p.card(imperialRifleman),
      other = p.card(signalGunner);
    activateFor(ally, 3);
    p.pass();
    q.pass();
    expect(object(ally).zone).toBe("field");
    expect(object(ally).states.has("distant")).toBe(false);
    passEffectsStack(game);
    expect(object(ally).states.has("distant")).toBe(matching);
    expect(object(other).states.has("distant")).toBe(false);
    advanceToMain(game, q.id);
    expect(object(ally).states.has("distant")).toBe(false);
  });
