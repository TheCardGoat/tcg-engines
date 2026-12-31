import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, suggestedActions } from "../../../../engine/src/index.ts";

import {
  arise,
  soldier,
  fields,
  resources,
  settle,
  cast,
  place,
  basic,
  created,
} from "../testing/sand-soldiers.ts";

describe("Arise", () => {
  it.each([0, 1, 2])(
    "Arise permits choosing %s of its three new tokens, excluding older units",
    (count) => {
      const game = basic(arise, 3);
      const old = game.id("p1", soldier);
      cast(game, arise);
      place(game);
      place(game, "battlefield:0");
      place(game);
      const tokens = created(game);
      expect(tokens).toHaveLength(3);
      expect(game.state.prompt).toMatchObject({ type: "targets", candidates: [tokens] });
      for (const targets of [[old], tokens])
        expect(game.attempt("p1", { type: "chooseTargets", targets: [targets] })).toMatchObject({
          ok: false,
          state: game.state,
        });
      const chosen = tokens.slice(0, count);
      expect(suggestedActions(game.state, "p1")).toContainEqual(
        expect.objectContaining({ type: "chooseTargets", targets: [chosen] }),
      );
      game.playerOne.chooseTargets([chosen]);
      for (const token of tokens) expect(game.state.cards[token].ready).toBe(false);
      settle(game);
      for (const token of tokens)
        expect(game.state.cards[token].ready).toBe(chosen.includes(token));
      expect(game.state.cards[old].ready).toBe(false);
    },
  );
  it("Arise with no Equipment cannot choose an existing Sand Soldier", () => {
    const game = basic(arise);
    cast(game, arise);
    expect(created(game)).toEqual([]);
    expect(game.state.prompt).toMatchObject({ type: "targets", candidates: [[]] });
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[game.id("p1", soldier)]] });
    game.playerOne.chooseTargets([[]]);
    settle(game);
    expect(game.state.cards[game.id("p1", soldier)].ready).toBe(false);
  });
  it("Arise counts only friendly Equipment, including attached Equipment", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [arise],
          board: [
            ...resources(),
            { cardId: "sfd-095-221" },
            { cardId: "sfd-t03" },
            { cardId: soldier },
          ],
        },
        p2: { board: [{ cardId: "sfd-161-221" }] },
      },
      fields,
    );
    game.power("p1", "ogn-126-298");
    game.playerOne.activate(game.id("p1", "sfd-095-221"), 0, {
      targets: [[game.id("p1", soldier)]],
    });
    settle(game);
    cast(game, arise);
    place(game);
    expect(created(game)).toHaveLength(1);
    game.playerOne.chooseTargets([created(game)]);
    settle(game);
    expect(game.state.cards[created(game)[0]].ready).toBe(true);
  });
  it("Arise rechecks Equipment count after a Quick-Draw Equipment is played in response", () => {
    const game = basic(arise, 2);
    game.energy("p1", 6);
    game.power("p1", "ogn-214-298");
    game.playerOne.play(game.id("p1", arise));
    cast(game, "sfd-022-221");
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([[game.id("p1", soldier)]]);
    settle(game);
    place(game);
    place(game);
    place(game);
    expect(created(game)).toHaveLength(3);
    expect(game.state.prompt?.type).toBe("targets");
  });
  it("Arise's surviving target still readies if its other token leaves in response", () => {
    const game = basic(arise, 2);
    cast(game, arise);
    place(game);
    place(game);
    const [first, second] = created(game);
    game.playerOne.chooseTargets([[first, second]]);
    cast(game, "ogn-104-298", [[first]]);
    expect(game.state.cards[first].zone).toBe("removed");
    expect(game.state.cards[second].ready).toBe(true);
  });
});
