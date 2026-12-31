import { damageScenario } from "../../../testing/damage-scenario.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { bandageWound } from "../../MRC/actions/bandage-wound.ts";
import { describe, it, expect } from "vitest";
import { escharotomy } from "./escharotomy.ts";
import { proveEphemerateCard } from "../../../testing/ephemerate-card.ts";

/** @covers CIU4gT14EE-a2 */
describe("escharotomy — Ephemerate", () => {
  proveEphemerateCard({ card: escharotomy, ephemerateCost: 3, target: "player" });
});

/** @covers CIU4gT14EE-a1 */
for (const own of [true, false])
  it(`prevents recovery only for the chosen player until end of turn, own=${own}`, () => {
    const { game, p, q, object, pay } = damageScenario(escharotomy, 7, {
      reserve: 5,
      zones: { hand: [escharotomy, bandageWound, bandageWound], "main-deck": copies(6) },
      opponent: { "main-deck": copies(4) },
    });
    const hero = p.zone("field")[0]!,
      heal = () => {
        p.activate(p.cards(bandageWound, { zone: "hand" })[0]!, { reservePayment: pay(2) });
        passEffectsStack(game);
      };
    expect(() =>
      p.activate(escharotomy, {
        targets: { "target-player": [hero.objectId] },
        reservePayment: pay(1),
      }),
    ).toThrow();
    p.activate(escharotomy, {
      targets: { "target-player": [own ? p.id : q.id] },
      reservePayment: pay(1),
    });
    passEffectsStack(game);
    heal();
    expect(object(hero).damage).toBe(own ? 7 : 3);
    advanceToMain(game, p.id, game.state.turn.number);
    heal();
    expect(object(hero).damage).toBe(own ? 3 : 0);
  });
