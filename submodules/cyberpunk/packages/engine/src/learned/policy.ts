/**
 * Inference for a policy trained by the OpenSpiel campaign (see
 * `submodules/cyberpunk/tools/openspiel`). Reads exactly what the training
 * bridge reads — the shared observation encoder, canonical action slots and
 * temperature rules in this directory — so a checkpoint behaves here as it
 * did in training by construction, not by a second implementation.
 *
 * Nothing registers a learned policy in the strategy registry: mounting one
 * at runtime (weights delivery, strategy id, promotion) is a separate product
 * decision. Callers get a pure chooser over a `LocalEngine` and pass their
 * own seeded rng, mirroring the bridge's per-session `sessionRng`.
 */
import type { LocalEngine } from "../transport/local-engine.ts";
import type { MoveId } from "../moves/index.ts";
import type { PlayerId } from "../types/branded.ts";
import { SeededRNG } from "../state/rng.ts";
import { buildDecisionContext } from "../automation/decision-context.ts";
import {
  ACTION_SPACE_SIZE,
  type ActionEncodingVersion,
} from "../automation/learned/action-space.ts";
import { canonicalSlot } from "../automation/learned/canonical-action.ts";
import { materializeLegalActions, type LegalAction } from "./legal-actions.ts";
import { encodeObservation } from "../automation/learned/observation.ts";
import { policyExponentials } from "../automation/learned/policy-temperature.ts";

export interface LearnedPolicySpec {
  /** Base64 of one Float32Array: `w1` (hidden × obs) then `w2` (slots × hidden); hidden = 0 encodes a linear policy. Same wire format as the bridge's loadPolicy. */
  weightsBase64: string;
  obsSize: number;
  hidden: number;
  numActions?: number;
  /** Action encoding the weights were trained with; 2 unless the checkpoint says otherwise. */
  actionEncodingVersion?: ActionEncodingVersion;
  /** Checkpoint metadata; 1 keeps the legacy distributions. */
  ordinaryActionTemperature?: number;
  mulliganTemperature?: number;
}

export interface LearnedPolicy {
  readonly obsSize: number;
  readonly hidden: number;
  readonly numActions: number;
  readonly actionEncodingVersion: ActionEncodingVersion;
  readonly ordinaryActionTemperature: number;
  readonly mulliganTemperature: number;
  readonly weights: Float32Array;
}

export function decodeLearnedPolicy(spec: LearnedPolicySpec): LearnedPolicy {
  const { weightsBase64, obsSize, hidden } = spec;
  if (!Number.isInteger(obsSize) || obsSize <= 0)
    throw new Error("obsSize must be a positive integer");
  if (!Number.isInteger(hidden) || hidden < 0)
    throw new Error("hidden must be a nonnegative integer");
  const numActions = spec.numActions ?? ACTION_SPACE_SIZE;
  if (!Number.isInteger(numActions) || numActions <= 0)
    throw new Error("numActions must be a positive integer");
  const encoding = spec.actionEncodingVersion ?? 2;
  if (encoding !== 1 && encoding !== 2) throw new Error("actionEncodingVersion must be 1 or 2");
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(weightsBase64)) throw new Error("weightsBase64 is not base64");
  const bytes = Buffer.from(weightsBase64, "base64");
  if (bytes.byteLength % 4 !== 0)
    throw new Error("weightsBase64 does not decode to a whole number of float32 values");
  // Small payloads land in a pooled Buffer with a nonzero byteOffset; the
  // view must start there, not at the pool start.
  const weights = new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4);
  const expected = hidden > 0 ? hidden * obsSize + numActions * hidden : numActions * obsSize;
  if (weights.length !== expected) {
    throw new Error(
      `weights hold ${weights.length} floats; the (obs ${obsSize}, hidden ${hidden}, slots ${numActions}) layout expects ${expected}`,
    );
  }
  if (!weights.every((value) => Number.isFinite(value))) throw new Error("weights must be finite");
  const ordinary = spec.ordinaryActionTemperature ?? 1;
  const mulligan = spec.mulliganTemperature ?? 1;
  for (const [name, value] of [
    ["ordinaryActionTemperature", ordinary],
    ["mulliganTemperature", mulligan],
  ] as const) {
    if (!Number.isFinite(value) || value < 1)
      throw new Error(`${name} must be a finite number at least 1`);
  }
  return {
    obsSize,
    hidden,
    numActions,
    actionEncodingVersion: encoding,
    ordinaryActionTemperature: ordinary,
    mulliganTemperature: mulligan,
    weights,
  };
}

