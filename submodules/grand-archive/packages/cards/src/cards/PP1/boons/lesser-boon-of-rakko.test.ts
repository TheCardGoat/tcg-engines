import { copies } from "../../../testing/card-scenario.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { lesserBoonOfRakko } from "./lesser-boon-of-rakko.ts";
import { it, expect } from "vitest";

/** @covers V8aPGgLyh5-a1 */
for (const [randomSeed, total, deltas] of [
  [9, 2, [-1, -1, -1]],
  [29, 4, [0, 0, 0]],
  [6, 7, [1, 1, 1]],
  [13, 10, [1, 0, 0]],
  [32, 12, [2, 0, 0]],
] as const)
  it(`resolves both dice for a total of ${total} and limits the ability to two uses`, () => {
    const { game, p, players, boon, pay, pass, answer, bestow } = pantheon(lesserBoonOfRakko, {
      randomSeed,
      reserve: 10,
      second: { hand: copies(2) },
      third: { hand: copies(2) },
    });
    bestow(0);
    const use = () => p.activateAbility(boon, "V8aPGgLyh5-a1", { reservePayment: pay(3) });
    const before = game.state.random.cursor;
    use();
    expect(game.state.random.cursor).toBe(before);
    const sizes = players.map((pl) => pl.zone("hand").length);
    pass();
    for (let i = 0; i < 3 && game.state.decision; i++) {
      const actor = game.player(game.state.decision.playerId);
      answer([actor.zone("hand")[0]!.objectId]);
    }
    const rolls = game.state.eventHistory.flatMap((event) =>
      event.type === "random-state-changed" && event.result?.kind === "die-roll"
        ? [event.result]
        : [],
    );
    expect(rolls).toMatchObject([{ sides: 6, total }]);
    expect(rolls[0]!.results).toHaveLength(2);
    expect(players.map((pl, i) => pl.zone("hand").length - sizes[i]!)).toEqual(deltas);
    use();
    pass();
    expect(game.state.decision).toBeNull();
    const after = game.state;
    expect(() => use()).toThrow();
    expect(game.state).toEqual(after);
  });
