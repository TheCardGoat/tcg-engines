import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { channelingStone } from "../../DOA/items/channeling-stone.ts";
import { cardiacVessel } from "../../PRD/phantasias/cardiac-vessel.ts";
import { mysticPurifier } from "./mystic-purifier.ts";
import { it, expect } from "vitest";

/** @covers s9qtcq0rzh-a1 */
for (const branch of ["friendly", "opposing", "decline"])
  it(`only chooses a phantasia after paying the optional two reserve, ${branch}`, () => {
    const { game, p, q, object, pay } = cardScenario(mysticPurifier, {
      reserve: 5,
      zones: { hand: [mysticPurifier], field: [cardiacVessel] },
      opponent: { field: [cardiacVessel, channelingStone] },
    });
    const own = p.card(cardiacVessel),
      other = q.card(cardiacVessel);
    p.activate(mysticPurifier, { reservePayment: pay(2) });
    passEffectsStack(game);
    const paid = branch !== "decline";
    answerDecision(game, "resolve-optional-effect", paid);
    passEffectsStack(game);
    if (paid) {
      for (const n of [1, 3])
        expect(() =>
          answerDecision(game, "resolve-effect-payment", { reservePayment: pay(n) }),
        ).toThrow();
      answerDecision(game, "resolve-effect-payment", { reservePayment: pay(2) });
      passEffectsStack(game);
      expect(p.zone("memory")).toHaveLength(4);
      announceTrigger(
        game,
        [branch === "friendly" ? own : other],
        [[q.card(channelingStone)], [p.card(mysticPurifier)]],
      );
      expect(object(own).zone).toBe("field");
      expect(object(other).zone).toBe("field");
      passEffectsStack(game);
    }
    expect(game.state.decision).toBeNull();
    expect(p.zone("memory")).toHaveLength(paid ? 4 : 2);
    expect(object(own).zone).toBe(branch === "friendly" ? "graveyard" : "field");
    expect(object(other).zone).toBe(branch === "opposing" ? "graveyard" : "field");
  });
