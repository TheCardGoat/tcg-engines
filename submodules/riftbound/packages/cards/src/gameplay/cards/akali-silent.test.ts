import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const akali = "ven-038-166",
  unit = "ogn-219-298",
  rune = "ogn-089-298",
  stupefy = "ogn-095-298",
  discipline = "ogn-058-298",
  flash = "ogs-011-024";
function setup(enemy = false, remote = false) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [discipline, flash],
        board: [
          { cardId: akali, location: remote ? "battlefield:0" : "p1:base" },
          { cardId: unit },
          ...Array.from({ length: 6 }, () => ({ cardId: rune })),
        ],
      },
      p2: {
        hand: [stupefy],
        board: [
          ...(enemy
            ? [
                {
                  cardId: unit,
                  location: remote ? ("battlefield:1" as const) : ("battlefield:0" as const),
                },
              ]
            : []),
          { cardId: rune },
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function enemyChoice(g: RiftboundTestEngine) {
  if (g.state.priority !== "p2") g.pass();
  g.playerTwo.energy(1);
  return {
    type: "play" as const,
    card: g.id("p2", stupefy, "hand"),
    targets: [[g.id("p1", akali, "board")]],
  };
}
describe("Akali, Silent", () => {
  it("cannot be chosen by an enemy at base but allows friendly spells", () => {
    const g = setup(),
      id = g.id("p1", akali, "board");
    g.playerOne.energy(2);
    g.playerOne.play(g.id("p1", discipline, "hand"), { targets: [[id]] });
    const action = enemyChoice(g),
      before = g.state;
    g.playerTwo.expectFailure(action);
    expect(g.state).toEqual(before);
    g.settle({ showdown: true });
    expect(g.might(id)).toBe(6);
  });
  it("remains protected in an uncontested showdown and gains two Might", () => {
    const g = setup(),
      id = g.id("p1", akali, "board");
    g.playerOne.move([id], "battlefield:0");
    for (let i = 0; i < 20 && !g.state.showdown; i++) g.pass();
    expect(g.state.showdown?.combat).toBe(false);
    g.playerTwo.expectFailure(enemyChoice(g));
    g.settle({ showdown: true });
    expect(g.might(id)).toBe(6);
  });
  it("can be chosen in her combat", () => {
    const g = setup(true),
      id = g.id("p1", akali, "board");
    g.playerOne.move([id], "battlefield:0");
    for (let i = 0; i < 20 && !g.state.showdown; i++) g.pass();
    expect(g.state.showdown?.combat).toBe(true);
    const action = enemyChoice(g);
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p2", action).ok).toBe(true);
    g.act("p2", action);
    g.settle({ showdown: true });
    expect(g.might(id)).toBe(5);
  });
  it("does not lose protection during combat at another battlefield", () => {
    const g = setup(true, true);
    g.playerOne.move([g.id("p1", unit, "board")], "battlefield:1");
    for (let i = 0; i < 20 && !g.state.showdown; i++) g.pass();
    expect(g.state.showdown?.combat).toBe(true);
    g.playerTwo.expectFailure(enemyChoice(g));
  });
  it("does not gain Might for moving back to base and expires the battlefield bonus", () => {
    const g = setup(),
      id = g.id("p1", akali, "board");
    g.playerOne.move([id], "battlefield:0");
    g.settle({ showdown: true });
    g.playerOne.energy(2);
    g.playerOne.play(g.id("p1", flash, "hand"), { targets: [[id]] });
    g.settle({ showdown: true });
    expect(g.card(id).location).toBe("p1:base");
    expect(g.might(id)).toBe(6);
    g.playerOne.endTurn();
    g.settle({ showdown: true });
    expect(g.might(id)).toBe(4);
  });
});
