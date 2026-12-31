import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const minah = "ven-111-166",
  unit = "ogn-219-298",
  gear = "ogn-090-298",
  move = "unl-054-219",
  rune = "ogn-042-298";
function setup() {
  return new RiftboundTestEngine(
    { p1: { hand: [unit, gear], board: [{ cardId: minah }] }, p2: { hand: [unit, gear] } },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function choose(g: RiftboundTestEngine, mode: number, player: "p1" | "p2" = "p1") {
  const action = { type: "chooseTargets" as const, modes: [mode], targets: [] };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), player, action).ok).toBe(true);
  g.act(player, action);
  g.settle();
}
function start(g: RiftboundTestEngine) {
  g.playerOne.move([g.id("p1", minah, "board")], "battlefield:0");
}
describe("Minah Swiftfoot", () => {
  it("does not trigger when moving back to base", () => {
    const flash = "ogs-011-024";
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [flash],
          board: [{ cardId: minah, location: "battlefield:0" }, { cardId: rune }, { cardId: rune }],
        },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const id = g.id("p1", minah, "board");
    g.playerOne.energy(2);
    g.playerOne.play(g.id("p1", flash, "hand"), { targets: [[id]] });
    g.settle();
    expect(g.card(id).location).toBe("p1:base");
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.chain).toHaveLength(0);
  });

  it("draws one for each player after moving to a battlefield", () => {
    const g = setup();
    start(g);
    choose(g, 1);
    expect(g.playerOne.state.hand).toHaveLength(3);
    expect(g.playerTwo.state.hand).toHaveLength(3);
  });
  it("lets each player choose their own discard in turn order", () => {
    const g = setup();
    start(g);
    choose(g, 0);
    for (const player of ["p1", "p2"] as const) {
      expect(g.state.prompt).toMatchObject({ type: "cards", player });
      const id = g.id(player, gear, "hand");
      g.asPlayer(player).chooseCards([id]);
      g.settle();
      expect(g.card(id).zone).toBe("trash");
    }
    expect(g.playerOne.state.hand).toHaveLength(1);
    expect(g.playerTwo.state.hand).toHaveLength(1);
  });
  it("requires exactly one mode", () => {
    const g = setup();
    start(g);
    for (const modes of [[], [0, 1], [2]])
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [], modes });
  });
  it("starts with the turn player even when the opponent controls Minah", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [move, unit, gear],
          board: Array.from({ length: 8 }, () => ({ cardId: rune })),
        },
        p2: { hand: [unit, gear], board: [{ cardId: minah }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    g.playerOne.energy(4);
    g.playerOne.power(rune);
    g.playerOne.play(g.id("p1", move, "hand"), {
      targets: [[g.id("p2", minah, "board")]],
      destinations: ["battlefield:0"],
    });
    g.settle();
    choose(g, 0, "p2");
    expect(g.state.prompt).toMatchObject({ type: "cards", player: "p1" });
  });
});
