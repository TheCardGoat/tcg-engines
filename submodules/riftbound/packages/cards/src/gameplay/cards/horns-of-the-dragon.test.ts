import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, keyword } from "../../../../engine/src/index.ts";
const horns = "ven-118-166",
  small = "ogn-044-298",
  attacker = "ogn-088-298";
function fight() {
  const g = new RiftboundTestEngine(
    {
      p1: { board: [{ cardId: attacker }] },
      p2: {
        board: [
          { cardId: horns, location: "battlefield:0" },
          { cardId: small, location: "battlefield:0" },
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  g.playerOne.move([g.id("p1", attacker, "board")], "battlefield:0");
  for (let i = 0; i < 20 && !g.state.prompt; i++) g.pass();
  return g;
}
describe("Horns of the Dragon", () => {
  it("requires lethal assignment to Tank before its companion", () => {
    const g = fight(),
      tank = g.id("p2", horns, "board"),
      other = g.id("p2", small, "board");
    expect(g.state.prompt).toMatchObject({ type: "damage", player: "p1", amount: 8 });
    expect(keyword(g.state, g.state.cards[tank], "tank")).toBe(1);
    const before = g.state;
    g.playerOne.expectFailure({ type: "assignDamage", order: [other, tank] });
    expect(g.state).toEqual(before);
    const action = { type: "assignDamage" as const, order: [tank, other] };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    expect(g.state.showdown?.assignments.p1).toMatchObject({ [tank]: 6, [other]: 2 });
  });
});
