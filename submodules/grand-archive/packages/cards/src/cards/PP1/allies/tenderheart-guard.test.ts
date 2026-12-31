import { answerDecision, currentDecision } from "../../../testing/decisions.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { tenderheartGuard } from "./tenderheart-guard.ts";
import { it, expect } from "vitest";

/** @covers 0ZWcrEsFHA-a1 */
for (const accepted of [[], [0], [1, 2], [0, 1, 2]])
  it(`handles independent discard choices before awarding Favor, participants=${accepted}`, () => {
    const { game, p, players, pay, pass, object, hasFavor } = pantheon(tenderheartGuard, {
      reserve: 2,
      zones: { hand: [tenderheartGuard, giantTortoise] },
      second: { hand: [giantTortoise] },
      third: { hand: [giantTortoise] },
    });
    const top = players.map((actor) => actor.zone("main-deck")[0]!);
    p.activate(tenderheartGuard, { reservePayment: pay(2) });
    pass();
    for (const [index, actor] of players.entries()) {
      expect(currentDecision(game)?.playerId).toBe(actor.id);
      expect(hasFavor()).toBe(false);
      const discard = accepted.includes(index);
      answerDecision(game, "resolve-optional-effect", discard);
      if (discard && currentDecision(game)?.kind === "resolve-effect-choice") {
        const card = actor.card(giantTortoise);
        expect(() =>
          answerDecision(game, "resolve-effect-choice", [top[index]!.objectId]),
        ).toThrow();
        answerDecision(game, "resolve-effect-choice", [card.objectId]);
      }
      pass();
      expect(object(actor.card(giantTortoise)).zone).toBe(discard ? "graveyard" : "hand");
      expect(object(top[index]!).zone).toBe(discard ? "memory" : "main-deck");
    }
    expect(hasFavor()).toBe(true);
  });
