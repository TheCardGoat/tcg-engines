import { pantheonBarrier } from "../tokens/pantheon-barrier.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { lesserBoonOfVritra } from "./lesser-boon-of-vritra.ts";
import { it, expect } from "vitest";

/** @covers Kf0t7qyLaH-a1 */
it("checks each player's influence after everyone draws, including hand and memory", () => {
  const { p, q, r, game, hero, object, other, bestow } = pantheon(lesserBoonOfVritra, {
    reserve: 6,
    second: { hand: copies(4), memory: copies(3) },
    third: { memory: copies(6) },
    fourth: { hand: copies(8) },
  });
  const s = game.player("player-four");
  const targets = [hero, q.card(other), r.card(other), s.card(other)];
  expect(targets.map((ref) => object(ref).damage)).toEqual([0, 0, 0, 0]);
  const players = [p, q, r, s],
    tops = players.map((pl) => pl.zone("main-deck")[0]!);
  bestow(2);
  expect(players.map((pl) => pl.zone("hand").at(-1))).toEqual(tops);
  expect(players.map((pl) => pl.zone("hand").length + pl.zone("memory").length)).toEqual([
    7, 8, 7, 9,
  ]);
  expect(targets.map((ref) => object(ref).damage)).toEqual([0, 0, 0, 0]);
  expect(players.map((pl) => object(pl.card(pantheonBarrier)).counters.durability)).toEqual([
    6, 4, 6, 4,
  ]);
});
