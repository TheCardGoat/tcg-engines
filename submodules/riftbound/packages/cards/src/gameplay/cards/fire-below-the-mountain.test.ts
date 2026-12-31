import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";

import { snax, unit, runes, setup, settle, add, remaining } from "../testing/gear-resources.ts";

describe("pays gear's", () => {
  it("pays gear's matching-domain Power and prefers restricted resources", () => {
    const game = setup({ hand: [snax] });
    add(game);
    game.energy("p1", 1);
    game.power("p1", runes.calm);
    const card = game.id("p1", snax, "hand");
    game.playerOne.play(card);
    settle(game);
    expect(game.state.cards[card].zone).toBe("board");
    expect(remaining(game)).toBe(0);
    expect(game.state.players.p1.power.calm).toBe(1);
    expect(game.state.players.p1.hand).toHaveLength(1);
  });
  it.each(["sfd-171-221", "ogn-024-298"])(
    "cannot pay a unit or spell's Power cost (%s)",
    (cardId) => {
      const game = setup(
        { hand: [cardId] },
        { board: [{ cardId: unit, location: "battlefield:0" }] },
      );
      add(game);
      const def = getGameplayCard(cardId);
      game.energy("p1", def.cost.energy);
      const action = {
        type: "play" as const,
        card: game.id("p1", cardId, "hand"),
        targets: def.kind === "spell" ? [[game.id("p2", unit, "board")]] : [],
      };
      const before = game.state;
      game.playerOne.expectFailure(action);
      expect(game.state).toEqual(before);
      game.power("p1", runes[def.cost.domains[0]], def.cost.power);
      game.act("p1", action);
      expect(remaining(game)).toBe(1);
    },
  );
  it("cannot pay a unit's activated ability", () => {
    const game = setup({ board: [{ cardId: "sfd-088-221", location: "battlefield:0" }] });
    add(game);
    game.energy("p1", 1);
    const action = { type: "activate" as const, card: game.id("p1", "sfd-088-221"), ability: 0 },
      before = game.state;
    game.playerOne.expectFailure(action);
    expect(game.state).toEqual(before);
    game.power("p1", runes.mind);
    game.act("p1", action);
    settle(game);
    expect(game.state.players.p1.hand).toHaveLength(1);
    expect(remaining(game)).toBe(1);
  });
  it("cannot pay a unit's triggered move ability", () => {
    const porter = "sfd-125-221",
      game = setup({ board: [{ cardId: porter }, { cardId: unit }] });
    add(game);
    game.playerOne.move([game.id("p1", porter)], "battlefield:1");
    settle(game);
    expect(game.state.prompt?.type).toBe("targets");
    const action = {
        type: "chooseTargets" as const,
        targets: [[game.id("p1", unit, "board")]],
        payCost: true,
      },
      before = game.state;
    game.playerOne.expectFailure(action);
    expect(game.state).toEqual(before);
    game.power("p1", runes.chaos);
    game.act("p1", action);
    settle(game);
    expect(game.state.cards[game.id("p1", unit, "board")].location).toBe("battlefield:1");
    expect(remaining(game)).toBe(1);
  });
});
