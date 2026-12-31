import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const strike = "ven-146-166",
  big = "ogn-088-298",
  small = "ogn-219-298",
  kill = "ogn-229-298",
  rune = "ogn-214-298",
  channeled = "ogn-089-298";
function setup(count = 6, target = big) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [strike, kill],
        runeDeck: [channeled],
        board: [
          { cardId: small, location: "battlefield:1" },
          ...Array.from({ length: count }, () => ({ cardId: rune })),
        ],
      },
      p2: {
        hand: [kill],
        board: [
          { cardId: target, location: "battlefield:0" },
          { cardId: small },
          ...Array.from({ length: 6 }, () => ({ cardId: rune })),
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function cast(g: RiftboundTestEngine, id: string) {
  g.playerOne.energy(4);
  const action = { type: "play" as const, card: g.id("p1", strike, "hand"), targets: [[id]] };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  g.settle();
}
function killTarget(g: RiftboundTestEngine, id: string, player: "p1" | "p2" = "p1") {
  g.asPlayer(player).energy(4);
  g.asPlayer(player).power(rune, 2);
  g.asPlayer(player).play(g.id(player, kill, "hand"), { targets: [[id]] });
  g.settle();
}
describe("Siphoning Strike", () => {
  it.each([6, 7])(
    "deals the appropriate single damage instance with %i runes, including exhausted runes",
    (count) => {
      const g = setup(count),
        id = g.id("p2", big, "board");
      cast(g, id);
      expect(g.card(id).damage).toBe(count === 7 ? 7 : 4);
      expect(g.state.events.filter((e) => e.type === "damage" && e.card === id)).toHaveLength(1);
      expect(g.playerOne.state.runeDeck).toHaveLength(1);
    },
  );
  it("rechecks the rune threshold when resolving", () => {
    const g = setup(7),
      id = g.id("p2", big, "board");
    g.playerOne.energy(4);
    g.playerOne.play(g.id("p1", strike, "hand"), { targets: [[id]] });
    if (g.state.priority !== "p1") g.pass();
    g.playerOne.power(rune);
    g.settle();
    expect(g.card(id).damage).toBe(4);
  });
  it.each(["p1", "p2"] as const)("channels exhausted when the damage kills %s's unit", (player) => {
    const g = setup(6, small),
      id = g.id(player, small, "board"),
      top = g.playerOne.state.runeDeck[0];
    cast(g, id);
    expect(g.card(id).zone).toBe("trash");
    expect(g.card(top)).toMatchObject({ zone: "board", controller: "p1", ready: false });
  });
  it("channels if another effect kills the surviving target later that turn", () => {
    const g = setup(12),
      id = g.id("p2", big, "board"),
      top = g.playerOne.state.runeDeck[0];
    cast(g, id);
    expect(g.card(top).zone).toBe("runeDeck");
    killTarget(g, id);
    expect(g.card(top)).toMatchObject({ zone: "board", ready: false });
  });
  it("expires the delayed trigger at turn end", () => {
    const g = setup(),
      id = g.id("p2", big, "board"),
      top = g.playerOne.state.runeDeck[0];
    cast(g, id);
    g.playerOne.endTurn();
    g.settle();
    killTarget(g, id, "p2");
    expect(g.card(id).zone).toBe("trash");
    expect(g.card(top).zone).toBe("runeDeck");
  });
  it("rejects a unit at base", () => {
    const g = setup();
    g.playerOne.energy(4);
    g.playerOne.expectFailure({
      type: "play",
      card: g.id("p1", strike, "hand"),
      targets: [[g.id("p2", small, "board")]],
    });
  });
});
