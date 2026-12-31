"""Strategy registry for the Cyberpunk OpenSpiel setup.

A "strategy" is anything that can sit in a seat and choose moves. The
registry maps strategy names to bulk-protocol seat policies so tournaments,
ladders, and campaigns can all address them uniformly:

- built-in engine policies: random, greedy, expert, oracle-fast,
  oracle-choombattler (no training, hand-written heuristics/search)
- trained checkpoints: any .npz saved by campaign.py / train_nfsp.py
  (linear or MLP; obs size and hidden width are read from the file)

Names starting with "runs/" or ending in ".npz" resolve directly as
checkpoint paths, so new trained checkpoints are strategies the moment they
exist on disk — no registration step.
"""

from __future__ import annotations

from pathlib import Path

from bridge_client import BridgeClient
from evaluation import load_checkpoint

BUILTIN = ("random", "greedy", "expert", "oracle-fast", "oracle-choombattler")

DEFAULT_CHECKPOINTS = {
    "champion-v2": "runs/champions/enriched-mlp-v2.npz",
    "champion-v1": "runs/campaign-4/checkpoints/best.npz",
    "league-v2": "runs/campaign-8/checkpoints/best.npz",
    "nfsp-v2": "runs/champions/nfsp-v2.npz",
}


def is_builtin(name: str) -> bool:
    return name in BUILTIN


def resolve(client: BridgeClient, name: str):
    """Resolve a strategy name to a bulk seat policy, uploading checkpoints.

    Returns (seat_policy, info dict with kind/obs/hidden) .
    """
    if is_builtin(name):
        return name, {"kind": "builtin"}
    path = name if name.endswith(".npz") else DEFAULT_CHECKPOINTS.get(name, name)
    checkpoint = Path(path)
    if not checkpoint.exists() and not checkpoint.parent.joinpath(checkpoint.name).exists():
        # allow bare checkpoint filenames relative to the runs tree
        for candidate in Path("runs").rglob(checkpoint.name):
            checkpoint = candidate
            break
    if not checkpoint.exists():
        raise FileNotFoundError(f"strategy checkpoint not found: {name} -> {checkpoint}")
    policy, metadata = load_checkpoint(client, checkpoint)
    return policy, {
        "kind": "checkpoint",
        "path": str(checkpoint),
        "obsSize": metadata["obs_size"],
        "hidden": metadata["hidden"],
        "action_encoding_version": metadata["action_encoding_version"],
        "ordinary_action_temperature": metadata["ordinary_action_temperature"],
        "policy_sha256": metadata["policy_sha256"],
    }


def resolve_pair(client: BridgeClient, a: str, b: str):
    """Resolve a matchup into a seat-policy pair (a as p1)."""
    seat_a, info_a = resolve(client, a)
    seat_b, info_b = resolve(client, b)
    return [seat_a, seat_b], {"a": info_a, "b": info_b}
