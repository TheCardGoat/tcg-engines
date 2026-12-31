import { currentsCardFixture, chooseCurrents } from "../../../testing/currents-card-fixture.ts";
import { favorableWinds } from "../../DOA/actions/favorable-winds.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { solarPinnacle } from "./solar-pinnacle.ts";
import { it, expect } from "vitest";

/** @covers zeig1e49wb-a2 */
for (const friendly of [true, false])
  it(`deals two to the chosen unit and empowers the controller, friendly=${friendly}`, () => {
    const { game, p, q, object, pay } = cardScenario(solarPinnacle, {
      reserve: 2,
      zones: { hand: [solarPinnacle] },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!;
    p.activate(solarPinnacle, {
      reservePayment: pay(2),
      targets: { "target-1": [(friendly ? hero : foe).objectId] },
    });
    passEffectsStack(game);
    expect(object(hero).damage).toBe(friendly ? 2 : 0);
    expect(object(foe).damage).toBe(friendly ? 0 : 2);
    expect(game.state.players[p.id]!.states.empower).toBe(2);
    expect(game.state.players[q.id]!.states.empower ?? 0).toBe(0);
  });

/** @covers zeig1e49wb-a1 */
for (const north of [true, false])
  it(`permits a fast response only facing North, north=${north}`, () => {
    const { p, q, game, pay, champion, object } = currentsCardFixture("p1", {
      hand: [solarPinnacle, favorableWinds],
    });
    if (!north) {
      chooseCurrents(game, p.id, "west");
      passEffectsStack(game);
    }
    p.activate(favorableWinds, { reservePayment: pay(1) });
    const foe = q.card(champion);
    const respond = () =>
      p.activate(solarPinnacle, {
        targets: { "target-1": [foe.objectId] },
        reservePayment: pay(2),
      });
    if (!north) {
      expect(respond).toThrow();
      passEffectsStack(game);
    }
    respond();
    passEffectsStack(game);
    expect(object(foe).damage).toBe(2);
  });
