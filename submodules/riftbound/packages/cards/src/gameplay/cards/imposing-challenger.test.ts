import { describe, expect, it } from "vitest";

import { applyAction, suggestedActions } from "../../../../engine/src/index.ts";
import type { Location } from "../../../../engine/src/index.ts";
import {
  challenger,
  unit,
  big,
  retreat,
  flash,
  setup,
  settle,
  cast,
  move,
  strength,
  choose,
} from "../testing/unleashed-movement-triggers.ts";

describe("Imposing Challenger", () => {
  it("moves a weaker enemy here to a different battlefield, retaining readiness", () => {
    const game = setup(
      { board: [{ cardId: challenger }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const source = game.id("p1", challenger, "board"),
      enemy = game.id("p2", unit, "board");
    move(game, source);
    const action = {
      type: "chooseTargets" as const,
      targets: [[enemy]],
      destinations: ["battlefield:1"] as Location[],
    };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(true);
    game.act("p1", action);
    settle(game);
    expect(game.state.cards[enemy]).toMatchObject({
      location: "battlefield:1",
      ready: true,
      movesThisTurn: 1,
    });
  });
  it("rejects equal Might, friendly and remote units, base destinations and the original battlefield", () => {
    const game = setup(
      { board: [{ cardId: challenger }, { cardId: unit }] },
      {
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, buff: 1, location: "battlefield:0" },
          { cardId: unit },
        ],
      },
    );
    const [valid, equal, remote] = game.ids("p2", unit, "board");
    move(game, game.id("p1", challenger, "board"));
    for (const enemy of [equal, remote, game.id("p1", unit, "board")])
      game.playerOne.expectFailure({
        type: "chooseTargets",
        targets: [[enemy]],
        destinations: ["battlefield:1"],
        payCost: true,
      });
    for (const destination of ["p2:base", "battlefield:0"] as Location[])
      game.playerOne.expectFailure({
        type: "chooseTargets",
        targets: [[valid]],
        destinations: [destination],
        payCost: true,
      });
    choose(game, [[valid]], ["battlefield:1"]);
    settle(game);
  });
  it.each(["source", "enemy"] as const)(
    "rechecks Might when a response changes the %s",
    (which) => {
      const response = which === "source" ? "sfd-066-221" : "ogn-058-298";
      const game = setup(
        { hand: which === "source" ? [response] : [], board: [{ cardId: challenger }] },
        {
          hand: which === "enemy" ? [response] : [],
          board: [{ cardId: unit, location: "battlefield:0" }],
        },
      );
      const source = game.id("p1", challenger, "board"),
        enemy = game.id("p2", unit, "board");
      move(game, source);
      choose(game, [[enemy]], ["battlefield:1"]);
      cast(
        game,
        response,
        [[which === "source" ? source : enemy]],
        which === "source" ? "p1" : "p2",
      );
      expect(game.state.cards[enemy].location).toBe("battlefield:0");
      expect(strength(game, source)).toBeLessThan(strength(game, enemy));
    },
  );
  it.each([retreat, flash])("mistargets when the source responds with %s", (response) => {
    const game = setup(
      { hand: [response], board: [{ cardId: challenger }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const source = game.id("p1", challenger, "board"),
      enemy = game.id("p2", unit, "board");
    move(game, source);
    choose(game, [[enemy]], ["battlefield:1"]);
    cast(game, response, [[source]]);
    expect(game.state.cards[enemy].location).toBe("battlefield:0");
  });
  it("can decline and has no trigger to finalize when no weaker enemy is here", () => {
    const game = setup(
      { board: [{ cardId: challenger }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    move(game, game.id("p1", challenger, "board"));
    game.playerOne.chooseTargets([], { payCost: false });
    settle(game);
    expect(game.state.cards[game.id("p2", unit, "board")].location).toBe("battlefield:0");
    const strong = setup(
      { board: [{ cardId: challenger }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    move(strong, strong.id("p1", challenger, "board"));
    expect(strong.state.prompt).toBeUndefined();
    expect(strong.state.chain).toHaveLength(0);
  });
});
