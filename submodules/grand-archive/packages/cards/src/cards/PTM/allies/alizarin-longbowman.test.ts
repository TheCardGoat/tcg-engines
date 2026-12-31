import { answerDecision } from "../../../testing/decisions.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { reposition } from "../../ALC/actions/reposition.ts";
import { describe, it, expect } from "vitest";
import { alizarinLongbowman } from "./alizarin-longbowman.ts";
import { proveRangedAlly } from "../../../testing/ranged-ally.ts";

/** @covers inQV2nZfdJ-a2 */
describe("Alizarin Longbowman Ranged", () => {
  proveRangedAlly({
    card: alizarinLongbowman,
    power: 4,
    ranged: 3,
    classBonus: true,
    declineOptionalDistantEffect: "class-bonus",
  });
});

/** @covers inQV2nZfdJ-a3 */
for (const matching of [true, false])
  for (const accept of [false, true])
    for (const self of [true, false]) {
      if (accept && (!matching || !self)) continue;
      it(`offers a draw to everyone when this ally becomes distant, class=${matching}, self=${self}, accept=${accept}`, () => {
        const { p, players, game, pay, pass, object } = pantheon(alizarinLongbowman, {
          matching,
          reserve: 1,
          zones: { field: [alizarinLongbowman, giantTortoise], hand: [reposition] },
        });
        const target = p.card(self ? alizarinLongbowman : giantTortoise),
          top = players.map((actor) => actor.zone("main-deck")[0]!);
        p.activate(reposition, {
          targets: { "target-1": [target.objectId] },
          reservePayment: pay(1),
        });
        pass();
        expect(object(target).states.has("distant")).toBe(true);
        if (matching && self) answerDecision(game, "resolve-optional-effect", accept);
        pass();
        expect(game.state.decision).toBeNull();
        for (const entry of top) expect(object(entry).zone).toBe(accept ? "hand" : "main-deck");
      });
    }
