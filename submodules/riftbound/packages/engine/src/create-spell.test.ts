import { afterEach, expect, it, vi } from "vitest";
import * as definitions from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine } from "./index.ts";
const gear = "sfd-095-221",
  retreat = "ogn-104-298",
  wall = "ogn-064-298",
  unit = "ogn-219-298",
  calm = "ogn-042-298";
afterEach(() => vi.restoreAllMocks());
const get = definitions.getGameplayCard;
function setup() {
  vi.spyOn(definitions, "getGameplayCard").mockImplementation((id) =>
    id === gear
      ? {
          ...get(id),
          behavior: {
            effects: [],
            activated: [
              { effects: [{ type: "createSpell", cardId: retreat }] },
              {
                effects: [
                  { type: "forbidPlay", player: "self", spellsOnly: true },
                  { type: "createSpell", cardId: retreat },
                ],
              },
            ],
          },
        }
      : get(id),
  );
  return new RiftboundTestEngine({
    p1: { board: [{ cardId: gear }, { cardId: calm }, { cardId: unit }] },
    p2: { hand: [wall], board: Array.from({ length: 8 }, () => ({ cardId: calm })) },
  });
}
function create(g: RiftboundTestEngine, ability = 0) {
  g.playerOne.activate(g.id("p1", gear), ability);
  g.settle({ triggerOrder: "listed" });
  const id = g.id("p1", retreat, "chain");
  expect(g.state.prompt).toMatchObject({
    type: "finalizePlay",
    player: "p1",
    pending: { card: id, createdOnChain: true },
  });
  expect(g.card(id)).toMatchObject({ owner: "p1", controller: "p1", version: 0 });
  return id;
}
it("a created Retreat finalizes with its cost and target and can be countered by the opponent", () => {
  for (const counter of [true, false]) {
    const g = setup();
    g.energy("p1", 1);
    const spell = create(g),
      target = g.id("p1", unit);
    g.playerOne.expectFailure({ type: "play", card: spell, targets: [[g.id("p1", gear)]] });
    g.act("p1", { type: "play", card: spell, targets: [[target]] });
    expect(g.playerOne.state.energy).toBe(0);
    expect(g.card(target).zone).toBe("board");
    expect(g.state.chain.at(-1)?.spell).toBe(spell);
    g.pass();
    expect(g.state.priority).toBe("p2");
    if (counter) {
      const cost = definitions.getGameplayCard(wall).cost;
      g.energy("p2", cost.energy);
      if (cost.power) g.power("p2", calm, cost.power);
      g.act("p2", { type: "play", card: g.id("p2", wall, "hand"), targets: [[spell]] });
    }
    g.settle({ triggerOrder: "listed" });
    expect(g.card(spell).zone).toBe("trash");
    expect(g.card(target).zone).toBe(counter ? "board" : "hand");
  }
});
it("declining the cost removes a created spell from the chain without leaving a copy in any pile", () => {
  const g = setup(),
    spell = create(g);
  g.act("p1", { type: "cancelPlay" });
  expect(g.card(spell).zone).toBe("removed");
  expect(g.state.chain).toEqual([]);
  expect(g.state.pendingPlays).toEqual([]);
  for (const pile of ["hand", "trash", "deck", "runeDeck"] as const)
    expect(g.state.players.p1[pile]).not.toContain(spell);
  expect(g.card(g.id("p1", unit)).zone).toBe("board");
});

it("a spell prohibition allows creation but prevents the pending spell from finalizing", () => {
  const game = setup();
  game.energy("p1", 1);
  const id = create(game, 1);
  game.playerOne.expectFailure({ type: "play", card: id, targets: [[game.id("p1", unit)]] });
  game.act("p1", { type: "cancelPlay" });
  expect(game.card(id).zone).toBe("removed");
  expect(game.playerOne.state.energy).toBe(1);
});
