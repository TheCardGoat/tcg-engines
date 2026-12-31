"""Export a training checkpoint as the engine's JSON `LearnedPolicySpec`.

The spec is the wire format `decodeLearnedPolicy` (packages/engine
src/learned/policy.ts) accepts: base64 of one little-endian float32 array —
`w1` (hidden × obs) then `w2` (slots × hidden) — plus the checkpoint's
dimensions, its action encoding version and the temperatures the bridge would
execute with. Temperatures
mirror `load_checkpoint` exactly: the ordinary temperature scales by the
execution multiplier (default 1.0, i.e. the stored checkpoint value) and the
mulligan temperature is never touched.

CLI:
    python export_spec.py --checkpoint runs/<round>/snapshots/selected-candidate.npz \
        --out learned-candidate-spec.json [--execution-temperature-multiplier 1.0]
"""

from __future__ import annotations

import argparse
import base64
import hashlib
import json
import math
from pathlib import Path

import numpy as np

from evaluation import read_checkpoint
from policy_temperature import validate_ordinary_action_temperature


def checkpoint_to_spec(path: str | Path, *, execution_temperature_multiplier: float = 1.0) -> dict:
    """Build the JSON spec dict for one checkpoint, ready for decodeLearnedPolicy."""
    weights, metadata = read_checkpoint(path)
    multiplier = float(execution_temperature_multiplier)
    if not math.isfinite(multiplier) or multiplier <= 0:
        raise ValueError("execution_temperature_multiplier must be finite and positive")
    # Same execution semantics as evaluation.load_checkpoint: scale only the
    # ordinary temperature, keep the stored artifact untouched otherwise.
    ordinary_temperature = validate_ordinary_action_temperature(
        metadata["ordinary_action_temperature"] * multiplier, metadata["obs_size"]
    )
    return {
        "weightsBase64": base64.b64encode(
            np.ascontiguousarray(weights, dtype="<f4").tobytes()
        ).decode("ascii"),
        "obsSize": metadata["obs_size"],
        "hidden": metadata["hidden"],
        "numActions": metadata["num_actions"],
        "actionEncodingVersion": metadata["action_encoding_version"],
        "ordinaryActionTemperature": ordinary_temperature,
        "mulliganTemperature": metadata["mulligan_temperature"],
    }


def spec_weights_sha256(spec: dict) -> str:
    """sha256 of the spec's decoded little-endian float32 weights bytes."""
    raw = base64.b64decode(spec["weightsBase64"], validate=True)
    return hashlib.sha256(memoryview(raw)).hexdigest()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--checkpoint", required=True)
    parser.add_argument("--out")
    parser.add_argument("--execution-temperature-multiplier", type=float, default=1.0)
    args = parser.parse_args()
    spec = checkpoint_to_spec(
        args.checkpoint, execution_temperature_multiplier=args.execution_temperature_multiplier
    )
    if args.out:
        Path(args.out).write_text(json.dumps(spec, indent=2) + "\n")
    print(json.dumps({
        "obsSize": spec["obsSize"],
        "hidden": spec["hidden"],
        "numActions": spec["numActions"],
        "ordinaryActionTemperature": spec["ordinaryActionTemperature"],
        "mulliganTemperature": spec["mulliganTemperature"],
        "weightsBytes": len(base64.b64decode(spec["weightsBase64"])),
        "weights_sha256": spec_weights_sha256(spec),
    }, indent=2))


if __name__ == "__main__":
    main()
