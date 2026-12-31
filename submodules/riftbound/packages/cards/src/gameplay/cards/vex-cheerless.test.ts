import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";

import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const vex = "sfd-146-221",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  discipline = "ogn-058-298",
  stupefy = "ogn-095-298",
  bellows = "sfd-080-221",
  called = "sfd-122-221";
const runes = testRunes;
function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
function friendly(hand: string[], extra: PlayerFixture = {}) {
  return setup(
    { hand, board: [{ cardId: vex }], ...extra },
    { board: [{ cardId: big, location: "battlefield:0" }] },
  );
}
function enemy(hand: string[], extra: PlayerFixture = {}) {
  return setup(
    { hand, board: [{ cardId: unit }], ...extra },
    { board: [{ cardId: vex, location: "battlefield:0" }] },
  );
}
function combat(
  game: RiftboundTestEngine,
  id = game.ids("p1", vex, "board")[0] ?? game.id("p1", unit, "board"),
) {
  game.playerOne.move([id], "battlefield:0");
  settle(game);
  expect(game.state.showdown?.combat).toBe(true);
}
function cast(
  game: RiftboundTestEngine,
  card: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  game.asPlayer(player).play(game.id(player, card, "hand"), { targets });
}
describe("Vex, Cheerless", () => {
  it("discounts friendly Energy while attacking", () => {
    const game = friendly([discipline]);
    combat(game);
    game.energy("p1", 1);
    cast(game, discipline, [[game.id("p1", vex)]]);
    expect(game.state.players.p1.energy).toBe(0);
    settle(game);
  });
  it("preserves a minimum of one Energy on a one-Energy spell", () => {
    const game = friendly([stupefy]);
    combat(game);
    const action = {
      type: "play" as const,
      card: game.id("p1", stupefy),
      targets: [[game.id("p2", big)]],
    };
    game.playerOne.expectFailure(action);
    game.energy("p1", 1);
    game.act("p1", action);
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("discounts Power even when there is no Energy to reduce", () => {
    const game = friendly([called]);
    combat(game);
    cast(game, called);
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.power.chaos ?? 0).toBe(0);
  });
  it("reduces the combined Repeat cost once per Vex", () => {
    const game = friendly([bellows]);
    combat(game);
    game.energy("p1", 1);
    game.power("p1", runes.mind);
    game.playerOne.play(game.id("p1", bellows), { repeat: [0], targets: [[], []] });
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.power.mind).toBe(0);
    settle(game);
  });
  it("allows a second Vex's discount to reach the Repeat Power component", () => {
    const game = friendly([bellows], { board: [{ cardId: vex }, { cardId: vex }] });
    game.playerOne.move(game.ids("p1", vex, "board"), "battlefield:0");
    settle(game);
    game.energy("p1", 1);
    game.playerOne.play(game.id("p1", bellows), { repeat: [0], targets: [[], []] });
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.power.mind ?? 0).toBe(0);
  });
  it("discounts Deflect when a spell has no other Power cost", () => {
    const game = setup(
      { hand: [stupefy], board: [{ cardId: vex }] },
      { board: [{ cardId: "ogn-161-298", location: "battlefield:0" }] },
    );
    combat(game);
    game.energy("p1", 1);
    cast(game, stupefy, [[game.id("p2", "ogn-161-298")]]);
    expect(Object.values(game.state.players.p1.power).reduce((a, b) => a + b, 0)).toBe(0);
    settle(game);
  });
  it("keeps unreduced Deflect payable after spending the discount on printed Power", () => {
    const hex = "ogn-009-298";
    const game = setup(
      { hand: [hex], board: [{ cardId: vex }] },
      { board: [{ cardId: "ogn-161-298", location: "battlefield:0" }] },
    );
    combat(game);
    game.energy("p1", 1);
    const action = {
      type: "play" as const,
      card: game.id("p1", hex),
      targets: [[game.id("p2", "ogn-161-298")]],
    };
    game.playerOne.expectFailure(action);
    game.power("p1", runes.body);
    game.act("p1", action);
    expect(game.state.players.p1.power.body).toBe(0);
  });
  it("adds one Energy and any-domain Power to enemy spells", () => {
    const game = enemy([discipline]);
    combat(game);
    game.energy("p1", 2);
    const action = {
      type: "play" as const,
      card: game.id("p1", discipline),
      targets: [[game.id("p1", unit)]],
    };
    game.playerOne.expectFailure(action);
    game.energy("p1", 1);
    game.playerOne.expectFailure(action);
    game.power("p1", runes.body);
    game.act("p1", action);
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.power.body).toBe(0);
  });
  it("preserves printed Power domains while allowing any domain for the surcharge", () => {
    const hex = "ogn-009-298";
    const game = enemy([hex]);
    combat(game);
    game.energy("p1", 2);
    game.power("p1", runes.body, 2);
    const action = {
      type: "play" as const,
      card: game.id("p1", hex),
      targets: [[game.id("p2", vex)]],
    };
    game.playerOne.expectFailure(action);
    game.power("p1", runes.fury);
    game.act("p1", { ...action, power: ["fury", "body"] });
    expect(game.state.players.p1.power.body).toBe(1);
    expect(game.state.players.p1.power.fury).toBe(0);
  });
  it("charges the enemy surcharge once for a repeated spell", () => {
    const game = enemy([bellows]);
    combat(game);
    game.energy("p1", 3);
    game.power("p1", runes.mind, 2);
    game.power("p1", runes.body);
    game.playerOne.play(game.id("p1", bellows), { repeat: [0], targets: [[], []] });
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.power.mind).toBe(0);
    expect(game.state.players.p1.power.body).toBe(0);
  });
  it("applies increases before friendly discounts when both sides have Vex", () => {
    const game = setup(
      { hand: [discipline], board: [{ cardId: vex }] },
      { board: [{ cardId: vex, location: "battlefield:0" }] },
    );
    combat(game);
    game.energy("p1", 2);
    cast(game, discipline, [[game.id("p1", vex)]]);
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.power.universal ?? 0).toBe(0);
  });
  it("allows another unfloored discount to reduce Energy below Vex's minimum", () => {
    const sky = "ogn-014-298";
    const game = friendly([sky], { board: [{ cardId: vex }, { cardId: big }] });
    combat(game);
    cast(game, sky, [[game.id("p2", big)]]);
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.power.fury ?? 0).toBe(0);
  });
  it("does not apply while Vex is in base", () => {
    const game = friendly([discipline]);
    game.energy("p1", 1);
    const action = {
      type: "play" as const,
      card: game.id("p1", discipline),
      targets: [[game.id("p1", vex)]],
    };
    game.playerOne.expectFailure(action);
    game.energy("p1", 1);
    game.act("p1", action);
  });
  it("does not apply in a noncombat showdown", () => {
    const game = setup({ hand: [discipline], board: [{ cardId: vex }] });
    game.playerOne.move([game.id("p1", vex)], "battlefield:0");
    expect(game.state.showdown?.combat).toBe(false);
    game.energy("p1", 1);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", discipline),
      targets: [[game.id("p1", vex)]],
    });
  });
  it("does not apply when Vex is at a different battlefield from combat", () => {
    const game = friendly([discipline], {
      board: [{ cardId: vex, location: "battlefield:1" }, { cardId: unit }],
    });
    combat(game, game.id("p1", unit));
    game.energy("p1", 1);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", discipline),
      targets: [[game.id("p1", unit)]],
    });
  });
  it("works while defending and can discount a spell aimed elsewhere", () => {
    const game = setup(
      { hand: [discipline], board: [{ cardId: vex, location: "battlefield:0" }, { cardId: unit }] },
      { board: [{ cardId: big }] },
    );
    game.playerOne.endTurn();
    settle(game);
    game.playerTwo.move([game.id("p2", big)], "battlefield:0");
    game.pass();
    game.energy("p1", 1);
    cast(game, discipline, [[game.id("p1", unit)]]);
    expect(game.state.players.p1.energy).toBe(0);
  });
  it("stops modifying new spells after Vex leaves combat", () => {
    const retreat = "ogn-104-298";
    const game = friendly([discipline, retreat]);
    combat(game);
    game.energy("p1", 1);
    cast(game, retreat, [[game.id("p1", vex)]]);
    settle(game);
    if (game.state.priority !== "p1") game.pass();
    game.energy("p1", 1);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", discipline),
      targets: [[game.id("p1", vex, "hand")]],
    });
    const action = {
      type: "play" as const,
      card: game.id("p1", discipline),
      targets: [[game.id("p2", big)]],
    };
    game.playerOne.expectFailure(action);
    game.energy("p1", 1);
    game.act("p1", action);
  });
  it("does not discount activated abilities", () => {
    const ezreal = "sfd-082-221";
    const game = friendly([], {
      board: [{ cardId: vex }, { cardId: ezreal, location: "battlefield:1" }],
    });
    combat(game);
    const action = { type: "activate" as const, card: game.id("p1", ezreal), ability: 0 };
    game.playerOne.expectFailure(action);
    game.power("p1", runes.mind);
    game.act("p1", action);
  });
  it("keeps enemy increases when a card ignores its base cost", () => {
    const wallop = "ogn-146-298";
    const game = enemy([wallop], { board: [{ cardId: unit, buff: 1 }] });
    combat(game);
    const id = game.id("p1", unit),
      action = {
        type: "play" as const,
        card: game.id("p1", wallop),
        targets: [[id]],
        costs: [[id]],
      };
    game.playerOne.expectFailure(action);
    game.energy("p1", 1);
    game.power("p1", runes.calm);
    game.act("p1", action);
    expect(game.state.players.p1.energy).toBe(0);
    expect(game.state.players.p1.power.calm).toBe(0);
  });
  it("includes reduced costs in suggestions and JSON continuation", () => {
    const game = friendly([bellows]);
    combat(game);
    game.energy("p1", 1);
    const action = { type: "play" as const, card: game.id("p1", bellows), targets: [[]] };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action)).toEqual(
      applyAction(game.state, "p1", action),
    );
    game.act("p1", action);
  });
});
