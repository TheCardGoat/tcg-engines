import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { caretakerHorse } from "./caretaker-horse.ts";
import { it, expect } from "vitest";

/** @covers r5uyjq37zh-a1 */
for (const matching of [false, true])
  it(`fosters another friendly ally only, matching=${matching}`, () => {
    const { p, q, game, object, pay } = cardScenario(caretakerHorse, {
      matching,
      reserve: 2,
      zones: { field: [giantTortoise], hand: [caretakerHorse] },
      opponent: { field: [giantTortoise] },
    });
    const ally = p.card(giantTortoise),
      self = p.card(caretakerHorse);
    p.activate(self, { reservePayment: pay(2) });
    passEffectsStack(game);
    if (matching) {
      announceTrigger(game, [ally], [[self], [p.zone("field")[0]!], [q.card(giantTortoise)], []]);
      passEffectsStack(game);
    }
    expect(game.state.decision).toBeNull();
    expect(object(ally).states.has("fostered")).toBe(matching);
    for (const other of [self, q.card(giantTortoise)])
      expect(object(other).states.has("fostered")).toBe(false);
  });
