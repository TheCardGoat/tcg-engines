import { describe, expect, it } from "vitest";
import {
  RiftboundTestEngine,
  keyword,
  suggestedActions,
  applyAction,
  might,
} from "../../../../engine/src/index.ts";
const banner = "rad-002-167",
  unit = "ogn-219-298",
  rune = "ogn-007-298";
function setup(owner: "p1" | "p2" = "p2") {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [banner],
        board: [
          ...Array.from({ length: 6 }, () => ({ cardId: rune })),
          ...(owner === "p1"
            ? [{ cardId: unit, location: "battlefield:0" as const }]
            : [{ cardId: unit }]),
        ],
      },
      p2: { board: owner === "p2" ? [{ cardId: unit, location: "battlefield:0" }] : [] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function cast(g: RiftboundTestEngine, location: "battlefield:0" | "battlefield:1") {
  g.playerOne.energy(1);
  g.playerOne.power(rune);
  const id = g.id("p1", banner, "hand");
  g.playerOne.play(id, { location });
  g.settle();
  return id;
}
describe("Deploy and Banner of Conquest", () => {
  it("grants Assault to an ally when it attacks here", () => {
    const g = setup(),
      bannerId = cast(g, "battlefield:0"),
      ally = g.id("p1", unit, "board"),
      before = might(g.state, g.state.cards[ally]);
    g.playerOne.move([ally], "battlefield:0");
    expect(might(g.state, g.state.cards[ally])).toBe(before + 1);
    expect(g.state.cards[bannerId].zone).toBe("board");
  });
  it.each(["battlefield:0", "battlefield:1"] as const)(
    "plays and remains at %s without creating combat",
    (location) => {
      const g = setup();
      const id = cast(g, location);
      expect(g.card(id).location).toBe(location);
      expect(g.card(id).ready).toBe(true);
      expect(g.state.showdown).toBeUndefined();
      expect(keyword(g.state, g.card(g.id("p2", unit, "board")), "assault")).toBe(0);
      expect(keyword(g.state, g.card(g.id("p1", unit, "board")), "assault")).toBe(0);
    },
  );
  it("rejects base entry and enumerates both battlefield options", () => {
    const g = setup();
    g.playerOne.energy(1);
    g.playerOne.power(rune);
    const id = g.id("p1", banner, "hand");
    g.playerOne.expectFailure({ type: "play", card: id });
    const actions = [...suggestedActions(g.state, "p1")].filter(
      (a) => a.type === "play" && a.card === id,
    );
    for (const location of ["battlefield:0", "battlefield:1"])
      expect(actions).toContainEqual(expect.objectContaining({ type: "play", card: id, location }));
    expect(actions.some((a) => a.type === "play" && a.location === "p1:base")).toBe(false);
  });
  it("grants Assault only to friendly units here and survives its controller holding", () => {
    const g = setup("p1"),
      id = cast(g, "battlefield:0"),
      ally = g.id("p1", unit, "board");
    expect(keyword(g.state, g.card(ally), "assault")).toBe(1);
    g.playerOne.endTurn();
    g.settle();
    g.playerTwo.endTurn();
    g.settle();
    expect(g.card(id).zone).toBe("board");
    expect(g.card(id).location).toBe("battlefield:0");
  });
  it("queues a kill when the opponent holds its battlefield and supports JSON continuation", () => {
    const g = setup(),
      id = cast(g, "battlefield:0");
    g.playerOne.endTurn();
    expect(g.card(id).zone).toBe("board");
    expect(g.state.chain.length).toBeGreaterThan(0);
    expect(
      applyAction(JSON.parse(JSON.stringify(g.state)), g.state.priority, { type: "pass" }).ok,
    ).toBe(true);
    g.settle();
    expect(g.card(id).zone).toBe("trash");
  });
  it("does not die when the opponent holds a different battlefield", () => {
    const g = setup(),
      id = cast(g, "battlefield:1");
    g.playerOne.endTurn();
    g.settle();
    expect(g.card(id).zone).toBe("board");
  });
});
