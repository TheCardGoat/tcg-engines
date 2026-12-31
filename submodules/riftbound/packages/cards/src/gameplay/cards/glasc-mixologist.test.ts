import { describe, expect, it } from "vitest";

import { suggestedActions } from "../../../../engine/src/index.ts";

import {
  mixologist,
  big,
  blade,
  seeker,
  eligible,
  setup,
  settle,
  cast,
  select,
  killMixologist,
} from "../testing/spiritforged-revival.ts";

describe("Glasc Mixologist", () => {
  it("revives a three-Energy one-Power unit exhausted without paying either base cost", () => {
    const game = setup({
      hand: ["ogn-229-298"],
      trash: [eligible],
      board: [{ cardId: mixologist }],
    });
    const chosen = game.id("p1", eligible, "trash");
    killMixologist(game);
    select(game, chosen);
    expect(game.state.prompt).toMatchObject({
      type: "finalizePlay",
      pending: { ignoreCost: "base" },
    });
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({ type: "play", card: chosen }),
    );
    game.playerOne.play(chosen);
    settle(game);
    expect(game.state.cards[chosen]).toMatchObject({
      zone: "board",
      ready: false,
      location: "p1:base",
    });
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.power.fury ?? 0).toBe(0);
  });
  it("checks both printed cost limits and permits declining", () => {
    const highPower = "ogn-150-298";
    const game = setup(
      {
        hand: ["ogn-229-298"],
        trash: [eligible, highPower, big, blade, seeker],
        board: [{ cardId: mixologist }],
      },
      { trash: [eligible] },
    );
    killMixologist(game);
    expect(game.state.prompt).toMatchObject({ candidates: [[game.id("p1", eligible, "trash")]] });
    for (const id of [
      game.id("p1", highPower, "trash"),
      game.id("p1", big, "trash"),
      game.id("p1", blade, "trash"),
      game.id("p1", seeker, "trash"),
      game.id("p2", eligible, "trash"),
    ])
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [[id]] });
    game.playerOne.chooseTargets([], { payCost: false });
    expect(game.state.pendingPlays ?? []).toEqual([]);
  });
  it.each([false, true])(
    "does not waive mandatory return costs (gear available %s)",
    (available) => {
      const quartermaster = "sfd-044-221";
      const game = setup({
        hand: ["ogn-229-298"],
        trash: [quartermaster],
        board: [{ cardId: mixologist }, ...(available ? [{ cardId: blade }] : [])],
      });
      const chosen = game.id("p1", quartermaster, "trash");
      killMixologist(game);
      select(game, chosen);
      game.playerOne.expectFailure({ type: "play", card: chosen });
      if (available) {
        const gear = game.id("p1", blade);
        game.playerOne.play(chosen, { costs: [[gear]] });
        expect(game.state.cards[gear].zone).toBe("hand");
        expect(game.state.cards[chosen].zone).toBe("board");
      } else {
        game.playerOne.cancelPlay();
        expect(game.state.cards[chosen].zone).toBe("trash");
      }
    },
  );
  it("does not trigger when returned to hand instead of dying", () => {
    const game = setup({
      hand: ["ogn-104-298"],
      trash: [eligible],
      board: [{ cardId: mixologist }],
    });
    cast(game, "ogn-104-298", [[game.id("p1", mixologist)]]);
    expect(game.state.pendingPlays ?? []).toEqual([]);
    expect(game.state.prompt).toBeUndefined();
  });
  it("uses Karthus's additional Deathknell but cannot revive the same old incarnation twice", () => {
    const game = setup({
      hand: ["ogn-229-298"],
      trash: [eligible],
      board: [{ cardId: mixologist }, { cardId: "ogn-236-298" }],
    });
    const chosen = game.id("p1", eligible, "trash");
    killMixologist(game);
    game.playerOne.chooseTargets([[chosen]]);
    game.playerOne.chooseTargets([[chosen]]);
    settle(game);
    game.playerOne.play(chosen);
    settle(game);
    expect(game.state.cards[chosen].zone).toBe("board");
    expect(game.state.pendingPlays ?? []).toEqual([]);
    expect(game.state.chain).toEqual([]);
  });
});
