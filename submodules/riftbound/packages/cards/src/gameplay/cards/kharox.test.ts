import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
const kharox = "ven-114-166",
  rune = "ogn-166-298",
  unit = "ogn-088-298",
  small = "ogn-044-298",
  spell = "ogn-058-298",
  gear = "unl-138-219";
function setup(p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        board: [{ cardId: kharox }, ...Array.from({ length: 10 }, () => ({ cardId: rune }))],
        trash: [small],
      },
      p2: { deck: [unit, spell, gear, small], ...p2 },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function empower(g: RiftboundTestEngine) {
  g.playerOne.energy(6);
  g.playerOne.power(rune, 2);
  g.playerOne.activate(g.id("p1", kharox, "board"), 0);
  g.settle({ triggerOrder: "listed" });
}
function burn(g: RiftboundTestEngine) {
  empower(g);
  g.playerOne.chooseTargets([["p2"]]);
  g.settle({ triggerOrder: "listed" });
}
function replay(g: RiftboundTestEngine, id: string) {
  g.playerOne.chooseTargets([[id]], { payCost: true });
  expect(g.state.chain.length).toBeGreaterThan(0);
  g.settle({ triggerOrder: "listed" });
  expect(g.state.prompt?.type).toBe("finalizePlay");
  const action = { type: "play" as const, card: id };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  g.settle({ triggerOrder: "listed" });
}
describe("Kharox", () => {
  it("Burns three before choosing a newly trashed unit to play for free", () => {
    const g = setup();
    burn(g);
    expect(g.playerTwo.state.trash).toHaveLength(3);
    expect(g.playerTwo.state.deck).toHaveLength(1);
    const id = g.id("p2", unit, "trash");
    replay(g, id);
    expect(g.card(id)).toMatchObject({
      owner: "p2",
      controller: "p1",
      zone: "board",
      location: "p1:base",
    });
    expect(g.playerOne.state.energy).toBe(0);
    expect(g.playerOne.state.power.chaos).toBe(0);
  });
  it("can replay a unit already in the opponent's trash", () => {
    const g = setup({ trash: [small] });
    const id = g.id("p2", small, "trash");
    burn(g);
    replay(g, id);
    expect(g.card(id).controller).toBe("p1");
  });
  it("allows declining replay after Burn", () => {
    const g = setup();
    burn(g);
    g.playerOne.chooseTargets([], { payCost: false });
    g.settle({ triggerOrder: "listed" });
    expect(g.playerTwo.state.trash).toHaveLength(3);
    expect(g.playerOne.state.energy).toBe(0);
  });
  it("rejects itself as the opponent choice before Burn", () => {
    const g = setup();
    empower(g);
    g.playerOne.expectFailure({ type: "chooseTargets", targets: [["p1"]] });
    expect(g.playerTwo.state.trash).toHaveLength(0);
  });
  it("rejects spells, gear, and its controller's trash for replay", () => {
    const g = setup();
    burn(g);
    for (const id of [
      g.id("p2", spell, "trash"),
      g.id("p2", gear, "trash"),
      g.id("p1", small, "trash"),
    ])
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [[id]], payCost: true });
  });
  it("finishes when the opponent has no eligible unit", () => {
    const g = setup({ deck: [spell, gear, spell, small] });
    burn(g);
    if (g.state.prompt?.type === "targets") g.playerOne.chooseTargets([], { payCost: false });
    g.settle({ triggerOrder: "listed" });
    expect(g.playerTwo.state.trash).toHaveLength(3);
    expect(g.state.chain).toHaveLength(0);
  });
});
