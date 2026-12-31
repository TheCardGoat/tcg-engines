import { describe, expect, it } from "vitest";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";
const spell = "ven-154-166",
  unit = "ogn-219-298",
  small = "ogn-044-298",
  rune = "ogn-126-298",
  discipline = "ogn-058-298",
  retreat = "ogn-104-298";
function setup(flow = false) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [...(flow ? [] : [spell]), retreat],
        trash: flow ? [spell] : [],
        board: [{ cardId: unit }, ...Array.from({ length: 12 }, () => ({ cardId: rune }))],
      },
      p2: {
        hand: [discipline],
        board: [
          { cardId: small },
          { cardId: unit },
          ...Array.from({ length: 4 }, () => ({ cardId: rune })),
        ],
      },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function action(g: RiftboundTestEngine, flow = false) {
  return {
    type: "play" as const,
    card: g.id("p1", spell, flow ? "trash" : "hand"),
    targets: [[g.id("p1", unit, "board")], [g.id("p2", small, "board")]],
  };
}
function fund(g: RiftboundTestEngine, flow = false) {
  g.playerOne.energy(flow ? 5 : 2);
  g.playerOne.power(rune, flow ? 2 : 1);
}
describe("Public Execution", () => {
  it.each([false, true])("kills a smaller enemy unit (Flow=%s)", (flow) => {
    const g = setup(flow),
      id = g.id("p2", small, "board");
    fund(g, flow);
    const a = action(g, flow);
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", a).ok).toBe(true);
    g.act("p1", a);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).zone).toBe("trash");
    expect(g.id("p1", spell, flow ? "banished" : "trash")).toBeTruthy();
  });
  it("rejects equal Might and reversed allegiance and suggests only legal pairs", () => {
    const g = setup();
    fund(g);
    const a = action(g);
    g.playerOne.expectFailure({ ...a, targets: [a.targets[0], [g.id("p2", unit, "board")]] });
    g.playerOne.expectFailure({ ...a, targets: [a.targets[1], a.targets[0]] });
    const choices = Array.from(suggestedActions(g.state, "p1")).filter(
      (x) => x.type === "play" && x.card === a.card,
    );
    expect(choices.length).toBeGreaterThan(0);
    for (const x of choices) if (x.type === "play") expect(x.targets).toEqual(a.targets);
  });
  it("does not kill after the enemy becomes equal in Might in response", () => {
    const g = setup(),
      id = g.id("p2", small, "board");
    fund(g);
    g.act("p1", action(g));
    g.pass();
    g.playerTwo.energy(2);
    g.playerTwo.play(g.id("p2", discipline, "hand"), { targets: [[id]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).zone).toBe("board");
  });
  it("does not kill if the friendly comparison unit leaves before resolution", () => {
    const g = setup(),
      id = g.id("p2", small, "board"),
      friendly = g.id("p1", unit, "board");
    fund(g);
    g.playerOne.energy(1);
    g.act("p1", action(g));
    g.playerOne.play(g.id("p1", retreat, "hand"), { targets: [[friendly]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(friendly).zone).toBe("hand");
    expect(g.card(id).zone).toBe("board");
  });
});
