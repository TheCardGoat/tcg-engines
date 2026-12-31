import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PassThrough } from "node:stream";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cyberpunkAdapter } from "../src/cyberpunk-adapter.ts";
import { ACTION_SPACE_SIZE } from "@tcg/cyberpunk-engine";
import { cyberpunkBridgeDeckSpecs } from "../src/decks.ts";
import { isOrdinaryActionObservation, OBSERVATION_SIZE } from "@tcg/cyberpunk-engine";
import { policyExponentials, policyTemperature } from "@tcg/cyberpunk-engine";
import { serve } from "../src/server.ts";

const fixture = JSON.parse(
  readFileSync(resolve(import.meta.dirname, "fixtures/policy-temperature.json"), "utf8"),
) as {
  cases: {
    name: string;
    observation: number[];
    logits: number[];
    ordinary_action_temperature: number;
    effective_temperature: number;
    probabilities: number[];
  }[];
};

function distribution(logits: number[], observation: number[], temperature: number): number[] {
  const scores = new Float64Array(logits);
  const total = policyExponentials(scores, Math.max(...logits), observation, temperature);
  return Array.from(scores, (score) => score / total);
}

function weights(): string {
  const weights = new Float32Array(OBSERVATION_SIZE + ACTION_SPACE_SIZE);
  weights.fill(1, 0, OBSERVATION_SIZE);
  // Nonuniform rows exercise the actual sampling distribution.
  for (let slot = 0; slot < ACTION_SPACE_SIZE; slot++) {
    weights[OBSERVATION_SIZE + slot] = (slot % 7) / 3;
  }
  return Buffer.from(weights.buffer).toString("base64");
}

afterEach(() => vi.restoreAllMocks());

describe("ordinary action exploration temperature", () => {
  it.each(fixture.cases)("matches shared numerical probabilities: $name", (entry) => {
    expect(policyTemperature(entry.observation, entry.ordinary_action_temperature)).toBe(
      entry.effective_temperature,
    );
    const actual = distribution(entry.logits, entry.observation, entry.ordinary_action_temperature);
    actual.forEach((probability, index) =>
      expect(probability).toBeCloseTo(entry.probabilities[index]!, 14),
    );
  });

  it("restores ordinary alternatives while leaving setup and pending-choice distributions exact", () => {
    const ordinary = fixture.cases.find((entry) => entry.name === "ordinary-main")!;
    const old = distribution(ordinary.logits, ordinary.observation, 1);
    const updated = distribution(ordinary.logits, ordinary.observation, 100);
    expect(old[1]).toBeLessThan(1e-80);
    expect(updated[1]).toBeGreaterThan(0.1);
    for (const name of ["setup", "gig-choice", "pending-choice-action-status", "waiting"]) {
      const entry = fixture.cases.find((item) => item.name === name)!;
      expect(isOrdinaryActionObservation(entry.observation)).toBe(false);
      expect(distribution(entry.logits, entry.observation, 100)).toEqual(
        distribution(entry.logits, entry.observation, 1),
      );
    }
    const rival = fixture.cases.find((entry) => entry.name === "ordinary-rival-response")!;
    expect(rival.observation[81]).toBe(0);
    expect(isOrdinaryActionObservation(rival.observation)).toBe(true);
    expect(distribution([1000], ordinary.observation, 100)).toEqual([1]);
  });

  it("keeps default and explicit T=1 complete games identical", () => {
    const adapter = cyberpunkAdapter();
    const payload = weights();
    const implicit = adapter.loadPolicy(payload, OBSERVATION_SIZE, 1, "base64", 2).policyId;
    const explicit = adapter.loadPolicy(payload, OBSERVATION_SIZE, 1, "base64", 2, 1).policyId;
    const play = (policyId: string) =>
      adapter.bulkSelfPlay({
        decks: [cyberpunkBridgeDeckSpecs[0].id, cyberpunkBridgeDeckSpecs[1].id],
        games: 1,
        seed: "temperature-default-parity",
        maxSteps: 500,
        seatPolicies: [{ linear: policyId }, { linear: policyId }],
        trajectories: true,
      });
    expect(play(implicit)).toEqual(play(explicit));
  });

  it("uses the uploaded temperature in bulk inference and retains versioned legal actions", () => {
    const adapter = cyberpunkAdapter();
    const payload = weights();
    const cold = adapter.loadPolicy(payload, OBSERVATION_SIZE, 1, "base64", 2, 1).policyId;
    const warm = adapter.loadPolicy(payload, OBSERVATION_SIZE, 1, "base64", 2, 100).policyId;
    const play = (policyId: string) =>
      adapter.bulkSelfPlay({
        decks: [cyberpunkBridgeDeckSpecs[0].id, cyberpunkBridgeDeckSpecs[1].id],
        games: 1,
        seed: "temperature-main-exploration",
        maxSteps: 500,
        seatPolicies: [{ linear: policyId }, { linear: policyId }],
        trajectories: true,
      }).outcomes[0]!;
    const before = play(cold);
    const after = play(warm);
    const beforeSteps = before.trajectory!;
    const afterSteps = after.trajectory!;
    let common = 0;
    while (
      common < Math.min(beforeSteps.length, afterSteps.length) &&
      beforeSteps[common]!.a === afterSteps[common]!.a
    )
      common++;
    expect(common).toBeLessThan(Math.min(beforeSteps.length, afterSteps.length));
    const firstChanged = beforeSteps[common]!;
    expect(firstChanged.o).toBe(afterSteps[common]!.o);
    expect(firstChanged.l).toEqual(afterSteps[common]!.l);
    expect(
      isOrdinaryActionObservation(
        Array.from(Buffer.from(firstChanged.o!, "base64"), (value) => value / 255),
      ),
    ).toBe(true);
    for (const step of afterSteps) {
      expect(step.actionEncodingVersion).toBe(2);
      expect(step.l).toContain(step.a);
    }
  });

  it("passes temperature metadata through the wire and rejects malformed values before games", async () => {
    const adapter = cyberpunkAdapter();
    const load = vi.spyOn(adapter, "loadPolicy");
    const input = new PassThrough();
    const output = new PassThrough();
    let text = "";
    output.on("data", (chunk) => {
      text += String(chunk);
    });
    const serving = serve(adapter, input, output);
    const request = {
      op: "loadPolicy",
      weights: weights(),
      obsSize: OBSERVATION_SIZE,
      hidden: 1,
      actionEncodingVersion: 2,
    };
    const invalid = [0, -1, null, true, "4", [4]];
    input.end(
      [
        JSON.stringify({ ...request, ordinaryActionTemperature: 4 }),
        ...invalid.map((value) => JSON.stringify({ ...request, ordinaryActionTemperature: value })),
      ].join("\n") + "\n",
    );
    await serving;
    const responses = text
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
    expect(responses[0].ok).toBe(true);
    expect(load.mock.calls[0]![5]).toBe(4);
    for (const response of responses.slice(1))
      expect(response).toEqual({
        ok: false,
        error: "ordinaryActionTemperature must be a finite number at least 1",
      });
    for (const value of [Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => adapter.loadPolicy("", OBSERVATION_SIZE, 0, "base64", 1, value)).toThrow(
        "finite number",
      );
    }
    for (const obsSize of [2, 81, 82.5, Number.POSITIVE_INFINITY]) {
      expect(() => adapter.loadPolicy("", obsSize, 0, "base64", 1, 4)).toThrow(
        "82-feature observation prefix",
      );
    }
  });
});
