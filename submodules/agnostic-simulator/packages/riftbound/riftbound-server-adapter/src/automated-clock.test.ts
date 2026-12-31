import { afterEach, describe, expect, it, vi } from "vitest";
import { createAutomatedRiftboundTestInput, riftboundCatalog } from "./testing/automated-fixtures";
import {
  createRiftboundAutomatedServerEngine,
  restoreRiftboundAutomatedServerEngine,
} from "./automated-engine";
const context = { gameId: "clock-test", sourceAuthority: "server" as const };
afterEach(() => vi.restoreAllMocks());
function setup() {
  vi.spyOn(Date, "now").mockReturnValue(1_000);
  const input = {
    ...createAutomatedRiftboundTestInput(),
    timeControl: { mode: "chess" as const, initialReserveMs: 60_000 },
  };
  return { input, engine: createRiftboundAutomatedServerEngine(riftboundCatalog, input) };
}
describe("Riftbound runtime clock", () => {
  it("charges mulligans in turn order and preserves the reserve on restore", async () => {
    const { input, engine } = setup();
    vi.mocked(Date.now).mockReturnValue(6_000);
    expect(engine.dispatch("mulligan", "alice", { cards: [] }, context).success).toBe(true);
    expect(engine.getState().ctx?.clockState.alice).toMatchObject({
      reserveMsRemaining: 55_000,
      isOnClock: false,
    });
    expect(engine.getState().ctx?.clockState.bob).toMatchObject({
      reserveMsRemaining: 60_000,
      isOnClock: true,
    });
    const restored = await restoreRiftboundAutomatedServerEngine(
      riftboundCatalog,
      engine.serialize(),
      input,
    );
    expect(restored.getState()).toEqual(engine.getState());
    vi.mocked(Date.now).mockReturnValue(13_000);
    expect(restored.dispatch("mulligan", "bob", { cards: [] }, context).success).toBe(true);
    expect(restored.getState().ctx?.clockState.bob?.reserveMsRemaining).toBe(53_000);
  });
  it("does not reset time on an illegal command and rejects play after expiry", async () => {
    const { input, engine } = setup();
    const snapshot = engine.serialize();
    vi.mocked(Date.now).mockReturnValue(31_000);
    expect(engine.dispatch("mulligan", "bob", { cards: [] }, context).success).toBe(false);
    expect(engine.serialize()).toEqual(snapshot);
    vi.mocked(Date.now).mockReturnValue(61_001);
    expect(engine.dispatch("mulligan", "alice", { cards: [] }, context).success).toBe(false);
    expect(engine.forfeit("bob", "timeout", context).success).toBe(true);
    expect(engine.getGameEndResult()).toEqual({ winnerId: "bob", reason: "timeout" });
    const restored = await restoreRiftboundAutomatedServerEngine(
      riftboundCatalog,
      engine.serialize(),
      input,
    );
    expect(restored.getGameEndResult()).toEqual(engine.getGameEndResult());
    expect(restored.getState().ctx?.clockState.alice?.isOnClock).toBe(false);
  });
});
