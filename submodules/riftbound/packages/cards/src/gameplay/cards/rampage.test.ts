import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const rampage = "ven-083-166",
  unit = "ogn-219-298",
  body = "ogn-126-298",
  calm = "ogn-042-298",
  retreat = "ogn-104-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [rampage],
        board: [
          { cardId: unit },
          ...Array.from({ length: 5 }, () => ({ cardId: body })),
          { cardId: calm },
        ],
      },
      p2: { hand: [retreat], board: [{ cardId: unit }, { cardId: calm }] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function action(g: RiftboundTestEngine, paid = false) {
  return {
    type: "play" as const,
    card: g.id("p1", rampage, "hand"),
    targets: [[g.id("p1", unit, "board")], [g.id("p2", unit, "board")]],
    payAdditional: paid,
  };
}
describe("Rampage", () => {
  it("fights between bases without paying the optional cost", () => {
    const g = setup(),
      a = action(g);
    g.playerOne.energy(3);
    g.act("p1", a);
    g.settle({ triggerOrder: "listed" });
    for (const id of a.targets.flat()) expect(g.card(id).zone).toBe("trash");
    expect(g.state.showdown).toBeUndefined();
  });
  it("adds Might before both units deal damage", () => {
    const g = setup(),
      a = action(g, true),
      id = a.targets[0][0];
    g.playerOne.energy(3);
    g.playerOne.power(body);
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", a).ok).toBe(true);
    g.act("p1", a);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id)).toMatchObject({ zone: "board", damage: 4 });
    expect(g.might(id)).toBe(6);
    expect(g.card(a.targets[1][0]).zone).toBe("trash");
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.might(id)).toBe(4);
  });
  it("requires Body Power for the optional cost", () => {
    const g = setup();
    g.playerOne.energy(3);
    g.playerOne.power(calm);
    g.playerOne.expectFailure(action(g, true));
    expect(g.playerOne.state.energy).toBe(3);
  });
  it("rejects reversed allegiance", () => {
    const g = setup(),
      a = action(g);
    g.playerOne.energy(3);
    g.playerOne.expectFailure({ ...a, targets: [a.targets[1], a.targets[0]] });
  });
  it("still gives the bonus but cannot fight when the enemy leaves in response", () => {
    const g = setup(),
      a = action(g, true),
      id = a.targets[0][0],
      enemy = a.targets[1][0];
    g.playerOne.energy(3);
    g.playerOne.power(body);
    g.act("p1", a);
    g.pass();
    g.playerTwo.energy(1);
    g.playerTwo.play(g.id("p2", retreat, "hand"), { targets: [[enemy]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(enemy).zone).toBe("hand");
    expect(g.card(id).damage).toBe(0);
    expect(g.might(id)).toBe(6);
  });
});
