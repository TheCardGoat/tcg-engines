import { herbs, gatheredHerbs } from "../../../testing/gather.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { describe, it, expect } from "vitest";
import { waterHerbs } from "./water-herbs.ts";
import { proveMillResolution } from "../../../testing/mill-resolution.ts";

/** @covers 1lyk1dvdlh-a1 */
describe("water-herbs — mill", () => {
  proveMillResolution(waterHerbs, 2, "target");
});

/** @covers 1lyk1dvdlh-a2 */
for (const matching of [true, false])
  it(`gathers after milling the selected player, matching=${matching}`, () => {
    const { game, p, q, pay } = cardScenario(waterHerbs, {
      matching,
      reserve: 2,
      definitions: herbs,
      zones: { hand: [waterHerbs] },
      opponent: { "main-deck": copies(5) },
    });
    p.activate(waterHerbs, { reservePayment: pay(2), targets: { "target-player": [q.id] } });
    passEffectsStack(game);
    expect(q.zone("graveyard")).toHaveLength(2);
    gatheredHerbs(game, Number(matching));
    gatheredHerbs(game, 0, q.id);
  });
