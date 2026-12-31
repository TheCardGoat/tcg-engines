import { describe, expect, it } from "vitest";
import {
  RiftboundTestEngine,
  applyAction,
  keyword,
  might,
  testRunes,
  runeBoard,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, Location } from "../../../../engine/src/index.ts";
const palace = "unl-088-219",
  bird = "unl-t02",
  unit = "ogn-219-298",
  flash = "ogs-011-024";
const runes = testRunes;
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(8);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
function fieldUnits(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    cardId: unit,
    location: (i % 2 ? "battlefield:1" : "battlefield:0") as Location,
  }));
}
function ready(hand = 4, count = 4, extras: PlayerFixture = {}) {
  return setup({
    hand: Array(hand).fill(unit),
    ...extras,
    board: [{ cardId: palace }, ...fieldUnits(count), ...(extras.board ?? [])],
  });
}

function beginning(game: RiftboundTestEngine) {
  game.playerOne.endTurn();
  game.settle({ triggerOrder: "listed" });
  game.playerTwo.endTurn();
}
function activate(game: RiftboundTestEngine, card = game.id("p1", unit, "hand")) {
  game.playerOne.activate(game.id("p1", palace, "board"), 0, { costs: [[card]] });
  game.settle({ triggerOrder: "listed" });
}
function place(game: RiftboundTestEngine, location: Location = "p1:base") {
  expect(game.state.prompt).toMatchObject({ type: "token", player: "p1", cardId: bird });
  game.playerOne.chooseLocation(location);
  game.settle({ triggerOrder: "listed" });
}
describe("Gutter Palace", () => {
  it("wins at the start of its controller's Beginning Phase before scoring or drawing", () => {
    const game = ready();
    beginning(game);
    expect(game.state.startPhase).toBe("beginning");
    expect(game.state.winner).toBeUndefined();
    expect(game.state.chain).toHaveLength(1);
    game.settle({ triggerOrder: "listed" });
    expect(game.state).toMatchObject({ winner: "p1", phase: "finished" });
    expect(game.playerOne.state.hand).toHaveLength(4);
    expect(game.playerOne.state.points).toBe(0);
  });
  it.each([3, 5])("does not trigger with %i cards in hand", (count) => {
    const game = ready(count);
    beginning(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.winner).toBeUndefined();
    expect(game.state.phase).toBe("main");
  });
  it.each([3, 5])("does not trigger with %i units at battlefields", (count) => {
    const game = ready(4, count);
    beginning(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.winner).toBeUndefined();
  });
  it("does not count units in base toward the four battlefield units", () => {
    const game = ready(4, 3, { board: [{ cardId: unit }] });
    beginning(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.winner).toBeUndefined();
  });
  it("ignores additional units in base when exactly four are at battlefields", () => {
    const game = ready(4, 4, { board: [{ cardId: unit }] });
    beginning(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.winner).toBe("p1");
  });
  it("does not count the opponent's units toward the requirement", () => {
    const game = setup(
      {
        hand: Array(4).fill(unit),
        board: [
          { cardId: palace },
          ...fieldUnits(3).map((c) => ({ ...c, location: "battlefield:0" as const })),
        ],
      },
      { board: [{ cardId: unit, location: "battlefield:1" }] },
    );
    beginning(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.winner).toBeUndefined();
  });
  it("counts controlled tokens", () => {
    const game = ready(4, 3, { board: [{ cardId: bird, location: "battlefield:1" }] });
    beginning(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.winner).toBe("p1");
  });
  it("does not trigger during the opponent's Beginning Phase", () => {
    const game = ready();
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.state.winner).toBeUndefined();
    expect(game.state.turnPlayer).toBe("p2");
    expect(game.state.chain).toHaveLength(0);
  });
  it("does not retroactively trigger after the ordinary turn draw changes the hand from three to four", () => {
    const game = ready(3);
    beginning(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(4);
    expect(game.state.winner).toBeUndefined();
  });
  it("still wins when a Reaction changes both hand size and battlefield count after triggering", () => {
    const game = ready(4, 4, { hand: [flash, unit, unit, unit] });
    beginning(game);
    game.playerOne.energy(2);
    const target = game.id("p1", unit, "board");
    game.playerOne.play(game.id("p1", flash, "hand"), { targets: [[target]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(target).location).toBe("p1:base");
    expect(game.playerOne.state.hand).toHaveLength(3);
    expect(game.state.winner).toBe("p1");
  });
  it("checks before simultaneous Temporary deaths and retains the win after they resolve", () => {
    const sprite = "unl-t07",
      game = ready(4, 3, { board: [{ cardId: sprite, location: "battlefield:1" }] }),
      token = game.id("p1", sprite, "board");
    beginning(game);
    expect(game.state.prompt?.type).toBe("orderTriggers");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(token).zone).toBe("removed");
    expect(game.state.winner).toBe("p1");
  });
  it("uses the gear's controller rather than its owner", () => {
    const game = setup(
      {},
      { hand: Array(4).fill(unit), board: [{ cardId: palace, owner: "p1" }, ...fieldUnits(4)] },
    );
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    expect(game.state.winner).toBe("p2");
  });
  it("pays discard and exhaustion before creating an exhausted 1-Might Bird with Deflect", () => {
    const game = setup({ hand: [unit], board: [{ cardId: palace }] }),
      cost = game.id("p1", unit, "hand"),
      gear = game.id("p1", palace, "board");
    activate(game);
    expect(game.card(cost).zone).toBe("trash");
    expect(game.card(gear).ready).toBe(false);
    place(game);
    const token = game.card(game.id("p1", bird, "board"));
    expect(token).toMatchObject({ ready: false, location: "p1:base" });
    expect(might(game.state, token)).toBe(1);
    expect(keyword(game.state, token, "deflect")).toBe(1);
  });
  it("can play the Bird at a controlled battlefield", () => {
    const game = setup({
      hand: [unit],
      board: [{ cardId: palace }, { cardId: unit, location: "battlefield:0" }],
    });
    activate(game);
    place(game, "battlefield:0");
    expect(game.card(game.id("p1", bird, "board")).location).toBe("battlefield:0");
  });
  it("rejects missing discard, an exhausted Palace, and an uncontrolled token destination", () => {
    const game = setup({ hand: [unit, unit], board: [{ cardId: palace }] });
    const gear = game.id("p1", palace, "board");
    game.playerOne.expectFailure({ type: "activate", card: gear, ability: 0, costs: [] });
    activate(game);
    game.playerOne.expectFailure({ type: "chooseLocation", location: "battlefield:0" });
    place(game);
    game.playerOne.expectFailure({
      type: "activate",
      card: gear,
      ability: 0,
      costs: [[game.id("p1", unit, "hand")]],
    });
  });
  it("has normal timing and cannot activate in a showdown", () => {
    const game = setup({ hand: [unit], board: [{ cardId: palace }, { cardId: unit }] });
    game.playerOne.move([game.id("p1", unit, "board")], "battlefield:0");
    game.playerOne.expectFailure({
      type: "activate",
      card: game.id("p1", palace, "board"),
      ability: 0,
      costs: [[game.id("p1", unit, "hand")]],
    });
  });
  it("can activate again after being readied on its next turn", () => {
    const game = setup({ hand: [unit, unit], board: [{ cardId: palace }] });
    activate(game);
    place(game);
    beginning(game);
    game.settle({ triggerOrder: "listed" });
    activate(game);
    place(game);
    expect(game.ids("p1", bird, "board")).toHaveLength(2);
  });
  it("supports suggested activation and serialized victory resolution", () => {
    const game = setup({ hand: [unit], board: [{ cardId: palace }] });
    const action = game.playerOne.findSuggestedAction(
      (a) => a.type === "activate" && a.card === game.id("p1", palace, "board"),
    );
    expect(action).toBeDefined();
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action!).ok).toBe(true);
    const winning = ready();
    beginning(winning);
    winning.pass();
    const result = applyAction(JSON.parse(JSON.stringify(winning.state)), winning.state.priority, {
      type: "pass",
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.state.winner).toBe("p1");
  });
});
