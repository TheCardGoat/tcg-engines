import {
  answerDecision,
  currentDecision,
  advanceToPhase,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { bygoneDays } from "./bygone-days.ts";
import { it, expect } from "vitest";

/** @covers wXNDSNQ2x2-a1 */
it("recovers on two recollections, then each player returns a chosen ally to memory", () => {
  const { game, p, q, object, pay } = cardScenario(bygoneDays, {
    reserve: 3,
    zones: {
      field: [bygoneDays, giantTortoise, blitzMage],
      hand: [nascentBlast],
      "main-deck": copies(7),
    },
    opponent: { field: [giantTortoise, blitzMage], "main-deck": copies(7) },
  });
  const source = p.card(bygoneDays),
    hero = p.zone("field")[0]!;
  p.activate(nascentBlast, { reservePayment: pay(3), targets: { "target-1": [hero.objectId] } });
  passEffectsStack(game);
  for (const n of [1, 2, 3]) {
    advanceToPhase(game, p.id, "recollection", game.state.turn.number);
    expect(game.state.stack.at(-1)?.selectedModeIds).toEqual([`cascade-${n}`]);
    passEffectsStack(game);
    expect(object(hero).damage).toBe(n === 1 ? 1 : 0);
    expect(object(source).zone).toBe("field");
  }
  for (const [chooser, other] of [
    [p, q],
    [q, p],
  ] as const) {
    expect(currentDecision(game)?.playerId).toBe(chooser.id);
    expect(() =>
      answerDecision(game, "resolve-effect-choice", [other.card(blitzMage).objectId]),
    ).toThrow();
    answerDecision(game, "resolve-effect-choice", [chooser.card(giantTortoise).objectId]);
    passEffectsStack(game);
  }
  expect(object(source).zone).toBe("graveyard");
  for (const player of [p, q]) {
    expect(object(player.card(giantTortoise)).zone).toBe("memory");
    expect(object(player.card(blitzMage)).zone).toBe("field");
  }
});
