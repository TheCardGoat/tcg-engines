import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "./index.ts";
const survivor = "rad-088-167",
  shrine = "rad-089-167",
  unit = "ogn-219-298",
  big = "rad-067-167",
  rune = "ogn-126-298";
const resources = () => Array.from({ length: 24 }, () => ({ cardId: rune }));

describe("Staunch Survivor", () => {
  it.each(["attack", "defend"] as const)("has four Might on %s", (role) => {
    const g = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: role === "attack" ? survivor : big }] },
        p2: { board: [{ cardId: role === "attack" ? big : survivor, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const player = role === "attack" ? "p1" : "p2",
      id = g.id(player, survivor, "board");
    expect(g.might(id)).toBe(2);
    g.playerOne.move([g.id("p1", role === "attack" ? survivor : big, "board")], "battlefield:0");
    g.settle();
    expect(g.might(id)).toBe(4);
  });
});
describe("Titanic Shrine", () => {
  it.each([
    [undefined, "p1", true],
    [survivor, "p1", true],
    [survivor, "p2", true],
    [unit, "p2", false],
    ["ogn-049-298", "p1", false],
  ] as const)(
    "requires strictly greater Might than all other units: %s %s",
    (other, owner, qualifies) => {
      const g = new RiftboundTestEngine({
          p1: {
            hand: [unit],
            board: [
              ...resources(),
              { cardId: shrine },
              ...(other && owner === "p1" ? [{ cardId: other }] : []),
            ],
          },
          p2: { board: other && owner === "p2" ? [{ cardId: other }] : [] },
        }),
        source = g.id("p1", shrine, "board");
      g.playerOne.energy(4);
      g.playerOne.play(g.id("p1", unit, "hand"));
      g.settle();
      if (qualifies) {
        expect(g.state.prompt?.type).toBe("targets");
        const action = { type: "chooseTargets" as const, targets: [] };
        expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
        g.act("p1", action);
        g.settle();
      }
      expect(g.playerOne.state.hand).toHaveLength(qualifies ? 1 : 0);
      expect(g.card(source).ready).toBe(!qualifies);
    },
  );
  it("cannot pay its exhaust cost a second time while exhausted", () => {
    const g = new RiftboundTestEngine({
      p1: { hand: [unit, "rad-077-167"], board: [...resources(), { cardId: shrine }] },
    });
    g.playerOne.energy(4);
    g.playerOne.play(g.id("p1", unit, "hand"));
    g.settle();
    g.playerOne.chooseTargets([]);
    g.settle();
    g.playerOne.energy(9);
    g.playerOne.play(g.id("p1", "rad-077-167", "hand"));
    g.settle();
    if (g.state.prompt?.type === "targets") {
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [] });
      g.playerOne.chooseTargets([], { payCost: false });
      g.settle();
    }
    expect(g.playerOne.state.hand).toHaveLength(1);
  });
});