export function encodeLearnedPolicyWeights(policy: LearnedPolicy): string {
  return Buffer.from(
    policy.weights.buffer,
    policy.weights.byteOffset,
    policy.weights.byteLength,
  ).toString("base64");
}

/**
 * Structural guard for an untrusted candidate manifest's `changes.learnedPolicy`.
 * Dimension and finiteness checks stay in {@link decodeLearnedPolicy}; this only
 * decides whether the shape is a spec at all.
 */
export function isLearnedPolicySpec(value: unknown): value is LearnedPolicySpec {
  if (typeof value !== "object" || value === null) return false;
  const spec = value as Partial<LearnedPolicySpec>;
  if (typeof spec.weightsBase64 !== "string") return false;
  if (typeof spec.obsSize !== "number" || !Number.isInteger(spec.obsSize) || spec.obsSize <= 0)
    return false;
  if (typeof spec.hidden !== "number" || !Number.isInteger(spec.hidden) || spec.hidden < 0)
    return false;
  if (
    spec.numActions !== undefined &&
    (typeof spec.numActions !== "number" ||
      !Number.isInteger(spec.numActions) ||
      spec.numActions <= 0)
  )
    return false;
  if (
    spec.actionEncodingVersion !== undefined &&
    spec.actionEncodingVersion !== 1 &&
    spec.actionEncodingVersion !== 2
  )
    return false;
  for (const temperature of [spec.ordinaryActionTemperature, spec.mulliganTemperature]) {
    if (temperature === undefined) continue;
    if (typeof temperature !== "number" || !Number.isFinite(temperature) || temperature < 1)
      return false;
  }
  return true;
}

/**
 * Reconstructs the observation exactly as training saw it: the bridge stores
 * trajectory tensors quantized to uint8, and the python learner divides by
 * 255. Note that live sampling scores the raw tensor — the bridge does the
 * same (`pickSeatAction` reads `cachedTensor`, only the recorded `o` field is
 * quantized) — so the chooser does not call this; it exists to rebuild
 * training inputs for analysis.
 */
export function quantizedObservation(
  view: Parameters<typeof encodeObservation>[0],
  viewer: string,
): Float32Array {
  const tensor = encodeObservation(view, viewer);
  const out = new Float32Array(tensor.length);
  for (let index = 0; index < tensor.length; index++) {
    const value = tensor[index]!;
    out[index] = (value <= 0 ? 0 : value >= 1 ? 255 : Math.round(value * 255)) / 255;
  }
  return out;
}

/** Linear rows for the legal slots, or one relu hidden layer for an MLP. */
export function learnedPolicyScores(
  policy: LearnedPolicy,
  observation: ArrayLike<number>,
  slots: readonly number[],
): Float64Array {
  const scores = new Float64Array(slots.length);
  if (policy.hidden > 0) {
    const w1 = policy.weights.subarray(0, policy.hidden * policy.obsSize);
    const w2 = policy.weights.subarray(policy.hidden * policy.obsSize);
    const h = new Float64Array(policy.hidden);
    for (let unit = 0; unit < policy.hidden; unit++) {
      let sum = 0;
      const offset = unit * policy.obsSize;
      for (let feature = 0; feature < policy.obsSize; feature++)
        sum += w1[offset + feature]! * observation[feature]!;
      h[unit] = sum > 0 ? sum : 0;
    }
    for (let index = 0; index < slots.length; index++) {
      const row = slots[index]! * policy.hidden;
      let dot = 0;
      for (let unit = 0; unit < policy.hidden; unit++) dot += w2[row + unit]! * h[unit]!;
      scores[index] = dot;
    }
  } else {
    for (let index = 0; index < slots.length; index++) {
      const row = slots[index]! * policy.obsSize;
      let dot = 0;
      for (let feature = 0; feature < policy.obsSize; feature++)
        dot += policy.weights[row + feature]! * observation[feature]!;
      scores[index] = dot;
    }
  }
  return scores;
}

/**
 * The sampling distribution the bridge trains against: scores scaled by the
 * mulligan temperature on the opening decision, then the ordinary-action
 * temperature inside `policyExponentials`. `max` must be the scores' maximum.
 * Pass the decision's canonical action identities when you have them (the
 * chooser does); hash-slot detection is only the fallback for slot-only
 * callers, and tiny action spaces can collide unrelated prompts onto the
 * mulligan/keepHand hashes exactly like the fallback below.
 */
