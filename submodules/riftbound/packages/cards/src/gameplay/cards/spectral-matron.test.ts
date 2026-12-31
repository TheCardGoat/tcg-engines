import { describe, expect, it } from "vitest";

import {
  RiftboundTestEngine,
  suggestedActions,
  projectGame,
} from "../../../../engine/src/index.ts";

import { fields, resources, play, settle } from "../testing/limited-play.ts";

describe("Spectral Matron", () => {
  it("Spectral Matron limits the trash target's printed costs and can decline its trigger", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-226-298"], trash: ["ogn-061-298", "ogn-162-298"], board: resources() } },
      fields,
    );
    play(game, "ogn-226-298");
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[game.id("p1", "ogn-162-298", "trash")]],
    });
    game.playerOne.chooseTargets([], { payCost: false });
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.players.p1.trash).toHaveLength(2);
  });
  it("Spectral Matron ignores both base costs, then the replayed unit gets its play trigger", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-226-298"],
          trash: ["ogn-061-298"],
          board: [...resources(), { cardId: "ogn-052-298" }],
        },
      },
      fields,
    );
    const herder = game.id("p1", "ogn-061-298", "trash");
    play(game, "ogn-226-298");
    game.playerOne.chooseTargets([[herder]]);
    settle(game);
    expect(projectGame(game.state, "p2").pendingPlays[0]).toMatchObject({
      card: herder,
      ignoreCost: "base",
    });
    const action = suggestedActions(game.state, "p1").next().value;
    expect(action).toMatchObject({ type: "play", card: herder });
    game.act("p1", action!);
    settle(game);
    expect(game.state.cards[herder]).toMatchObject({ zone: "board", buff: 1 });
    expect(game.state.players.p1.hand).toHaveLength(1);
  });
});
