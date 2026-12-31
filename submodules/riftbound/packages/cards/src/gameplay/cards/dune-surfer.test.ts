import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, keyword } from "../../../../engine/src/index.ts";
const surfer = "ven-004-166",
  tank = "ogn-054-298",
  normal = "ogn-044-298",
  backline = "ogn-068-298";
function setup(location: "p1:base" | "battlefield:1" = "p1:base") {
  return new RiftboundTestEngine(
    {
      p1: { board: [{ cardId: surfer, location }, { cardId: tank }] },
      p2: {
        board: [
          { cardId: normal, location: "battlefield:0" },
          { cardId: tank, location: "battlefield:0" },
          { cardId: backline, location: "battlefield:0" },
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}
function attack(g: RiftboundTestEngine, withSurfer: boolean) {
  g.playerOne.move(
    [g.id("p1", tank, "board"), ...(withSurfer ? [g.id("p1", surfer, "board")] : [])],
    "battlefield:0",
  );
  for (let i = 0; i < 20 && !g.state.prompt; i++) g.pass();
  expect(g.state.prompt?.type).toBe("damage");
}
describe("Dune Surfer", () => {
  it("lets its controller assign to a non-Tank first without removing Tank", () => {
    const g = setup();
    attack(g, true);
    const tankId = g.id("p2", tank, "board"),
      first = g.id("p2", normal, "board");
    expect(keyword(g.state, g.card(tankId), "tank")).toBe(1);
    const action = {
      type: "assignDamage" as const,
      order: [first, tankId, g.id("p2", backline, "board")],
    };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    expect(g.state.showdown?.assignments.p1?.[first]).toBe(2);
  });
  it.each(["p1:base", "battlefield:1"] as const)("does not apply from %s", (location) => {
    const g = setup(location);
    attack(g, false);
    g.playerOne.expectFailure({
      type: "assignDamage",
      order: [
        g.id("p2", normal, "board"),
        g.id("p2", tank, "board"),
        g.id("p2", backline, "board"),
      ],
    });
  });
  it("still requires Backline-last", () => {
    const g = setup();
    attack(g, true);
    g.playerOne.expectFailure({
      type: "assignDamage",
      order: [
        g.id("p2", backline, "board"),
        g.id("p2", normal, "board"),
        g.id("p2", tank, "board"),
      ],
    });
  });
  it("does not let the opponent ignore Tank", () => {
    const g = setup();
    attack(g, true);
    g.playerOne.assignDamage([
      g.id("p2", normal, "board"),
      g.id("p2", tank, "board"),
      g.id("p2", backline, "board"),
    ]);
    expect(g.state.prompt).toMatchObject({ type: "damage", player: "p2" });
    g.playerTwo.expectFailure({
      type: "assignDamage",
      order: [g.id("p1", surfer, "board"), g.id("p1", tank, "board")],
    });
  });
});
