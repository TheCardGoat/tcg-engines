import { describe, expect, it } from "vitest";

import {
  RiftboundTestEngine,
  might,
  suggestedActions,
  tags,
} from "../../../../engine/src/index.ts";

import { fields, mech, runes, resources, settle, expectTokens } from "../testing/rule-tokens.ts";

describe("Assembly Rig", () => {
  it("Assembly Rig recycles a unit as a cost before its Mech is played on resolution", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [...resources(), { cardId: "sfd-019-221" }],
          trash: ["ogn-219-298", "ogn-040-298"],
        },
      },
      fields,
    );
    const rig = game.id("p1", "sfd-019-221"),
      unit = game.id("p1", "ogn-219-298", "trash"),
      gear = game.id("p1", "ogn-040-298", "trash");
    const action = { type: "activate" as const, card: rig, ability: 0, costs: [[unit]] };
    game.energy("p1", 1);
    game.power("p1", runes.fury);
    expect(game.attempt("p1", { ...action, costs: [[gear]] })).toMatchObject({
      ok: false,
      state: game.state,
    });
    expect(suggestedActions(game.state, "p1")).toContainEqual(expect.objectContaining(action));
    game.act("p1", action);
    expect(game.state.cards[rig].ready).toBe(false);
    expect(game.state.cards[unit].zone).toBe("deck");
    expect(game.state.players.p1.deck.at(-1)).toBe(unit);
    expect(game.ids("p1", mech)).toHaveLength(0);
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.power.fury).toBe(0);
    settle(game);
    const [token] = expectTokens(game, mech, 1);
    expect(might(game.state, game.state.cards[token])).toBe(3);
    expect(tags(game.state, game.state.cards[token])).toEqual(["Mech"]);
    game.playerOne.expectFailure(action);
  });
  it("Assembly Rig leaves the trash and readiness unchanged when resource payment fails", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [{ cardId: "sfd-019-221" }], trash: ["ogn-219-298"] } },
      fields,
    );
    expect(
      game.attempt("p1", {
        type: "activate",
        card: game.id("p1", "sfd-019-221"),
        ability: 0,
        costs: [[game.id("p1", "ogn-219-298", "trash")]],
      }),
    ).toMatchObject({ ok: false, state: game.state });
  });
});
