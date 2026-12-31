import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const unit = "ven-080-166",
  gear = "ogn-090-298",
  big = "ogn-017-298",
  rune = "ogn-126-298",
  discipline = "ogn-058-298",
  retreat = "ogn-104-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [discipline, retreat, "sfd-066-221"],
        board: [
          { cardId: unit },
          { cardId: gear },
          ...Array.from({ length: 6 }, () => ({ cardId: rune })),
        ],
      },
      p2: { board: [{ cardId: gear }, { cardId: big }] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function conquer(g: RiftboundTestEngine) {
  g.playerOne.move([g.id("p1", unit, "board")], "battlefield:0");
  for (let i = 0; i < 20 && !g.state.prompt; i++) g.pass();
  expect(g.state.prompt?.type).toBe("targets");
}
describe("Noxian Demolitionist", () => {
  it.each(["p1", "p2"] as const)(
    "optionally kills %s's gear at the exact cost threshold",
    (player) => {
      const g = setup(),
        id = g.id(player, gear, "board");
      conquer(g);
      const action = { type: "chooseTargets" as const, targets: [[id]], payCost: true };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle({ triggerOrder: "listed" });
      expect(g.card(id).zone).toBe("trash");
    },
  );
  it("can decline the kill", () => {
    const g = setup();
    conquer(g);
    g.playerOne.chooseTargets([], { payCost: false });
    g.settle({ triggerOrder: "listed" });
    expect(g.playerTwo.state.trash).toHaveLength(0);
  });
  it("rejects gear exceeding current Might", () => {
    const g = setup();
    conquer(g);
    g.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[g.id("p2", big, "board")]],
      payCost: true,
    });
  });
  it("uses increased Might to choose a more expensive gear", () => {
    const g = setup(),
      id = g.id("p1", unit, "board"),
      target = g.id("p2", big, "board");
    g.playerOne.energy(2);
    g.playerOne.play(g.id("p1", discipline, "hand"), { targets: [[id]] });
    g.settle({ triggerOrder: "listed" });
    conquer(g);
    g.playerOne.chooseTargets([[target]], { payCost: true });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(target).zone).toBe("trash");
  });
  it("rechecks a reduced Might before killing gear", () => {
    const g = setup(),
      id = g.id("p1", unit, "board"),
      target = g.id("p2", big, "board");
    g.playerOne.energy(4);
    g.playerOne.play(g.id("p1", discipline, "hand"), { targets: [[id]] });
    g.settle({ triggerOrder: "listed" });
    conquer(g);
    g.playerOne.chooseTargets([[target]], { payCost: true });
    g.playerOne.play(g.id("p1", "sfd-066-221", "hand"), { targets: [[id]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(target).zone).toBe("board");
  });
  it("cannot use a departed source's Might during resolution", () => {
    const g = setup(),
      id = g.id("p1", unit, "board"),
      target = g.id("p2", gear, "board");
    g.playerOne.energy(1);
    conquer(g);
    g.playerOne.chooseTargets([[target]], { payCost: true });
    g.playerOne.play(g.id("p1", retreat, "hand"), { targets: [[id]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).zone).toBe("hand");
    expect(g.card(target).zone).toBe("board");
  });
});