export function learnedPolicyExponentials(
  policy: LearnedPolicy,
  observation: ArrayLike<number>,
  slots: readonly number[],
  canonicals?: readonly string[],
): { scores: Float64Array; total: number } {
  const scores = learnedPolicyScores(policy, observation, slots);
  let max = -Infinity;
  for (const score of scores) if (score > max) max = score;
  if (policy.mulliganTemperature !== 1 && isOpeningDecision(canonicals, slots, policy.numActions)) {
    for (let index = 0; index < scores.length; index++)
      scores[index]! /= policy.mulliganTemperature;
    max /= policy.mulliganTemperature;
  }
  const total = policyExponentials(scores, max, observation, policy.ordinaryActionTemperature);
  return { scores, total };
}

function isOpeningDecision(
  canonicals: readonly string[] | undefined,
  slots: readonly number[],
  numActions: number,
): boolean {
  // The bridge decides from canonical names, so inference must too: hash-slot
  // membership cannot distinguish an opening from an unrelated prompt whose
  // slots collide with the mulligan/keepHand hashes in a tiny action space.
  if (canonicals) return canonicals.includes("mulligan") && canonicals.includes("keepHand");
  if (slots.length < 2) return false;
  // Hash with the same action-space size the legal slots were assigned in;
  // the default space makes this the literal bridge slots, and a nondefault
  // numActions must not silently drop the mulligan temperature.
  const mulligan = canonicalSlot("mulligan", numActions);
  const keep = canonicalSlot("keepHand", numActions);
  return slots.includes(mulligan) && slots.includes(keep);
}

export interface LearnedPolicyChoice {
  entry: LegalAction;
  command: { move: MoveId; args?: Record<string, unknown> };
  /** The sampled slot's probability; 1 means the choice was forced. */
  probability: number;
}

/**
 * One decision for `actor` on `engine`: materialize the legal actions the
 * way training enumerated them, score them with the policy, and sample with
 * the caller's rng (threshold = rng() × total, exactly the bridge's rule).
 * Returns null when the state offers no legal action; the caller owns the
 * fallback (the automation harness concedes, mirroring training).
 */
export interface ChooseLearnedPolicyOptions {
  actionEncodingVersion?: ActionEncodingVersion;
  /** Seed for the resolver contexts of scry prompts and choice fallbacks, mirroring the bridge's `session:actor:purpose` derivation. Defaults to the actor id. */
  decisionSeed?: string;
}

export function chooseLearnedPolicyCommand(
  engine: LocalEngine,
  actor: PlayerId,
  policy: LearnedPolicy,
  rng: () => number,
  options: ChooseLearnedPolicyOptions = {},
): LearnedPolicyChoice | null {
  if (engine.getState().G.gameEnded) return null;
  const acting = actor;
  const decisionSeed = options.decisionSeed ?? (acting as string);
  const entries = materializeLegalActions(
    {
      state: engine.getState(),
      actor: acting,
      prompt: engine.getPrompt(acting),
      view: engine.getFilteredView(acting),
      // Same shape as the bridge: each helper context gets its own seeded rng
      // derived from the decision seed, independent of the sampling rng.
      context: (purpose) =>
        buildDecisionContext(
          engine,
          acting,
          new SeededRNG(`${decisionSeed}:${purpose}`).next.bind(
            new SeededRNG(`${decisionSeed}:${purpose}`),
          ),
        ),
    },
    options.actionEncodingVersion ?? policy.actionEncodingVersion,
    policy.numActions,
  );
  if (!entries.length) return null;
  // Score the raw tensor: the bridge's live sampler reads `cachedTensor` and
  // quantizes only recorded trajectories.
  const observation = encodeObservation(engine.getFilteredView(acting), acting as string);
  const { scores, total } = learnedPolicyExponentials(
    policy,
    observation,
    entries.map((entry) => entry.slot),
    entries.map((entry) => entry.canonical),
  );
  let threshold = rng() * total;
  for (let index = 0; index < entries.length; index++) {
    threshold -= scores[index]!;
    if (threshold <= 0) {
      const entry = entries[index]!;
      return {
        entry,
        command: { move: entry.move, args: entry.args },
        probability: scores[index]! / total,
      };
    }
  }
  const last = entries[entries.length - 1]!;
  return {
    entry: last,
    command: { move: last.move, args: last.args },
    probability: scores[scores.length - 1]! / total,
  };
}
