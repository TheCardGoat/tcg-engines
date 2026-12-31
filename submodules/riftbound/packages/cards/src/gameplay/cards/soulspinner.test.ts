import { describe, expect, it } from "vitest";
import {
  RiftboundTestEngine,
  applyAction,
  keyword,
  suggestedActions,
} from "../../../../engine/src/index.ts";
const spinner = "ven-123-166",
  unit = "ogn-219-298",
  rune = "ogn-214-298",
  spell = "ogn-058-298";
function setup() {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [spell],
        board: [{ cardId: unit }, ...Array.from({ length: 2 }, () => ({ cardId: rune }))],
      },
      p2: {
        hand: [spinner],
        board: [
          { cardId: unit, location: "battlefield:0" },
          ...Array.from({ length: 3 }, () => ({ cardId: rune })),
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}
function respond(g: RiftboundTestEngine) {
  g.playerOne.energy(2);
  g.playerOne.play(g.id("p1", spell, "hand"), { targets: [[g.id("p1", unit, "board")]] });
  if (g.state.priority !== "p2") g.pass();
  g.playerTwo.energy(3);
}
describe("Soulspinner", () => {
  it("Ambushes during an opposing spell's response window without resolving that spell", () => {
    const g = setup();
    respond(g);
    const id = g.id("p2", spinner, "hand");
    const action = { type: "play" as const, card: id, location: "battlefield:0" as const };
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p2", action).ok).toBe(true);
    expect([...suggestedActions(g.state, "p2")]).toContainEqual(expect.objectContaining(action));
    g.act("p2", action);
    expect(g.card(id)).toMatchObject({
      zone: "board",
      location: "battlefield:0",
      ready: false,
    });
    expect(g.state.chain).toHaveLength(1);
    expect(keyword(g.state, g.card(id), "ambush")).toBe(1);
    expect(g.playerTwo.state.energy).toBe(0);
  });
  it.each(["p2:base", "battlefield:1"] as const)(
    "rejects an ineligible reaction destination %s atomically",
    (location) => {
      const g = setup();
      respond(g);
      const before = g.state;
      g.playerTwo.expectFailure({ type: "play", card: g.id("p2", spinner, "hand"), location });
      expect(g.state).toEqual(before);
    },
  );
  it("can be played normally to base on its controller's turn", () => {
    const g = setup();
    g.playerOne.endTurn();
    g.playerTwo.energy(3);
    const id = g.id("p2", spinner, "hand");
    g.playerTwo.play(id);
    expect(g.card(id)).toMatchObject({ zone: "board", location: "p2:base", ready: false });
  });
});
