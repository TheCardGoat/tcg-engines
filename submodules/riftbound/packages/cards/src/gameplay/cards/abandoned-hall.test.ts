import { describe, expect, it } from "vitest";

import { applyAction, hasSuggestedAction } from "../../../../engine/src/index.ts";

import {
  hall,
  unit,
  discipline,
  retreat,
  setup,
  fund,
  cast,
  choose,
  strength,
  end,
} from "../testing/unleashed-battlefield-choices.ts";

describe("Abandoned Hall", () => {
  it("grants temporary Might to a friendly unit here after its controller's spell resolves", () => {
    const game = setup(hall, {
      hand: [discipline],
      board: [{ cardId: unit, location: "battlefield:0" }, { cardId: "ogn-044-298" }],
    });
    const target = game.id("p1", unit, "board"),
      elsewhere = game.id("p1", "ogn-044-298", "board");
    cast(game, discipline, [[elsewhere]]);
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[elsewhere]] });
    choose(game, [[target]]);
    expect(strength(game, target)).toBe(5);
    expect(game.state.cards[target].buff).toBe(0);
    end(game);
    expect(strength(game, target)).toBe(4);
  });
  it("the casting player controls its choices while an opponent controls the battlefield", () => {
    const game = setup(
      hall,
      { hand: [discipline], board: [{ cardId: unit }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const own = game.id("p1", unit, "board"),
      enemy = game.id("p2", unit, "board");
    game.playerOne.move([own], "battlefield:0");
    cast(game, discipline, [[own]]);
    expect(game.state.battlefields[0].controller).toBe("p2");
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    game.playerTwo.expectFailure({ type: "chooseTargets", targets: [[enemy]] });
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[enemy]] });
    const action = { type: "chooseTargets" as const, targets: [[own]] };
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(true);
    expect(
      hasSuggestedAction(
        game.state,
        "p1",
        (a) => a.type === "chooseTargets" && a.targets[0]?.includes(own),
      ),
    ).toBe(true);
    choose(game, [[own]]);
    expect(strength(game, own)).toBe(7);
    expect(strength(game, enemy)).toBe(4);
  });
  it("does not trigger for a countered spell", () => {
    const game = setup(
      hall,
      { hand: [discipline], board: [{ cardId: unit, location: "battlefield:0" }] },
      { hand: ["ogn-064-298"] },
    );
    fund(game, discipline);
    game.playerOne.play(game.id("p1", discipline, "hand"), {
      targets: [[game.id("p1", unit, "board")]],
    });
    cast(game, "ogn-064-298", [[game.id("p1", discipline, "chain")]], "p2");
    expect(game.state.prompt).toBeUndefined();
    expect(strength(game, game.id("p1", unit, "board"))).toBe(4);
  });
  it("allows declining the trigger", () => {
    const game = setup(hall, {
      hand: [discipline],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    const target = game.id("p1", unit, "board");
    cast(game, discipline, [[target]]);
    choose(game, [], false);
    expect(strength(game, target)).toBe(6);
  });
  it("revalidates the chosen unit if it leaves before resolution", () => {
    const game = setup(hall, {
      hand: [discipline, retreat],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    const target = game.id("p1", unit, "board");
    cast(game, discipline, [[target]]);
    game.playerOne.chooseTargets([[target]]);
    cast(game, retreat, [[target]]);
    expect(game.state.cards[target]).toMatchObject({ zone: "hand", modifiers: [] });
    expect(game.state.prompt).toBeUndefined();
  });
});
