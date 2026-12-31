import { isOrdinaryActionObservation, LEGACY_OBSERVATION_PREFIX_SIZE } from "./observation.ts";

/** Validate checkpoint behavior metadata before storing a policy. */
export function validateOrdinaryActionTemperature(value: number, obsSize: number): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 1) {
    throw new Error("ordinaryActionTemperature must be a finite number at least 1");
  }
  if (value > 1 && (!Number.isInteger(obsSize) || obsSize < LEGACY_OBSERVATION_PREFIX_SIZE)) {
    throw new Error("ordinaryActionTemperature requires the 82-feature observation prefix");
  }
  return value;
}

/** One positive scale for every legal action in this state preserves ranks. */
export function policyTemperature(
  observation: ArrayLike<number>,
  ordinaryActionTemperature: number,
): number {
  // Preserve legacy behavior without inspecting old or small test tensors.
  if (ordinaryActionTemperature === 1) return 1;
  return isOrdinaryActionObservation(observation) ? ordinaryActionTemperature : 1;
}

/** Fill the sampling weights in place. T=1 uses the original arithmetic/order.
 * The caller samples rng()*total, so forced moves remain exactly certain. */
export function policyExponentials(
  scores: Float64Array,
  maximum: number,
  observation: ArrayLike<number>,
  ordinaryActionTemperature: number,
): number {
  const temperature = policyTemperature(observation, ordinaryActionTemperature);
  let total = 0;
  for (let index = 0; index < scores.length; index++) {
    const exponential = Math.exp((scores[index]! - maximum) / temperature);
    scores[index] = exponential;
    total += exponential;
  }
  return total;
}
