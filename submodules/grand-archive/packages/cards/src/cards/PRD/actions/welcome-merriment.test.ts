import { answerDecision, currentDecision } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { welcomeMerriment } from "./welcome-merriment.ts";
import { it, expect } from "vitest";

/** @covers mUyzPPc0nc-a1 */
it("asks each player separately and buffs only the allies rested by the effect", () => {
  const field = copies(2, giantTortoise);
  const { game, p, players, other, q, hero, pay, pass, object } = pantheon(welcomeMerriment, {
    reserve: 3,
    zones: { hand: [welcomeMerriment], field: [...field, blitzMage] },
    second: { field },
    third: { field },
  });
  const rested = p.card(blitzMage);
  p.declareAttack(rested, q.card(other));
  game.resolveCombatWithoutRetaliation();
  p.activate(welcomeMerriment, { reservePayment: pay(3) });
  pass();
  for (const [index, actor] of players.entries()) {
    const candidates = actor.cards(giantTortoise);
    expect(currentDecision(game)?.playerId).toBe(actor.id);
    for (const invalid of [
      [hero.objectId],
      [players[(index + 1) % 3]!.cards(giantTortoise)[0]!.objectId],
      [rested.objectId],
    ]) {
      expect(() => answerDecision(game, "resolve-effect-choice", invalid)).toThrow();
    }
    answerDecision(
      game,
      "resolve-effect-choice",
      candidates.slice(0, index).map((c) => c.objectId),
    );
    pass();
    for (const [n, ally] of candidates.entries()) {
      expect(object(ally).states.has("rested")).toBe(n < index);
      expect(object(ally).counters.buff ?? 0).toBe(Number(n < index));
    }
  }
  expect(object(rested).counters.buff ?? 0).toBe(0);
});
