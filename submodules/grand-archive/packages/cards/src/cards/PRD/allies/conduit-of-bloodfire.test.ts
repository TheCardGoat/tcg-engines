import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { conduitOfBloodfire } from "./conduit-of-bloodfire.ts";
import { it, expect } from "vitest";

/** @covers epwl2vqikh-a1 */
for (const fourth of [false, true])
  for (const amount of [0, 1, 2, 3, 4, 5, 8])
    it(`heals only opposing champions and rounds down after combining all counters, fourth=${fourth}, each=${amount}`, () => {
      const wound = entryConditionResponse("bloodfire-wounds", {
        kind: "add-counter",
        counter: "damage",
        amount,
        subject: {
          kind: "each",
          collection: { zones: ["field"], filter: { kind: "type", oneOf: ["CHAMPION"] } },
        },
      });
      const { p, players, hero, pay, other, object, stat, pass } = pantheon(conduitOfBloodfire, {
        fourth: fourth ? {} : undefined,
        reserve: 3,
        zones: { hand: [conduitOfBloodfire, wound] },
      });
      const foes = players.slice(1).map((opp) => opp.card(other)),
        source = p.card(conduitOfBloodfire);
      if (amount) {
        p.activate(wound);
        pass();
      }
      for (const target of [hero, ...foes]) expect(object(target).damage).toBe(amount);
      p.activate(source, { reservePayment: pay(3) });
      pass();
      for (const target of foes) expect(object(target).damage).toBe(0);
      expect(object(hero).damage).toBe(amount);
      const buffs = Math.floor((foes.length * amount) / 4);
      expect(object(source).counters.buff ?? 0).toBe(buffs);
      expect(stat(source, "power")).toBe(3 + buffs);
    });
