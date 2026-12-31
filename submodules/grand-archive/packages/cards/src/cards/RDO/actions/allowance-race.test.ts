import { answerDecision, currentDecision } from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { ordinaryHorse } from "../../AMB/allies/ordinary-horse.ts";
import { allowanceRace } from "./allowance-race.ts";
import { it, expect } from "vitest";

/** @covers ezIeRDL7jm-a1 */
it("asks in turn order and draws only for the awake Horses each player chooses to rest", () => {
  const field = [...copies(3, ordinaryHorse), giantTortoise];
  const { game, p, players, other, q, pay, pass, object } = pantheon(allowanceRace, {
    reserve: 3,
    zones: { hand: [allowanceRace], field },
    second: { field },
    third: { field },
  });
  const rested = p.cards(ordinaryHorse)[2]!;
  p.declareAttack(rested, q.card(other));
  game.resolveCombatWithoutRetaliation();
  p.activate(allowanceRace, { reservePayment: pay(3) });
  pass();
  for (const [index, actor] of players.entries()) {
    const candidates = actor.cards(ordinaryHorse);
    expect(currentDecision(game)?.playerId).toBe(actor.id);
    for (const invalid of [
      [actor.card(giantTortoise).objectId],
      candidates.map((c) => c.objectId),
      [rested.objectId],
    ]) {
      expect(() => answerDecision(game, "resolve-effect-choice", invalid)).toThrow();
    }
    const top = actor.zone("main-deck").slice(0, 3);
    answerDecision(
      game,
      "resolve-effect-choice",
      candidates.slice(0, index).map((c) => c.objectId),
    );
    pass();
    for (const [n, ally] of candidates.entries()) {
      expect(object(ally).states.has("rested")).toBe(
        n < index || ally.objectId === rested.objectId,
      );
      expect(object(top[n]!).zone).toBe(n < index ? "hand" : "main-deck");
    }
  }
  expect(game.state.decision).toBeNull();
});
