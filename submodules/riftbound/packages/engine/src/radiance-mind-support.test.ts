import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "./index.ts";
const spell = "rad-051-167",
  extractor = "rad-052-167",
  oracle = "rad-053-167",
  peddler = "rad-054-167",
  unit = "ogn-219-298",
  rune = "ogn-089-298";
const resources = () => Array.from({ length: 8 }, () => ({ cardId: rune }));

describe("Parallel Convergence", () => {
  it("returns a friendly unit as a cost then deals 5 at a battlefield", () => {
    const g = new RiftboundTestEngine({
      p1: { hand: [spell], board: [{ cardId: unit }, ...resources()] },
      p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
    });
    const payment = g.id("p1", unit, "board"),
      target = g.id("p2", unit, "board");
    g.playerOne.energy(2);
    g.playerOne.power(rune, 1);
    const action = {
      type: "play" as const,
      card: g.id("p1", spell, "hand"),
      costs: [[payment]],
      targets: [[target]],
    };
    g.playerOne.expectFailure({ ...action, costs: [] });
    g.playerOne.expectFailure({ ...action, costs: [[target]] });
    g.playerOne.expectFailure({ ...action, targets: [[payment]] });
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    expect(g.card(payment).zone).toBe("hand");
    expect(g.card(target).zone).toBe("board");
    g.settle();
    expect(g.card(target).zone).toBe("trash");
  });
});
describe("Resource Extractor", () => {
  it.each([true, false])(
    "creates exhausted Gold only when its own battlefield is controlled: %s",
    (controlled) => {
      const g = new RiftboundTestEngine(
        {
          p1: {
            hand: [extractor],
            board: [
              ...resources(),
              { cardId: unit, location: controlled ? "battlefield:0" : "battlefield:1" },
            ],
          },
        },
        ["ogn-278-298", "ogn-278-298"],
      );
      g.playerOne.energy(1);
      g.playerOne.play(g.id("p1", extractor, "hand"), { location: "battlefield:0" });
      g.settle();
      g.playerOne.endTurn();
      g.settle();
      const gold = Object.values(g.state.cards).filter(
        (c) => c.cardId === "unl-t05" && c.zone === "board",
      );
      expect(gold).toHaveLength(controlled ? 1 : 0);
      if (controlled) expect(gold[0]).toMatchObject({ ready: false, location: "p1:base" });
      g.playerTwo.endTurn();
      g.settle();
      expect(
        Object.values(g.state.cards).filter((c) => c.cardId === "unl-t05" && c.zone === "board"),
      ).toHaveLength(controlled ? 1 : 0);
    },
  );
});
describe("Strigian Oracle", () => {
  it("does not predict on exhausted entry, but does when movement exhausts it", () => {
    const g = new RiftboundTestEngine({ p1: { hand: [oracle], board: resources() } }, [
      "ogn-278-298",
      "ogn-278-298",
    ]);
    g.playerOne.energy(2);
    g.playerOne.play(g.id("p1", oracle, "hand"));
    g.settle();
    expect(g.state.prompt).toBeUndefined();
    g.playerOne.endTurn();
    g.playerTwo.endTurn();
    const top = g.playerOne.state.deck[0];
    g.playerOne.move([g.id("p1", oracle, "board")], "battlefield:0");
    g.settle();
    expect(g.state.prompt).toMatchObject({ type: "cards", reason: "predict", options: [top] });
    g.playerOne.chooseCards([top]);
    g.settle();
    expect(g.playerOne.state.deck[0]).not.toBe(top);
  });
});
describe("Trinket Peddler", () => {
  it("gives a local enemy -1 Might on attack", () => {
    const g = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: peddler }] },
        p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const target = g.id("p2", unit, "board");
    g.playerOne.move([g.id("p1", peddler, "board")], "battlefield:0");
    g.settle();
    g.playerOne.chooseTargets([[target]]);
    g.settle();
    expect(g.might(target)).toBe(3);
  });
});
