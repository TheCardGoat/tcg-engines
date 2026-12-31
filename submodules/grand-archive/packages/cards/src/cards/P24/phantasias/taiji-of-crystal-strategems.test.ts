import { currentsCardFixture, chooseCurrents } from "../../../testing/currents-card-fixture.ts";
import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { favorableWinds } from "../../DOA/actions/favorable-winds.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { taijiOfCrystalStrategems } from "./taiji-of-crystal-strategems.ts";
import { it, expect } from "vitest";

/** @covers l17uc67eaq-a1 */
for (const test of ["accept", "decline", "rested", "wrong-direction"])
  it(`requires an awake South to East transition before choosing a hostile champion, ${test}`, () => {
    const { game, p, q, object, champion } = currentsCardFixture("p1", {
      field: [taijiOfCrystalStrategems, giantTortoise],
      hand: [favorableWinds],
    });
    const item = p.card(taijiOfCrystalStrategems),
      foe = q.card(champion);
    if (test !== "wrong-direction") {
      chooseCurrents(game, p.id, "south");
      passEffectsStack(game);
    }
    if (test === "rested") {
      p.activate(favorableWinds, {
        reservePayment: [{ kind: "reservable", objectId: item.objectId }],
      });
      passEffectsStack(game);
    }
    chooseCurrents(game, p.id, "east");
    passEffectsStack(game);
    if (test === "accept" || test === "decline") {
      expect(object(item).states.has("rested")).toBe(false);
      answerDecision(game, "resolve-optional-effect", test === "accept");
      passEffectsStack(game);
      if (test === "accept") {
        expect(object(item).states.has("rested")).toBe(true);
        announceTrigger(game, [foe], [[p.card(champion)], [q.card(giantTortoise)]]);
        passEffectsStack(game);
      }
    }
    expect(game.state.decision).toBeNull();
    expect(object(item).states.has("rested")).toBe(test === "rested" || test === "accept");
    expect(object(foe).damage).toBe(test === "accept" ? 3 : 0);
  });
