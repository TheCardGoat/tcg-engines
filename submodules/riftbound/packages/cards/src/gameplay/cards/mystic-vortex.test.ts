import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction } from "../../../../engine/src/index.ts";
const vortex = "ven-160-166",
  unit = "ogn-219-298",
  rune = "ogn-089-298",
  reaction = "ogn-095-298",
  hidden = "ven-097-166";
function setup(card = reaction) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [card],
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit },
          ...Array.from({ length: 8 }, () => ({ cardId: rune })),
        ],
      },
      p2: { board: [{ cardId: unit }] },
    },
    [vortex, "ogn-278-298"],
  );
}
function move(g: RiftboundTestEngine, field: "battlefield:0" | "battlefield:1") {
  const id = g.ids("p1", unit, "board").find((id) => g.card(id).location === "p1:base")!;
  g.playerOne.move([id], field);
}
function cast(g: RiftboundTestEngine) {
  return {
    type: "play" as const,
    card: g.id("p1", reaction, "hand"),
    targets: [[g.id("p1", unit, "board")]],
  };
}
describe("Mystic Vortex", () => {
  it("does not tax Action cards during its showdown", () => {
    const g = setup("ogn-005-298");
    g.playerOne.endTurn();
    g.playerTwo.move([g.id("p2", unit, "board")], "battlefield:0");
    if (g.state.priority !== "p1") g.pass();
    g.playerOne.energy(4);
    g.playerOne.play(g.id("p1", "ogn-005-298", "hand"), { targets: [[g.id("p2", unit, "board")]] });
    expect(g.playerOne.state.power.mind ?? 0).toBe(0);
  });
  it.each(["none", "battlefield:1"] as const)(
    "does not tax Reactions outside its showdown (%s)",
    (where) => {
      const g = setup();
      if (where !== "none") move(g, where);
      g.playerOne.energy(1);
      g.act("p1", cast(g));
      expect(g.playerOne.state.power.mind ?? 0).toBe(0);
    },
  );
  it("charges universal Power during a showdown here, even for a remote target", () => {
    const g = setup();
    g.playerOne.endTurn();
    g.playerTwo.move([g.id("p2", unit, "board")], "battlefield:0");
    if (g.state.priority !== "p1") g.pass();
    g.playerOne.energy(1);
    const target = g.ids("p1", unit, "board").find((id) => g.card(id).location === "p1:base")!,
      a = { ...cast(g), targets: [[target]] },
      before = g.state;
    g.playerOne.expectFailure(a);
    expect(g.state).toEqual(before);
    g.playerOne.power(rune);
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", a).ok).toBe(true);
    g.act("p1", a);
    expect(g.playerOne.state.power.mind ?? 0).toBe(0);
  });
  it.each(["ven-123-166", "sfd-064-221"])(
    "taxes Reaction granted by Ambush or Quick-Draw (%s)",
    (card) => {
      const g = setup(card);
      g.playerOne.endTurn();
      g.playerTwo.move([g.id("p2", unit, "board")], "battlefield:0");
      if (g.state.priority !== "p1") g.pass();
      g.playerOne.energy(card === "ven-123-166" ? 3 : 1);
      const a = {
        type: "play" as const,
        card: g.id("p1", card, "hand"),
        ...(card === "ven-123-166" ? { location: "battlefield:0" as const } : {}),
      };
      g.playerOne.expectFailure(a);
      g.playerOne.power(rune);
      g.act("p1", a);
    },
  );
  it("charges the increase when a Hidden unit ignores its base cost", () => {
    const g = setup(hidden),
      id = g.id("p1", hidden, "hand");
    g.playerOne.power(rune);
    g.playerOne.hide(id, "battlefield:0");
    g.playerOne.endTurn();
    g.playerTwo.move([g.id("p2", unit, "board")], "battlefield:0");
    if (g.state.priority !== "p1") g.pass();
    const a = { type: "play" as const, card: id };
    g.playerOne.expectFailure(a);
    g.playerOne.power(rune);
    g.act("p1", a);
    expect(g.playerOne.state.energy).toBe(0);
    expect(g.card(id).zone).toBe("board");
  });
});
