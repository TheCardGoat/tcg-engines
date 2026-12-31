import { describe, expect, it, vi } from "vitest";
import * as actorModule from "../src/actor.ts";
import { cyberpunkAdapter } from "../src/cyberpunk-adapter.ts";
import { cyberpunkBridgeDeckSpecs } from "../src/decks.ts";
import { OBSERVATION_SIZE } from "@tcg/cyberpunk-engine";

const DECK_A = cyberpunkBridgeDeckSpecs[0].id;
const DECK_B = cyberpunkBridgeDeckSpecs[1].id;
const DECK_C = cyberpunkBridgeDeckSpecs[2].id;

const base64F32 = (rows: number, obsSize: number, value: number): string => {
  const array = new Float32Array(rows * obsSize).fill(value);
  return Buffer.from(array.buffer).toString("base64");
};

describe("high-throughput bridge ops", () => {
  it("step applies and returns next legal + both observation tensors in one call", () => {
    const adapter = cyberpunkAdapter();
    adapter.create("s", { decks: [DECK_A, DECK_B], seed: 5 });
    const actor = adapter.actor("s").actor!;
    expect(actor).not.toBeNull();
    const result = adapter.step("s", adapter.legal("s")[0]!.slot);
    expect(result.terminal).toBe(false);
    expect(result.legal.length).toBeGreaterThan(0);
    expect(result.obs?.p1).toHaveLength(OBSERVATION_SIZE);
    expect(result.obs?.p2).toHaveLength(OBSERVATION_SIZE);
    expect(["p1", "p2"]).toContain(result.actor);
    // Replay to the end with steps only.
    let guard = 0;
    while (!result.terminal && !adapter.actor("s").terminal && guard < 3000) {
      const legal = adapter.legal("s");
      adapter.step("s", legal[Math.floor(guard % legal.length)]!.slot);
      guard += 1;
    }
    expect(adapter.actor("s").terminal).toBe(true);
    adapter.drop("s");
  });

  it("step honors obs:none and obs:actor", () => {
    const adapter = cyberpunkAdapter();
    adapter.create("s", { decks: [DECK_A, DECK_B], seed: 6 });
    const stepNone = adapter.step("s", adapter.legal("s")[0]!.slot, "none");
    expect(stepNone.obs).toBeUndefined();
    if (!stepNone.terminal) {
      const stepActor = adapter.step("s", adapter.legal("s")[0]!.slot, "actor");
      if (stepActor.obs) {
        const key = stepActor.obs.actor!;
        expect(stepActor.obs[key]).toHaveLength(OBSERVATION_SIZE);
      }
    }
    adapter.drop("s");
  });

  it("legal entries omit desc; actionDesc builds it on demand", () => {
    const adapter = cyberpunkAdapter();
    adapter.create("s", { decks: [DECK_A], seed: 7 });
    const legal = adapter.legal("s");
    expect(legal.length).toBeGreaterThan(0);
    for (const entry of legal) expect("desc" in entry).toBe(false);
    const desc = adapter.actionDesc("s", legal[0]!.slot);
    expect(desc.desc.length).toBeGreaterThan(0);
    adapter.drop("s");
  });

  it("bulkSelfPlay plays whole games server-side (random vs random)", () => {
    const adapter = cyberpunkAdapter({ maxActions: 400 });
    const result = adapter.bulkSelfPlay({
      decks: [DECK_A, DECK_B],
      games: 6,
      seed: 11,
      maxSteps: 400,
    });
    expect(result.summary.games).toBe(6);
    expect(result.outcomes).toHaveLength(6);
    // Every game terminates and returns ±1 or 0.
    for (const outcome of result.outcomes) {
      expect(outcome.steps).toBeGreaterThan(0);
      expect(outcome.r[0]).toBeGreaterThanOrEqual(-1);
      expect(outcome.r[0]).toBeLessThanOrEqual(1);
    }
    expect(result.summary.p1Wins + result.summary.p2Wins + result.summary.draws).toBe(6);
    expect(
      Object.values(result.summary.terminationCounts).reduce((sum, count) => sum + count, 0),
    ).toBe(6);
    // Determinism: same seed → same outcomes.
    const again = adapter.bulkSelfPlay({
      decks: [DECK_A, DECK_B],
      games: 6,
      seed: 11,
      maxSteps: 400,
    });
    expect(again.outcomes.map((o) => [o.r, o.steps])).toEqual(
      result.outcomes.map((o) => [o.r, o.steps]),
    );
    adapter.drop("bulk");
  });

  it("bulkSelfPlay cycles pairings and records trajectories with quantized obs", () => {
    const adapter = cyberpunkAdapter({ maxActions: 400 });
    const result = adapter.bulkSelfPlay({
      pairings: [
        [DECK_A, DECK_B],
        [DECK_B, DECK_C],
      ],
      games: 2,
      seed: 3,
      maxSteps: 400,
      seatPolicies: ["greedy", "random"],
      trajectories: true,
    });
    expect(result.summary.games).toBe(2);
    for (const outcome of result.outcomes) {
      expect(outcome.trajectory).toBeDefined();
      expect(outcome.trajectory!.length).toBe(outcome.steps);
      for (const step of outcome.trajectory!) {
        expect([0, 1]).toContain(step.p);
        expect(step.l).toContain(step.a);
        expect(step.o).toBeDefined();
        // Each observation feature is represented by one uint8 value.
        expect(Buffer.from(step.o!, "base64")).toHaveLength(OBSERVATION_SIZE);
      }
    }
    adapter.drop("bulk");
  });

  it("bulkSelfPlay supports a server-side linear policy", () => {
    const adapter = cyberpunkAdapter({ maxActions: 300 });
    const { policyId } = adapter.loadPolicy(
      base64F32(65536, OBSERVATION_SIZE, 0.0),
      OBSERVATION_SIZE,
    );
    const result = adapter.bulkSelfPlay({
      decks: [DECK_A, DECK_B],
      games: 2,
      seed: 9,
      maxSteps: 300,
      seatPolicies: [{ linear: policyId }, { linear: policyId }],
    });
    expect(result.summary.games).toBe(2);
    for (const outcome of result.outcomes) expect(outcome.steps).toBeGreaterThan(0);
    adapter.drop("bulk");
  });

  it("labels a completed engine game as natural", () => {
    const adapter = cyberpunkAdapter();
    const result = adapter.bulkSelfPlay({
      decks: [DECK_A, DECK_B],
      games: 1,
      seed: 11,
      maxSteps: 400,
    });
    expect(result.outcomes[0]).toMatchObject({ terminationReason: "natural", forcedConcede: null });
    expect(Math.abs(result.outcomes[0]!.r[0])).toBe(1);
    expect(result.summary.terminationCounts).toEqual({
      natural: 1,
      max_steps: 0,
      forced_concede: 0,
    });
  });

  it.each([false, true])("labels the step cap separately (trajectories=%s)", (trajectories) => {
    const adapter = cyberpunkAdapter();
    const result = adapter.bulkSelfPlay({
      decks: [DECK_A, DECK_B],
      games: 1,
      seed: 11,
      maxSteps: 1,
      trajectories,
    });
    expect(result.outcomes[0]).toMatchObject({
      r: [0, 0],
      steps: 1,
      terminationReason: "max_steps",
      forcedConcede: null,
    });
    expect(result.summary.terminationCounts).toEqual({
      natural: 0,
      max_steps: 1,
      forced_concede: 0,
    });
  });

  it.each([false, true])(
    "labels an actual harness concession (trajectories=%s)",
    (trajectories) => {
      // Simulate a missing actionable prompt. The adapter must execute the
      // real engine concession and retain its cause instead of counting it
      // as an ordinary game win just because gameEnded is now true.
      const missingActor = vi.spyOn(actorModule, "actorOfEngine").mockReturnValue(null);
      try {
        const adapter = cyberpunkAdapter();
        const result = adapter.bulkSelfPlay({
          decks: [DECK_A, DECK_B],
          games: 1,
          seed: 11,
          maxSteps: 400,
          trajectories,
        });
        const outcome = result.outcomes[0]!;
        expect(outcome.terminationReason).toBe("forced_concede");
        expect(["p1", "p2"]).toContain(outcome.forcedConcede);
        expect(outcome.r).toEqual(outcome.forcedConcede === "p1" ? [-1, 1] : [1, -1]);
        expect(outcome.steps).toBe(0);
        expect(result.summary.terminationCounts).toEqual({
          natural: 0,
          max_steps: 0,
          forced_concede: 1,
        });
      } finally {
        missingActor.mockRestore();
      }
    },
  );
});
