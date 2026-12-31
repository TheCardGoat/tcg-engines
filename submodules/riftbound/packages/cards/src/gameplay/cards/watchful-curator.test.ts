import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, applyAction, keyword } from "../../../../engine/src/index.ts";
const curator = "rad-037-167",
  gear = "ogn-090-298",
  rune = "ogn-007-298",
  spell = "rad-013-167";
function setup(copies = 1) {
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [spell],
        board: [{ cardId: gear }, ...Array.from({ length: 8 }, () => ({ cardId: rune }))],
      },
      p2: {
        board: [
          ...Array.from({ length: copies }, () => ({ cardId: curator })),
          { cardId: gear },
          { cardId: "token:bomb", location: "battlefield:0" },
        ],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

describe("Watchful Curator", () => {
  it.each([1, 2])("requires %i extra Power for enemy gear", (copies) => {
    const g = setup(copies),
      target = g.id("p2", gear, "board"),
      card = g.id("p1", spell, "hand");
    expect(keyword(g.state, g.card(target), "deflect")).toBe(copies);
    expect(keyword(g.state, g.card(g.id("p2", "token:bomb", "board")), "deflect")).toBe(copies);
    expect(keyword(g.state, g.card(g.id("p2", curator, "board")), "deflect")).toBe(0);
    expect(keyword(g.state, g.card(g.id("p1", gear, "board")), "deflect")).toBe(0);
    g.playerOne.energy(3);
    g.playerOne.power(rune, copies);
    const action = { type: "play" as const, card, modes: [1], targets: [[target]] };
    g.playerOne.expectFailure(action);
    g.playerOne.power(rune);
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle();
    expect(g.card(target).zone).toBe("trash");
  });
  it("does not tax friendly targeting", () => {
    const g = new RiftboundTestEngine({
      p1: {
        hand: [spell],
        board: [
          { cardId: curator },
          { cardId: gear },
          ...Array.from({ length: 4 }, () => ({ cardId: rune })),
        ],
      },
    });
    const target = g.id("p1", gear, "board");
    expect(keyword(g.state, g.card(target), "deflect")).toBe(1);
    g.playerOne.energy(3);
    g.playerOne.power(rune);
    g.playerOne.play(g.id("p1", spell, "hand"), { modes: [1], targets: [[target]] });
    g.settle();
    expect(g.card(target).zone).toBe("trash");
  });
  it("loses its aura when the source dies", () => {
    const h = new RiftboundTestEngine({
      p1: {
        hand: ["ogn-229-298"],
        board: Array.from({ length: 12 }, () => ({ cardId: "ogn-214-298" })),
      },
      p2: { board: [{ cardId: curator }, { cardId: gear }] },
    });
    const observer = h.id("p2", curator, "board"),
      protectedGear = h.id("p2", gear, "board");
    expect(keyword(h.state, h.card(protectedGear), "deflect")).toBe(1);
    h.playerOne.energy(4);
    h.playerOne.power("ogn-214-298", 2);
    h.playerOne.play(h.id("p1", "ogn-229-298", "hand"), { targets: [[observer]] });
    h.settle();
    expect(h.card(observer).zone).toBe("trash");
    expect(keyword(h.state, h.card(protectedGear), "deflect")).toBe(0);
  });
});
