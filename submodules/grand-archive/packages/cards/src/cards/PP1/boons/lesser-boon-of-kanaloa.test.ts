import { copies } from "../../../testing/card-scenario.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { lesserBoonOfKanaloa } from "./lesser-boon-of-kanaloa.ts";
import { it, expect } from "vitest";

/** @covers P8sbt2gXkn-a1 */
for (const seats of [[], [1], [0, 2], [0, 1, 2]])
  it(`mills only the declared players (${seats.join(",")})`, () => {
    const { game, players, bestow, answer } = pantheon(lesserBoonOfKanaloa, {
      reserve: 3,
      third: { "main-deck": copies(2) },
    });
    const decks = players.map((pl) => pl.zone("main-deck"));
    bestow(3);
    const choose = (ids: readonly number[]) =>
      answer({ targets: { "target-players": ids.map((i) => players[i]!.id) } });
    expect(game.state.decision?.kind).toBe("announce-triggered-ability");
    expect(() => choose([0, 0])).toThrow();
    choose(seats);
    for (const [index, pl] of players.entries()) {
      const amount = seats.includes(index) ? 3 : 0;
      expect(
        pl
          .zone("graveyard")
          .map((c) => c.objectId)
          .sort(),
      ).toEqual(
        decks[index]!.slice(0, amount)
          .map((c) => c.objectId)
          .sort(),
      );
      expect(pl.zone("main-deck")).toEqual(decks[index]!.slice(amount));
    }
  });
