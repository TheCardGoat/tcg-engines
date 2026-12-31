import { expect, test } from "vite-plus/test";
import { ACTION_SPACE_SIZE } from "../../src/automation/learned/action-space.ts";
import { assignSlots, canonicalSlot } from "../../src/automation/learned/canonical-action.ts";
import {
  chooseLearnedPolicyCommand,
  decodeLearnedPolicy,
  encodeLearnedPolicyWeights,
  learnedPolicyExponentials,
  type LearnedPolicy,
} from "../../src/learned/policy.ts";
import { createMatchState } from "../../src/state/initial-state.ts";
import { LocalEngine } from "../../src/transport/local-engine.ts";
import { createTestCatalog, createTestDecks, createTestPlayers } from "./fixtures.ts";

function linearPolicy(
  rows: (slot: number) => number[],
  options?: Partial<LearnedPolicy>,
): LearnedPolicy {
  const weights = new Float32Array(ACTION_SPACE_SIZE * 2);
  for (let slot = 0; slot < ACTION_SPACE_SIZE; slot++) {
    const row = rows(slot);
    weights[slot * 2] = row[0]!;
    weights[slot * 2 + 1] = row[1]!;
  }
  return {
    obsSize: 2,
    hidden: 0,
    numActions: ACTION_SPACE_SIZE,
    ordinaryActionTemperature: 1,
    mulliganTemperature: 1,
    actionEncodingVersion: 2,
    weights,
    ...options,
  };
}

/** Two features: [0] setup phase one-hot, [1] everything else. */
function observation(setupPhase: boolean): number[] {
  return setupPhase ? [1, 0] : [0, 1];
}

const OPENING = [
  canonicalSlot("mulligan", ACTION_SPACE_SIZE),
  canonicalSlot("keepHand", ACTION_SPACE_SIZE),
];

function createEngine(seed = "learned-policy-test") {
  const players = createTestPlayers();
  const state = createMatchState({
    players,
    catalog: createTestCatalog(),
    deckLists: createTestDecks(),
    seed,
  });
  return { engine: new LocalEngine(state), players };
}

test("decode round-trips weights and rejects broken specs", () => {
  const policy = linearPolicy(() => [1.5, -2]);
  const decoded = decodeLearnedPolicy({
    weightsBase64: encodeLearnedPolicyWeights(policy),
    obsSize: 2,
    hidden: 0,
    numActions: ACTION_SPACE_SIZE,
  });
  expect(Array.from(decoded.weights)).toEqual(Array.from(policy.weights));
  // The encoding is a property of the weights: absent means the current one.
  expect(decoded.actionEncodingVersion).toBe(2);
  const spec = {
    weightsBase64: encodeLearnedPolicyWeights(policy),
    obsSize: 2,
    hidden: 0,
    numActions: ACTION_SPACE_SIZE,
  };
  expect(decodeLearnedPolicy({ ...spec, actionEncodingVersion: 1 }).actionEncodingVersion).toBe(1);
  // @ts-expect-error a value the type forbids, to exercise the runtime check
  expect(() => decodeLearnedPolicy({ ...spec, actionEncodingVersion: 3 })).toThrow(
    /actionEncodingVersion/,
  );
  expect(() =>
    decodeLearnedPolicy({
      weightsBase64: encodeLearnedPolicyWeights(policy),
      obsSize: 3,
      hidden: 0,
      numActions: ACTION_SPACE_SIZE,
    }),
  ).toThrow(/expects/);
  expect(() =>
    decodeLearnedPolicy({
      weightsBase64: "!!!",
      obsSize: 2,
      hidden: 0,
      numActions: ACTION_SPACE_SIZE,
    }),
  ).toThrow(/base64/);
  const broken = linearPolicy(() => [0, 0]);
  broken.weights[0] = Number.NaN;
  expect(() =>
    decodeLearnedPolicy({
      weightsBase64: encodeLearnedPolicyWeights(broken),
      obsSize: 2,
      hidden: 0,
      numActions: ACTION_SPACE_SIZE,
    }),
  ).toThrow(/finite/);
  for (const temperature of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
    expect(() =>
      decodeLearnedPolicy({
        weightsBase64: encodeLearnedPolicyWeights(policy),
        obsSize: 2,
        hidden: 0,
        numActions: ACTION_SPACE_SIZE,
        mulliganTemperature: temperature,
      }),
    ).toThrow(/mulliganTemperature/);
  }
});

