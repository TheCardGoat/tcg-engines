"""Copy a checkpoint with new action semantics and unchanged numeric weights.

This changes behavior. The output is a distinct initializer, not an equivalent
serialization or proof of learning; measure it separately from its source.
"""

from __future__ import annotations

import argparse
import hashlib
import io
import json
from pathlib import Path

import numpy as np

from action_encoding import validate_action_encoding_version
from evaluation import checkpoint_metadata


def migrate_checkpoint(source: str | Path, output: str | Path, version: int = 2) -> dict:
    version = validate_action_encoding_version(version)
    source, output = Path(source).resolve(), Path(output).resolve()
    if output.exists():
        raise FileExistsError(f"migration output already exists: {output}")
    payload = source.read_bytes()
    before = checkpoint_metadata(source)
    if before["file_sha256"] != hashlib.sha256(payload).hexdigest():
        raise ValueError("source checkpoint changed while reading")
    if before["action_encoding_version"] == version:
        raise ValueError("checkpoint already uses the requested action encoding")
    with np.load(io.BytesIO(payload), allow_pickle=False) as saved:
        fields = {name: saved[name].copy() for name in saved.files}
    fields["action_encoding_version"] = np.asarray(version, dtype=np.int64)
    output.parent.mkdir(parents=True, exist_ok=True)
    with output.open("xb") as stream:
        np.savez_compressed(stream, **fields)
    after = checkpoint_metadata(output)
    if before["weights_sha256"] != after["weights_sha256"]:
        raise RuntimeError("migration unexpectedly changed numeric weights")
    return {
        "source_checkpoint": before,
        "output_checkpoint": after,
        "numeric_weights_unchanged": True,
        "action_semantics_changed": True,
        "note": "Treat this as a distinct initializer/control; unchanged weights do not preserve behavior.",
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--weights", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--version", type=int, choices=(1, 2), default=2)
    args = parser.parse_args()
    print(json.dumps(migrate_checkpoint(args.weights, args.output, args.version), indent=2))


if __name__ == "__main__":
    main()
