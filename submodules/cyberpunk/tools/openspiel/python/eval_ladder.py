#!/usr/bin/env python3
"""Evaluate a checkpoint with one fixed, paired-seed Cyberpunk panel.

--games is the TOTAL games per opponent and a multiple of the pool's legs: 18
for the tournament decks' nine ordered pairs, 342 for the extended pool's 171
pairs, each with the candidate in both seats. Use --purpose holdout only
after candidate selection is complete.
"""

from __future__ import annotations

import argparse
import hashlib
import json
from pathlib import Path

from bridge_client import BridgeClient
from deck_pools import DECK_POOLS
from evaluation import (
    evaluate_panel,
    load_checkpoint,
    make_panel,
    read_checkpoint,
    selection_decision,
    source_metadata,
    validate_panel,
)

BUILTINS = {"random", "greedy", "expert", "oracle", "oracle-choombattler", "oracle-fast"}


def _search_seat(seat: dict, args: argparse.Namespace) -> dict:
    if args.top_m <= 0:
        return seat
    return {
        "search": {
            "linear": seat["linear"],
            "topM": args.top_m,
            "playoutSteps": args.playout_steps,
            **({"selfPlayout": True} if args.self_playout else {}),
        }
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--weights", type=str, required=True)
    parser.add_argument("--opponents", type=str, default="random,greedy,expert",
                        help="comma-separated builtins; an empty string runs only --vs-weights")
    parser.add_argument("--games", type=int, default=180,
                        help="total games per opponent, a positive multiple of the pool's legs")
    parser.add_argument("--deck-pool", choices=tuple(DECK_POOLS), default="tournament",
                        help="decks of a new panel; a --panel manifest carries its own pool")
    parser.add_argument("--top-m", type=int, default=0, help=">0 uses policy-guided search for both checkpoints")
    parser.add_argument("--playout-steps", type=int, default=6)
    parser.add_argument("--self-playout", action="store_true")
    parser.add_argument("--vs-weights", type=str, default=None, help="direct comparison with this incumbent checkpoint")
    parser.add_argument("--seed", type=str, default="ladder")
    parser.add_argument("--purpose", choices=("selection", "holdout"), default=None)
    parser.add_argument("--max-steps", type=int, default=500)
    parser.add_argument("--confidence", type=float, default=0.95)
    parser.add_argument("--min-improvement", type=float, default=0.0)
    parser.add_argument("--panel", type=Path, help="read an existing panel manifest instead of constructing one")
    parser.add_argument("--execution-temperature-multiplier", type=float, default=1.0,
                        help="execution-only scaling of the candidate's stored ordinary action temperature; weights and stored metadata unchanged")
    parser.add_argument("--incumbent-execution-temperature-multiplier", type=float, default=1.0,
                        help="execution-only scaling for the --vs-weights incumbent; used for same-weights execution comparisons")
    parser.add_argument("--output", type=Path, help="write the complete report, including head-to-head results")
    parser.add_argument("--workers", type=int, default=1,
                        help="bridge processes to play each panel's legs on at once; the report is identical to --workers 1")
    args = parser.parse_args()
    opponents = [opponent.strip() for opponent in args.opponents.split(",") if opponent.strip()]
    if any(opponent not in BUILTINS for opponent in opponents):
        parser.error(f"unknown opponent; choose from {', '.join(sorted(BUILTINS))}")
    if len(set(opponents)) != len(opponents):
        parser.error("opponents must not contain duplicates")
    if not opponents and not args.vs_weights:
        parser.error("provide at least one opponent or --vs-weights")
    if args.panel:
        panel = json.loads(args.panel.read_text())
        validate_panel(panel)
        if args.purpose and args.purpose != panel["purpose"]:
            parser.error("--purpose differs from the supplied panel manifest")
    else:
        panel = make_panel(args.seed, args.games, purpose=args.purpose or "selection", max_steps=args.max_steps,
                           deck_pool=args.deck_pool)

    source = source_metadata()
    report = {"panel": panel, "source": source, "results": {}}
    with BridgeClient() as client:
        client.ping()
        engine_info = client.info()
        report["engine"] = engine_info
        expected = {
            "expected_obs_size": int(engine_info["observationShape"][0]),
            "expected_num_actions": int(engine_info["actionSpaceSize"]),
        }
        # One read per checkpoint: every bridge of a parallel panel loads the
        # same bytes, whatever happens to the files during the run.
        candidate_file = read_checkpoint(args.weights)
        candidate, candidate_metadata = load_checkpoint(
            client, args.weights, execution_temperature_multiplier=args.execution_temperature_multiplier,
            checkpoint=candidate_file, **expected
        )
        candidate = _search_seat(candidate, args)
        report["candidate"] = candidate_metadata
        report["policy_mode"] = {
            "top_m": args.top_m,
            "playout_steps": args.playout_steps,
            "self_playout": args.self_playout,
            "execution_temperature_multiplier": args.execution_temperature_multiplier,
            "incumbent_execution_temperature_multiplier": args.incumbent_execution_temperature_multiplier,
        }
        report["workers"] = args.workers
        incumbent_file = read_checkpoint(args.vs_weights) if args.vs_weights else None

        def seats_on(bridge, opponent):
            # A loaded policy id is local to the bridge that loaded it, so every
            # extra bridge loads its own candidate.
            loaded, _ = load_checkpoint(
                bridge, args.weights, execution_temperature_multiplier=args.execution_temperature_multiplier,
                checkpoint=candidate_file, **expected
            )
            return _search_seat(loaded, args), opponent(bridge) if callable(opponent) else opponent

        def incumbent_on(bridge):
            incumbent, _ = load_checkpoint(
                bridge, args.vs_weights,
                execution_temperature_multiplier=args.incumbent_execution_temperature_multiplier,
                checkpoint=incumbent_file, **expected
            )
            return _search_seat(incumbent, args)

        for opponent in opponents:
            result = evaluate_panel(client, candidate, opponent, panel, confidence=args.confidence,
                                    workers=args.workers, seat_loader=lambda bridge: seats_on(bridge, opponent))
            report["results"][opponent] = result
            print(f"vs {opponent}: score={result['score']} W/D/L={result['wins']}/{result['draws']}/{result['losses']} "
                  f"invalid={result['invalid_games']} interval={result['score_interval']}", flush=True)
        if args.vs_weights:
            incumbent, incumbent_metadata = load_checkpoint(
                client, args.vs_weights,
                execution_temperature_multiplier=args.incumbent_execution_temperature_multiplier,
                checkpoint=incumbent_file, **expected
            )
            report["incumbent"] = incumbent_metadata
            result = evaluate_panel(client, candidate, _search_seat(incumbent, args), panel, confidence=args.confidence,
                                    workers=args.workers, seat_loader=lambda bridge: seats_on(bridge, incumbent_on))
            report["head_to_head"] = result
            report["decision"] = selection_decision(result, min_improvement=args.min_improvement)
            print(f"vs incumbent: score={result['score']} W/D/L={result['wins']}/{result['draws']}/{result['losses']} "
                  f"invalid={result['invalid_games']} interval={result['score_interval']}", flush=True)
    final_source = source_metadata()
    report["source_unchanged"] = source["source_sha256"] == final_source["source_sha256"]
    report["checkpoints_unchanged"] = all(
        hashlib.sha256(Path(report[key]["path"]).read_bytes()).hexdigest() == report[key]["file_sha256"]
        for key in ("candidate", "incumbent") if key in report
    )
    if not report["source_unchanged"] or not report["checkpoints_unchanged"]:
        if "decision" in report:
            report["decision"].update(promote=False, reason="evaluation_inputs_changed")
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(report, indent=2) + "\n")
        print(f"report: {args.output}", flush=True)
    else:
        print(json.dumps(report))


if __name__ == "__main__":
    main()
