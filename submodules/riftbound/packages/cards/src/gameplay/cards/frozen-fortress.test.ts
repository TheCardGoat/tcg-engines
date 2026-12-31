import { describe, expect, it } from "vitest";
import { applyAction } from "../../../../engine/src/index.ts";

import {
  fortress,
  unit,
  big,
  recruit,
  discipline,
  setup,
  settle,
  end,
  cast,
} from "../testing/unleashed-battlefields.ts";

describe("Frozen Fortress", () => {
  for (const controller of ["p1", "p2", undefined] as const)
    it(`assigns its Beginning ability to ${controller ?? "the turn player when uncontrolled"}`, () => {
      const present = { board: [{ cardId: unit, location: "battlefield:0" as const }] };
      const game = setup(
        fortress,
        controller === "p1" ? present : {},
        controller === "p2" ? present : {},
      );
      game.playerOne.endTurn();
      expect(game.state.chain).toHaveLength(1);
      expect(game.state.chain[0].controller).toBe(controller ?? "p2");
      settle(game);
      if (controller) expect(game.state.cards[game.id(controller, unit, "board")].damage).toBe(1);
      expect(game.state.phase).toBe("main");
    });
  it("deals damage before scoring and prevents a dead lone unit from holding", () => {
    const game = setup(fortress, {}, { board: [{ cardId: recruit, location: "battlefield:0" }] });
    const target = game.id("p2", recruit, "board");
    end(game);
    expect(game.state.cards[target].zone).toBe("removed");
    expect(game.state.players.p2.points).toBe(0);
    expect(game.state.battlefields[0].controller).toBeUndefined();
  });
  it("can be responded to, and resolves with the same controller after serialization", () => {
    const game = setup(
      fortress,
      {},
      { hand: [discipline], board: [{ cardId: recruit, location: "battlefield:0" }] },
    );
    const target = game.id("p2", recruit, "board");
    game.playerOne.endTurn();
    const snapshot = JSON.parse(JSON.stringify(game.state));
    expect(applyAction(snapshot, snapshot.priority, { type: "pass" }).ok).toBe(true);
    cast(game, discipline, [[target]], "p2");
    expect(game.state.cards[target]).toMatchObject({ zone: "board", damage: 1 });
    expect(game.state.players.p2.points).toBe(1);
  });
  it("triggers on both players' turns and only damages units at its own location", () => {
    const game = setup(fortress, {
      board: [
        { cardId: unit, location: "battlefield:0" },
        { cardId: big, location: "battlefield:1" },
        { cardId: recruit },
      ],
    });
    const target = game.id("p1", unit, "board");
    end(game);
    expect(game.state.cards[target].damage).toBe(1);
    end(game);
    expect(game.state.cards[target].damage).toBe(1);
    expect(game.state.players.p1.points).toBe(2);
    expect(game.state.cards[game.id("p1", big, "board")].damage).toBe(0);
    expect(game.state.cards[game.id("p1", recruit, "board")].damage).toBe(0);
  });
  it("its damage is untargeted, so Alpha Wildclaw does not protect weaker units", () => {
    const game = setup(fortress, {
      board: [
        { cardId: "unl-057-219", location: "battlefield:0" },
        { cardId: unit, location: "battlefield:0" },
      ],
    });
    end(game);
    expect(game.state.cards[game.id("p1", unit, "board")].damage).toBe(1);
    expect(game.state.cards[game.id("p1", "unl-057-219", "board")].damage).toBe(1);
  });
});
