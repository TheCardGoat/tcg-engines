import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const drake = "ven-115-166",
  unit = "ogn-219-298",
  rune = "ogn-166-298",
  gear = "ogn-090-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [drake],
        board: [
          { cardId: unit },
          { cardId: gear },
          ...Array.from({ length: 10 }, () => ({ cardId: rune })),
        ],
      },
      p2: { board: [{ cardId: unit, location: "battlefield:1" }, { cardId: drake }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function fund(g: RiftboundTestEngine) {
  g.playerOne.energy(8);
  g.playerOne.power(rune, 2);
}
function play(g: RiftboundTestEngine, location: "p1:base" | "battlefield:0" = "p1:base") {
  fund(g);
  g.playerOne.play(g.id("p1", drake, "hand"), { location });
  g.settle();
  expect(g.state.prompt?.type).toBe("targets");
}
describe("Ocean Drake", () => {
  it.each(["p1:base", "battlefield:0"] as const)(
    "can enter %s and decline the return",
    (location) => {
      const g = setup();
      play(g, location);
      g.playerOne.chooseTargets([], { payCost: false });
      g.settle();
      expect(g.card(g.id("p1", drake, "board"))).toMatchObject({ location, ready: false });
      expect(g.playerOne.state.energy).toBe(0);
    },
  );
  it.each(["p1", "p2"] as const)("returns a non-Dragon unit to owner %s's hand", (player) => {
    const g = setup();
    play(g);
    const id = g.id(player, unit, "board"),
      action = { type: "chooseTargets" as const, targets: [[id]] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle();
    expect(g.asPlayer(player).state.hand).toContain(id);
  });
  it("rejects itself, another Dragon, and gear as return targets", () => {
    const g = setup();
    play(g);
    for (const id of [
      g.id("p1", drake, "board"),
      g.id("p2", drake, "board"),
      g.id("p1", gear, "board"),
    ]) {
      const before = g.state;
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [[id]] });
      expect(g.state).toEqual(before);
    }
  });
  it("does not allow play to an enemy occupied battlefield", () => {
    const g = setup();
    fund(g);
    const before = g.state;
    g.playerOne.expectFailure({
      type: "play",
      card: g.id("p1", drake, "hand"),
      location: "battlefield:1",
    });
    expect(g.state).toEqual(before);
  });
});
