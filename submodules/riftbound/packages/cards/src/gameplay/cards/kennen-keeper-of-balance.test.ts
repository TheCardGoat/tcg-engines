import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, keyword } from "../../../../engine/src/index.ts";
const kennen = "ven-135-166",
  unit = "ogn-219-298",
  remote = "ogn-049-298",
  rune = "ogn-214-298";
function setup(inHand = false) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: inHand ? [kennen] : [],
        board: [
          ...(!inHand ? [{ cardId: kennen }] : []),
          ...Array.from({ length: 8 }, () => ({ cardId: rune })),
        ],
      },
      p2: {
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: remote, location: "battlefield:1" },
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function pay(g: RiftboundTestEngine, target: string) {
  expect(g.state.prompt?.type).toBe("targets");
  const action = { type: "chooseTargets" as const, targets: [[target]], payCost: true };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  expect(g.card(target).stunned).toBe(false);
  g.settle({ showdown: true });
  expect(g.card(target).stunned).toBe(true);
}
describe("Kennen, Keeper of Balance", () => {
  it("pays two Energy on play before the stun resolves", () => {
    const g = setup(true);
    g.playerOne.energy(3);
    g.playerOne.play(g.id("p1", kennen, "hand"));
    g.settle({ showdown: true });
    const target = g.id("p2", unit, "board");
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [[target]], payCost: true });
    g.playerOne.energy(2);
    pay(g, target);
    expect(g.playerOne.state.energy).toBe(0);
    const id = g.id("p1", kennen, "board");
    expect(g.might(id)).toBe(2);
    expect(keyword(g.state, g.card(id), "hidden")).toBe(1);
  });
  it("plays from face down and offers the paid stun at that battlefield", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          hand: [kennen],
          board: [
            { cardId: unit, location: "battlefield:0" },
            ...Array.from({ length: 4 }, () => ({ cardId: rune })),
          ],
        },
        p2: { board: [{ cardId: unit }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const id = g.id("p1", kennen, "hand"),
      target = g.id("p2", unit, "board");
    g.playerOne.power(rune);
    g.playerOne.hide(id, "battlefield:0");
    g.playerOne.endTurn();
    g.settle({ showdown: true });
    g.playerTwo.move([target], "battlefield:0");
    if (g.state.priority !== "p1") g.pass();
    g.playerOne.play(id);
    g.settle({ showdown: true });
    expect(g.card(id).location).toBe("battlefield:0");
    g.playerOne.energy(2);
    pay(g, target);
    expect(g.might(id)).toBe(4);
  });
  it("may decline the play trigger without Energy or a chosen target", () => {
    const g = setup(true);
    g.playerOne.energy(3);
    g.playerOne.play(g.id("p1", kennen, "hand"));
    g.settle({ showdown: true });
    g.playerOne.chooseTargets([], { payCost: false });
    g.settle({ showdown: true });
    expect(g.card(g.id("p2", unit, "board")).stunned).toBe(false);
  });
  it.each(["enemyHere", "enemyElsewhere", "self"])(
    "can stun %s on attack, with Might only for an enemy here",
    (choice) => {
      const g = setup(),
        id = g.id("p1", kennen, "board");
      g.playerOne.energy(2);
      g.playerOne.move([id], "battlefield:0");
      g.settle({ showdown: true });
      const target =
        choice === "self" ? id : g.id("p2", choice === "enemyHere" ? unit : remote, "board");
      pay(g, target);
      expect(g.might(id)).toBe(choice === "enemyHere" ? 4 : 2);
      if (choice === "enemyHere") {
        for (let i = 0; i < 5 && g.state.prompt?.type === "damage"; i++) {
          const prompt = g.state.prompt;
          if (prompt?.type !== "damage") break;
          g.asPlayer(prompt.player).assignDamage(prompt.targets);
          g.settle({ showdown: true });
        }
        expect(g.card(target).zone).toBe("trash");
        expect(g.might(id)).toBe(2);
      }
    },
  );
});
