import { afterEach, expect, it, vi } from "vitest";
import * as definitions from "@tcg/riftbound-cards/gameplay";
import type { Effect } from "@tcg/riftbound-types";
import { projectGame, RiftboundTestEngine } from "./index.ts";
const maker = "sfd-095-221",
  retreat = "ogn-104-298",
  unit = "ogn-219-298",
  recruit = "ogn-271-298";
afterEach(() => vi.restoreAllMocks());
function setup(effects: Effect[]) {
  const original = definitions.getGameplayCard;
  vi.spyOn(definitions, "getGameplayCard").mockImplementation((id) =>
    id === maker
      ? {
          ...original(id),
          behavior: { effects: [], activated: [{ effects }] },
        }
      : original(id),
  );
  const game = new RiftboundTestEngine({
    p1: { board: [{ cardId: maker }, { cardId: unit }, { cardId: "ogn-007-298" }], deck: [unit] },
  });
  game.playerOne.activate(game.id("p1", maker), 0);
  game.settle({ triggerOrder: "listed" });
  return game;
}
it("Retreat created in hand stays private and can later be played with its ordinary cost and target", () => {
  const game = setup([{ type: "createCardInPile", cardId: retreat, destination: "hand" }]);
  const spell = game.id("p1", retreat, "hand"),
    target = game.id("p1", unit, "board");
  expect(game.card(spell)).toMatchObject({ version: 0, owner: "p1", controller: "p1" });
  expect(projectGame(game.state, "p1").players.p1.hand).toContainEqual(
    expect.objectContaining({ id: spell }),
  );
  for (const viewer of [undefined, "p2"] as const)
    expect(JSON.stringify(projectGame(game.state, viewer))).not.toContain(JSON.stringify(spell));
  const created = game.state.events.find((e) => e.type === "cardCreated");
  expect(created).toBeDefined();
  expect(created).not.toHaveProperty("cardId");
  expect(game.state.players.p1.cardsDrawnThisTurn ?? 0).toBe(0);
  expect(game.state.chain).toHaveLength(0);
  game.energy("p1", 1);
  game.playerOne.play(spell, { targets: [[target]] });
  game.settle({ triggerOrder: "listed" });
  expect(game.card(target).zone).toBe("hand");
  expect(game.card(spell).zone).toBe("trash");
});
it("explicit creation preserves deck order and a token created in trash immediately ceases", () => {
  const game = setup([
    { type: "createCardInPile", cardId: retreat, destination: "deckBottom" },
    { type: "createCardInPile", cardId: maker, destination: "deckTop" },
    { type: "createCardInPile", cardId: unit, destination: "banished", player: "opponent" },
    { type: "createCardInPile", cardId: retreat, destination: "trash" },
    { type: "createCardInPile", cardId: recruit, destination: "trash" },
  ]);
  expect(game.state.players.p1.deck.map((id) => game.card(id).cardId)).toEqual([
    maker,
    unit,
    retreat,
  ]);
  expect(game.state.players.p1.trash.map((id) => game.card(id).cardId)).toEqual([retreat]);
  expect(game.card(game.id("p2", unit, "banished"))).toMatchObject({ version: 0, owner: "p2" });
  expect(game.state.events.some((e) => e.type === "banished" || e.type === "killed")).toBe(false);
  const id = game.id("p1", recruit, "removed");
  expect(game.state.events.filter((e) => e.card === id).map((e) => e.type)).toEqual([
    "cardCreated",
    "ceased",
  ]);
});
