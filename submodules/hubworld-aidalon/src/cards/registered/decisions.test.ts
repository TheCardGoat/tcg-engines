import { expect, test } from "bun:test";
import { HubworldTestEngine } from "../../testing/test-engine";
import { chooseBotMove } from "../../bot";
import { engage } from "../../testing/registered";
const trio = ["PRC-033", "PRC-034", "PRC-046"];
for (const strategy of ["balanced", "raider", "warden"] as const) {
  test("p22 · " + strategy + " completes payments and piles even with a fixed tie break", () => {
    const cash = HubworldTestEngine.create(
      { actionsTaken: 1, council: trio },
      { grid: { 0: { card: "PRC-040" } } },
    );
    engage(cash, false);
    cash.playerOne.choose("take");
    const mass = HubworldTestEngine.create(
      {
        council: ["PRC-140"],
        grid: { 0: { card: "PRC-046" }, 1: { card: "PRC-033" }, 8: { card: "PRC-034" } },
      },
      {},
      { phase: "instant" },
    );
    mass.playerOne.use("PRC-140");
    const piles = HubworldTestEngine.create(
      { actionsTaken: 1, council: trio },
      { grid: { 0: { card: "PRC-041", forged: true } }, council: [] },
    );
    engage(piles);
    piles.playerTwo.triggerUnopposed();
    for (const game of [cash, mass, piles]) {
      const p = game.playerOne;
      for (let count = 0; count < 4; count++) {
        const move = chooseBotMove(p.view, strategy, () => 0.23)!;
        expect(move.selected).not.toBe(true);
        p.choose(move.id);
        if (move.id === "effect:pay" || move.id === "effect:divide") break;
      }
    }
    expect(cash.playerTwo.view.players[0].knownDistricts?.council).toHaveLength(3);
    expect(mass.playerOne.board.grid.filter((c) => c?.exhausted)).toHaveLength(3);
    expect(piles.playerTwo.view.moves.map((m) => m.id)).toEqual(["effect:one", "effect:two"]);
  });
}
