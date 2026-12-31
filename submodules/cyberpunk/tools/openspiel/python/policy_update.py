"""Bound one policy-gradient proposal by its change in action probabilities.

The gradient is fitted once. Backtracking only interpolates that fixed weight
delta. Limits apply to a deterministic sample of learner choice states, not
to every possible game state; the returned diagnostics report sample coverage.
"""

from __future__ import annotations

import math
from typing import Protocol

import numpy as np

from policy_temperature import OBSERVATION_PREFIX_SIZE, is_ordinary_action_observation

Transition = tuple[np.ndarray, np.ndarray, int]


class TrainablePolicy(Protocol):
    weights: np.ndarray

    def log_probs(self, observation: np.ndarray, legal_indices: np.ndarray) -> np.ndarray: ...

    def reinforce_update(
        self, transitions: list[Transition], advantage: float | np.ndarray,
        clip: float | None = None,
    ) -> float: ...


def _choice_sample(transitions: list[Transition], max_states: int) -> list[Transition]:
    choices = [transition for transition in transitions if len(transition[1]) > 1]
    if len(choices) <= max_states:
        return choices
    indices = np.linspace(0, len(choices) - 1, max_states, dtype=np.int64)
    return [choices[int(index)] for index in indices]


def _log_probabilities(policy: TrainablePolicy, sample: list[Transition]) -> list[np.ndarray]:
    distributions = []
    for observation, legal, _ in sample:
        log_probabilities = np.asarray(policy.log_probs(observation, legal), dtype=np.float64)
        if (
            log_probabilities.shape != (len(legal),)
            or not np.isfinite(log_probabilities).all()
            or np.any(log_probabilities > 0)
            or not np.isclose(np.exp(log_probabilities).sum(), 1.0, rtol=1e-6, atol=1e-8)
        ):
            raise ValueError("policy returned invalid action log probabilities")
        distributions.append(log_probabilities.copy())
    return distributions


def _entropy(probabilities: np.ndarray, log_probabilities: np.ndarray) -> float:
    return float(-np.sum(probabilities * log_probabilities))


def _movement(before: list[np.ndarray], after: list[np.ndarray]) -> dict:
    divergences = []
    distances = []
    entropies_before = []
    entropies_after = []
    normalized_before = []
    normalized_after = []
    for previous_log, current_log in zip(before, after, strict=True):
        previous, current = np.exp(previous_log), np.exp(current_log)
        # Use the original finite log probabilities. An underflowed softmax
        # tail is not a zero-probability event and must not create infinite KL.
        divergence = max(0.0, float(np.sum(previous * (previous_log - current_log))))
        divergences.append(divergence)
        distances.append(float(np.abs(previous - current).sum() / 2))
        old_entropy = _entropy(previous, previous_log)
        new_entropy = _entropy(current, current_log)
        entropies_before.append(old_entropy)
        entropies_after.append(new_entropy)
        normalized_before.append(old_entropy / math.log(len(previous)))
        normalized_after.append(new_entropy / math.log(len(previous)))
    return {
        "mean_kl": float(np.mean(divergences)) if divergences else 0.0,
        "max_kl": max(divergences, default=0.0),
        "mean_total_variation": float(np.mean(distances)) if distances else 0.0,
        "max_total_variation": max(distances, default=0.0),
        "entropy_before": float(np.mean(entropies_before)) if entropies_before else 0.0,
        "entropy_after": float(np.mean(entropies_after)) if entropies_after else 0.0,
        "normalized_entropy_before": float(np.mean(normalized_before)) if normalized_before else 0.0,
        "normalized_entropy_after": float(np.mean(normalized_after)) if normalized_after else 0.0,
    }


def _decision_movement(before, after, sample) -> dict:
    groups = {"ordinary_main_actions": [], "other_choices": [], "unclassified": []}
    for index, (observation, _, _) in enumerate(sample):
        if observation.ndim != 1 or observation.size < OBSERVATION_PREFIX_SIZE:
            name = "unclassified"
        else:
            name = "ordinary_main_actions" if is_ordinary_action_observation(observation) else "other_choices"
        groups[name].append(index)
    return {
        name: {"sampled_states": len(indices),
               **_movement([before[index] for index in indices], [after[index] for index in indices])}
        for name, indices in groups.items()
    }


