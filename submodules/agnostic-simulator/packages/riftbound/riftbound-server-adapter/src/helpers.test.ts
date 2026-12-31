import { describe, expect, it } from "vitest";
import { prepareMulliganHelper, prepareTokenHelper } from "@tcg/riftbound-tabletop";
import {
  createRiftboundServerEngine,
  restoreRiftboundServerEngine,
  serializeRiftboundServerEngine,
} from "./engine";

const own = Array.from({ length: 8 }, (_, index) => `a${index}`);
const maps = {
  cardInstances: Object.fromEntries([...own, "b0"].map((id) => [id, "unit"])),
  owners: { a: own, b: ["b0"] },
};
const context = { gameId: "helper-test", sourceAuthority: "server" as const };
const restoreContext = {
  gameSlug: "riftbound" as const,
  seed: "helpers",
  player1Id: "a",
  player2Id: "b",
};
function fixture() {
  const game = createRiftboundServerEngine(
    { ...restoreContext, cardsMaps: maps },
    { unit: { name: "Unit", domains: [], cardType: "Unit" } },
  );
  expect(game.dispatch("draw", "a", { ownerId: "a", count: 4 }, context).success).toBe(true);
  return game;
}
describe("hosted helper commands", () => {
  it("accepts a reviewed mulligan once and keeps private identities out of the opponent projection", async () => {
    const game = fixture();
    const view = game.getViewerState({ role: "player", actorId: "a" });
    const ids = view.zoneOrder["a:hand"]!.slice(0, 2);
    const proposal = prepareMulliganHelper(view, "a", ids);
    const payload = { ...proposal.batch, actionId: "accept-mulligan" };
    expect(game.dispatch("tabletop", "a", payload, context).success).toBe(true);
    expect(game.state.zoneOrder["a:hand"]).toHaveLength(4);
    expect(game.state.zoneOrder["a:hand"]!.some((id) => ids.includes(id))).toBe(false);
    expect(game.dispatch("tabletop", "a", payload, context)).toMatchObject({
      success: false,
      errorCode: "already_accepted",
    });
    const hidden = game.getViewerState({ role: "player", actorId: "b" });
    expect(
      Object.values(hidden.cards)
        .filter((c) => c.ownerId === "a" && c.zone === "hand")
        .every((c) => c.cardId === "hidden"),
    ).toBe(true);
    const snapshot = serializeRiftboundServerEngine(game, maps);
    expect(snapshot.state).toMatchObject({ runtimeProfile: "manual-tabletop" });
    const restored = await restoreRiftboundServerEngine(snapshot, restoreContext);
    expect(restored.dispatch("tabletop", "a", payload, context)).toMatchObject({
      success: false,
      errorCode: "already_accepted",
    });
    if (!restored.getViewerState)
      throw new Error("Restored tabletop must support viewer projection");
    expect(restored.getViewerState({ role: "player", actorId: "b" })).toEqual(hidden);
  });
  it("rejects a stale token confirmation atomically and rejects automated snapshots", async () => {
    const game = fixture();
    const proposal = prepareTokenHelper(
      game.getViewerState({ role: "player", actorId: "a" }),
      "a",
      {
        tokenId: "manual-token-recruit",
        count: 1,
        might: 1,
        ready: false,
        zone: "base",
        id: "recruit",
      },
    );
    expect(game.dispatch("set_score", "b", { value: 1 }, context).success).toBe(true);
    const before = structuredClone(game.state);
    expect(
      game.dispatch("tabletop", "a", { ...proposal.batch, actionId: "stale" }, context).success,
    ).toBe(false);
    expect(game.state).toEqual(before);
    const snapshot = serializeRiftboundServerEngine(game, maps);
    snapshot.state = { ...game.state, runtimeProfile: "automated-practice" };
    await expect(restoreRiftboundServerEngine(snapshot, restoreContext)).rejects.toThrow(
      "Invalid Riftbound",
    );
  });
});
