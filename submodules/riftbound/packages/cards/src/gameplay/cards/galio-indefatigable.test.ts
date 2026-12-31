import { expectDeflectPayment, expectTankAssignment } from "../testing/keywords.ts";
import { describe, expect, it } from "vitest";

import { might } from "../../../../engine/src/index.ts";

import { unit, id, setup, settle } from "../testing/unleashed-combat-utility.ts";

describe("Galio takes combat", () => {
  it("Galio takes combat damage without dealing his six Might back", () => {
    const game = setup(
      { board: [{ cardId: unit }] },
      { board: [{ cardId: id(171), location: "battlefield:0" }] },
    );
    const attacker = game.id("p1", unit, "board"),
      galio = game.id("p2", id(171));
    game.playerOne.move([attacker], "battlefield:0");
    game.pass();
    game.pass();
    for (let i = 0; i < 20 && game.state.showdown; i++) {
      const p = game.state.prompt;
      if (p?.type === "damage") game.asPlayer(p.player).assignDamage(p.targets);
      else if (!p) game.pass();
      else throw new Error(`Unexpected ${p.type}`);
      settle(game);
    }
    expect(game.state.cards[attacker].zone).toBe("board");
    expect(game.state.cards[galio].zone).toBe("board");
    expect(game.state.events.some((e) => e.type === "damage" && e.card === attacker)).toBe(false);
    expect(might(game.state, game.state.cards[galio])).toBe(6);
  });
  it("enforces its combat assignment and targeting costs", () => {
    expectDeflectPayment("unl-171-219");
    expectTankAssignment("unl-171-219");
  });
});
