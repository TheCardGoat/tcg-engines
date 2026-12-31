import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, keyword } from "../../../../engine/src/index.ts";
import { expectCombatMightKeyword } from "../testing/keywords.ts";
const ferry = "rad-031-167",
  unit = "ogn-219-298",
  rune = "ogn-042-298";
function setup(cardId = unit) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [ferry],
        board: [
          { cardId, location: "battlefield:0", ready: false },
          { cardId: unit, location: "battlefield:1" },
          ...Array.from({ length: 4 }, () => ({ cardId: rune })),
        ],
      },
      p2: { board: [{ cardId: unit }] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function play(g: RiftboundTestEngine, location: "p1:base" | "battlefield:0" = "battlefield:0") {
  g.playerOne.energy(4);
  const id = g.id("p1", ferry, "hand");
  g.playerOne.play(id, { location });
  g.settle();
  return id;
}
describe("Stoic Ferryman", () => {
  it("gets Shield 3 only while defending", () => {
    expectCombatMightKeyword(ferry, "shield", 3);
  });
  it("moves another local exhausted unit to base without readying it", () => {
    const g = setup(),
      target = g.id("p1", unit, "board"),
      id = play(g);
    expect(keyword(g.state, g.card(id), "shield")).toBe(3);
    expect(g.state.prompt?.type).toBe("targets");
    const action = {
      type: "chooseTargets" as const,
      targets: [[target]],
    };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle();
    expect(g.card(target)).toMatchObject({ location: "p1:base", ready: false });
    expect(g.state.events.some((e) => e.type === "moved" && e.card === target)).toBe(true);
  });
  it("can decline its movement", () => {
    const g = setup(),
      target = g.id("p1", unit, "board");
    play(g);
    g.playerOne.chooseTargets([[]]);
    g.settle();
    expect(g.card(target).location).toBe("battlefield:0");
  });
  it("does not trigger from base", () => {
    const g = setup();
    play(g, "p1:base");
    expect(g.state.prompt).toBeUndefined();
    expect(g.state.chain).toHaveLength(0);
  });
  it("rejects itself, distant units, and enemy units", () => {
    const g = setup(),
      target = g.id("p1", unit, "board"),
      id = play(g);
    for (const invalid of [id, g.ids("p1", unit, "board")[1], g.id("p2", unit, "board")])
      g.playerOne.expectFailure({ type: "chooseTargets", targets: [[invalid]] });
  });
  it("respects a unit's prohibition against moving to base", () => {
    const g = setup("unl-111-219"),
      target = g.id("p1", "unl-111-219", "board");
    play(g);
    g.playerOne.chooseTargets([[target]]);
    g.settle();
    expect(g.card(target).location).toBe("battlefield:0");
  });
});
