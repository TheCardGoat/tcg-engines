import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { empoweringHarmony } from "../../DOA/actions/empowering-harmony.ts";
import { steadyVerse } from "../../FTC/actions/steady-verse.ts";
import { performanceEnthusiast } from "./performance-enthusiast.ts";
import { it, expect } from "vitest";

/** @covers FXPxYpv8nV-a1 */
for (const first of [steadyVerse, empoweringHarmony])
  it(`triggers on ${first.slug} only while it has no buff counter`, () => {
    const { game, p, q, object, stat, pay } = cardScenario(performanceEnthusiast, {
      reserve: 6,
      zones: {
        field: [performanceEnthusiast],
        hand: [steadyVerse, empoweringHarmony, giantTortoise],
        "main-deck": copies(6),
      },
      opponent: { field: [performanceEnthusiast] },
    });
    const source = p.card(performanceEnthusiast),
      foe = q.card(performanceEnthusiast);
    p.activate(p.cards(woodlandSquirrels, { zone: "hand" })[0]!);
    passEffectsStack(game);
    expect(object(source).counters.buff ?? 0).toBe(0);
    for (const [i, song] of [
      first,
      first === steadyVerse ? empoweringHarmony : steadyVerse,
    ].entries()) {
      p.activate(song, { reservePayment: pay(2) });
      expect(game.state.stack.map((item) => item.kind)).toEqual(
        i === 0 ? ["card-activation", "triggered-ability"] : ["card-activation"],
      );
      passEffectsStack(game);
      expect(object(source).counters.buff).toBe(1);
      expect(stat(source, "power")).toBe(2);
      expect(object(foe).counters.buff ?? 0).toBe(0);
    }
  });

it("rechecks the buff condition before resolving a pending Enthusiast trigger", () => {
  const respond = entryConditionResponse("buff-enthusiast", {
    kind: "add-counter",
    subject: {
      kind: "each",
      collection: {
        zones: ["field"],
        player: "controller",
        filter: { kind: "type", oneOf: ["ALLY"] },
      },
    },
    counter: "buff",
    amount: 1,
  });
  const { game, p, object, pay } = cardScenario(performanceEnthusiast, {
    reserve: 2,
    zones: { field: [performanceEnthusiast], hand: [steadyVerse, respond], "main-deck": copies(4) },
  });
  const ally = p.card(performanceEnthusiast);
  p.activate(steadyVerse, { reservePayment: pay(2) });
  expect(game.state.stack.at(-1)).toMatchObject({
    kind: "triggered-ability",
    sourceId: ally.objectId,
  });
  p.activate(respond);
  passEffectsStack(game);
  expect(object(ally).counters.buff).toBe(1);
});
