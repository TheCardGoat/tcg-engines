import { answerDecision } from "../../../testing/decisions.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { buoyantDriftguard } from "./buoyant-driftguard.ts";
import { it, expect } from "vitest";

/** @covers TrK2lroxkz-a2 */
for (const accept of [true, false])
  for (const otherPlayer of [true, false])
    it(`gains Favor only after the chosen opponent takes the ally, accept=${accept}, last player=${otherPlayer}`, () => {
      const { p, q, r, game, pass, pay, object, hasFavor } = pantheon(buoyantDriftguard, {
        reserve: 3,
        zones: { hand: [buoyantDriftguard] },
      });
      const source = p.card(buoyantDriftguard),
        recipient = otherPlayer ? r : q;
      p.activate(source, { reservePayment: pay(3) });
      pass();
      const nameOpponent = (id: typeof p.id) =>
        answerDecision(game, "announce-triggered-ability", {
          targets: { "target-opponent": [id] },
        });
      expect(() => nameOpponent(p.id)).toThrow();
      nameOpponent(recipient.id);
      pass();
      expect(hasFavor()).toBe(false);
      answerDecision(game, "resolve-optional-effect", accept);
      pass();
      expect(object(source)).toMatchObject({
        ownerId: p.id,
        controllerId: accept ? recipient.id : p.id,
      });
      expect(hasFavor()).toBe(accept);
      expect(hasFavor(recipient)).toBe(false);
    });
