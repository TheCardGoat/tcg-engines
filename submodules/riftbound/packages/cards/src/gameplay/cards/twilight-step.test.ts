import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import type { Location } from "../../../../engine/src/index.ts";
import { step, small, large, runes, setup, settle } from "../testing/stargazer-twilight-step.ts";

describe("Twilight Step", () => {
  function cast(
    game: RiftboundTestEngine,
    target: string,
    location: Location,
    from: "hand" | "trash" = "hand",
  ) {
    game.energy("p1", from === "hand" ? 2 : 4);
    game.power("p1", runes.chaos);
    const id = game.id("p1", step, from);
    game.playerOne.play(id, { targets: [[target]], destinations: [location] });
    settle(game);
    return id;
  }
  it.each(["p1", "p2"] as const)("moves a %s unit from base to a battlefield", (player) => {
    const game = setup(
        { hand: [step], board: player === "p1" ? [{ cardId: small }] : [] },
        { board: player === "p2" ? [{ cardId: small }] : [] },
      ),
      target = game.id(player, small, "board");
    cast(game, target, "battlefield:0");
    expect(game.state.cards[target].location).toBe("battlefield:0");
  });
  it("accepts three Might but rejects four", () => {
    const game = setup({ hand: [step], board: [{ cardId: small, buff: 1 }, { cardId: large }] }),
      target = game.id("p1", small, "board"),
      wrong = game.id("p1", large, "board");
    game.energy("p1", 2);
    game.power("p1", runes.chaos);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", step, "hand"),
      targets: [[wrong]],
      destinations: ["battlefield:0"],
    });
    game.playerOne.play(game.id("p1", step, "hand"), {
      targets: [[target]],
      destinations: ["battlefield:0"],
    });
    settle(game);
    expect(game.state.cards[target].location).toBe("battlefield:0");
  });
  it("pays its Flow cost and is banished after movement", () => {
    const game = setup({ trash: [step], board: [{ cardId: small }] }),
      target = game.id("p1", small, "board"),
      id = cast(game, target, "battlefield:1", "trash");
    expect(game.state.cards[id].zone).toBe("banished");
    expect(game.state.cards[target].location).toBe("battlefield:1");
  });
  it("mistargets if a response increases the unit above three Might", () => {
    const discipline = "ogn-058-298",
      game = setup({ hand: [step, discipline], board: [{ cardId: small }] }),
      target = game.id("p1", small, "board");
    game.energy("p1", 4);
    game.power("p1", runes.chaos);
    game.playerOne.play(game.id("p1", step, "hand"), {
      targets: [[target]],
      destinations: ["battlefield:0"],
    });
    game.playerOne.play(game.id("p1", discipline, "hand"), { targets: [[target]] });
    settle(game);
    expect(game.state.cards[target].location).toBe("p1:base");
  });
  it("serializes its target and destination", () => {
    const game = setup({ hand: [step], board: [{ cardId: small }] }),
      target = game.id("p1", small, "board");
    game.energy("p1", 2);
    game.power("p1", runes.chaos);
    expect(
      applyAction(JSON.parse(JSON.stringify(game.state)), "p1", {
        type: "play",
        card: game.id("p1", step, "hand"),
        targets: [[target]],
        destinations: ["battlefield:0"],
      }).ok,
    ).toBe(true);
  });
});
