import { describe, expect, it } from "vitest";

import { anomaly, runes, setup, activate, spent } from "../testing/resource-conversion.ts";

describe("Anomaly", () => {
  it.each([0, 1, 3])("Anomaly converts exactly %s mixed-domain Power to Energy", (amount) => {
    const game = setup({ board: [{ cardId: anomaly }] });
    game.power("p1", runes.calm, 1);
    game.power("p1", runes.mind, 2);
    activate(game, anomaly);
    expect(game.state.chain).toHaveLength(0);
    expect(game.state.prompt).toMatchObject({ type: "payPower", player: "p1" });
    game.playerOne.payPower(amount, {
      power: (["calm", "mind", "mind"] as const).slice(0, amount),
    });
    expect(game.state.players.p1.energy).toBe(amount);
    expect(Object.values(game.state.players.p1.power).reduce((a, b) => a + b, 0)).toBe(3 - amount);
    expect(spent(game)).toBe(amount);
    expect(game.state.priority).toBe("p1");
  });
});
