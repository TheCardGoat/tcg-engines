import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";

import { henge, unit, setup, settle, activate, spent } from "../testing/resource-conversion.ts";

describe("Henge", () => {
  it.each([0, 1, 3])(
    "Henge converts exactly %s Energy to unrestricted universal Power",
    (amount) => {
      const game = setup({ board: [{ cardId: henge }] });
      game.energy("p1", 4);
      const priority = game.state.priority;
      activate(game, henge);
      expect(game.state.chain).toHaveLength(0);
      expect(game.state.prompt).toMatchObject({ type: "payEnergy", player: "p1" });
      expect(game.state.cards[game.id("p1", henge)].ready).toBe(false);
      game.playerOne.payEnergy(amount);
      expect(game.state.prompt).toBeUndefined();
      expect(game.state.priority).toBe(priority);
      expect(game.state.players.p1).toMatchObject({
        energy: 4 - amount,
        power: { universal: amount },
      });
      expect(spent(game)).toBe(0);
    },
  );
  it("Henge can interrupt a spell's resolving Power payment without losing the spell's amount", () => {
    const game = setup(
      { hand: ["ogn-268-298"], board: [{ cardId: henge }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    game.energy("p1", getGameplayCard("ogn-268-298").cost.energy);
    game.playerOne.play(game.id("p1", "ogn-268-298", "hand"), { targets: [["battlefield:0"]] });
    settle(game);
    const prompt = game.state.prompt;
    activate(game, henge);
    game.energy("p1", 2);
    game.playerOne.payEnergy(2);
    expect(game.state.prompt).toEqual(prompt);
    game.playerOne.payPower(2);
    settle(game);
    expect(game.state.cards[game.id("p2", unit, "board")].damage).toBe(2);
    expect(spent(game)).toBe(2);
  });
});
