import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { sashaPurifyingAcolyte } from "./sasha-purifying-acolyte.ts";
import { it, expect } from "vitest";

/** @covers GRlUlcYRmV-a2 */
/** @covers GRlUlcYRmV-a3 */
for (const fostered of [true, false])
  it(`clears both graveyards and replaces subsequent moves only while fostered, fostered=${fostered}`, () => {
    const { p, q, game, object, pay } = cardScenario(sashaPurifyingAcolyte, {
      reserve: 3,
      zones: {
        hand: [nascentBlast],
        field: [sashaPurifyingAcolyte],
        graveyard: copies(2),
        "main-deck": copies(5),
      },
      opponent: { field: [blitzMage], graveyard: copies(2), "main-deck": copies(5) },
    });
    const foe = q.card(blitzMage),
      action = p.card(nascentBlast),
      previous = [...p.zone("graveyard"), ...q.zone("graveyard")];
    if (fostered) advanceToMain(game, p.id, game.state.turn.number);
    const destination = fostered ? "banishment" : "graveyard";
    for (const ref of previous) expect(object(ref).zone).toBe(destination);
    p.activate(action, { reservePayment: pay(3), targets: { "target-1": [foe.objectId] } });
    passEffectsStack(game);
    for (const ref of [foe, action]) expect(object(ref).zone).toBe(destination);
    for (const player of [p, q]) expect(player.zone(destination)).toHaveLength(3);
  });
