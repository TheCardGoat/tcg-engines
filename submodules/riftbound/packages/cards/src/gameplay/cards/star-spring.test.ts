import { describe, expect, it } from "vitest";

import { applyAction, projectGame } from "../../../../engine/src/index.ts";

import {
  spring,
  unit,
  keeper,
  discipline,
  rengar,
  setup,
  settle,
  fund,
  play,
  cast,
  choose,
  end,
} from "../testing/unleashed-battlefield-limits.ts";

describe("Star Spring", () => {
  it("moves another friendly unit here to base, excluding the played unit and units elsewhere", () => {
    const game = setup(spring, {
      hand: [unit],
      board: [{ cardId: keeper, location: "battlefield:0" }, { cardId: keeper }],
    });
    const [resident, elsewhere] = game.ids("p1", keeper, "board"),
      played = play(game, unit, "battlefield:0");
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    for (const target of [played, elsewhere])
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [[target]] });
    const action = { type: "chooseTargets" as const, targets: [[resident]] };
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(true);
    choose(game, [[resident]]);
    expect(game.state.cards[resident].location).toBe("p1:base");
    expect(game.state.cards[played].location).toBe("battlefield:0");
    expect(projectGame(game.state, "p2").players.p1.nonTokenUnitPlayLocations).toEqual([
      "battlefield:0",
    ]);
  });
  it("declining the first trigger does not defer it to the second play", () => {
    const game = setup(spring, {
      hand: [unit, unit],
      board: [{ cardId: keeper, location: "battlefield:0" }],
    });
    play(game, unit, "battlefield:0");
    choose(game, [], false);
    play(game, unit, "battlefield:0");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toEqual([]);
  });
  it("a first play with no other friendly unit still uses the first-play event", () => {
    const game = setup(
      spring,
      { hand: [rengar, rengar] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    play(game, rengar, "battlefield:0");
    expect(game.state.prompt).toBeUndefined();
    play(game, rengar, "battlefield:0");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.players.p1.nonTokenUnitPlayLocations).toEqual(["battlefield:0"]);
  });
  it("ignores token plays here and non-token plays elsewhere when determining the first play here", () => {
    const game = setup(spring, {
      hand: [unit, unit, "unl-069-219"],
      board: [{ cardId: keeper, location: "battlefield:0" }],
    });
    play(game, unit);
    cast(game, "unl-069-219");
    for (let i = 0; i < 2; i++) {
      game.playerOne.chooseLocation("battlefield:0");
      settle(game);
    }
    expect(game.state.players.p1.nonTokenUnitPlayLocations).toEqual(["p1:base"]);
    expect(game.state.prompt).toBeUndefined();
    play(game, unit, "battlefield:0");
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    choose(game, [], false);
  });
  it("tracks each player independently during the same turn", () => {
    const game = setup(
      spring,
      { hand: [rengar], board: [{ cardId: unit, location: "battlefield:0" }] },
      { hand: [rengar], board: [{ cardId: unit }] },
    );
    end(game);
    game.playerTwo.move([game.id("p2", unit, "board")], "battlefield:0");
    play(game, rengar, "battlefield:0", "p2");
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p2" });
    choose(game, [], false);
    if (game.state.priority !== "p1") game.pass();
    play(game, rengar, "battlefield:0");
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    choose(game, [], false);
    expect(game.state.players.p1.nonTokenUnitPlayLocations).toEqual(["battlefield:0"]);
    expect(game.state.players.p2.nonTokenUnitPlayLocations).toEqual(["battlefield:0"]);
  });
  it("resets on each turn, even if the player already declined on their own turn", () => {
    const game = setup(
      spring,
      { hand: [unit, rengar], board: [{ cardId: keeper, location: "battlefield:0" }] },
      { hand: [discipline], board: [{ cardId: unit }] },
    );
    play(game, unit, "battlefield:0");
    choose(game, [], false);
    end(game);
    expect(game.state.players.p1.nonTokenUnitPlayLocations).toEqual([]);
    fund(game, discipline, "p2");
    game.playerTwo.play(game.id("p2", discipline, "hand"), {
      targets: [[game.id("p2", unit, "board")]],
    });
    game.pass();
    play(game, rengar, "battlefield:0");
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    choose(game, [[game.id("p1", keeper, "board")]]);
    expect(game.state.cards[game.id("p1", keeper, "board")].location).toBe("p1:base");
  });
  it("negates prohibited movement while retaining the first-play history", () => {
    const game = setup(spring, {
      hand: [unit],
      board: [{ cardId: "unl-111-219", location: "battlefield:0" }],
    });
    play(game, unit, "battlefield:0");
    choose(game, [[game.id("p1", "unl-111-219", "board")]]);
    expect(game.state.cards[game.id("p1", "unl-111-219", "board")].location).toBe("battlefield:0");
    expect(game.state.players.p1.nonTokenUnitPlayLocations).toEqual(["battlefield:0"]);
  });
});
