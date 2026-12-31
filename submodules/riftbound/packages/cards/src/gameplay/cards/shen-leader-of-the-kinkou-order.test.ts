import { describe, expect, it } from "vitest";
import { RiftboundTestEngine, might, applyAction } from "../../../../engine/src/index.ts";
import { shen, unit, gear, settle } from "../testing/shen-hold.ts";

describe("does not count remote", () => {
  it("does not count remote friendly units or gear here", () => {
    const g = new RiftboundTestEngine(
      {
        p1: {
          board: [
            { cardId: shen, location: "battlefield:0" },
            { cardId: gear, location: "battlefield:0" },
            { cardId: unit },
          ],
        },
      },
      ["ogn-278-298", "ogn-297-298"],
    );
    g.playerOne.endTurn();
    settle(g);
    g.playerTwo.endTurn();
    settle(g);
    expect(g.state.players.p1.points).toBe(1);
  });
  it("gains Shield Might only while defending", () => {
    const g = new RiftboundTestEngine(
        {
          p1: { board: [{ cardId: unit }] },
          p2: { board: [{ cardId: shen, location: "battlefield:0" }] },
        },
        ["ogn-278-298", "ogn-297-298"],
      ),
      id = g.id("p2", shen, "board");
    expect(might(g.state, g.state.cards[id])).toBe(7);
    g.playerOne.move([g.id("p1", unit, "board")], "battlefield:0");
    expect(might(g.state, g.state.cards[id])).toBe(8);
  });
  it.each([0, 1, 2])(
    "scores an additional point only with exactly one other friendly unit (%i)",
    (count) => {
      const g = new RiftboundTestEngine(
        {
          p1: {
            board: [
              { cardId: shen, location: "battlefield:0" },
              ...Array.from({ length: count }, () => ({
                cardId: unit,
                location: "battlefield:0" as const,
              })),
            ],
          },
        },
        ["ogn-278-298", "ogn-297-298"],
      );
      g.playerOne.endTurn();
      settle(g);
      g.playerTwo.endTurn();
      if (count === 1) {
        expect(g.state.chain.length).toBeGreaterThan(0);
        expect(
          applyAction(JSON.parse(JSON.stringify(g.state)), g.state.priority, { type: "pass" }).ok,
        ).toBe(true);
      }
      settle(g);
      expect(g.state.players.p1.points).toBe(1 + Number(count === 1));
    },
  );
});
