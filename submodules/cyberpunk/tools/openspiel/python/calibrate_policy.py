"""Restore exploration from development data with explicit checkpoint semantics.

Global calibration rescales output weights. Ordinary calibration stores a fixed
main-phase action temperature and leaves weights and other decisions unchanged.
"""

from __future__ import annotations

import argparse
import base64
import gzip
import hashlib
import io
import json
import math
from pathlib import Path

import numpy as np

from evaluation import checkpoint_metadata
from action_encoding import validate_action_encoding_version
from policy_temperature import (
    action_temperature, is_ordinary_action_observation, validate_mulligan_temperature,
    validate_ordinary_action_temperature,
)

LEARNER_SEATS = {
    "self": (0, 1),
    "vs_random": (0,), "as_random": (1,),
    "vs_greedy": (0,), "as_greedy": (1,),
    "vs_oracle": (0,), "as_oracle": (1,),
    "vs_league": (0,), "as_league": (1,),
}

ChoiceState = tuple[np.ndarray, np.ndarray]


def extract_choice_states(
    records: list[dict], *, obs_size: int, num_actions: int, max_states: int = 4096,
    action_encoding_version: int = 1, choice_scope: str = "all",
) -> tuple[list[ChoiceState], dict]:
    """Select a deterministic, evenly spaced sample of candidate choices."""
    if not isinstance(max_states, int) or isinstance(max_states, bool) or max_states < 1:
        raise ValueError("max_states must be a positive integer")
    if obs_size < 1 or num_actions < 2:
        raise ValueError("invalid policy dimensions for calibration")
    version = validate_action_encoding_version(action_encoding_version)
    if choice_scope not in ("all", "ordinary", "other"):
        raise ValueError("choice scope must be all, ordinary, or other")
    if choice_scope != "all" and obs_size < 82:
        raise ValueError("ordinary choice sampling requires the 82-feature observation prefix")
    choices = []
    all_choice_count = 0
    counts = {"games": len(records), "learner_actions": 0, "forced_actions": 0,
              "opponent_actions_excluded": 0, "choice_states": 0, "sampled_states": 0}
    for record in records:
        kind = record["kind"]
        if kind not in LEARNER_SEATS:
            raise ValueError(f"unknown campaign opponent mix: {kind}")
        for step in record["trajectory"]:
            if step["p"] not in LEARNER_SEATS[kind]:
                counts["opponent_actions_excluded"] += 1
                continue
            counts["learner_actions"] += 1
            if validate_action_encoding_version(step.get("actionEncodingVersion", 1)) != version:
                raise ValueError("trajectory action encoding differs from the checkpoint")
            legal = step["l"]
            if not legal:
                raise ValueError("learner action has no legal choices")
            if len(legal) == 1:
                counts["forced_actions"] += 1
                continue
            all_choice_count += 1
            if choice_scope != "all":
                raw = np.frombuffer(base64.b64decode(step["o"], validate=True), dtype=np.uint8)
                if raw.size != obs_size:
                    raise ValueError("trajectory observation width differs from the checkpoint")
                ordinary = is_ordinary_action_observation(raw.astype(np.float32) / 255.0)
                if ordinary != (choice_scope == "ordinary"):
                    continue
            choices.append(step)
    if not choices and choice_scope != "other":
        raise ValueError("calibration requires at least one candidate state with multiple legal choices")
    counts["choice_states"] = len(choices)
    if choice_scope != "all":
        counts["all_choice_states"] = all_choice_count
        counts["choice_scope"] = choice_scope
    indices = np.linspace(0, len(choices) - 1, min(max_states, len(choices)), dtype=np.int64)
    states = []
    for index in indices:
        step = choices[int(index)]
        observation = np.frombuffer(base64.b64decode(step["o"], validate=True), dtype=np.uint8)
        if observation.size != obs_size:
            raise ValueError("trajectory observation width differs from the checkpoint")
        legal = np.asarray(step["l"])
        if legal.ndim != 1 or not np.issubdtype(legal.dtype, np.integer):
            raise ValueError("legal actions must be a one-dimensional integer list")
        legal = legal.astype(np.int64)
        if np.any(legal < 0) or np.any(legal >= num_actions) or np.unique(legal).size != legal.size:
            raise ValueError("legal actions contain duplicates or out-of-range indices")
        states.append((observation.astype(np.float32) / 255.0, legal))
    counts["sampled_states"] = len(states)
    return states, counts


