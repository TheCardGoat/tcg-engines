import { describe, expect, it } from "vitest";

import { applyAction, projectGame, might } from "../../../../engine/src/index.ts";

import {
  crab,
  small,
  unit,
  retreat,
  discipline,
  vengeance,
  hidden,
  cat,
  runes,
  setup,
  settle,
  cast,
  end,
} from "../testing/scuttle-stare.ts";

describe("Scuttle Crab", () => {
  it("draws on play, survives at zero Might, and gains no XP merely for entering", () => {
    const game = setup({ hand: [crab], deck: [small] });
    cast(game, crab);
    expect(game.state.cards[game.id("p1", crab)].zone).toBe("board");
    expect(might(game.state, game.state.cards[game.id("p1", crab)])).toBe(0);
    expect(game.state.players.p1.hand).toEqual([game.id("p1", small)]);
    expect(game.state.players.p1.xp).toBe(0);
  });
  it("can conquer and hold with zero Might", () => {
    const game = setup({ board: [{ cardId: crab }] });
    game.playerOne.move([game.id("p1", crab)], "battlefield:0");
    settle(game);
    game.pass();
    game.pass();
    settle(game);
    expect(game.state.players.p1.points).toBe(1);
    end(game);
    end(game);
    expect(game.state.players.p1.points).toBe(2);
    expect(game.state.cards[game.id("p1", crab)].zone).toBe("board");
  });
  function exposed() {
    const game = setup(
      { board: [{ cardId: crab }] },
      {
        hand: [hidden, cat, vengeance, discipline],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:1" },
        ],
      },
    );
    end(game);
    const facedown = game.id("p2", hidden, "hand");
    game.power("p2", runes.calm);
    game.playerTwo.hide(facedown, "battlefield:0");
    expect(projectGame(game.state, "p1").hidden[0]).not.toHaveProperty("cardId");
    cast(game, vengeance, [[game.id("p1", crab)]], "p2");
    return { game, facedown };
  }
  it("reveals the current opponent hand publicly but grants facedown visibility only to its controller", () => {
    const { game, facedown } = exposed();
    expect(game.state.players.p1.xp).toBe(1);
    expect(game.state.players.p2.xp).toBe(0);
    expect(projectGame(game.state, "p1").hidden).toContainEqual(game.state.cards[facedown]);
    expect(projectGame(game.state, "p2").hidden).toContainEqual(game.state.cards[facedown]);
    expect(projectGame(game.state).hidden[0]).not.toHaveProperty("cardId");
    const reveals = projectGame(game.state)
      .events.filter((e) => e.type === "revealed")
      .map((e) => e.card);
    expect(reveals).toEqual(expect.arrayContaining(game.state.players.p2.hand));
    expect(reveals).not.toContain(facedown);
    expect(projectGame(game.state, "p1").players.p2.hand).toBeUndefined();
    expect(projectGame(game.state, "p1").players.p2).not.toHaveProperty("deck");
  });
  it("covers cards hidden later in the same turn, including after JSON restoration", () => {
    const { game } = exposed();
    game.power("p2", runes.calm);
    const later = game.id("p2", cat, "hand");
    const restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p2", {
      type: "hide",
      card: later,
      location: "battlefield:1",
    });
    expect(restored.ok).toBe(true);
    expect(projectGame(restored.state, "p1").hidden).toHaveLength(2);
    expect(projectGame(restored.state, "p1").hidden).toContainEqual(restored.state.cards[later]);
    expect(projectGame(restored.state).hidden.every((c) => !("cardId" in c))).toBe(true);
  });
  it("expires at the end of the turn in which Deathknell resolved", () => {
    const { game, facedown } = exposed();
    end(game);
    expect(game.state.cards[facedown].zone).toBe("hidden");
    expect(projectGame(game.state, "p1").hidden[0]).not.toHaveProperty("cardId");
    expect(projectGame(game.state, "p2").hidden[0]).toHaveProperty("cardId", hidden);
    expect(game.state.players.p1.xp).toBe(1);
  });
  it("uses controller privacy for a facedown card with a different owner", () => {
    const { game, facedown } = exposed();
    end(game);
    const state = game.state;
    // Projection contract: ownership and control are independent serialized fields.
    state.cards[facedown].owner = "p1";
    expect(projectGame(state, "p1").hidden[0]).not.toHaveProperty("cardId");
    expect(projectGame(state, "p2").hidden[0]).toHaveProperty("cardId", hidden);
    expect(projectGame(state).hidden[0]).not.toHaveProperty("cardId");
  });
  it("does not grant Deathknell effects when returned to hand", () => {
    const game = setup({ board: [{ cardId: crab }], hand: [retreat] });
    cast(game, retreat, [[game.id("p1", crab)]]);
    expect(game.state.players.p1.xp).toBe(0);
    expect(game.state.players.p1.visibleHiddenOf ?? []).toEqual([]);
  });
  it("gives Deathknell to the controller rather than the owner", () => {
    const game = setup({ hand: [vengeance] }, { board: [{ cardId: crab, owner: "p1" }] });
    cast(game, vengeance, [[game.id("p2", crab)]]);
    expect(game.state.players.p2.xp).toBe(1);
    expect(game.state.players.p2.visibleHiddenOf).toEqual(["p1"]);
    expect(game.state.players.p1.xp).toBe(0);
  });
});
