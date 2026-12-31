import { describe, expect, it } from "vitest";

import { applyAction, suggestedActions, hasSuggestedAction } from "../../../../engine/src/index.ts";

import {
  moonfall,
  unit,
  big,
  retreat,
  runes,
  setup,
  settle,
  fund,
  start,
  cast,
  move,
  strength,
} from "../testing/unleashed-forced-movement.ts";

describe("Moonfall", () => {
  it("keeps the battlefield legal while another friendly unit remains", () => {
    const game = setup(
      {
        hand: [moonfall, retreat],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
      { board: [{ cardId: big }] },
    );
    const [leaving, remaining] = game.ids("p1", unit, "board"),
      enemy = game.id("p2", big, "board");
    start(game, moonfall, [["battlefield:0"], [enemy]]);
    cast(game, retreat, [[leaving]]);
    expect(game.state.cards[remaining].location).toBe("battlefield:0");
    expect(game.state.cards[enemy].location).toBe("battlefield:0");
    expect(strength(game, enemy)).toBe(6);
  });
  it("Repeat remaps both battlefield movement and area weakening", () => {
    const portal = "sfd-078-221";
    const game = setup(
      {
        hand: [moonfall],
        board: [
          { cardId: portal },
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:1" },
        ],
      },
      { board: [{ cardId: big }, { cardId: big }] },
    );
    const [first, second] = game.ids("p2", big, "board");
    game.power("p1", runes.mind);
    game.playerOne.activate(game.id("p1", portal, "board"), 0);
    settle(game);
    game.energy("p1", 6);
    game.power("p1", runes.mind, 2);
    game.playerOne.play(game.id("p1", moonfall, "hand"), {
      repeat: [0],
      targets: [["battlefield:0"], [first], ["battlefield:1"], [second]],
    });
    settle(game);
    expect(game.state.cards[first].location).toBe("battlefield:0");
    expect(game.state.cards[second].location).toBe("battlefield:1");
    expect(strength(game, first)).toBe(6);
    expect(strength(game, second)).toBe(6);
  });
  it("moves the optional enemy before weakening all enemies at the chosen occupied battlefield", () => {
    const game = setup(
      { hand: [moonfall], board: [{ cardId: unit }] },
      {
        board: [
          { cardId: big, location: "battlefield:0" },
          { cardId: unit },
          { cardId: unit, location: "battlefield:1" },
        ],
      },
    );
    const friendly = game.id("p1", unit, "board"),
      resident = game.id("p2", big, "board"),
      [incoming, elsewhere] = game.ids("p2", unit, "board");
    move(game, friendly);
    cast(game, moonfall, [["battlefield:0"], [incoming]]);
    expect(game.state.cards[incoming].location).toBe("battlefield:0");
    expect(strength(game, incoming)).toBe(2);
    expect(strength(game, resident)).toBe(6);
    expect(strength(game, elsewhere)).toBe(4);
    expect(strength(game, friendly)).toBe(4);
  });
  it("can omit movement and still weaken untargetable enemies there", () => {
    const untargetable = "sfd-105-221";
    const game = setup(
      { hand: [moonfall], board: [{ cardId: unit }] },
      { board: [{ cardId: untargetable, location: "battlefield:0" }] },
    );
    move(game, game.id("p1", unit, "board"));
    const enemy = game.id("p2", untargetable, "board"),
      before = strength(game, enemy);
    fund(game, moonfall);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", moonfall, "hand"),
      targets: [["battlefield:0"], [enemy]],
    });
    game.playerOne.play(game.id("p1", moonfall, "hand"), { targets: [["battlefield:0"], []] });
    settle(game);
    expect(strength(game, enemy)).toBe(before - 2);
  });
  it("rejects empty or enemy-only battlefields, friendly movement targets, and multiple units", () => {
    const game = setup(
      { hand: [moonfall], board: [{ cardId: unit, location: "battlefield:0" }] },
      { board: [{ cardId: unit, location: "battlefield:1" }, { cardId: unit }] },
    );
    fund(game, moonfall);
    const card = game.id("p1", moonfall, "hand"),
      enemies = game.ids("p2", unit, "board");
    for (const targets of [
      [["battlefield:1"], []],
      [["p1:base"], []],
      [["battlefield:0"], [game.id("p1", unit, "board")]],
      [["battlefield:0"], enemies],
    ])
      game.playerOne.expectFailure({ type: "play", card, targets });
    const empty = setup({ hand: [moonfall], board: [{ cardId: unit }] });
    fund(empty, moonfall);
    empty.playerOne.expectFailure({
      type: "play",
      card: empty.id("p1", moonfall, "hand"),
      targets: [["battlefield:0"], []],
    });
  });
  it("does neither instruction if the last friendly unit leaves the chosen battlefield in response", () => {
    const game = setup(
      { hand: [moonfall, retreat], board: [{ cardId: unit }] },
      { board: [{ cardId: big, location: "battlefield:0" }, { cardId: unit }] },
    );
    const friendly = game.id("p1", unit, "board"),
      incoming = game.id("p2", unit, "board"),
      resident = game.id("p2", big, "board");
    move(game, friendly);
    start(game, moonfall, [["battlefield:0"], [incoming]]);
    cast(game, retreat, [[friendly]]);
    expect(game.state.cards[incoming].location).toBe("p2:base");
    expect(strength(game, resident)).toBe(8);
  });
  it("still weakens the battlefield when the chosen enemy leaves the board", () => {
    const game = setup(
      { hand: [moonfall], board: [{ cardId: unit }] },
      { hand: [retreat], board: [{ cardId: big, location: "battlefield:0" }, { cardId: unit }] },
    );
    move(game, game.id("p1", unit, "board"));
    const incoming = game.id("p2", unit, "board");
    start(game, moonfall, [["battlefield:0"], [incoming]]);
    cast(game, retreat, [[incoming]], "p2");
    expect(game.state.cards[incoming].zone).toBe("hand");
    expect(strength(game, game.id("p2", big, "board"))).toBe(6);
  });
  it("does not require battlefield control and preserves legal suggestions and JSON continuation", () => {
    const game = setup(
      { hand: [moonfall], board: [{ cardId: unit }] },
      { board: [{ cardId: big, location: "battlefield:0" }] },
    );
    move(game, game.id("p1", unit, "board"));
    expect(game.state.battlefields[0].controller).toBe("p2");
    fund(game, moonfall);
    const action = {
      type: "play" as const,
      card: game.id("p1", moonfall, "hand"),
      targets: [["battlefield:0"], []],
    };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    expect(
      hasSuggestedAction(
        game.state,
        "p1",
        (a) =>
          a.type === "play" && a.card === action.card && a.targets?.[0]?.includes("battlefield:1"),
      ),
    ).toBe(false);
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(true);
    game.act("p1", action);
    settle(game);
  });
});
