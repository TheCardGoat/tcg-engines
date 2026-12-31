import { describe, expect, it } from "vitest";

import { applyAction, suggestedActions } from "../../../../engine/src/index.ts";
import type { Location } from "../../../../engine/src/index.ts";
import {
  assault,
  faefolk,
  unit,
  retreat,
  runes,
  setup,
  settle,
  fund,
  start,
  cast,
} from "../testing/unleashed-forced-movement.ts";

describe("Void Assault", () => {
  it("Repeat keeps the two movement destination pairs independent", () => {
    const portal = "sfd-078-221";
    const game = setup(
      { hand: [assault], board: [{ cardId: portal }, { cardId: unit }] },
      { board: [{ cardId: unit }] },
    );
    const friendly = game.id("p1", unit, "board"),
      enemy = game.id("p2", unit, "board");
    game.power("p1", runes.body);
    game.playerOne.activate(game.id("p1", portal, "board"), 0);
    settle(game);
    game.energy("p1", 4);
    game.power("p1", runes.body, 2);
    game.playerOne.play(game.id("p1", assault, "hand"), {
      repeat: [0],
      targets: [[friendly], [enemy], [friendly], [enemy]],
      destinations: ["battlefield:0", "battlefield:0", "battlefield:1", "battlefield:1"],
    });
    settle(game);
    expect(game.state.cards[friendly].location).toBe("battlefield:1");
    expect(game.state.cards[enemy].location).toBe("battlefield:1");
    expect(game.state.events.filter((e) => e.type === "moved").map((e) => e.card)).toEqual([
      friendly,
      enemy,
      friendly,
      enemy,
    ]);
  });
  it("has normal timing and cannot be played during an active chain", () => {
    const game = setup(
      { hand: [assault, "ogn-058-298"], board: [{ cardId: unit }] },
      { board: [{ cardId: unit }] },
    );
    const friendly = game.id("p1", unit, "board"),
      enemy = game.id("p2", unit, "board");
    start(game, "ogn-058-298", [[friendly]]);
    fund(game, assault);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", assault, "hand"),
      targets: [[friendly], [enemy]],
      destinations: ["battlefield:0", "battlefield:0"],
    });
  });
  it("queues the friendly unit's movement trigger only after completing the enemy move", () => {
    const game = setup(
      { hand: [assault], board: [{ cardId: faefolk }] },
      { board: [{ cardId: unit }] },
    );
    const friendly = game.id("p1", faefolk, "board"),
      enemy = game.id("p2", unit, "board");
    cast(game, assault, [[friendly], [enemy]], "p1", ["battlefield:0", "battlefield:0"]);
    expect(game.state.prompt?.type).toBe("targets");
    expect(game.state.cards[enemy].location).toBe("battlefield:0");
    game.playerOne.chooseTargets([], { payCost: false });
    settle(game);
    expect(game.state.showdown).toMatchObject({ attacker: "p1", defender: "p2", combat: true });
  });
  it("moves the friendly unit first and makes its controller the attacker at an empty battlefield", () => {
    const game = setup(
      { hand: [assault], board: [{ cardId: unit }] },
      { board: [{ cardId: unit }] },
    );
    const friendly = game.id("p1", unit, "board"),
      enemy = game.id("p2", unit, "board");
    cast(game, assault, [[friendly], [enemy]], "p1", ["battlefield:0", "battlefield:0"]);
    expect(game.state.events.filter((e) => e.type === "moved").map((e) => e.card)).toEqual([
      friendly,
      enemy,
    ]);
    expect(game.state.showdown).toMatchObject({
      location: "battlefield:0",
      attacker: "p1",
      defender: "p2",
      combat: true,
    });
  });
  it("chooses separate destinations and can move enemies to their own base", () => {
    const game = setup(
      { hand: [assault], board: [{ cardId: unit }] },
      { board: [{ cardId: unit, location: "battlefield:1" }] },
    );
    const friendly = game.id("p1", unit, "board"),
      enemy = game.id("p2", unit, "board");
    cast(game, assault, [[friendly], [enemy]], "p1", ["battlefield:0", "p2:base"]);
    expect(game.state.cards[friendly].location).toBe("battlefield:0");
    expect(game.state.cards[enemy].location).toBe("p2:base");
  });
  it("requires both targets and two legal destinations at finalization", () => {
    const game = setup(
      { hand: [assault], board: [{ cardId: unit }] },
      { board: [{ cardId: unit }] },
    );
    fund(game, assault);
    const friendly = game.id("p1", unit, "board"),
      enemy = game.id("p2", unit, "board"),
      card = game.id("p1", assault, "hand");
    for (const targets of [
      [[friendly], []],
      [[], [enemy]],
      [[enemy], [friendly]],
    ])
      game.playerOne.expectFailure({
        type: "play",
        card,
        targets,
        destinations: ["battlefield:0", "battlefield:0"],
      });
    for (const destinations of [
      ["battlefield:0"],
      ["p1:base", "battlefield:0"],
      ["battlefield:0", "p1:base"],
    ] as Location[][])
      game.playerOne.expectFailure({
        type: "play",
        card,
        targets: [[friendly], [enemy]],
        destinations,
      });
  });
  it("still moves the enemy if the friendly target leaves in response", () => {
    const game = setup(
      { hand: [assault, retreat], board: [{ cardId: unit }] },
      { board: [{ cardId: unit }] },
    );
    const friendly = game.id("p1", unit, "board"),
      enemy = game.id("p2", unit, "board");
    start(game, assault, [[friendly], [enemy]], "p1", ["battlefield:0", "battlefield:0"]);
    cast(game, retreat, [[friendly]]);
    expect(game.state.cards[friendly].zone).toBe("hand");
    expect(game.state.cards[enemy].location).toBe("battlefield:0");
    expect(game.state.battlefields[0].contested).toBe("p2");
  });
  it("replays both destination choices after JSON serialization and suggests the ordered move", () => {
    const game = setup(
      { hand: [assault], board: [{ cardId: unit }] },
      { board: [{ cardId: unit }] },
    );
    fund(game, assault);
    const action = {
      type: "play" as const,
      card: game.id("p1", assault, "hand"),
      targets: [[game.id("p1", unit, "board")], [game.id("p2", unit, "board")]],
      destinations: ["battlefield:0", "battlefield:0"] as Location[],
    };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    const resumed = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(JSON.parse(JSON.stringify(resumed.state))).toEqual(
      JSON.parse(JSON.stringify(game.state)),
    );
    settle(game);
  });
});
