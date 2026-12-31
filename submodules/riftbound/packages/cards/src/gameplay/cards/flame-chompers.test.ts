import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { Domain } from "@tcg/riftbound-types";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";
import type { PlayerId } from "../../../../engine/src/index.ts";
const fields = ["ogn-280-298", "ogn-297-298"];
const runeIds: Record<Domain, string> = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runeIds).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runeIds[cost.domains[0]], cost.power);
}
function play(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
}
function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}

describe("Flame Chompers", () => {
  function discardChompers() {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-002-298", "ogn-006-298"], board: resources() } },
      fields,
    );
    const chompers = game.id("p1", "ogn-006-298", "hand");
    fund(game, "ogn-002-298");
    game.playerOne.play(game.id("p1", "ogn-002-298", "hand"), { costs: [[chompers]] });
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    expect(game.state.cards[chompers].zone).toBe("trash");
    return { game, chompers };
  }
  it("Flame Chompers pays at trigger finalization, then plays its discarded incarnation", () => {
    const { game, chompers } = discardChompers();
    game.power("p1", runeIds.fury, 1);
    game.playerOne.chooseTargets([]);
    expect(game.state.players.p1.power.fury).toBe(0);
    expect(game.state.cards[chompers].zone).toBe("trash");
    settle(game);
    expect(game.state.prompt).toMatchObject({
      type: "finalizePlay",
      pending: { card: chompers, ignoreCost: "base" },
    });
    game.playerOne.play(chompers);
    expect(game.state.cards[chompers]).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
    expect(game.state.players.p1.played).toBe(2);
  });
  it("allows declining the discard trigger and rejects wrong-domain payment atomically", () => {
    const { game, chompers } = discardChompers();
    game.power("p1", runeIds.calm, 1);
    const before = game.state;
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [] });
    expect(game.state).toEqual(before);
    game.playerOne.chooseTargets([], { payCost: false });
    expect(game.state.cards[chompers].zone).toBe("trash");
    expect(game.state.prompt).toBeUndefined();
  });
  it("fires when discarded during a resolving effect, after that effect finishes", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-003-298", "ogn-006-298"], board: resources() } },
      fields,
    );
    const chompers = game.id("p1", "ogn-006-298", "hand");
    play(game, "ogn-003-298");
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "cards", reason: "discard" });
    game.playerOne.chooseCards([chompers]);
    expect(game.state.resolution).toBeUndefined();
    expect(game.state.prompt).toMatchObject({
      type: "targets",
      trigger: { source: { id: chompers } },
    });
  });
  it("does not treat a death as discarding Flame Chompers", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-229-298"], board: [...resources(), { cardId: "ogn-006-298" }] } },
      fields,
    );
    play(game, "ogn-229-298", [[game.id("p1", "ogn-006-298")]]);
    settle(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });
  it("preserves a paid Chompers trigger through serialization", () => {
    const { game } = discardChompers();
    game.power("p1", runeIds.fury, 1);
    const action = { type: "chooseTargets" as const, targets: [] };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    const saved = JSON.parse(JSON.stringify(game.state));
    const result = applyAction(saved, "p1", action);
    game.act("p1", action);
    expect(result.state).toEqual(game.state);
  });
});
