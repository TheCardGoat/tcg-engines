"""Checkpoint-controlled exploration for ordinary main-phase decisions and
for the opening mulligan choice.

The 82-feature observation prefix is shared by both bridge encoders. Pending
choices, setup, and waiting states retain their original distributions.
"""

from __future__ import annotations

import numpy as np

OBSERVATION_PREFIX_SIZE = 82
MAIN_PHASE_INDEX = 3
ACTION_PROMPT_INDEX = 61
CHOICE_PRESENT_INDEX = 64
ACTION_SPACE_SIZE = 65536


def _validate_temperature(value, name: str) -> float:
    scalar = np.asarray(value)
    if scalar.shape != () or scalar.dtype.kind not in "iuf":
        raise ValueError(f"{name} must be a finite scalar number >= 1")
    temperature = float(scalar.item())
    if not np.isfinite(temperature) or temperature < 1:
        raise ValueError(f"{name} must be a finite scalar number >= 1")
    return temperature


def validate_ordinary_action_temperature(value, obs_size: int | None = None) -> float:
    temperature = _validate_temperature(value, "ordinary_action_temperature")
    if temperature != 1 and obs_size is not None and obs_size < OBSERVATION_PREFIX_SIZE:
        raise ValueError("ordinary_action_temperature requires the 82-feature observation prefix")
    return temperature


def checkpoint_ordinary_action_temperature(fields, obs_size: int | None = None) -> float:
    return validate_ordinary_action_temperature(
        fields["ordinary_action_temperature"] if "ordinary_action_temperature" in fields else 1.0,
        obs_size,
    )


def validate_mulligan_temperature(value) -> float:
    return _validate_temperature(value, "mulligan_temperature")


def checkpoint_mulligan_temperature(fields) -> float:
    return validate_mulligan_temperature(
        fields["mulligan_temperature"] if "mulligan_temperature" in fields else 1.0
    )


def is_ordinary_action_observation(observation: np.ndarray) -> bool:
    if observation.ndim != 1 or observation.size < OBSERVATION_PREFIX_SIZE:
        raise ValueError("ordinary action classification requires the 82-feature observation prefix")
    return bool(
        observation[MAIN_PHASE_INDEX] > 0.5
        and observation[ACTION_PROMPT_INDEX] > 0.5
        and observation[CHOICE_PRESENT_INDEX] < 0.5
    )


def _canonical_slot(canonical: str) -> int:
    """Slot of an argument-less canonical action (engine canonical-action.ts: fnv1a % space)."""
    value = 0x811C9DC5
    for byte in canonical.encode("ascii"):
        value = ((value ^ byte) * 0x01000193) & 0xFFFFFFFF
    return value % ACTION_SPACE_SIZE


# The bridge scales a policy's logits by its mulligan temperature exactly when
# the legal set holds both opening choices.
MULLIGAN_DECISION_SLOTS = frozenset(_canonical_slot(name) for name in ("mulligan", "keepHand"))


def is_mulligan_decision(legal: np.ndarray) -> bool:
    slots = np.asarray(legal, dtype=np.int64)
    return all(slot in slots for slot in MULLIGAN_DECISION_SLOTS)


def action_temperature(
    observation: np.ndarray,
    ordinary_action_temperature: float,
    *,
    legal: np.ndarray | None = None,
    mulligan_temperature: float = 1.0,
) -> float:
    """Temperature the bridge samples this decision at."""
    if legal is not None and mulligan_temperature != 1.0 and is_mulligan_decision(legal):
        return mulligan_temperature
    # Legacy policies and small numerical fixtures do not inspect this prefix.
    if ordinary_action_temperature == 1.0:
        return 1.0
    return ordinary_action_temperature if is_ordinary_action_observation(observation) else 1.0
