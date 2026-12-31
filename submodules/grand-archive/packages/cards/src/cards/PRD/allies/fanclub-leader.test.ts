import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { breezyLooper } from "./breezy-looper.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { empoweringHarmony } from "../../DOA/actions/empowering-harmony.ts";
import { steadyVerse } from "../../FTC/actions/steady-verse.ts";
import { fanclubLeader } from "./fanclub-leader.ts";
import { it, expect } from "vitest";

/** @covers u7IxJt1EaD-a1 */
it("adds power to friendly Resonator allies including itself for each Harmony and Melody, then expires", () => {
  const { game, p, q, stat, pay } = cardScenario(fanclubLeader, {
    reserve: 6,
    zones: {
      field: [fanclubLeader, breezyLooper, giantTortoise],
      hand: [steadyVerse, empoweringHarmony],
      "main-deck": copies(6),
    },
    opponent: { field: [breezyLooper], "main-deck": copies(5) },
  });
  const leader = p.card(fanclubLeader),
    other = p.card(breezyLooper),
    foe = q.card(breezyLooper);
  for (const [i, song] of [steadyVerse, empoweringHarmony].entries()) {
    p.activate(song, { reservePayment: pay(2) });
    passEffectsStack(game);
    expect(stat(leader, "power")).toBe(2 + i);
    expect(stat(other, "power")).toBe(3 + i);
    expect(stat(p.card(giantTortoise), "power")).toBe(1);
    expect(stat(foe, "power")).toBe(2);
  }
  advanceToMain(game, q.id);
  expect(stat(leader, "power")).toBe(1);
  expect(stat(other, "power")).toBe(2);
});
