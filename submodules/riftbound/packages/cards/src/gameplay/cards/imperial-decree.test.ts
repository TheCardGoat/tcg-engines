import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, fund, play, settle, oneDamage } from "../testing/delayed-effects.ts";

describe("Imperial Decree", () => {
  it("Imperial Decree observes every damaged unit, including friendly units, without choosing them", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-221-298", "ogn-133-298"],
          board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
        p2: { board: [{ cardId: "ogn-013-298", location: "battlefield:1" }] },
      },
      fields,
    );
    const ally = game.id("p1", "ogn-219-298", "board"),
      enemy = game.id("p2", "ogn-013-298");
    play(game, "ogn-221-298");
    settle(game);
    oneDamage(game);
    expect(game.state.cards[ally].damage).toBe(1);
    expect(game.state.cards[enemy].damage).toBe(1);
    expect(game.state.prompt?.type).toBe("orderTriggers");
    const powerBefore = game.state.players.p1.power;
    settle(game);
    expect(game.state.cards[ally].zone).toBe("trash");
    expect(game.state.cards[enemy].zone).toBe("trash");
    expect(game.state.players.p1.power).toEqual(powerBefore); // Implied subject does not incur Deflect.
    expect(game.state.delayedTriggers).toHaveLength(1);
  });
  it("Imperial Decree remains active for units played after it resolved", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-221-298", "ogn-219-298", "ogn-173-298", "ogn-133-298"],
          board: resources(),
        },
      },
      fields,
    );
    play(game, "ogn-221-298");
    settle(game);
    play(game, "ogn-219-298");
    const unit = game.id("p1", "ogn-219-298", "board");
    fund(game, "ogn-173-298");
    game.playerOne.play(game.id("p1", "ogn-173-298"), {
      targets: [[unit]],
      destinations: ["battlefield:0"],
    });
    settle(game);
    game.pass();
    game.pass();
    oneDamage(game);
    settle(game);
    expect(game.state.cards[unit].zone).toBe("trash");
  });
  it("Imperial Decree triggers from combat damage after both sides have dealt damage", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-221-298"], board: [...resources(), { cardId: "ogn-219-298" }] },
        p2: { board: [{ cardId: "ogn-049-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const attacker = game.id("p1", "ogn-219-298", "board"),
      defender = game.id("p2", "ogn-049-298");
    play(game, "ogn-221-298");
    settle(game);
    game.playerOne.move([attacker], "battlefield:0");
    game.pass();
    game.pass();
    game.playerOne.assignDamage([defender]);
    game.playerTwo.assignDamage([attacker]);
    expect(game.state.cards[attacker].zone).toBe("trash");
    expect(game.state.cards[defender].zone).toBe("board");
    expect(game.state.events.filter((event) => event.type === "combatDamage")).toHaveLength(2);
    settle(game);
    expect(game.state.cards[defender].zone).toBe("trash");
    expect(game.state.battlefields[0].controller).toBeUndefined();
  });
  it("Imperial Decree triggers from a unit's ability damage", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-221-298"], board: [...resources(), { cardId: "ogn-148-298" }] },
        p2: { board: [{ cardId: "ogn-049-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const attacker = game.id("p1", "ogn-148-298"),
      defender = game.id("p2", "ogn-049-298");
    play(game, "ogn-221-298");
    settle(game);
    game.playerOne.move([attacker], "battlefield:0");
    settle(game);
    expect(game.state.cards[defender].zone).toBe("trash");
  });
});
