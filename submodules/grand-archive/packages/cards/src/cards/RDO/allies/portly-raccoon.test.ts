import { answerDecision, currentDecision } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { sneakyRaccoon } from "../../PRD/allies/sneaky-raccoon.ts";
import { protectorRaccoon } from "./protector-raccoon.ts";
import { bannerRaccoon } from "./banner-raccoon.ts";
import { portlyRaccoon } from "./portly-raccoon.ts";
import { it, expect } from "vitest";

/** @covers 9ZapXmmBc9-a1 */
for (const hand of [0, 1, 2])
  for (const accept of [true, false])
    it(`reveals two Raccoons before choosing an opponent to banish, hand=${hand}, accept=${accept}`, () => {
      const pool = [bannerRaccoon, protectorRaccoon, sneakyRaccoon];
      const { game, p, q, r, pass, pay, object } = pantheon(portlyRaccoon, {
        reserve: 3,
        zones: {
          hand: [portlyRaccoon, giantTortoise, ...pool.slice(0, hand)],
          memory: pool.slice(hand),
        },
        second: { graveyard: copies(2) },
        third: { graveyard: copies(2) },
      });
      const first = p.card(bannerRaccoon),
        second = p.card(protectorRaccoon);
      p.activate(portlyRaccoon, { reservePayment: pay(3) });
      pass();
      answerDecision(game, "resolve-optional-effect", accept);
      if (accept) {
        const reveal = (...refs: (typeof first)[]) =>
          answerDecision(
            game,
            "resolve-effect-choice",
            refs.map((c) => c.objectId),
          );
        expect(() => reveal(first)).toThrow();
        expect(() => reveal(first, p.card(giantTortoise))).toThrow();
        reveal(first, second);
        pass();
        expect(
          game.state.eventHistory.flatMap((event) =>
            event.type === "card-revealed" && event.playerId === p.id ? [event.objectId] : [],
          ),
        ).toEqual([first.objectId, second.objectId]);
        answerDecision(game, "announce-triggered-ability", {
          targets: { "target-opponent": [r.id] },
        });
        pass();
        expect(currentDecision(game)?.playerId).toBe(r.id);
        answerDecision(game, "resolve-effect-choice", [r.zone("graveyard")[1]!.objectId]);
        pass();
      }
      expect(object(first).zone).toBe(hand > 0 ? "hand" : "memory");
      expect(object(second).zone).toBe(hand === 2 ? "hand" : "memory");
      expect(r.zone("banishment")).toHaveLength(Number(accept));
      expect(q.zone("banishment")).toHaveLength(0);
    });
