import { expectWeaponmaster } from "../testing/weaponmaster.ts";
import { describe, expect, it } from "vitest";

import {
  yone,
  unit,
  big,
  setup,
  settle,
  attack,
  choose,
  fight,
} from "../testing/spiritforged-combat.ts";

describe("Yone, Blademaster", () => {
  it("equips gear through Weaponmaster", () => expectWeaponmaster("sfd-116-221"));
  it("conquers an uncontrolled battlefield and targets an enemy in a base", () => {
    const game = setup(
      { board: [{ cardId: yone }] },
      { board: [{ cardId: big }, { cardId: unit, location: "battlefield:1" }] },
    );
    attack(game, [game.id("p1", yone)]);
    fight(game);
    expect(game.state.battlefields[0].controller).toBe("p1");
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[game.id("p2", unit, "board")]],
    });
    choose(game, game.id("p2", big));
    settle(game);
    expect(game.state.cards[game.id("p2", big)].damage).toBe(5);
  });
});
