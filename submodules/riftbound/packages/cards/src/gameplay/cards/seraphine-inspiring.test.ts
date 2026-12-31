import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const sera = "rad-065-167",
  unit = "ogn-219-298",
  rune = "ogn-089-298",
  mass = "ogn-123-298";
function setup(cardId = sera) {
  return new RiftboundTestEngine(
    { p1: { board: [{ cardId }, ...Array.from({ length: 6 }, () => ({ cardId: unit }))] } },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function close(g: RiftboundTestEngine) {
  if (g.state.showdown) {
    g.pass();
    g.pass();
    g.settle();
  }
}
function move(
  g: RiftboundTestEngine,
  ids: string[],
  destination: "battlefield:0" | "battlefield:1" | "p1:base",
) {
  g.playerOne.move(ids, destination);
  g.settle();
}
function choose(g: RiftboundTestEngine, payCost = true) {
  expect(g.state.prompt?.type).toBe("targets");
  g.playerOne.chooseTargets([], { payCost });
  g.settle();
}
describe("Seraphine, Inspiring", () => {
  it.each([sera, "rad-065a-167"])(
    "draws once for a simultaneous group and resets next turn: %s",
    (cardId) => {
      const g = setup(cardId),
        ids = g.ids("p1", unit, "board");
      move(g, ids.slice(0, 3), "battlefield:0");
      const action = { type: "chooseTargets" as const, targets: [] };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle();
      expect(g.playerOne.state.hand).toHaveLength(1);
      expect(g.state.prompt).toBeUndefined();
      close(g);
      move(g, ids.slice(3), "battlefield:1");
      expect(g.state.prompt).toBeUndefined();
      expect(g.playerOne.state.hand).toHaveLength(1);
      close(g);
      g.playerOne.endTurn();
      g.playerTwo.endTurn();
      const before = g.playerOne.state.hand.length;
      move(g, ids.slice(0, 3), "p1:base");
      choose(g);
      expect(g.playerOne.state.hand).toHaveLength(before + 1);
    },
  );
  it("does not accumulate three separately exhausted units", () => {
    const g = setup(),
      ids = g.ids("p1", unit, "board");
    for (const id of ids.slice(0, 3)) {
      move(g, [id], "battlefield:0");
      expect(g.state.prompt).toBeUndefined();
      close(g);
    }
    expect(g.playerOne.state.hand).toHaveLength(0);
  });
  it("declining keeps its once-per-turn use available for a later qualifying batch", () => {
    const g = setup(),
      ids = g.ids("p1", unit, "board");
    move(g, ids.slice(0, 3), "battlefield:0");
    choose(g, false);
    close(g);
    move(g, ids.slice(3), "battlefield:1");
    choose(g);
    expect(g.playerOne.state.hand).toHaveLength(1);
  });
  it("counts only actual unit exhaustion transitions in an effect", () => {
    const g = new RiftboundTestEngine({
      p1: {
        hand: [mass],
        board: [
          { cardId: sera, ready: false },
          { cardId: unit },
          { cardId: unit },
          ...Array.from({ length: 12 }, () => ({ cardId: rune })),
        ],
      },
    });
    g.playerOne.energy(7);
    g.playerOne.power(rune, 2);
    g.playerOne.play(g.id("p1", mass, "hand"));
    g.settle();
    expect(g.state.prompt).toBeUndefined();
    expect(g.playerOne.state.hand).toHaveLength(0);
  });
  it("recognizes a spell exhausting Seraphine and two other units together", () => {
    const g = new RiftboundTestEngine({
      p1: {
        hand: [mass],
        board: [
          { cardId: sera },
          { cardId: unit },
          { cardId: unit },
          ...Array.from({ length: 12 }, () => ({ cardId: rune })),
        ],
      },
    });
    g.playerOne.energy(7);
    g.playerOne.power(rune, 2);
    g.playerOne.play(g.id("p1", mass, "hand"));
    g.settle();
    choose(g);
    expect(g.playerOne.state.hand).toHaveLength(1);
  });
  it("has Disarm 2 when attacking", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: sera }] },
        p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const target = g.id("p2", unit, "board");
    move(g, [g.id("p1", sera, "board")], "battlefield:0");
    g.playerOne.chooseTargets([[target]]);
    g.settle();
    expect(g.might(target)).toBe(2);
  });
});
