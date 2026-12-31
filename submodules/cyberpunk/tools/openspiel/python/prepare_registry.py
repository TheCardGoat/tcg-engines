"""Prepare a reviewable Cyberpunk champion change without touching live weights."""
from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path

from evaluation import checkpoint_metadata, paired_score_interval, selection_decision, validate_panel

ROOT = Path(__file__).resolve().parents[5]


def validate_result(manifest, completion, report, champion_hash, candidate_hash):
    panel = report["panel"]
    validate_panel(panel)
    result = report["head_to_head"]
    if (panel != manifest["reserved_holdout_panel"] or panel["purpose"] != "holdout"
            or result["panel_id"] != panel["panel_id"] or result["purpose"] != "holdout"
            or panel["games"] != result["games"]):
        raise ValueError("Expected the reserved holdout panel")
    if (completion["completed"] is not True or completion["source_unchanged"] is not True
            or report["source_unchanged"] is not True or report["checkpoints_unchanged"] is not True
            or candidate_hash != completion["candidate"]["artifact"]["file_sha256"]
            or candidate_hash != report["candidate"]["file_sha256"]
            or champion_hash != report["incumbent"]["file_sha256"]
            or champion_hash != manifest["reference_champion"]["file_sha256"]
            or candidate_hash == champion_hash):
        raise ValueError("Stale or changed evaluation inputs")
    schedule = [(p["id"], f"{p['seed_base']}:{i}")
                for p in panel["pairings"] for i in range(p["games_per_leg"])]
    scores, outcomes = [], []
    for expected, pair in zip(schedule, result["pairs"], strict=True):
        legs = pair["candidate_scores"]
        if ((pair["deck_pair_id"], pair["engine_seed"]) != expected
                or pair["termination_reasons"] != ["natural", "natural"]
                or len(legs) != 2 or any(v not in (0, 0.5, 1) for v in legs)):
            raise ValueError("Invalid seed, seat or terminal outcome")
        scores.append(sum(legs) / 2)
        outcomes.extend(legs)
    if (result["confidence"] < 0.95 or scores != result["paired_scores"]
            or result["wins"] != outcomes.count(1) or result["losses"] != outcomes.count(0)
            or result["draws"] != outcomes.count(0.5)
            or sum(scores) / len(scores) != result["score"]
            or paired_score_interval(scores, result["confidence"]) != result["score_interval"]):
        raise ValueError("Holdout scores do not match the paired outcomes")
    gate = selection_decision(result, min_improvement=manifest["config"]["min_improvement"])
    if not gate["promote"] or report["decision"]["promote"] is not True or report["decision"] != gate:
        raise ValueError("No verified improvement over the registered champion")


def prepare(root: Path, campaign: Path, report_file: Path, output: Path):
    index = json.loads((root / "models/registry.json").read_text())
    models = index["games"]["cyberpunk"]
    current = models["champion-v2"]
    manifest = json.loads((campaign / "manifest.json").read_text())
    completion = json.loads((campaign / "completion.json").read_text())
    data = report_file.read_bytes()
    report = json.loads(data)
    candidate = campaign / "checkpoints/candidate.npz"
    meta = checkpoint_metadata(candidate)
    validate_result(manifest, completion, report, current["sha256"], meta["file_sha256"])
    if meta["policy_sha256"] != report["candidate"]["policy_sha256"]:
        raise ValueError("Policy metadata changed")
    old = current["sha256"]
    if current["path"] != "submodules/cyberpunk/tools/openspiel/python/runs/champions/enriched-mlp-v2.npz":
        raise ValueError("Unexpected champion destination")
    if hashlib.sha256((root / current["path"]).read_bytes()).hexdigest() != old:
        raise ValueError("Local champion differs from registry")
    for slot in range(5, 1, -1):
        models[f"rollback-{slot}"] = models[f"rollback-{slot-1}"]
    models["rollback-1"] = {
        **current, "role": "rollback",
        "path": str(Path(current["path"]).parent / "history" / f"{old}.npz"),
        "replacement_sha256": meta["file_sha256"],
    }
    result = report["head_to_head"]
    config = {k: v for k, v in manifest["config"].items()
              if k not in ("run_dir", "init_weights", "league_weights", "champion_weights")}
    models["champion-v2"] = {
        "path": current["path"], "role": "champion", "sha256": meta["file_sha256"],
        "policy_sha256": meta["policy_sha256"], "bytes": candidate.stat().st_size,
        "training": {**config, "selected_iteration": completion["candidate"]["iteration"],
                     "source_sha256": manifest["source"]["source_sha256"],
                     "initial_sha256": manifest["initial_checkpoint"]["file_sha256"]},
        "evaluation": {**{k: result[k] for k in ("games", "paired_samples", "wins", "losses",
                        "score", "score_interval", "invalid_games", "panel_id", "purpose")},
                       "opponent_sha256": old, "report_sha256": hashlib.sha256(data).hexdigest(),
                       "seed_namespace": report["panel"]["seed_namespace"]},
    }
    output.mkdir(parents=True, exist_ok=False)
    for name, src in [("champion-v2", candidate), ("rollback-1", root / current["path"])]:
        entry = models[name]
        dest = output / entry["path"]
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(src.read_bytes())
        if hashlib.sha256(dest.read_bytes()).hexdigest() != entry["sha256"]:
            raise ValueError("Checkpoint changed during copy")
    (output / "registry.json").write_text(json.dumps(index, indent=2) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("campaign", type=Path)
    parser.add_argument("report", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    prepare(ROOT, args.campaign, args.report, args.output)
