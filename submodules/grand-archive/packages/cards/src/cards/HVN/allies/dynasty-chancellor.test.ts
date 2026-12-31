import { currentsCardFixture, chooseCurrents } from "../../../testing/currents-card-fixture.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { describe, it, expect } from "vitest";
import { dynastyChancellor } from "./dynasty-chancellor.ts";
import { proveDelugeDeath } from "../../../testing/deluge-death.ts";

/** @covers do1blsupu0-a3 */
describe("dynastyChancellor Deluge death trigger", () =>
  proveDelugeDeath(dynastyChancellor, 3, 1, 0));

/** @covers do1blsupu0-a2 */
for (const north of [true, false])
  it(`mills only while facing North on entry, north=${north}`, () => {
    const { game, p, q, pay } = currentsCardFixture("p1", { hand: [dynastyChancellor] });
    if (!north) {
      chooseCurrents(game, p.id, "east");
      passEffectsStack(game);
    }
    const top = p.zone("main-deck").slice(0, 2);
    p.activate(dynastyChancellor, { reservePayment: pay(2) });
    passEffectsStack(game);
    for (const ref of top)
      expect(game.state.objects[ref.objectId]!.zone).toBe(north ? "graveyard" : "main-deck");
    expect(q.zone("graveyard")).toHaveLength(0);
  });
