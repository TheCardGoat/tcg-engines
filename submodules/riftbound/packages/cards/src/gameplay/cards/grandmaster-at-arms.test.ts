import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, suggestedActions } from "../../../../engine/src/index.ts";

import { fields, resources, settle, shot } from "../testing/attachment-actions.ts";

describe("Grandmaster", () => {
  it("Grandmaster pays Energy for detached Equipment, then can transfer attached Equipment with only exhaust", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: "sfd-245-221",
          board: [
            ...resources(),
            { cardId: "ogn-219-298" },
            { cardId: "ogn-088-298" },
            { cardId: "sfd-095-221" },
          ],
        },
      },
      fields,
    );
    const legend = game.id("p1", "sfd-245-221"),
      unit = game.id("p1", "ogn-219-298", "board"),
      other = game.id("p1", "ogn-088-298"),
      gear = game.id("p1", "sfd-095-221");
    game.playerOne.expectFailure({
      type: "activate",
      card: legend,
      ability: 1,
      targets: [[gear], [unit]],
    });
    game.playerOne.expectFailure({
      type: "activate",
      card: legend,
      ability: 0,
      targets: [[gear], [unit]],
    });
    game.energy("p1", 1);
    game.playerOne.activate(legend, 0, { targets: [[gear], [unit]] });
    settle(game);
    expect(game.state.cards[legend].ready).toBe(false);
    expect(game.state.cards[gear].attachedTo?.id).toBe(unit);
    game.playerOne.endTurn();
    settle(game);
    game.playerTwo.endTurn();
    settle(game);
    game.playerOne.expectFailure({
      type: "activate",
      card: legend,
      ability: 0,
      targets: [[gear], [other]],
    });
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({
        type: "activate",
        card: legend,
        ability: 1,
        targets: [[gear], [other]],
      }),
    );
    game.playerOne.activate(legend, 1, { targets: [[gear], [other]] });
    settle(game);
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.cards[gear].attachedTo?.id).toBe(other);
  });
  it("Grandmaster's target must still have the specified attachment state on resolution", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: "sfd-193-221",
          hand: ["sfd-011-221"],
          board: [
            ...resources(),
            { cardId: "ogn-219-298" },
            { cardId: "ogn-088-298" },
            { cardId: "sfd-095-221" },
          ],
        },
      },
      fields,
    );
    const legend = game.id("p1", "sfd-193-221"),
      unit = game.id("p1", "ogn-219-298", "board"),
      other = game.id("p1", "ogn-088-298"),
      gear = game.id("p1", "sfd-095-221");
    game.energy("p1", 1);
    game.playerOne.activate(legend, 0, { targets: [[gear], [unit]] });
    shot(game, other, gear, 0);
    expect(game.state.cards[gear].attachedTo?.id).toBe(other);
    expect(game.state.cards[legend].ready).toBe(false);
    expect(game.state.events.filter((e) => e.type === "attached")).toHaveLength(1);
  });
});
