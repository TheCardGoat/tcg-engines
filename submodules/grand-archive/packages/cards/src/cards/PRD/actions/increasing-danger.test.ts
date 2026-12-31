import { pantheon } from "../../../testing/pantheon.ts";
import { increasingDanger } from "./increasing-danger.ts";
import { it, expect } from "vitest";

/** @covers 7tUvIHeo0i-a1 */
it("draws first for the activator and then into every player's memory in a four-player match", () => {
  const { game, p, players, pay, pass, object } = pantheon(increasingDanger, {
    reserve: 2,
    zones: { hand: [increasingDanger] },
    fourth: {},
  });
  const cards = players.map((actor) => actor.zone("main-deck").slice(0, 2));
  p.activate(increasingDanger, { reservePayment: pay(2) });
  pass();
  expect(game.state.decision).toBeNull();
  for (const [index, top] of cards.entries()) {
    expect(object(top[0]!).zone).toBe(index === 0 ? "hand" : "memory");
    expect(object(top[1]!).zone).toBe(index === 0 ? "memory" : "main-deck");
    expect(object(top[0]!).ownerId).toBe(players[index]!.id);
  }
});