def policy_logits(
    weights: np.ndarray, obs_size: int, hidden: int, states: list[ChoiceState],
    *, ordinary_action_temperature: float = 1.0, mulligan_temperature: float = 1.0,
) -> list[np.ndarray]:
    """Use the same float32 operations as the Python linear/MLP policies."""
    temperature = validate_ordinary_action_temperature(ordinary_action_temperature, obs_size)
    mulligan_temperature = validate_mulligan_temperature(mulligan_temperature)
    flat = weights.reshape(-1)
    if hidden:
        w1 = flat[:hidden * obs_size].reshape(hidden, obs_size)
        w2 = flat[hidden * obs_size:].reshape(-1, hidden)
        logits = [w2[legal] @ np.maximum(w1 @ observation, 0) for observation, legal in states]
    else:
        matrix = flat.reshape(-1, obs_size)
        logits = [matrix[legal] @ observation for observation, legal in states]
    if any(not np.isfinite(values).all() for values in logits):
        raise ValueError("checkpoint produces non-finite logits on calibration data")
    return [values.astype(np.float64) / action_temperature(
                observation, temperature, legal=legal, mulligan_temperature=mulligan_temperature)
            for values, (observation, legal) in zip(logits, states, strict=True)]


def probabilities(logits: list[np.ndarray], temperature: float = 1.0) -> list[np.ndarray]:
    if not math.isfinite(temperature) or temperature < 1:
        raise ValueError("temperature must be finite and at least one")
    result = []
    for values in logits:
        scaled = values / temperature
        exponential = np.exp(scaled - scaled.max())
        result.append(exponential / exponential.sum())
    return result


def distribution_metrics(distributions: list[np.ndarray]) -> dict:
    if not distributions:
        raise ValueError("empty calibration distributions")
    entropies = []
    normalized = []
    tops = []
    for distribution in distributions:
        positive = distribution[distribution > 0]
        entropy = float(-np.sum(positive * np.log(positive)))
        entropies.append(entropy)
        normalized.append(entropy / math.log(distribution.size))
        tops.append(float(distribution.max()))
    return {
        "mean_entropy_nats": float(np.mean(entropies)),
        "mean_normalized_entropy": float(np.mean(normalized)),
        "mean_top_probability": float(np.mean(tops)),
        "fraction_top_over_0_99": float(np.mean(np.asarray(tops) > 0.99)),
        "fraction_top_over_0_9999": float(np.mean(np.asarray(tops) > 0.9999)),
    }


def find_temperature(logits: list[np.ndarray], target_entropy: float, max_temperature: float) -> float:
    """Find the smallest bounded scale meeting the mean entropy target."""
    if not math.isfinite(target_entropy) or not 0 < target_entropy < 1:
        raise ValueError("target entropy must be finite and between zero and one")
    if not math.isfinite(max_temperature) or max_temperature < 1:
        raise ValueError("maximum temperature must be finite and at least one")
    def entropy(temperature):
        return distribution_metrics(probabilities(logits, temperature))["mean_normalized_entropy"]
    if entropy(1.0) >= target_entropy:
        return 1.0
    if entropy(max_temperature) < target_entropy:
        raise ValueError("entropy target cannot be reached within maximum temperature")
    low, high = 1.0, max_temperature
    for _ in range(50):
        middle = (low + high) / 2
        if entropy(middle) >= target_entropy:
            high = middle
        else:
            low = middle
    return high


def scale_output_weights(weights: np.ndarray, obs_size: int, hidden: int, temperature: float) -> np.ndarray:
    if not math.isfinite(temperature) or temperature < 1:
        raise ValueError("temperature must be finite and at least one")
    result = weights.copy()
    # Modify the owned buffer in place so any views remain attached.
    output = result.reshape(-1)[hidden * obs_size:] if hidden else result.reshape(-1)
    output /= temperature
    if not np.isfinite(result).all():
        raise ValueError("calibrated checkpoint has non-finite weights")
    return result


