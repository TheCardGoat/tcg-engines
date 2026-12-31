import { describe, expect, it } from "vitest";

import { RiftboundTestEngine } from "../../../../engine/src/index.ts";

import { fields, resources, fund, play, settle, oneDamage } from "../testing/delayed-effects.ts";

describe("Guillotine", () => {
  it("Guillotine as the first card waits for damage, then creates a reactable one-shot kill", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-254-298", "ogn-133-298"], board: resources() },
        p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const victim = game.id("p2", "ogn-219-298");
    play(game, "ogn-254-298", [[victim]]);
    settle(game);
    expect(game.state.cards[victim].zone).toBe("board");
    expect(game.state.delayedTriggers).toHaveLength(1);
    oneDamage(game);
    expect(game.state.cards[victim]).toMatchObject({ zone: "board", damage: 1 });
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.delayedTriggers).toEqual([]);
    settle(game);
    expect(game.state.cards[victim].zone).toBe("trash");
  });
  it("Guillotine's delayed kill can be evaded by returning the damaged unit in reaction", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-254-298", "ogn-133-298"], board: resources() },
        p2: {
          hand: ["ogn-104-298"],
          board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const victim = game.id("p2", "ogn-219-298", "board");
    play(game, "ogn-254-298", [[victim]]);
    settle(game);
    oneDamage(game);
    game.pass();
    play(game, "ogn-104-298", [[victim]], "p2");
    settle(game);
    expect(game.state.cards[victim].zone).toBe("hand");
    expect(game.state.delayedTriggers).toEqual([]);
  });
  it("Guillotine tracks the targeted incarnation, not a unit banished and replayed by Portal Rescue", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-254-298", "ogn-102-298", "ogn-133-298", "ogn-173-298"],
          board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board");
    play(game, "ogn-254-298", [[unit]]);
    settle(game);
    play(game, "ogn-102-298", [[unit]]);
    settle(game);
    game.playerOne.play(unit);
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
    expect(game.state.cards[unit]).toMatchObject({ zone: "board", damage: 1 });
  });
});
