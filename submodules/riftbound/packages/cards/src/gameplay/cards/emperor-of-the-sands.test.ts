import { describe, expect, it } from "vitest";

import {
  RiftboundTestEngine,
  keyword,
  projectGame,
  suggestedActions,
} from "../../../../engine/src/index.ts";

import {
  emperor,
  soldier,
  mech,
  fields,
  runes,
  resources,
  settle,
  cast,
  summon,
} from "../testing/azir.ts";

describe("Emperor of the Sands", () => {
  it("owning Equipment and activating Equip do not satisfy its play restriction", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: emperor,
          board: [...resources(), { cardId: "sfd-095-221" }, { cardId: "ogn-219-298" }],
        },
      },
      fields,
    );
    const action = { type: "activate" as const, card: game.id("p1", emperor), ability: 0 };
    game.energy("p1", 1);
    expect(game.attempt("p1", action)).toMatchObject({ ok: false, state: game.state });
    game.power("p1", runes.body);
    game.playerOne.activate(game.id("p1", "sfd-095-221"), 0, {
      targets: [[game.id("p1", "ogn-219-298")]],
    });
    settle(game);
    expect(game.attempt("p1", action)).toMatchObject({ ok: false, state: game.state });
    expect(suggestedActions(game.state, "p1")).not.toContainEqual(expect.objectContaining(action));
    expect(game.state.players.p1.playedTags).toBeUndefined();
  });
  it.each([emperor, "sfd-247-221"])(
    "%s produces a Sand Soldier with a discounted Weaponmaster trigger after Equipment is played",
    (legend) => {
      const game = new RiftboundTestEngine(
        { p1: { legend, hand: ["sfd-095-221"], board: resources() } },
        fields,
      );
      cast(game, "sfd-095-221");
      const gear = game.id("p1", "sfd-095-221", "board");
      expect(game.state.players.p1.playedTags).toContain("Equipment");
      expect(projectGame(game.state, "p2").players.p1.playedTags).toContain("Equipment");
      game.energy("p1", 1);
      const action = { type: "activate" as const, card: game.id("p1", legend), ability: 0 };
      expect(suggestedActions(game.state, "p1")).toContainEqual(expect.objectContaining(action));
      game.act("p1", action);
      expect(game.ids("p1", soldier)).toEqual([]);
      expect(game.state.cards[action.card].ready).toBe(false);
      settle(game);
      const token = game.id("p1", soldier);
      expect(game.state.cards[token]).toMatchObject({
        ready: false,
        location: "p1:base",
        owner: "p1",
        controller: "p1",
      });
      expect(keyword(game.state, game.state.cards[token], "weaponmaster")).toBe(1);
      expect(game.state.prompt).toMatchObject({
        type: "targets",
        trigger: { source: { id: token } },
        candidates: [[gear]],
      });
      game.playerOne.chooseTargets([[gear]]);
      settle(game);
      expect(game.state.prompt).toMatchObject({
        type: "equipPayment",
        options: [{ cost: { energy: 0, power: 0 } }],
      });
      game.act("p1", { type: "payEquip", pay: true, ability: 0 });
      settle(game);
      expect(game.state.cards[gear].attachedTo?.id).toBe(token);
      game.playerOne.expectFailure(action);
    },
  );
  it("playing ordinary gear does not unlock the Equipment condition", () => {
    const game = new RiftboundTestEngine(
      { p1: { legend: emperor, hand: ["ogn-098-298"], board: resources() } },
      fields,
    );
    cast(game, "ogn-098-298");
    game.energy("p1", 1);
    expect(
      game.attempt("p1", { type: "activate", card: game.id("p1", emperor), ability: 0 }),
    ).toMatchObject({ ok: false, state: game.state });
  });
  it("play history survives loss of the Equipment and resets on the next turn", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: emperor,
          hand: ["sfd-095-221"],
          board: [...resources(), { cardId: "ogn-113-298" }],
        },
      },
      fields,
    );
    cast(game, "sfd-095-221");
    const gear = game.id("p1", "sfd-095-221", "board");
    game.playerOne.activate(game.id("p1", "ogn-113-298"), 0, { costs: [[gear]] });
    settle(game);
    expect(game.state.cards[gear].zone).toBe("trash");
    summon(game);
    expect(game.ids("p1", soldier, "board")).toHaveLength(1);
    expect(game.state.prompt).toBeUndefined();
    game.playerOne.endTurn();
    settle(game);
    expect(game.state.players.p1.playedTags).toEqual([]);
    game.playerTwo.endTurn();
    settle(game);
    game.energy("p1", 1);
    expect(game.state.cards[game.id("p1", emperor)].ready).toBe(true);
    game.playerOne.expectFailure({ type: "activate", card: game.id("p1", emperor), ability: 0 });
  });
  it("hiding Equipment does not count as playing it, but playing it from Hidden does", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: emperor,
          hand: ["sfd-139-221"],
          board: [...resources(), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const gear = game.id("p1", "sfd-139-221"),
      unit = game.id("p1", "ogn-219-298");
    game.power("p1", runes.chaos);
    game.playerOne.hide(gear, "battlefield:0");
    game.energy("p1", 1);
    const action = { type: "activate" as const, card: game.id("p1", emperor), ability: 0 };
    expect(game.attempt("p1", action)).toMatchObject({ ok: false, state: game.state });
    game.playerOne.endTurn();
    settle(game);
    game.playerTwo.endTurn();
    settle(game);
    game.playerOne.play(gear);
    game.playerOne.chooseTargets([[unit]]);
    settle(game);
    expect(game.state.cards[gear].attachedTo?.id).toBe(unit);
    expect(game.state.players.p1.playedTags).toContain("Equipment");
    summon(game);
    expect(game.ids("p1", soldier, "board")).toHaveLength(1);
    game.playerOne.chooseTargets([], { payCost: false });
  });
  it("another player's Equipment play does not unlock the legend", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { legend: emperor, board: resources() },
        p2: { hand: ["sfd-022-221"], board: resources() },
      },
      fields,
    );
    game.playerOne.endTurn();
    settle(game);
    cast(game, "sfd-022-221", [], "p2");
    expect(game.state.players.p2.playedTags).toContain("Equipment");
    expect(game.state.players.p1.playedTags).toEqual([]);
  });
  it("grants Weaponmaster only to friendly Sand Soldiers, not other tokens or Shurima units", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: emperor,
          board: [
            { cardId: soldier },
            { cardId: mech },
            { cardId: "ogn-271-298" },
            { cardId: "sfd-157-221" },
          ],
        },
        p2: { board: [{ cardId: soldier }] },
      },
      fields,
    );
    for (const [player, id, expected] of [
      ["p1", soldier, 1],
      ["p1", mech, 0],
      ["p1", "ogn-271-298", 0],
      ["p1", "sfd-157-221", 0],
      ["p2", soldier, 0],
    ] as const)
      expect(keyword(game.state, game.state.cards[game.id(player, id)], "weaponmaster")).toBe(
        expected,
      );
  });
  it("Guards receives the legend's Weaponmaster independently of its paid ready trigger", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: emperor,
          hand: ["sfd-154-221"],
          board: [...resources(), { cardId: "sfd-095-221" }],
        },
      },
      fields,
    );
    cast(game, "sfd-154-221");
    game.playerOne.chooseLocation("p1:base");
    settle(game);
    const token = game.id("p1", soldier),
      gear = game.id("p1", "sfd-095-221");
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      trigger: { source: { id: token } },
    });
    game.playerOne.chooseTargets([[gear]]);
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      trigger: { source: { cardId: "sfd-154-221" } },
    });
    game.playerOne.chooseTargets([], { payCost: false });
    settle(game);
    game.act("p1", { type: "payEquip", pay: true, ability: 0 });
    settle(game);
    expect(game.state.cards[gear].attachedTo?.id).toBe(token);
    expect(game.state.cards[token].ready).toBe(false);
  });
});
