import { afterEach, expect, it, vi } from "vitest";
import * as definitions from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine } from "./index.ts";

afterEach(() => vi.restoreAllMocks());

// Exercise Core 440 with an isolated activated instruction; no printed card is errataed.
it("Create puts fresh runes directly at the instructed player's base without channeling", () => {
  const gear = "sfd-095-221";
  const rune = "ogn-007-298";
  const getCard = definitions.getGameplayCard;
  vi.spyOn(definitions, "getGameplayCard").mockImplementation((id) =>
    id === gear
      ? {
          ...getCard(id),
          behavior: {
            effects: [],
            activated: [
              {
                effects: [
                  { type: "createRune", cardId: rune, ready: true },
                  { type: "createRune", cardId: rune, ready: false, player: "opponent" },
                ],
              },
            ],
          },
        }
      : getCard(id),
  );
  const game = new RiftboundTestEngine({
    p1: { board: [{ cardId: gear }], runeDeck: [rune] },
    p2: { runeDeck: [] },
  });
  const source = game.id("p1", gear);
  const before = game.state;
  game.playerOne.activate(source, 0);
  game.settle({ triggerOrder: "listed" });
  for (const owner of ["p1", "p2"] as const) {
    const id = game.id(owner, rune, "board");
    expect(before.cards[id]).toBeUndefined();
    expect(game.card(id)).toMatchObject({
      owner,
      controller: owner,
      location: `${owner}:base`,
      ready: owner === "p1",
      version: 0,
    });
    expect(game.state.players[owner].runeDeck).toEqual(before.players[owner].runeDeck);
    expect(game.state.events.filter((e) => e.card === id).map((e) => e.type)).toEqual([
      "runeCreated",
    ]);
  }
  game.power("p1", rune);
  expect(game.state.players.p1.power.fury).toBe(1);
  expect(game.state.players.p1.runeDeck).toHaveLength(before.players.p1.runeDeck.length + 1);
});
