import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const gear = "ven-073-166",
  unit = "ogn-219-298",
  other = "ogn-044-298",
  body = "ogn-126-298",
  calm = "ogn-042-298",
  charm = "ogn-043-298",
  ride = "ogn-173-298",
  chaos = "ogn-166-298",
  swap = "sfd-011-221";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [ride, swap],
        board: [
          { cardId: gear },
          { cardId: unit },
          { cardId: other },
          { cardId: chaos },
          ...Array.from({ length: 8 }, () => ({ cardId: body })),
        ],
      },
      p2: { hand: [charm], board: Array.from({ length: 4 }, () => ({ cardId: calm })) },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function equip(g: RiftboundTestEngine) {
  g.playerOne.power(body);
  g.playerOne.activate(g.id("p1", gear, "board"), 0, { targets: [[g.id("p1", unit, "board")]] });
  g.settle({ triggerOrder: "listed" });
}
function enemyCharm(g: RiftboundTestEngine, id: string) {
  g.playerOne.endTurn();
  g.settle({ triggerOrder: "listed" });
  g.playerTwo.energy(1);
  g.playerTwo.power(calm);
  const action = {
    type: "play" as const,
    card: g.id("p2", charm, "hand"),
    targets: [[id]],
    destinations: ["battlefield:0" as const],
  };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p2", action).ok).toBe(true);
  g.act("p2", action);
  g.settle({ triggerOrder: "listed" });
}
describe("Jagged Cutlass", () => {
  it("grants +2 Might and prevents enemy spell movement without forbidding the target", () => {
    const g = setup(),
      id = g.id("p1", unit, "board");
    equip(g);
    expect(g.might(id)).toBe(6);
    enemyCharm(g, id);
    expect(g.card(id).location).toBe("p1:base");
    expect(g.state.showdown).toBeUndefined();
  });
  it("does not protect a unit while unattached", () => {
    const g = setup(),
      id = g.id("p1", unit, "board");
    enemyCharm(g, id);
    expect(g.card(id).location).toBe("battlefield:0");
  });
  it("allows the bearer's controller to move it with a spell", () => {
    const g = setup(),
      id = g.id("p1", unit, "board");
    equip(g);
    g.playerOne.energy(2);
    g.playerOne.power(chaos);
    g.playerOne.play(g.id("p1", ride, "hand"), {
      targets: [[id]],
      destinations: ["battlefield:0"],
    });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).location).toBe("battlefield:0");
  });
  it("prevents movement from an enemy triggered ability", () => {
    const g = new RiftboundTestEngine(
        {
          p1: { board: [{ cardId: gear }, { cardId: unit }, { cardId: body }] },
          p2: {
            hand: ["ogn-067-298"],
            board: [
              { cardId: other, location: "battlefield:0" },
              ...Array.from({ length: 7 }, () => ({ cardId: calm })),
            ],
          },
        },
        ["ogn-278-298", "ogn-297-298"],
      ),
      id = g.id("p1", unit, "board");
    equip(g);
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    g.playerTwo.energy(5);
    g.playerTwo.power(calm);
    g.playerTwo.play(g.id("p2", "ogn-067-298", "hand"), { location: "battlefield:0" });
    g.playerTwo.chooseTargets([[id]], { payCost: true });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).location).toBe("p1:base");
  });
  it("allows ordinary movement", () => {
    const g = setup(),
      id = g.id("p1", unit, "board");
    equip(g);
    g.playerOne.move([id], "battlefield:0");
    expect(g.card(id).location).toBe("battlefield:0");
  });
  it("removes protection from the former bearer after reattachment", () => {
    const g = setup(),
      id = g.id("p1", unit, "board"),
      next = g.id("p1", other, "board");
    equip(g);
    g.playerOne.energy(2);
    g.playerOne.play(g.id("p1", swap, "hand"), { targets: [[next], [g.id("p1", gear, "board")]] });
    g.settle({ triggerOrder: "listed" });
    g.playerOne.chooseOption(0);
    g.settle({ triggerOrder: "listed" });
    enemyCharm(g, id);
    expect(g.card(id).location).toBe("battlefield:0");
    expect(g.card(g.id("p1", gear, "board")).attachedTo?.id).toBe(next);
  });
});
