import { describe, expect, it } from "vitest";
import {
  createRiftboundServerEngine,
  nextRiftboundGameContext,
  serializeRiftboundServerEngine,
  restoreRiftboundServerEngine,
  RiftboundServerEngine,
} from "./engine";
const maps = {
  cardInstances: { a: "field", b: "field-alt", c: "other", d: "field", e: "other" },
  owners: { p1: ["a", "b", "c"], p2: ["d", "e"] },
};
const definitions = {
  field: { name: "Full Name", cardType: "battlefield", domains: [] },
  "field-alt": { name: "Full Name", cardType: "battlefield", domains: [] },
  other: { name: "Other Name", cardType: "battlefield", domains: [] },
};
const input = {
  gameSlug: "riftbound" as const,
  seed: "series",
  player1Id: "p1",
  player2Id: "p2",
  cardsMaps: maps,
};
const context = { gameId: "series", sourceAuthority: "server" as const };
function reveal(game: RiftboundServerEngine, actor: string, cardId: string) {
  return game.dispatch("set_face", actor, { cardId, face: "up" }, context);
}
describe("hosted battlefield series", () => {
  it("upgrades one selected legacy field and does not retire an unselected legacy pool", () => {
    const game = createRiftboundServerEngine(input, definitions);
    reveal(game, "p1", "a");
    delete game.state.battlefieldSeries;
    expect(nextRiftboundGameContext({ state: game.state, winnerId: "p1" })).toEqual({
      usedNamesByPlayer: { p1: ["Full Name"] },
      selectedNamesByPlayer: {},
    });
    for (const card of Object.values(game.state.cards)) card.face = "up";
    expect(nextRiftboundGameContext({ state: game.state, winnerId: "p1" })).toEqual({
      usedNamesByPlayer: {},
      selectedNamesByPlayer: {},
    });
  });
  it("retires both players' full names after a concession, including alternate printings", async () => {
    const first = createRiftboundServerEngine(input, definitions);
    expect(reveal(first, "p1", "a").success).toBe(true);
    expect(reveal(first, "p2", "d").success).toBe(true);
    expect(
      first.dispatch("end_game", "p1", { winnerId: "p2", reason: "concession" }, context).success,
    ).toBe(true);
    const second = createRiftboundServerEngine(
      { ...input, seriesContext: nextRiftboundGameContext({ state: first.state, winnerId: "p2" }) },
      definitions,
    );
    const saved = serializeRiftboundServerEngine(second, maps);
    const restored = await restoreRiftboundServerEngine(saved, input);
    if (!(restored instanceof RiftboundServerEngine)) throw new Error("Wrong engine");
    expect(reveal(restored, "p1", "a").success).toBe(false);
    expect(reveal(restored, "p1", "b").success).toBe(false);
    expect(reveal(restored, "p2", "d").success).toBe(false);
    expect(reveal(restored, "p1", "c").success).toBe(true);
    expect(reveal(restored, "p2", "e").success).toBe(true);
  });
  it("requires the same selected battlefields after a draw", () => {
    const first = createRiftboundServerEngine(input, definitions);
    reveal(first, "p1", "a");
    reveal(first, "p2", "d");
    const next = createRiftboundServerEngine(
      { ...input, seriesContext: nextRiftboundGameContext({ state: first.state }) },
      definitions,
    );
    expect(next.state.cards.a.face).toBe("up");
    expect(next.state.battlefieldSeries?.usedNamesByPlayer).toEqual({});
    expect(reveal(next, "p1", "c").success).toBe(false);
  });
  it("preserves the first reveal through undo and does not consume unselected fields", () => {
    const first = createRiftboundServerEngine(input, definitions);
    reveal(first, "p1", "a");
    first.dispatch("undo", "p1", {}, context);
    expect(first.state.battlefieldSeries?.selectedNamesByPlayer.p1).toBe("Full Name");
    expect(reveal(first, "p1", "c").success).toBe(false);
    expect(nextRiftboundGameContext({ state: first.state, winnerId: "p1" })).toEqual({
      usedNamesByPlayer: { p1: ["Full Name"] },
      selectedNamesByPlayer: {},
    });
  });
});
