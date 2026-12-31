"""Train Cyberpunk candidates and select them with one paired evaluation panel.

Each cycle starts from a frozen incumbent. Both training branches produce
candidates independently. Their training scores are never compared: actual
checkpoints play the incumbent on the same panel and must pass the shared
confidence gate. Final held-out evaluation is separate from this loop.

An interrupted run resumes from champion.json with the same cycle limit and
selection settings. Partial training attempts are preserved, not overwritten.
"""

from __future__ import annotations

import argparse
import json
import multiprocessing
import subprocess
import time
from pathlib import Path

import checkpoint_retention
from bridge_client import BridgeClient
from evaluation import checkpoint_metadata, evaluate_panel, load_checkpoint, make_panel, selection_decision, source_metadata

PYTHON = str(Path(__file__).resolve().parent / ".venv" / "bin" / "python")
TOOL_DIR = Path(__file__).resolve().parent
DEFAULT_CHAMPION = TOOL_DIR / "runs/champions/enriched-mlp-v2.npz"


def write_json(path: Path, value: dict) -> None:
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(value, indent=2) + "\n")
    temporary.replace(path)


def run_step(args: list[str], log_path: Path) -> int:
    log_path.parent.mkdir(parents=True, exist_ok=True)
    with log_path.open("w") as log_file:
        process = subprocess.run(
            [PYTHON, *args], cwd=str(TOOL_DIR), stdout=log_file, stderr=subprocess.STDOUT
        )
    return process.returncode


def initialize_champion(run_dir: Path, init_weights: str | None, selection: dict) -> dict:
    """Use an explicit/canonical model, or validate the saved run state."""
    champion_path = run_dir / "champion.npz"
    manifest_path = run_dir / "champion.json"
    if manifest_path.exists():
        state = json.loads(manifest_path.read_text())
        if state.get("schema_version") != 1:
            raise ValueError("legacy champion manifest: start a new run with --init-weights")
        if state["selection_settings"] != selection:
            raise ValueError("resume requires the same cycle limit, seed and selection settings")
        actual = checkpoint_metadata(champion_path)
        if actual["file_sha256"] != state["artifact"]["file_sha256"]:
            raise ValueError("champion checkpoint does not match its saved evaluation manifest")
        # --init-weights is bootstrap-only. Repeating the initial command must
        # not reset a champion that the run has already selected.
        return state
    if champion_path.exists():
        raise ValueError("champion.npz exists without a manifest; use a new run directory")
    source = Path(init_weights).resolve() if init_weights else DEFAULT_CHAMPION
    if not source.is_file():
        raise FileNotFoundError(f"champion checkpoint not found: {source}; supply --init-weights")
    checkpoint_metadata(source)
    checkpoint_retention.copy_checkpoint(source, champion_path)
    state = {
        "schema_version": 1, "path": str(champion_path), "source": "bootstrap",
        "bootstrap_path": str(source), "cycle": 0, "completed_cycle": 0,
        "artifact": checkpoint_metadata(champion_path),
        "selection_settings": selection, "evaluation": None,
    }
    write_json(manifest_path, state)
    return state


def evaluate_candidates(
    candidates: list[dict], incumbent: Path, panel: dict, output_dir: Path,
    *, confidence: float, min_improvement: float,
) -> list[dict]:
    """Evaluate exact checkpoint files; training logs never enter selection."""
    evaluations = []
    for candidate in candidates:
        result = {"source": candidate["source"], "path": str(candidate["path"])}
        try:
            # A fresh client bounds model memory and keeps both sources on
            # the same contract and immutable incumbent.
            with BridgeClient() as client:
                client.ping()
                info = client.info()
                expected = {
                    "expected_obs_size": int(info["observationShape"][0]),
                    "expected_num_actions": int(info["actionSpaceSize"]),
                }
                candidate_seat, artifact = load_checkpoint(client, candidate["path"], **expected)
                incumbent_seat, incumbent_artifact = load_checkpoint(client, incumbent, **expected)
                evaluation = evaluate_panel(client, candidate_seat, incumbent_seat, panel, confidence=confidence)
            result.update(
                artifact=artifact, incumbent=incumbent_artifact, evaluation=evaluation,
                decision=selection_decision(evaluation, min_improvement=min_improvement),
            )
        except (OSError, RuntimeError, ValueError) as error:
            result["decision"] = {"promote": False, "reason": f"evaluation failed: {error}"}
        write_json(output_dir / f"selection-{candidate['source']}.json", result)
        evaluations.append(result)
    return evaluations


