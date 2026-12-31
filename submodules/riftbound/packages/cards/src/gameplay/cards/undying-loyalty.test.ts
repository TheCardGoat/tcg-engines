import { describe, expect, it } from "vitest";

import { applyAction, suggestedActions } from "../../../../engine/src/index.ts";

import {
  legion,
  loyalty,
  poro,
  small,
  big,
  runes,
  setup,
  settle,
  resurrect,
} from "../testing/undying-trash-plays.ts";

describe("Undying Loyalty", () => {
  it.each([poro, "ogn-216-298", "sfd-159-221", "unl-036-219", "unl-137-219"])(
    "discounts for the chosen %s and ignores the returned unit's base costs",
    (cardId) => {
      const game = setup({ hand: [loyalty], trash: [cardId] });
      const card = game.id("p1", cardId, "trash"),
        spell = game.id("p1", loyalty, "hand");
      game.playerOne.expectFailure({ type: "play", card: spell, targets: [[card]] });
      game.power("p1", runes.order);
      game.playerOne.play(spell, { targets: [[card]] });
      settle(game);
      resurrect(game, card);
      expect(game.state.cards[card]).toMatchObject({
        zone: "board",
        location: "p1:base",
        ready: false,
      });
      expect(game.state.players.p1.energy).toBe(0);
    },
  );
  it("requires the full spell Energy for a non-pet and still offers normal additional play costs", () => {
    const game = setup({ hand: [loyalty], trash: [small] });
    const card = game.id("p1", small, "trash"),
      spell = game.id("p1", loyalty, "hand");
    game.power("p1", runes.order);
    game.energy("p1", 1);
    game.playerOne.expectFailure({ type: "play", card: spell, targets: [[card]] });
    game.energy("p1", 1);
    game.playerOne.play(spell, { targets: [[card]] });
    settle(game);
    resurrect(game, card);
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("rejects cards in other zones, opposing trash, non-units and units above the printed cost cap", () => {
    const game = setup(
      { hand: [loyalty, poro], trash: [legion, "ogn-032-298", big], board: [{ cardId: poro }] },
      { trash: [poro] },
    );
    game.energy("p1", 2);
    game.power("p1", runes.order);
    const spell = game.id("p1", loyalty, "hand"),
      invalid = [
        game.id("p1", poro, "hand"),
        game.id("p1", poro, "board"),
        game.id("p2", poro, "trash"),
        ...game.state.players.p1.trash,
      ];
    for (const target of invalid)
      game.playerOne.expectFailure({ type: "play", card: spell, targets: [[target]] });
  });
  it("ignores base Power but still charges separately for Accelerate", () => {
    const pet = "unl-137-219",
      breacher = "sfd-029-221";
    const game = setup({ hand: [loyalty], trash: [pet], board: [{ cardId: breacher }] });
    const card = game.id("p1", pet, "trash");
    game.power("p1", runes.order);
    game.playerOne.play(game.id("p1", loyalty, "hand"), { targets: [[card]] });
    settle(game);
    game.playerOne.expectFailure({ type: "play", card, accelerate: true });
    game.energy("p1", 1);
    game.power("p1", runes.chaos);
    resurrect(game, card, true);
    expect(game.state.cards[card].ready).toBe(true);
  });
  it("applies the tag discount once across repeated target choices", () => {
    const portal = "sfd-078-221";
    const game = setup({
      hand: [loyalty],
      trash: [poro, "sfd-159-221"],
      board: [{ cardId: portal }],
    });
    game.power("p1", runes.order);
    game.playerOne.activate(game.id("p1", portal, "board"), 0);
    settle(game);
    const first = game.id("p1", poro, "trash"),
      second = game.id("p1", "sfd-159-221", "trash"),
      action = {
        type: "play" as const,
        card: game.id("p1", loyalty, "hand"),
        targets: [[first], [second]],
        repeat: [0],
      };
    game.power("p1", runes.order, 2);
    game.energy("p1", 1);
    game.playerOne.expectFailure(action);
    game.energy("p1", 1);
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(true);
    game.act("p1", action);
    settle(game);
    resurrect(game, first);
    resurrect(game, second);
    expect(game.state.players.p1.energy).toBe(0);
  });
});
