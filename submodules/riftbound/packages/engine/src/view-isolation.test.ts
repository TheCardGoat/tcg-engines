import { describe, expect, it } from "vitest";
import { projectGame, RiftboundTestEngine } from "./index.ts";

describe("projection state isolation", () => {
  it.each(["p1", "p2", undefined] as const)(
    "isolates pending-play costs and locations for viewer %s",
    (viewer) => {
      const game = new RiftboundTestEngine({ p1: { hand: ["ogn-219-298"] } });
      const state = game.state;
      const card = state.cards[state.players.p1.hand[0]];
      state.pendingPlays = [
        {
          id: "pending:test",
          order: 0,
          controller: "p1",
          card: card.id,
          original: structuredClone(card),
          cost: { energy: 2, power: 1, domains: ["order"] },
          locationRequirements: [{ oneOf: ["p1:base", "battlefield:0"] }],
        },
      ];
      const before = structuredClone(state);

      const view = projectGame(state, viewer);
      const cost = view.pendingPlays[0].cost!;
      cost.energy = 99;
      const requirement = view.pendingPlays[0].locationRequirements[0];
      if (typeof requirement !== "string") requirement.oneOf.length = 0;

      expect(state).toEqual(before);
      expect(projectGame(state, viewer).pendingPlays[0].cost?.energy).toBe(2);
    },
  );
});
