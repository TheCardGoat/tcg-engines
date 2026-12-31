import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const dame = "ven-079-166",
  body = "ogn-126-298",
  small = "ogn-044-298",
  large = "ogn-088-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        board: [
          { cardId: dame },
          { cardId: small },
          ...Array.from({ length: 8 }, () => ({ cardId: body })),
        ],
      },
      p2: {
        board: [
          { cardId: large, location: "battlefield:0" },
          { cardId: small, location: "battlefield:1" },
        ],
      },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function empower(g: RiftboundTestEngine) {
  g.playerOne.energy(5);
  g.playerOne.power(body);
  g.playerOne.activate(g.id("p1", dame, "board"), 0);
  g.settle({ triggerOrder: "listed" });
}
function attack(g: RiftboundTestEngine) {
  g.playerOne.move([g.id("p1", dame, "board"), g.id("p1", small, "board")], "battlefield:0");
}
describe("Dame the Despoiler", () => {
  it.each(["enemy", "friendly", "self"] as const)(
    "increases Might without reducing it when targeting %s",
    (target) => {
      const g = setup();
      empower(g);
      attack(g);
      const id = g.id("p1", dame, "board");
      const chosen =
        target === "enemy"
          ? g.id("p2", large, "board")
          : target === "friendly"
            ? g.id("p1", small, "board")
            : id;
      const result = applyAction(JSON.parse(JSON.stringify(g.state)), "p1", {
        type: "chooseTargets",
        targets: [[chosen]],
      });
      expect(result.ok).toBe(true);
      g.playerOne.chooseTargets([[chosen]]);
      g.settle({ triggerOrder: "listed" });
      expect(g.might(id)).toBe(target === "enemy" ? 9 : 6);
    },
  );
  it("rejects a unit outside her battlefield", () => {
    const g = setup();
    empower(g);
    attack(g);
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [[g.id("p2", small, "board")]] });
  });
  it("does not trigger before Empower", () => {
    const g = setup();
    attack(g);
    expect(g.state.prompt?.type).not.toBe("chooseTargets");
    expect(g.state.chain).toHaveLength(0);
    expect(g.might(g.id("p1", dame, "board"))).toBe(5);
  });
  it("expires both Might increases at turn end", () => {
    const g = setup();
    empower(g);
    attack(g);
    const id = g.id("p1", dame, "board");
    g.playerOne.chooseTargets([[g.id("p2", large, "board")]]);
    g.settle({ triggerOrder: "listed" });
    for (let i = 0; i < 100 && g.state.showdown; i++) {
      const s = g.state;
      if (s.prompt?.type === "damage") g.asPlayer(s.prompt.player).assignDamage(s.prompt.targets);
      else g.pass();
    }
    expect(g.might(id)).toBe(9);
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).zone).toBe("board");
    expect(g.might(id)).toBe(5);
    expect(g.card(id).empowered).toBe(true);
  });
  it("also triggers when defending", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          board: [
            { cardId: dame, location: "battlefield:0" },
            ...Array.from({ length: 8 }, () => ({ cardId: body })),
          ],
        },
        p2: { board: [{ cardId: large }] },
      },
      ["ogn-278-298", "ogn-297-298"],
    );
    empower(g);
    g.playerOne.endTurn();
    g.playerTwo.move([g.id("p2", large, "board")], "battlefield:0");
    g.playerOne.chooseTargets([[g.id("p2", large, "board")]]);
    g.settle({ triggerOrder: "listed" });
    expect(g.might(g.id("p1", dame, "board"))).toBe(9);
  });
});