def calibrate_checkpoint(
    weights_path: str | Path, records_path: str | Path, output_path: str | Path,
    *, target_entropy: float = 0.10, max_temperature: float = 1000.0,
    max_states: int = 4096, report_path: str | Path | None = None,
    scope: str = "global",
) -> dict:
    if scope not in ("global", "ordinary"):
        raise ValueError("calibration scope must be global or ordinary")
    source = Path(weights_path).resolve()
    data = Path(records_path).resolve()
    output = Path(output_path).resolve()
    report_file = Path(report_path).resolve() if report_path else output.with_suffix(".calibration.json")
    if output in (source, data) or report_file in (source, data, output):
        raise ValueError("calibration outputs must be separate from their inputs and each other")
    if output.exists() or report_file.exists():
        raise FileExistsError("calibration output or report already exists")
    payload = source.read_bytes()
    source_metadata = checkpoint_metadata(source)
    if source_metadata["file_sha256"] != hashlib.sha256(payload).hexdigest():
        raise ValueError("source checkpoint changed while reading")
    with np.load(io.BytesIO(payload), allow_pickle=False) as saved:
        fields = {name: saved[name].copy() for name in saved.files}
    weights = np.asarray(fields["weights"], dtype=np.float32)
    obs_size, hidden = source_metadata["obs_size"], source_metadata["hidden"]
    data_payload = data.read_bytes()
    decoded = gzip.decompress(data_payload) if data.suffix == ".gz" else data_payload
    records = json.loads(decoded)
    if not isinstance(records, list):
        raise ValueError("calibration data must be a list of campaign trajectory records")
    extract_options = dict(obs_size=obs_size, num_actions=source_metadata["num_actions"],
                           max_states=max_states, action_encoding_version=source_metadata["action_encoding_version"])
    if scope == "ordinary":
        ordinary_states, ordinary_counts = extract_choice_states(records, choice_scope="ordinary", **extract_options)
        other_states, other_counts = extract_choice_states(records, choice_scope="other", **extract_options)
        states = ordinary_states + other_states
        counts = {key: value for key, value in ordinary_counts.items() if key not in ("all_choice_states", "choice_scope")}
        counts["choice_states"] = ordinary_counts["all_choice_states"]
        counts["sampled_states"] = len(states)
        counts["sampling"] = "ordinary and other decisions sampled separately before fitting"
        counts["ordinary_choice_states"] = ordinary_counts["choice_states"]
        counts["other_choice_states"] = other_counts["choice_states"]
        counts["maximum_states_per_decision_group"] = max_states
    else:
        states, counts = extract_choice_states(records, **extract_options)
    ordinary_before_temperature = source_metadata["ordinary_action_temperature"]
    mulligan_temperature = source_metadata["mulligan_temperature"]
    logits = policy_logits(weights, obs_size, hidden, states,
                           ordinary_action_temperature=ordinary_before_temperature,
                           mulligan_temperature=mulligan_temperature)
    ordinary_indices = [index for index, (observation, _) in enumerate(states)
                        if obs_size >= 82 and is_ordinary_action_observation(observation)]
    ordinary_set = set(ordinary_indices)
    other_indices = [index for index in range(len(states)) if index not in ordinary_set]
    ordinary_after_temperature = ordinary_before_temperature
    if scope == "ordinary":
        if not ordinary_indices:
            raise ValueError("ordinary calibration requires main-phase action states without a pending choice")
        if not math.isfinite(max_temperature) or max_temperature < ordinary_before_temperature:
            raise ValueError("maximum temperature must be finite and at least the current ordinary temperature")
        scale = find_temperature([logits[index] for index in ordinary_indices], target_entropy,
                                 max_temperature / ordinary_before_temperature)
        ordinary_after_temperature = ordinary_before_temperature * scale
        temperature = ordinary_after_temperature
        calibrated = weights.copy()
        fields["ordinary_action_temperature"] = np.asarray(ordinary_after_temperature, dtype=np.float64)
    else:
        temperature = find_temperature(logits, target_entropy, max_temperature)
        calibrated = scale_output_weights(weights, obs_size, hidden, temperature)
    before = probabilities(logits)
    after_logits = policy_logits(calibrated, obs_size, hidden, states,
                                ordinary_action_temperature=ordinary_after_temperature,
                                mulligan_temperature=mulligan_temperature)
    after = probabilities(after_logits)
    before_metrics = distribution_metrics(before)
    after_metrics = distribution_metrics(after)
    def metrics_at(distributions, indices):
        return distribution_metrics([distributions[index] for index in indices]) if indices else None
    ordinary_before, ordinary_after = metrics_at(before, ordinary_indices), metrics_at(after, ordinary_indices)
    other_before, other_after = metrics_at(before, other_indices), metrics_at(after, other_indices)
    target_metrics = ordinary_after if scope == "ordinary" else after_metrics
    if target_metrics["mean_normalized_entropy"] < target_entropy - 1e-6:
        raise ValueError("saved policy did not retain the requested entropy")
    other_unchanged = all(np.array_equal(before[index], after[index]) for index in other_indices)
    if scope == "ordinary" and not other_unchanged:
        raise ValueError("ordinary calibration changed a nonordinary decision")
    argmax_changes = sum(int(np.argmax(old) != np.argmax(new)) for old, new in zip(logits, after_logits, strict=True))
    if argmax_changes:
        raise ValueError("float32 calibration changed an action ranking")
    variation = np.asarray([0.5 * np.sum(np.abs(old - new)) for old, new in zip(before, after, strict=True)])
    if hashlib.sha256(source.read_bytes()).hexdigest() != source_metadata["file_sha256"]:
        raise ValueError("source checkpoint changed before writing calibration")
    fields["weights"] = calibrated
    output.parent.mkdir(parents=True, exist_ok=True)
    report_file.parent.mkdir(parents=True, exist_ok=True)
    with output.open("xb") as stream:
        np.savez_compressed(stream, **fields)
    report = {
        "schema_version": 1,
        "scope": scope,
        "method": "conditional-ordinary-action-temperature" if scope == "ordinary" else "positive-output-layer-rescale",
        "ordinary_predicate": "obs[3] > 0.5 and obs[61] > 0.5 and obs[64] < 0.5",
        "ordinary_action_temperature_before": ordinary_before_temperature,
        "ordinary_action_temperature_after": ordinary_after_temperature,
        "ordinary_sampled_states": len(ordinary_indices), "other_sampled_states": len(other_indices),
        "ordinary_before": ordinary_before, "ordinary_after": ordinary_after,
        "other_before": other_before, "other_after": other_after,
        "other_probabilities_unchanged": other_unchanged,
        "numeric_weights_unchanged": bool(np.array_equal(weights, calibrated)),
        "source_checkpoint": source_metadata, "output_checkpoint": checkpoint_metadata(output),
        "temperature": temperature, "target_mean_normalized_entropy": target_entropy,
        "maximum_temperature": max_temperature,
        "development_data": {"path": str(data), "file_sha256": hashlib.sha256(data_payload).hexdigest(), **counts},
        "heldout_data_used": False,
        "before": before_metrics, "after": after_metrics,
        "mean_total_variation": float(variation.mean()),
        "p95_total_variation": float(np.quantile(variation, 0.95)),
        "max_total_variation": float(variation.max()),
        "argmax_changes": argmax_changes,
    }
    with report_file.open("x") as stream:
        stream.write(json.dumps(report, indent=2) + "\n")
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--weights", required=True)
    parser.add_argument("--records", required=True, help="development trajectory JSON or JSON.gz; never final holdout data")
    parser.add_argument("--output", required=True)
    parser.add_argument("--report")
    parser.add_argument("--scope", choices=("global", "ordinary"), default="global")
    parser.add_argument("--target-entropy", type=float, default=0.10)
    parser.add_argument("--max-temperature", type=float, default=1000.0)
    parser.add_argument("--max-states", type=int, default=4096)
    args = parser.parse_args()
    report = calibrate_checkpoint(
        args.weights, args.records, args.output, report_path=args.report,
        target_entropy=args.target_entropy, max_temperature=args.max_temperature, max_states=args.max_states,
        scope=args.scope,
    )
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
