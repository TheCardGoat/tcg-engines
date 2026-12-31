import { describe, expect, it } from "vitest";

import { suggestedActions } from "../../../../engine/src/index.ts";

import { guards, soldier, settle, cast, place, basic, created } from "../testing/sand-soldiers.ts";

describe("Guards", () => {
  it("Guards creates an exhausted token, then pays for a separate non-targeted ready ability", () => {
    const game = basic();
    cast(game, guards);
    expect(created(game)).toEqual([]);
    place(game, "battlefield:0");
    const [token] = created(game);
    expect(game.state.cards[token]).toMatchObject({
      ready: false,
      location: "battlefield:0",
      owner: "p1",
      controller: "p1",
    });
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      player: "p1",
      candidates: [],
      trigger: { subject: { id: token } },
    });
    expect(game.state.chain).toHaveLength(0);
    expect(game.attempt("p1", { type: "chooseTargets", targets: [] })).toMatchObject({
      ok: false,
      state: game.state,
    });
    game.power("p1", "ogn-214-298");
    expect(suggestedActions(game.state, "p1")).toContainEqual(
      expect.objectContaining({ type: "chooseTargets", targets: [] }),
    );
    game.playerOne.chooseTargets([]);
    expect(game.state.players.p1.power.order).toBe(0);
    expect(game.state.cards[token].ready).toBe(false);
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.chain[0].spell).toBeUndefined();
    settle(game);
    expect(game.state.cards[token].ready).toBe(true);
    expect(game.state.cards[game.id("p1", soldier)].ready).toBe(false);
  });
  it("Guards may decline its trigger without spending Power", () => {
    const game = basic();
    cast(game, guards);
    place(game);
    game.power("p1", "ogn-214-298");
    game.playerOne.chooseTargets([], { payCost: false });
    expect(game.state.players.p1.power.order).toBe(1);
    expect(game.state.cards[created(game)[0]].ready).toBe(false);
    expect(game.state.chain).toEqual([]);
  });
  it("Guards cannot ready its token after a response returns it off the board", () => {
    const game = basic();
    cast(game, guards);
    place(game);
    const [token] = created(game);
    game.power("p1", "ogn-214-298");
    game.playerOne.chooseTargets([]);
    cast(game, "ogn-104-298", [[token]]);
    expect(game.state.cards[token].zone).toBe("removed");
    expect(game.ids("p1", soldier, "board")).toHaveLength(1);
    expect(game.state.players.p1.power.order).toBe(0);
  });
});
