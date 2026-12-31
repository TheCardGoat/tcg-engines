import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
const glow = "ven-133-166",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  calm = "ogn-042-298",
  body = "ogn-126-298";
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        board: [
          { cardId: calm },
          { cardId: body },
          ...(p1.board ?? [
            { cardId: glow },
            { cardId: unit },
            { cardId: unit, location: "battlefield:0" },
          ]),
        ],
      },
      p2: {
        ...p2,
        board: p2.board ?? [
          { cardId: unit },
          { cardId: unit, location: "battlefield:1" },
          { cardId: big },
        ],
      },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function empower(g: RiftboundTestEngine) {
  g.playerOne.power(calm);
  g.playerOne.power(body);
  g.playerOne.activate(g.id("p1", glow, "board"), 0);
  g.settle({ triggerOrder: "listed" });
}
function transfer(g: RiftboundTestEngine, player: "p1" | "p2") {
  const id = g.id("p1", glow, "board"),
    action = {
      type: "activate" as const,
      card: id,
      ability: 1,
      costs: [[id]],
      targets: [[player]],
    };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  expect(g.card(id)).toMatchObject({ controller: "p1", ready: false, empowered: false });
  g.settle({ triggerOrder: "listed" });
  return id;
}
describe("Glowstone", () => {
  it.each(["p1", "p2"] as const)("transfers and recalls to the chosen %s base", (player) => {
    const g = setup();
    empower(g);
    const before = g.card(g.id("p1", glow, "board")).version,
      id = transfer(g, player);
    expect(g.card(id)).toMatchObject({
      owner: "p1",
      controller: player,
      location: `${player}:base`,
      version: before,
      ready: false,
      empowered: false,
    });
  });
  it("rejects transfer without Empowered status", () => {
    const g = setup(),
      id = g.id("p1", glow, "board");
    g.playerOne.expectFailure({
      type: "activate",
      card: id,
      ability: 1,
      costs: [[id]],
      targets: [["p2"]],
    });
  });
  it("kills itself and damages all its controller's units even when unempowered", () => {
    const g = setup(),
      id = g.id("p1", glow, "board"),
      allies = g.ids("p1", unit, "board"),
      enemies = g.ids("p2", unit, "board");
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).zone).toBe("trash");
    for (const id of allies) expect(g.card(id).zone).toBe("trash");
    for (const id of enemies) expect(g.card(id).zone).toBe("board");
  });
  it("waits for the recipient's end step and damages their base and battlefield units", () => {
    const g = setup();
    empower(g);
    const id = transfer(g, "p2"),
      allies = g.ids("p1", unit, "board"),
      enemies = g.ids("p2", unit, "board"),
      large = g.id("p2", big, "board");
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).zone).toBe("board");
    for (const id of allies) expect(g.card(id).zone).toBe("board");
    g.playerTwo.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id)).toMatchObject({ zone: "trash", owner: "p1" });
    for (const id of enemies) expect(g.card(id).zone).toBe("trash");
    expect(g.card(large).zone).toBe("board");
    for (const id of allies) expect(g.card(id).zone).toBe("board");
  });
  it("can be empowered and passed back by its new controller", () => {
    const g = setup({}, { board: [{ cardId: calm }, { cardId: body }] });
    empower(g);
    const id = transfer(g, "p2");
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    g.playerTwo.power(calm);
    g.playerTwo.power(body);
    g.playerTwo.activate(id, 0);
    g.settle({ triggerOrder: "listed" });
    g.playerTwo.activate(id, 1, { costs: [[id]], targets: [["p1"]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id)).toMatchObject({ controller: "p1", location: "p1:base" });
    g.playerTwo.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).zone).toBe("board");
  });
});
