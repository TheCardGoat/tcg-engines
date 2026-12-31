"""Training-only output-row conditioning for conditional policy temperature.

The exact policy gradient contains 1/T and its effect on logits contains
another 1/T. A positive diagonal preconditioner cancels this scale for rows
observed only at temperature T. Any untempered occurrence keeps the entire
shared row at scale one. This protects observed rows, not all future states.
"""

from __future__ import annotations

import numpy as np

from policy_temperature import is_ordinary_action_observation


def output_row_preconditioner(transitions, num_actions, temperature, enabled):
    diagnostics = {
        "enabled": enabled,
        "active": False,
        "method": "minimum_observed_temperature_squared_per_output_row",
        "observation_scope": "all_learner_transitions_including_forced",
        "ordinary_only_rows": 0, "shared_rows": 0, "other_only_rows": 0,
        "legal_rows": 0, "scaled_rows": 0, "scale_min": 1.0, "scale_max": 1.0,
    }
    # Do not inspect legacy short observations or change default arithmetic.
    if not enabled or temperature == 1 or not transitions:
        return None, diagnostics
    squared = temperature * temperature
    if not np.isfinite(squared) or squared > float(np.finfo(np.float32).max):
        raise ValueError("temperature preconditioning requires a finite float32 squared temperature")
    ordinary = np.zeros(num_actions, dtype=bool)
    other = np.zeros(num_actions, dtype=bool)
    for observation, legal, _ in transitions:
        seen = ordinary if is_ordinary_action_observation(observation) else other
        seen[np.asarray(legal, dtype=np.int64)] = True
    exclusive = ordinary & ~other
    seen = ordinary | other
    scales = np.ones(num_actions, dtype=np.float32)
    scales[exclusive] = squared
    diagnostics.update({
        "active": bool(exclusive.any()),
        "ordinary_only_rows": int(exclusive.sum()),
        "shared_rows": int((ordinary & other).sum()),
        "other_only_rows": int((other & ~ordinary).sum()),
        "legal_rows": int(seen.sum()),
        "scaled_rows": int(exclusive.sum()),
        "scale_min": float(scales[seen].min()) if seen.any() else 1.0,
        "scale_max": float(scales[seen].max()) if seen.any() else 1.0,
    })
    return scales, diagnostics