def bounded_reinforce_update(
    policy: TrainablePolicy,
    transitions: list[Transition],
    advantage: float | np.ndarray,
    *,
    clip: float | None = None,
    max_update_kl: float = 0.01,
    max_state_kl_multiplier: float = 20.0,
    max_states: int = 2048,
    max_backtracks: int = 12,
) -> dict:
    """Apply one proposal, reduced until both sampled KL limits pass.

    A rejected or nonfinite proposal restores the original array in place,
    so MLP layer views stay connected to their checkpoint storage.
    """
    if not math.isfinite(max_update_kl) or max_update_kl <= 0:
        raise ValueError("max_update_kl must be finite and positive")
    if not math.isfinite(max_state_kl_multiplier) or max_state_kl_multiplier < 1:
        raise ValueError("max_state_kl_multiplier must be finite and at least one")
    if not isinstance(max_states, int) or isinstance(max_states, bool) or max_states < 1:
        raise ValueError("max_states must be a positive integer")
    if not isinstance(max_backtracks, int) or isinstance(max_backtracks, bool) or max_backtracks < 0:
        raise ValueError("max_backtracks must be a nonnegative integer")
    if not np.isfinite(policy.weights).all():
        raise ValueError("initial policy weights must be finite")

    sample = _choice_sample(transitions, max_states)
    before = _log_probabilities(policy, sample)
    result = {
        "accepted": False, "rejected": False, "reason": "no_choice_states",
        "accepted_scale": 0.0, "backtracks": 0,
        "choice_states": sum(len(transition[1]) > 1 for transition in transitions),
        "sampled_states": len(sample),
        "max_update_kl": max_update_kl,
        "max_state_kl": max_update_kl * max_state_kl_multiplier,
        "weights_changed": False, "changed_parameters": 0,
        "max_weight_change": 0.0, "max_delta": 0.0,
        **_movement(before, before),
        "by_decision": _decision_movement(before, before, sample),
    }
    if not sample:
        return result

    original = policy.weights.copy()
    try:
        proposal_max_delta = float(policy.reinforce_update(transitions, advantage, clip=clip))
    except Exception:
        policy.weights[...] = original
        raise
    result["proposal_max_delta"] = proposal_max_delta if math.isfinite(proposal_max_delta) else None
    if hasattr(policy, "last_preconditioning"):
        result["preconditioning"] = dict(policy.last_preconditioning)
    if not np.isfinite(policy.weights).all():
        policy.weights[...] = original
        return {**result, "rejected": True, "reason": "nonfinite_proposal"}
    with np.errstate(over="ignore", invalid="ignore"):
        delta = policy.weights - original
    if not np.isfinite(delta).all():
        policy.weights[...] = original
        return {**result, "rejected": True, "reason": "nonfinite_weight_delta"}
    if not np.any(delta):
        return {**result, "reason": "zero_weight_delta"}

    for backtracks in range(max_backtracks + 1):
        scale = 0.5 ** backtracks
        policy.weights[...] = original + scale * delta
        try:
            after = _log_probabilities(policy, sample)
            movement = _movement(before, after)
        except ValueError:
            continue
        if (
            movement["mean_kl"] <= max_update_kl
            and movement["max_kl"] <= max_update_kl * max_state_kl_multiplier
        ):
            changed = int(np.count_nonzero(policy.weights != original))
            if not changed:
                policy.weights[...] = original
                return {**result, "rejected": True, "reason": "proposal_rounded_to_zero", "backtracks": backtracks}
            return {
                **result, **movement,
                "by_decision": _decision_movement(before, after, sample),
                "accepted": True, "reason": "within_kl_limits", "accepted_scale": scale,
                "backtracks": backtracks, "weights_changed": True,
                "changed_parameters": changed,
                "max_weight_change": float(np.abs(policy.weights - original).max()),
                "max_delta": proposal_max_delta * scale if math.isfinite(proposal_max_delta) else 0.0,
            }

    policy.weights[...] = original
    return {**result, "rejected": True, "reason": "kl_limit", "backtracks": max_backtracks}
