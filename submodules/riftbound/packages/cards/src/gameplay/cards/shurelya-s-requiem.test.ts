import { describe, expect, it } from "vitest";

import {
  requiem,
  unit,
  mech,
  runes,
  setup,
  settle,
  cast,
  equip,
  detach,
  count,
} from "../testing/ornn-equipment.ts";

describe("Requiem", () => {
  it("Requiem readies friendly units everywhere when played, without readying runes or enemies", () => {
    const game = setup(
      {
        hand: [requiem],
        board: [
          { cardId: unit, ready: false },
          { cardId: mech, location: "battlefield:0", ready: false },
        ],
      },
      { board: [{ cardId: unit, ready: false }] },
    );
    cast(game, requiem);
    expect(game.state.cards[game.id("p1", unit, "board")].ready).toBe(true);
    expect(game.state.cards[game.id("p1", mech)].ready).toBe(true);
    expect(game.state.cards[game.id("p2", unit, "board")].ready).toBe(false);
    expect(game.ids("p1", runes.fury, "board").some((id) => !game.state.cards[id].ready)).toBe(
      true,
    );
    expect(count(game, game.id("p1", unit, "board"))).toBe(0);
  });
  it("Requiem respects a battlefield Warden's restriction on readying anywhere", () => {
    const game = setup(
      {
        hand: [requiem],
        board: [
          { cardId: unit, ready: false },
          { cardId: mech, location: "battlefield:0", ready: false },
        ],
      },
      { board: [{ cardId: "ogn-070-298", location: "battlefield:1" }] },
    );
    cast(game, requiem);
    expect(game.state.cards[game.id("p1", unit, "board")].ready).toBe(false);
    expect(game.state.cards[game.id("p1", mech)].ready).toBe(false);
  });
  it("Requiem grants Ganking to its holder and friendly units here, and updates after movement and detach", () => {
    const game = setup(
      {
        hand: ["sfd-011-221"],
        board: [
          { cardId: requiem },
          { cardId: unit, location: "battlefield:0" },
          { cardId: mech, location: "battlefield:0" },
          { cardId: "ogn-044-298" },
        ],
      },
      { board: [{ cardId: unit }] },
    );
    const holder = game.id("p1", unit, "board"),
      ally = game.id("p1", mech),
      gear = game.id("p1", requiem);
    equip(game, gear, holder);
    expect([holder, ally].map((id) => count(game, id))).toEqual([1, 1]);
    expect(count(game, game.id("p1", "ogn-044-298"))).toBe(0);
    expect(count(game, game.id("p2", unit, "board"))).toBe(0);
    game.playerOne.move([ally], "battlefield:1");
    game.pass();
    game.pass();
    settle(game);
    expect(count(game, ally)).toBe(0);
    expect(count(game, holder)).toBe(1);
    detach(game, gear, holder);
    expect(count(game, holder)).toBe(0);
  });
});
