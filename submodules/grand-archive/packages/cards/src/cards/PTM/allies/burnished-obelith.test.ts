import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { sheenScenario } from "../../../testing/fractured-memories-fixture.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { nascentBlast } from "../../P24/actions/nascent-blast.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { burnishedObelith } from "./burnished-obelith.ts";
import { it, expect } from "vitest";

/** @covers mz1dJZExOk-a1 */
/** @covers mz1dJZExOk-a2 */
for (const sheen of [7, 8])
  for (const champion of [true, false])
    for (const earlier of [false, true])
      it(`gains taunt at eight, charges only the next activation after a champion receives sheen, threshold=${sheen}, champion=${champion}, previous=${earlier}`, () => {
        const { game, p, q, object, pay, hero, foe } = sheenScenario(sheen, {
          zones: { hand: [burnishedObelith] },
          opponent: { field: [giantTortoise], hand: [...copies(3, nascentBlast), ...copies(13)] },
        });
        const source = p.card(burnishedObelith),
          target = champion ? foe : q.card(giantTortoise);
        const reply = (n: number) =>
          q.activate(q.cards(nascentBlast, { zone: "hand" })[0]!, {
            targets: { "target-1": [foe.objectId] },
            reservePayment: q
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, n)
              .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
          });
        if (earlier) {
          p.pass();
          reply(3);
          passEffectsStack(game);
        }
        p.activate(source, { reservePayment: pay(2) });
        passEffectsStack(game);
        announceTrigger(game, [target], [[source], [hero]]);
        passEffectsStack(game);
        expect(
          grandArchiveObjectActiveKeywords(game.program, game.state, object(source)).some(
            (k) => k.name === "taunt",
          ),
        ).toBe(sheen >= 8);
        expect(object(target).counters["named:sheen"]).toBe(2);
        for (const cost of [champion ? 5 : 3, 3]) {
          p.pass();
          const before = game.state;
          expect(() => reply(cost === 5 ? 3 : 5)).toThrow();
          expect(game.state).toEqual(before);
          reply(cost);
          passEffectsStack(game);
        }
      });
