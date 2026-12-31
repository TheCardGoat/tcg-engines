import { describe, expect, it } from "vitest";
import {
  RiftboundTestEngine,
  applyAction,
  projectGame,
  testRunes,
  runeBoard,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, Location } from "../../../../engine/src/index.ts";
const call = "unl-101-219",
  unit = "ogn-219-298",
  anchor = "ogn-044-298",
  big = "ogn-088-298",
  retreat = "ogn-104-298",
  portal = "sfd-078-221";
const runes = testRunes;
function setup(
  p1: PlayerFixture = {},
  p2: PlayerFixture = { board: [{ cardId: big }, { cardId: unit }] },
) {
  const resources = () => runeBoard(10);
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [call],
        ...p1,
        board: [
          ...resources(),
          { cardId: anchor, location: "battlefield:0" },
          ...(p1.board ?? [{ cardId: unit }]),
        ],
      },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function start(
  game: RiftboundTestEngine,
  destinations: Location[] = ["battlefield:0"],
  repeat = false,
) {
  game.playerOne.energy(repeat ? 6 : 3);
  const self = game.id("p1", unit, "board");
  game.playerOne.play(game.id("p1", call, "hand"), {
    targets: repeat ? [[self], ["p2"], [self], ["p2"]] : [[self], ["p2"]],
    destinations,
    repeat: repeat ? [0] : [],
  });
}
function choose(game: RiftboundTestEngine, card = game.id("p2", big, "board")) {
  expect(game.state.prompt).toMatchObject({ type: "selectCards", player: "p2", min: 1, max: 1 });
  game.playerTwo.chooseCards([card]);
  game.settle({ triggerOrder: "listed" });
}
function grantRepeat(game: RiftboundTestEngine) {
  game.playerOne.power(runes.mind);
  game.playerOne.activate(game.id("p1", portal, "board"), 0);
  game.settle({ triggerOrder: "listed" });
}
describe("Call to Battle", () => {
  it("moves the friendly unit before letting the opponent choose its unit, then stages combat", () => {
    const game = setup(),
      self = game.id("p1", unit, "board"),
      enemy = game.id("p2", big, "board");
    start(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(self).location).toBe("p1:base");
    game.settle({ triggerOrder: "listed" });
    expect(game.card(self).location).toBe("battlefield:0");
    expect(game.card(enemy).location).toBe("p2:base");
    expect(game.state.showdown).toBeUndefined();
    choose(game);
    expect(game.state.showdown).toMatchObject({
      location: "battlefield:0",
      attacker: "p2",
      defender: "p1",
      combat: true,
    });
    const moved = game.state.events.filter((e) => e.type === "moved");
    expect(moved.map((e) => ({ card: e.card, actor: e.actor }))).toEqual([
      { card: self, actor: "p1" },
      { card: enemy, actor: "p2" },
    ]);
  });
  it("the opponent may choose either eligible unit", () => {
    const game = setup(),
      enemy = game.id("p2", unit, "board");
    start(game);
    game.settle({ triggerOrder: "listed" });
    choose(game, enemy);
    expect(game.card(enemy).location).toBe("battlefield:0");
    expect(game.card(game.id("p2", big, "board")).location).toBe("p2:base");
  });
  it("moves exhausted units without readying or requiring Standard Move payment", () => {
    const game = setup(
        { board: [{ cardId: unit, ready: false }] },
        { board: [{ cardId: big, ready: false }] },
      ),
      self = game.id("p1", unit, "board"),
      enemy = game.id("p2", big, "board");
    start(game);
    game.settle({ triggerOrder: "listed" });
    choose(game);
    expect(game.card(self).ready).toBe(false);
    expect(game.card(enemy).ready).toBe(false);
  });
  it("rejects choosing yourself instead of an opponent", () => {
    const game = setup();
    game.playerOne.energy(3);
    expect(
      game.attempt("p1", {
        type: "play",
        card: game.id("p1", call, "hand"),
        targets: [[game.id("p1", unit, "board")], ["p1"]],
        destinations: ["battlefield:0"],
      }),
    ).toMatchObject({ ok: false, state: game.state });
  });
  it.each(["p1:base", "battlefield:1"] as const)(
    "rejects %s as an uncontrolled destination",
    (destination) => {
      const game = setup();
      game.playerOne.energy(3);
      game.playerOne.expectFailure({
        type: "play",
        card: game.id("p1", call, "hand"),
        targets: [[game.id("p1", unit, "board")], ["p2"]],
        destinations: [destination],
      });
    },
  );
  it("rejects moving a unit to its current location", () => {
    const game = setup({ board: [{ cardId: unit, location: "battlefield:0" }] });
    game.playerOne.energy(3);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", call, "hand"),
      targets: [[game.id("p1", unit, "board")], ["p2"]],
      destinations: ["battlefield:0"],
    });
  });
  it("rejects an enemy-controlled battlefield", () => {
    const game = setup({}, { board: [{ cardId: big, location: "battlefield:1" }] });
    game.playerOne.energy(3);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", call, "hand"),
      targets: [[game.id("p1", unit, "board")], ["p2"]],
      destinations: ["battlefield:1"],
    });
  });
  it("does as much as possible when the opponent has no units", () => {
    const game = setup({}, {});
    start(game);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p1", unit, "board")).location).toBe("battlefield:0");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.showdown).toBeUndefined();
  });
  it("requires the opponent's selection and blocks other actions during resolution", () => {
    const game = setup();
    start(game);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.expectFailure({ type: "chooseCards", cards: [game.id("p2", big, "board")] });
    game.playerTwo.expectFailure({ type: "chooseCards", cards: [] });
    game.playerTwo.expectFailure({ type: "chooseCards", cards: [game.id("p1", unit, "board")] });
    game.playerTwo.expectFailure({ type: "pass" });
    choose(game);
  });
  it("does not charge Deflect for the opponent's resolution choice", () => {
    const protectedUnit = "sfd-054-221",
      game = setup({}, { board: [{ cardId: protectedUnit }] });
    start(game);
    game.settle({ triggerOrder: "listed" });
    choose(game, game.id("p2", protectedUnit, "board"));
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerTwo.state.energy).toBe(0);
  });
  it("continues with the saved destination when the friendly target leaves in response", () => {
    const game = setup({ hand: [call, retreat] }),
      self = game.id("p1", unit, "board");
    start(game);
    game.playerOne.energy(1);
    game.playerOne.play(game.id("p1", retreat, "hand"), { targets: [[self]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(self).zone).toBe("hand");
    choose(game);
    expect(game.card(game.id("p2", big, "board")).location).toBe("battlefield:0");
  });
  it("keeps the destination when the friendly unit moves elsewhere in response", () => {
    const game = setup({
      hand: [call, "ogs-011-024"],
      board: [{ cardId: unit, location: "battlefield:1" }],
    });
    start(game);
    game.playerOne.energy(2);
    game.playerOne.play(game.id("p1", "ogs-011-024", "hand"), {
      targets: [[game.id("p1", unit, "board")]],
    });
    game.settle({ triggerOrder: "listed" });
    choose(game);
    expect(game.card(game.id("p1", unit, "board")).location).toBe("battlefield:0");
  });
  it("uses the chosen opponent's control rather than unit ownership", () => {
    const game = setup({}, { board: [{ cardId: big, owner: "p1" }] }),
      enemy = game.id("p2", big, "board");
    start(game);
    game.settle({ triggerOrder: "listed" });
    choose(game);
    expect(game.card(enemy)).toMatchObject({
      owner: "p1",
      controller: "p2",
      location: "battlefield:0",
    });
  });
  it("offsets the second Repeat execution's destination and selection independently", () => {
    const game = setup(
      {
        board: [
          { cardId: unit },
          { cardId: anchor, location: "battlefield:1" },
          { cardId: portal },
        ],
      },
      { board: [{ cardId: big }] },
    );
    grantRepeat(game);
    start(game, ["battlefield:0", "battlefield:1"], true);
    game.settle({ triggerOrder: "listed" });
    choose(game);
    expect(game.card(game.id("p1", unit, "board")).location).toBe("battlefield:1");
    expect(game.card(game.id("p2", big, "board")).location).toBe("battlefield:0");
    choose(game);
    expect(game.card(game.id("p2", big, "board")).location).toBe("battlefield:1");
  });
  it("does not offer a repeated opponent move when its only unit is already at the destination", () => {
    const game = setup(
      { board: [{ cardId: unit }, { cardId: portal }] },
      { board: [{ cardId: big }] },
    );
    grantRepeat(game);
    start(game, ["battlefield:0", "battlefield:0"], true);
    game.settle({ triggerOrder: "listed" });
    choose(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.events.filter((e) => e.type === "moved")).toHaveLength(2);
  });
  it("supports suggested finalization and serialized opponent choices", () => {
    const game = setup();
    game.playerOne.energy(3);
    const action = game.playerOne.findSuggestedAction(
      (a) => a.type === "play" && a.card === game.id("p1", call, "hand"),
    );
    expect(action).toBeDefined();
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action!).ok).toBe(true);
    game.act("p1", action!);
    game.settle({ triggerOrder: "listed" });
    expect(projectGame(game.state, "p2").prompt).toMatchObject({
      type: "selectCards",
      player: "p2",
    });
    const selection = game.playerTwo.findSuggestedAction((a) => a.type === "chooseCards");
    expect(selection).toBeDefined();
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p2", selection!).ok).toBe(true);
  });
});
