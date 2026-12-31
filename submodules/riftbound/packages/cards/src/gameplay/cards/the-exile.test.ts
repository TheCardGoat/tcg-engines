import { describe, expect, it } from "vitest";

import { exile, unit, setup, settle, fund } from "../testing/exile-blade.ts";

describe("The Exile", () => {
  for (const printing of [exile, "rad-173-167"])
    it.each(["p1:base", "battlefield:0"] as const)(
      printing + " readies unit plays only at controlled battlefields: %s",
      (location) => {
        const g = setup({
          legend: printing,
          hand: [unit],
          board: [{ cardId: unit, location: "battlefield:0" }],
        });
        const target = g.id("p1", unit, "hand");
        fund(g, unit);
        g.playerOne.play(target, { location });
        settle(g);
        expect(g.state.cards[target].ready).toBe(location === "battlefield:0");
      },
    );
  it.each([
    ["ogn-176-298", false],
    ["sfd-093-221", true],
  ] as const)(
    "does not ready a unit played to an open or enemy battlefield: %s",
    (cardId, enemy) => {
      const g = setup(
        { legend: exile, hand: [cardId] },
        { board: enemy ? [{ cardId: unit, location: "battlefield:0" }] : [] },
      );
      const target = g.id("p1", cardId, "hand");
      fund(g, cardId);
      g.playerOne.play(target, { location: "battlefield:0" });
      settle(g);
      expect(g.state.cards[target].ready).toBe(false);
    },
  );
  it.each([false, true])(
    "readies a Mech played at its controlled battlefield, including queued token plays: %s",
    (queued) => {
      const smith = "rad-049-167",
        g = setup({
          legend: exile,
          hand: [smith],
          board: [
            { cardId: unit, location: "battlefield:0" },
            ...(queued ? [{ cardId: "sfd-029-221" }] : []),
          ],
        });
      fund(g, smith);
      g.playerOne.play(g.id("p1", smith, "hand"), { location: "battlefield:0" });
      settle(g);
      if (queued) {
        const prompt = g.state.prompt;
        expect(prompt?.type).toBe("finalizePlay");
        if (prompt?.type !== "finalizePlay") throw new Error("Missing token");
        g.playerOne.play(prompt.pending.card);
        settle(g);
      }
      expect(g.state.cards[g.id("p1", smith, "board")].ready).toBe(true);
      expect(g.state.cards[g.id("p1", "token:mech", "board")]).toMatchObject({
        ready: true,
        location: "battlefield:0",
      });
    },
  );
  it("does not grant ready entry to an opponent's replayed unit", () => {
    const breach = "ven-066-166",
      g = setup(
        { legend: exile, hand: [breach] },
        { board: [{ cardId: unit, location: "battlefield:0" }] },
      );
    const target = g.id("p2", unit, "board");
    fund(g, breach);
    g.playerOne.play(g.id("p1", breach, "hand"), { targets: [[target]] });
    settle(g);
    g.playerTwo.play(target, { location: "battlefield:0" });
    settle(g);
    expect(g.state.cards[target]).toMatchObject({ ready: false, controller: "p2" });
  });
});
