import { describe, expect, it } from "vitest";

import { RiftboundTestEngine, projectGame } from "../../../../engine/src/index.ts";

import { fields, settle } from "../testing/deck-inspection.ts";

describe("Dazzling Aurora", () => {
  it("Dazzling Aurora publicly reveals through the first unit and stops before the next card", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [{ cardId: "ogn-160-298" }],
          deck: ["ogn-095-298", "ogn-050-298", "ogn-162-298", "ogn-219-298"],
        },
      },
      fields,
    );
    const original = game.state.players.p1.deck;
    game.playerOne.endTurn();
    settle(game);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    expect(game.state.players.p1.deck[0]).toBe(original[3]);
    expect(game.state.events.filter((e) => e.type === "revealed").map((e) => e.card)).toEqual(
      original.slice(0, 3),
    );
    expect(
      projectGame(game.state, "p2").events.find(
        (e) => e.type === "revealed" && e.card === original[0],
      )?.cardId,
    ).toBe("ogn-095-298");
    game.playerOne.play(original[2]);
    expect(game.state.cards[original[2]]).toMatchObject({ zone: "board", controller: "p1" });
    expect(game.state.turnPlayer).toBe("p2");
  });
  it("Dazzling Aurora with no unit reveals and recycles the whole deck without burning out", () => {
    const game = new RiftboundTestEngine(
      { p1: { board: [{ cardId: "ogn-160-298" }], deck: ["ogn-095-298", "ogn-050-298"] } },
      fields,
    );
    const original = game.state.players.p1.deck;
    game.playerOne.endTurn();
    settle(game);
    expect(new Set(game.state.players.p1.deck)).toEqual(new Set(original));
    expect(game.state.events.filter((e) => e.type === "revealed")).toHaveLength(2);
    expect(game.state.events.filter((e) => e.type === "burnout")).toHaveLength(0);
    expect(game.state.pendingPlays ?? []).toEqual([]);
  });
});