def choose_candidate(evaluations: list[dict]) -> dict | None:
    eligible = [entry for entry in evaluations if entry["decision"]["promote"]]
    return max(eligible, key=lambda entry: entry["evaluation"]["score"], default=None)


def promote_candidate(candidate: dict, champion_path: Path) -> dict:
    """Reject changed artifacts before replacing the current champion."""
    if not candidate["decision"]["promote"]:
        raise ValueError("candidate did not pass the selection gate")
    actual = checkpoint_metadata(candidate["path"])
    if actual["file_sha256"] != candidate["artifact"]["file_sha256"]:
        raise ValueError("candidate checkpoint changed after evaluation")
    temporary = champion_path.with_suffix(".npz.tmp")
    checkpoint_retention.copy_checkpoint(candidate["path"], temporary)
    copied = checkpoint_metadata(temporary)
    if copied["file_sha256"] != actual["file_sha256"]:
        raise ValueError("candidate checkpoint changed while copying")
    temporary.replace(champion_path)
    return checkpoint_metadata(champion_path)


def new_cycle_directory(run_dir: Path, cycle: int) -> Path:
    """Preserve partial attempts when restarting an interrupted cycle."""
    path = run_dir / f"cycle-{cycle:03d}"
    attempt = 1
    while path.exists():
        attempt += 1
        path = run_dir / f"cycle-{cycle:03d}-attempt-{attempt}"
    path.mkdir()
    return path


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cycles", type=int, default=10, help="total cycles, including completed cycles on resume")
    parser.add_argument("--run-dir", type=str)
    parser.add_argument("--init-weights", type=str)
    parser.add_argument("--hidden", type=int, default=300)
    parser.add_argument("--campaign-iterations", type=int, default=10)
    parser.add_argument("--games-per-iteration", type=int, default=6000)
    parser.add_argument("--distill-rounds", type=int, default=3)
    parser.add_argument("--distill-games-per-round", type=int, default=800)
    parser.add_argument("--eval-games", type=int, default=180, help="total paired games per candidate; divisible by 18")
    parser.add_argument("--max-steps", type=int, default=500)
    parser.add_argument("--seed", type=int, default=20261111)
    parser.add_argument("--confidence", type=float, default=0.95, help="family confidence across planned comparisons")
    parser.add_argument("--min-improvement", type=float, default=0.0)
    parser.add_argument("--workers", type=int, default=max(1, multiprocessing.cpu_count() - 4))
    parser.add_argument("--lr", type=float, default=0.03)
    parser.add_argument("--teacher", default="oracle-choombattler", choices=["oracle-choombattler", "expert", "greedy"])
    parser.add_argument("--skip-distill", action="store_true")
    args = parser.parse_args()
    if args.cycles < 1 or not 0 < args.confidence < 1:
        parser.error("cycles must be positive and confidence must be between 0 and 1")
    if not 0 <= args.min_improvement < 0.5:
        parser.error("minimum improvement must be between zero and 0.5")
    panel = make_panel(str(args.seed), args.eval_games, purpose="selection", max_steps=args.max_steps)
    sources = source_metadata()
    comparisons = args.cycles * (1 if args.skip_distill else 2)
    comparison_confidence = 1 - (1 - args.confidence) / comparisons
    settings = {
        "cycles": args.cycles, "seed": args.seed, "panel_id": panel["panel_id"],
        "comparison_confidence": comparison_confidence, "min_improvement": args.min_improvement,
        "source_sha256": sources["source_sha256"],
    }
    run_dir = Path(args.run_dir or f"runs/self-improve-{int(time.time())}").resolve()
    run_dir.mkdir(parents=True, exist_ok=True)
    state = initialize_champion(run_dir, args.init_weights, settings)
    write_json(run_dir / "selection-panel.json", panel)
    write_json(run_dir / "run-source.json", sources)
    champion_path = run_dir / "champion.npz"
    started = time.time()
    for cycle in range(state["completed_cycle"] + 1, args.cycles + 1):
        cycle_dir = new_cycle_directory(run_dir, cycle)
        cycle_started = time.time()
        incumbent = cycle_dir / "incumbent.npz"
        checkpoint_retention.copy_checkpoint(champion_path, incumbent)
        candidates = []
        common = ["--init-weights", str(incumbent), "--eval-games", str(args.eval_games),
                  "--hidden", str(args.hidden), "--lr", str(args.lr), "--workers", str(args.workers)]
        distill_rc = None
        if not args.skip_distill:
            distill_dir = cycle_dir / "distill"
            distill_rc = run_step([
                "distill_expert.py", *common, "--out", str(distill_dir), "--teacher", args.teacher,
                "--rounds", str(args.distill_rounds), "--games-per-round", str(args.distill_games_per_round),
                "--seed", f"{args.seed}:cycle:{cycle}:distill",
            ], cycle_dir / "distill.log")
            distill_best = distill_dir / "best.npz"
            if distill_rc == 0 and distill_best.is_file():
                candidates.append({"source": "distill", "path": str(distill_best)})
        campaign_dir = cycle_dir / "campaign"
        campaign_rc = run_step([
            "campaign.py", *common, "--run-dir", str(campaign_dir),
            "--iterations", str(args.campaign_iterations), "--games-per-iteration", str(args.games_per_iteration),
            "--oracle-fraction", "0.15", "--eval-oracle", "--max-steps", str(args.max_steps),
            "--seed", str(args.seed + cycle),
        ], cycle_dir / "campaign.log")
        campaign_candidate = campaign_dir / "checkpoints/candidate.npz"
        if campaign_rc == 0 and campaign_candidate.is_file():
            candidates.append({"source": "campaign", "path": str(campaign_candidate)})
        evaluations = evaluate_candidates(
            candidates, incumbent, panel, cycle_dir,
            confidence=comparison_confidence, min_improvement=args.min_improvement,
        )
        current_sources = source_metadata()
        if current_sources["source_sha256"] != settings["source_sha256"]:
            write_json(cycle_dir / "selection-error.json", {
                "reason": "source_changed_during_run", "expected": settings["source_sha256"],
                "actual": current_sources["source_sha256"],
            })
            raise RuntimeError("source changed during the cycle; champion was preserved")
        selected = choose_candidate(evaluations)
        promoted = None
        if selected:
            try:
                artifact = promote_candidate(selected, champion_path)
                state.update(
                    artifact=artifact, source=selected["source"], cycle=cycle,
                    evaluation=selected["evaluation"], decision=selected["decision"],
                    incumbent=selected["incumbent"], selected_artifact=selected["artifact"],
                )
                promoted = selected["source"]
            except (OSError, ValueError) as error:
                selected["promotion_error"] = str(error)
        state["completed_cycle"] = cycle
        write_json(run_dir / "champion.json", state)
        summary = {
            "cycle": cycle, "distill_rc": distill_rc, "campaign_rc": campaign_rc,
            "candidates": evaluations, "promoted": promoted, "champion": state,
            "minutes": round((time.time() - cycle_started) / 60, 1),
            "total_minutes": round((time.time() - started) / 60, 1),
        }
        with (run_dir / "self_improve_log.jsonl").open("a") as log_file:
            log_file.write(json.dumps(summary) + "\n")
        print(f"cycle {cycle}: distill_rc={distill_rc} campaign_rc={campaign_rc} "
              f"promoted={promoted or 'none'} | champion from cycle {state['cycle']}", flush=True)
    print(f"Champion: {champion_path} (source {state['source']}, cycle {state['cycle']})")


if __name__ == "__main__":
    main()
