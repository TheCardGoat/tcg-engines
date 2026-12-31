import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const legend = "ven-145-166",
  mother = "ven-032-166",
  rune = "ogn-089-298",
  heron = "ven-044-166";
function setup() {
  return new RiftboundTestEngine({
    p1: {
      legend,
      hand: [heron, "ogn-219-298"],
      board: [{ cardId: mother }, ...Array.from({ length: 12 }, () => ({ cardId: rune }))],
    },
  });
}

describe("Curator of the Sands", () => {
  it("uses base activation Energy even when the full cost is discounted", () => {
    const g = setup();
    g.playerOne.energy(2);
    g.playerOne.activate(g.id("p1", mother, "board"), 0);
    g.settle();
    expect(g.state.prompt?.type).toBe("targets");
    const targets = g.ids("p1", rune, "board").filter((id) => !g.card(id).ready);
    const a = { type: "chooseTargets" as const, targets: [targets], payCost: true };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", a).ok).toBe(true);
    g.act("p1", a);
    expect(g.card(g.id("p1", legend, "legend")).ready).toBe(false);
    expect(targets.every((id) => !g.card(id).ready)).toBe(true);
    g.settle();
    expect(targets.every((id) => g.card(id).ready)).toBe(true);
  });
  it("triggers for a seven-Energy unit and allows declining", () => {
    const g = setup();
    g.playerOne.energy(7);
    g.playerOne.play(g.id("p1", heron, "hand"));
    g.settle();
    expect(g.state.prompt?.type).toBe("targets");
    g.playerOne.chooseTargets([], { payCost: false });
    g.settle();
    expect(g.card(g.id("p1", legend, "legend")).ready).toBe(true);
  });
  it("does not trigger for lower-cost cards", () => {
    const g = setup();
    g.playerOne.energy(4);
    g.playerOne.play(g.id("p1", "ogn-219-298", "hand"));
    g.settle();
    expect(g.state.prompt).toBeUndefined();
  });
  it("recognizes expensive gear but not its free activated ability", () => {
    const gear = "sfd-168-221";
    const g = new RiftboundTestEngine({
      p1: {
        legend,
        hand: [gear],
        board: Array.from({ length: 9 }, () => ({ cardId: "ogn-214-298" })),
      },
    });
    g.playerOne.energy(7);
    g.playerOne.power("ogn-214-298");
    g.playerOne.play(g.id("p1", gear, "hand"));
    g.settle();
    expect(g.state.prompt?.type).toBe("targets");
    g.playerOne.chooseTargets([], { payCost: false });
    g.settle();
    g.playerOne.activate(g.id("p1", gear, "board"), 0);
    g.settle();
    for (let i = 0; i < 3; i++) g.playerOne.chooseLocation("p1:base");
    g.settle();
    expect(g.state.prompt).toBeUndefined();
  });
  it("excludes spells even when their printed Energy cost is seven", () => {
    const spell = "ogn-123-298";
    const g = new RiftboundTestEngine({
      p1: { legend, hand: [spell], board: Array.from({ length: 10 }, () => ({ cardId: rune })) },
    });
    g.playerOne.energy(7);
    g.playerOne.power(rune, 2);
    g.playerOne.play(g.id("p1", spell, "hand"));
    g.settle();
    expect(g.state.prompt).toBeUndefined();
  });
  it("rejects more than two runes and non-runes", () => {
    const g = setup();
    g.playerOne.activate(g.id("p1", mother, "board"), 0);
    g.settle();
    g.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [g.ids("p1", rune, "board").slice(0, 3)],
      payCost: true,
    });
    g.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[g.id("p1", mother, "board")]],
      payCost: true,
    });
    g.playerOne.chooseTargets([[]], { payCost: true });
    g.settle();
    expect(g.card(g.id("p1", legend, "legend")).ready).toBe(false);
  });
});
