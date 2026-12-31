import { describe, expect, it } from "vitest";
import {
  RiftboundTestEngine,
  applyAction,
  testRunes,
  runeBoard,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
const mistress = "sfd-203-221",
  gold = "sfd-t03";
const runes = testRunes;
function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: { legend: mistress, ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function recycleRune(game: RiftboundTestEngine, accept = true) {
  const rune = game.ids("p1", runes.body, "board")[0];
  game.playerOne.rune(rune, "power");
  expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
  game.playerOne.chooseTargets([], { payCost: accept });
  game.settle({ triggerOrder: "listed" });
  return rune;
}
function flurry(game: RiftboundTestEngine) {
  game.playerOne.energy(1);
  game.playerOne.play(game.id("p1", "ogn-133-298", "hand"));
  game.pass();
  game.pass();
}

describe("Battle Mistress", () => {
  it("offers the optional exhaust when a rune is recycled for Power", () => {
    const game = setup({});
    const legend = game.id("p1", mistress);
    const rune = game.ids("p1", runes.body, "board")[0];
    game.playerOne.rune(rune, "power");
    expect(game.card(rune).zone).toBe("runeDeck");
    expect(game.playerOne.state.power.body).toBe(1);
    expect(game.card(legend).ready).toBe(true);
    expect(game.ids("p1", gold, "board")).toEqual([]);
    game.playerOne.chooseTargets([]);
    expect(game.card(legend).ready).toBe(false);
    expect(game.state.chain).toHaveLength(1);
    expect(game.ids("p1", gold, "board")).toEqual([]);
    game.settle({ triggerOrder: "listed" });
    expect(game.ids("p1", gold, "board")).toHaveLength(1);
    expect(game.card(game.id("p1", gold))).toMatchObject({
      ready: false,
      location: "p1:base",
      controller: "p1",
      owner: "p1",
    });
  });
  it("may decline without exhausting and accept a later rune recycle", () => {
    const game = setup({});
    recycleRune(game, false);
    expect(game.card(game.id("p1", mistress)).ready).toBe(true);
    expect(game.ids("p1", gold, "board")).toEqual([]);
    recycleRune(game);
    expect(game.ids("p1", gold, "board")).toHaveLength(1);
  });
  it("does not trigger for producing Energy without recycling a rune", () => {
    const game = setup({});
    game.playerOne.rune(game.ids("p1", runes.body, "board")[0], "energy");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });
  it("cannot pay the exhaust cost again before the legend readies", () => {
    const game = setup({});
    recycleRune(game);
    game.playerOne.rune(game.ids("p1", runes.body, "board")[0], "power");
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [], payCost: true });
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    expect(game.ids("p1", gold, "board")).toHaveLength(1);
  });
  it("an opponent's rune recycle does not offer the controller a Gold", () => {
    const game = setup({});
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.rune(game.ids("p2", runes.body, "board")[0], "power");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    expect(game.ids("p1", gold, "board")).toEqual([]);
  });
  it("one simultaneous enemy death batch creates one ready ability", () => {
    const game = setup(
      { hand: ["ogn-133-298"] },
      {
        board: [
          { cardId: "ogn-271-298", location: "battlefield:0" },
          { cardId: "ogn-271-298", location: "battlefield:0" },
        ],
      },
    );
    recycleRune(game);
    const legend = game.id("p1", mistress);
    flurry(game);
    expect(game.card(legend).ready).toBe(false);
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.chain[0].source.id).toBe(legend);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(legend).ready).toBe(true);
    expect(
      game.state.events.filter((event) => event.type === "readied" && event.card === legend),
    ).toHaveLength(1);
  });
  it("a later rune recycle can produce another Gold after an enemy death readies the legend", () => {
    const game = setup(
      { hand: ["ogn-133-298"] },
      { board: [{ cardId: "ogn-271-298", location: "battlefield:0" }] },
    );
    recycleRune(game);
    flurry(game);
    game.settle({ triggerOrder: "listed" });
    recycleRune(game);
    expect(game.ids("p1", gold, "board")).toHaveLength(2);
    expect(game.card(game.id("p1", mistress)).ready).toBe(false);
  });
  it("friendly unit deaths do not ready the legend", () => {
    const game = setup({
      hand: ["ogn-133-298"],
      board: [{ cardId: "ogn-271-298", location: "battlefield:0" }],
    });
    recycleRune(game);
    flurry(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", mistress)).ready).toBe(false);
    expect(game.state.chain).toHaveLength(0);
  });
  it("enemy means controller rather than owner", () => {
    const game = setup(
      { hand: ["ogn-133-298"] },
      { board: [{ cardId: "ogn-271-298", owner: "p1", location: "battlefield:0" }] },
    );
    recycleRune(game);
    flurry(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", mistress)).ready).toBe(true);
  });
  it("an enemy Gold's sacrifice does not count as an enemy unit death", () => {
    const game = setup({}, { board: [{ cardId: gold }] });
    recycleRune(game);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    const enemyGold = game.id("p2", gold);
    game.playerTwo.activate(enemyGold, 0, { costs: [[enemyGold]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(enemyGold).zone).toBe("removed");
    expect(game.card(game.id("p1", mistress)).ready).toBe(false);
  });
  it("a recycle caused by a battlefield effect also triggers the legend", () => {
    const game = new RiftboundTestEngine(
      { p1: { legend: mistress, board: [{ cardId: "ogn-219-298" }, { cardId: runes.body }] } },
      ["ogn-287-298", "ogn-297-298"],
    );
    game.playerOne.move([game.id("p1", "ogn-219-298", "board")], "battlefield:0");
    game.pass();
    game.pass();
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "recycle" });
    game.playerOne.chooseCards([game.id("p1", runes.body, "board")]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.chooseTargets([]);
    game.settle({ triggerOrder: "listed" });
    expect(game.ids("p1", gold, "board")).toHaveLength(1);
    expect(game.playerOne.state.power).toEqual({});
  });
  it("recycling Main Deck cards does not produce Gold", () => {
    const game = setup({ hand: ["ogn-183-298"], deck: ["ogn-219-298", "ogn-044-298"] });
    game.playerOne.energy(1);
    game.playerOne.play(game.id("p1", "ogn-183-298", "hand"));
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseCards([game.playerOne.state.deck[0]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(game.id("p1", mistress)).ready).toBe(true);
    expect(game.ids("p1", gold, "board")).toEqual([]);
  });
  it("a replaced enemy death does not ready the legend", () => {
    const game = setup(
      { hand: ["ogn-133-298"] },
      { board: [{ cardId: "ogn-271-298", location: "battlefield:0" }, { cardId: "ogn-077-298" }] },
    );
    recycleRune(game);
    flurry(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p2", "ogn-271-298"))).toMatchObject({
      zone: "board",
      location: "p2:base",
    });
    expect(game.card(game.id("p1", mistress)).ready).toBe(false);
    expect(game.state.chain).toHaveLength(0);
  });
  it("preserves the exhaust payment and token play across JSON continuation", () => {
    const game = setup({});
    game.playerOne.rune(game.ids("p1", runes.body, "board")[0], "power");
    const action = { type: "chooseTargets" as const, targets: [], payCost: true };
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action)).toEqual(
      applyAction(game.state, "p1", action),
    );
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.ids("p1", gold, "board")).toHaveLength(1);
    expect(game.card(game.id("p1", mistress)).ready).toBe(false);
  });
});
