import { bullet } from "../testing/resolution-payments.ts";
import { describe, expect, it } from "vitest";

import { runeIds, settle } from "../testing/resolution-payments.ts";

describe("pays only the printed", () => {
  it("pays only the printed Energy before reactions and defers Power until resolution", () => {
    const { game, targets } = bullet();
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.power).toEqual({});
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "payPower", player: "p1" });
    game.power("p1", runeIds.calm, 2);
    game.power("p1", runeIds.order, 1);
    game.playerOne.payPower(3, { power: ["calm", "order", "calm"] });
    expect(targets.map((id) => game.state.cards[id].damage)).toEqual([3, 3]);
    expect(game.state.cards[game.id("p2", "ogn-049-298")].damage).toBe(0);
    expect(game.state.players.p1.power).toMatchObject({ calm: 0, order: 0 });
  });
});
