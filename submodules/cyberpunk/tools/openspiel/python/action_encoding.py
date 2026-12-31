"""Checkpoint action semantics, independent of numeric policy weights."""

from __future__ import annotations

import numpy as np

LEGACY_ACTION_ENCODING = 1
SEMANTIC_GIG_ACTION_ENCODING = 2


def validate_action_encoding_version(value) -> int:
    """Accept scalar integers only; never truncate malformed metadata."""
    scalar = np.asarray(value)
    if scalar.shape != () or scalar.dtype.kind not in "iu":
        raise ValueError("action_encoding_version must be a scalar integer (1 or 2)")
    version = int(scalar.item())
    if version not in (LEGACY_ACTION_ENCODING, SEMANTIC_GIG_ACTION_ENCODING):
        raise ValueError(f"unsupported action_encoding_version: {version}")
    return version


def checkpoint_action_encoding_version(fields) -> int:
    return validate_action_encoding_version(
        fields["action_encoding_version"] if "action_encoding_version" in fields else LEGACY_ACTION_ENCODING
    )