test("distribution is softmax of the legal rows, tempered like the bridge", () => {
  // keepHand's row scores 6 through the setup feature; mulligan's scores 0.
  const policy = linearPolicy((slot) => (slot === OPENING[1] ? [6, 0] : [0, 0]));
  const opening = learnedPolicyExponentials(policy, observation(true), OPENING);
  const keepProbability = opening.scores[1]! / opening.total;
  expect(keepProbability).toBeCloseTo(1 / (1 + Math.exp(-6)), 12);
  // The mulligan temperature flattens the opening choice exactly like 1 / (1 + e^(-6 / T)).
  const tempered = learnedPolicyExponentials(
    { ...policy, mulliganTemperature: 4 },
    observation(true),
    OPENING,
  );
  expect(tempered.scores[1]! / tempered.total).toBeCloseTo(1 / (1 + Math.exp(-6 / 4)), 12);
  // The same temperature must NOT touch a state without both opening slots:
  // all-zero rows stay uniform (1/3 each) whatever the mulligan temperature is.
  const midGame = learnedPolicyExponentials(
    { ...policy, mulliganTemperature: 4 },
    observation(false),
    [0, 1, 2],
  );
  expect(midGame.scores[1]! / midGame.total).toBeCloseTo(1 / 3, 12);
  // Ordinary temperature is orthogonal: softmax(z / T) on a main-phase observation.
  const hot = learnedPolicyExponentials(
    { ...policy, ordinaryActionTemperature: 6 },
    observation(false),
    [0, 1],
  );
  expect(hot.scores[1]! / hot.total).toBeCloseTo(1 / (1 + Math.exp(-0 / 6)), 12);
});

test("chooser picks deterministically when the policy is decisive and reports null once the game ends", () => {
  const { engine, players } = createEngine();
  // Feature 1 is the setup-phase one-hot in the real encoder, so keepHand's
  // row reads it: score 50 at the opening, ~0 everywhere else.
  const policy = linearPolicy((slot) => (slot === OPENING[1] ? [0, 50] : [0, 0]));
  let sawOpening = false;
  let ended = false;
  for (let step = 0; step < 3000 && !ended; step++) {
    const actor = (engine.getEffectiveActivePlayerId() ?? players[0]!.id) as never;
    const choice = chooseLearnedPolicyCommand(engine, actor, policy, Math.random);
    if (!choice) {
      ended = engine.getState().G.gameEnded;
      break;
    }
    if (choice.entry.slot === OPENING[1]) {
      sawOpening = true;
      expect(choice.probability).toBeGreaterThan(0.999999);
    }
    const applied = engine.processCommand(
      {
        commandID: `learned:${step}`,
        move: choice.command.move as never,
        input: { args: choice.command.args },
      },
      actor,
    );
    if (!applied.success)
      throw new Error(
        `policy chose an illegal command: ${JSON.stringify(choice.command)}: ${applied.error}`,
      );
    ended = engine.getState().G.gameEnded;
  }
  expect(sawOpening).toBe(true);
  expect(ended).toBe(true);
});

test("slot assignment throws when the action space cannot hold the legal set", () => {
  expect(() => assignSlots(["a", "b"], 1)).toThrow(/slot exhaustion/);
  expect(() => assignSlots(["a", "b", "c"], 2)).toThrow(/slot exhaustion/);
  const fits = assignSlots(["a", "b"], 2);
  expect(fits.slots).toHaveLength(2);
  expect(new Set(fits.slots).size).toBe(2);
});

test("a decodable policy with a too-small action space fails loudly instead of hanging", () => {
  // The initial prompt offers two distinct actions, but this spec decodes fine
  // with a single slot: capacity must be rejected, never probed forever.
  const tiny: LearnedPolicy = {
    obsSize: 2,
    hidden: 0,
    numActions: 1,
    ordinaryActionTemperature: 1,
    mulliganTemperature: 1,
    actionEncodingVersion: 2,
    weights: Float32Array.from([1.5, -2]),
  };
  const { engine, players } = createEngine();
  const actor = (engine.getEffectiveActivePlayerId() ?? players[0]!.id) as never;
  expect(() => chooseLearnedPolicyCommand(engine, actor, tiny, Math.random)).toThrow(
    /cannot hold the legal action set/,
  );
});

test("the opening temperature follows canonical names, not tiny-space slot collisions", () => {
  // numActions: 2 makes the first-player prompt's slots [0, 1] collide with
  // the mulligan/keepHand hashes; the bridge reads canonical names, so the
  // same logits must stay untempered when canonicals are provided.
  const tiny: LearnedPolicy = {
    obsSize: 2,
    hidden: 0,
    numActions: 2,
    actionEncodingVersion: 2,
    ordinaryActionTemperature: 1,
    mulliganTemperature: 4,
    // Slot 1 scores 6 through the setup feature.
    weights: Float32Array.from([0, 0, 6, 0]),
  };
  const tempered = learnedPolicyExponentials(tiny, observation(true), [0, 1]);
  expect(tempered.scores[1]! / tempered.total).toBeCloseTo(1 / (1 + Math.exp(-6 / 4)), 9);
  const untempered = learnedPolicyExponentials(
    tiny,
    observation(true),
    [0, 1],
    ["resolveFirstPlayer;goFirst=true", "resolveFirstPlayer;goFirst=false"],
  );
  expect(untempered.scores[1]! / untempered.total).toBeCloseTo(1 / (1 + Math.exp(-6)), 9);
});
