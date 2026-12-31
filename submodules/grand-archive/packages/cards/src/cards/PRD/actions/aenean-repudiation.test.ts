import {
  answerDecision,
  currentDecision,
  advanceToMain,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { copies, cardScenario } from "../../../testing/card-scenario.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { elysianOrphan } from "../allies/elysian-orphan.ts";
import { aeneanRepudiation } from "./aenean-repudiation.ts";
import { it, expect } from "vitest";

/** @covers t91W06HOqY-a2 */
for (const elysian of [true, false])
  it(`each player keeps seven before the additional discard for opponents, Elysian=${elysian}`, () => {
    const { game, p, players, object, pay, pass } = pantheon(aeneanRepudiation, {
      reserve: 2,
      zones: {
        hand: [aeneanRepudiation, ...copies(5)],
        memory: copies(2),
        field: elysian ? [elysianOrphan] : [],
      },
      second: { hand: copies(6), memory: copies(3) },
      third: { hand: copies(4), memory: copies(2) },
    });
    p.activate(aeneanRepudiation, { reservePayment: pay(2) });
    pass();
    const discard = (index: number, count: number) => {
      const actor = players[index]!;
      expect(currentDecision(game)?.playerId).toBe(actor.id);
      const chosen = [actor.zone("hand")[0]!, actor.zone("memory")[0]!].slice(0, count);
      expect(() => answerDecision(game, "resolve-effect-choice", [])).toThrow();
      answerDecision(
        game,
        "resolve-effect-choice",
        chosen.map((c) => c.objectId),
      );
      pass();
      for (const entry of chosen) expect(object(entry).zone).toBe("graveyard");
    };
    discard(0, 2);
    discard(1, 2);
    if (elysian) {
      discard(1, 1);
      discard(2, 1);
    }
    expect(game.state.decision).toBeNull();
    expect(players.map((actor) => actor.zone("hand").length + actor.zone("memory").length)).toEqual(
      [7, 7 - Number(elysian), 6 - Number(elysian)],
    );
  });

/** @covers t91W06HOqY-a1 */
it("adds two to the price after resolution and remembers it across turns", () => {
  const { p, game, activateFor, object } = cardScenario(aeneanRepudiation, {
    reserve: 5,
    zones: { hand: copies(2, aeneanRepudiation), "main-deck": copies(5) },
    opponent: { hand: copies(5), "main-deck": copies(5) },
  });
  const [first, second] = p.cards(aeneanRepudiation);
  activateFor(first!, 2);
  passEffectsStack(game);
  expect(object(first!).zone).toBe("graveyard");
  expect(game.state.decision).toBeNull();
  advanceToMain(game, p.id, game.state.turn.number);
  activateFor(second!, 4);
  passEffectsStack(game);
  expect(object(second!).zone).toBe("graveyard");
});
