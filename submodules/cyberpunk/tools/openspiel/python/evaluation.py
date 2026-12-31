"""One versioned, paired-seed evaluation contract for Cyberpunk checkpoints.

Selection and holdout panels use separate seed namespaces. A panel covers
every deck pair of its pool (`deck_pools`), including mirrors. Each seed is
played twice with the policies swapping seats while the decks stay in place.
The independent unit for uncertainty is that pair, not an individual leg.
"""

from __future__ import annotations

import hashlib
import io
import json
import math
import subprocess
from concurrent.futures import ThreadPoolExecutor
from itertools import repeat
from pathlib import Path

import numpy as np

from action_encoding import checkpoint_action_encoding_version
from deck_pools import evaluation_pairings
from policy_temperature import (
    checkpoint_mulligan_temperature, checkpoint_ordinary_action_temperature, validate_ordinary_action_temperature,
)

EVALUATION_VERSION = "cyberpunk-paired-evaluation-v1"


def _identifier(value: dict) -> str:
    encoded = json.dumps(value, sort_keys=True, separators=(",", ":")).encode()
    return hashlib.sha256(encoded).hexdigest()


def make_panel(
    seed: str,
    games: int = 180,
    *,
    purpose: str = "selection",
    max_steps: int = 500,
    deck_pool: str = "tournament",
) -> dict:
    """Build a balanced immutable schedule; ``games`` is the total leg count."""
    if purpose not in ("selection", "holdout"):
        raise ValueError("evaluation purpose must be selection or holdout")
    deck_pairs = evaluation_pairings(deck_pool)
    legs = 2 * len(deck_pairs)
    if not isinstance(games, int) or isinstance(games, bool) or games < legs or games % legs:
        raise ValueError(
            f"evaluation games must be a positive multiple of {legs} ({len(deck_pairs)} deck pairs, two seats)"
        )
    if max_steps <= 0:
        raise ValueError("evaluation max_steps must be positive")
    namespace = f"{EVALUATION_VERSION}/{purpose}/{seed}"
    panel = {
        "version": EVALUATION_VERSION,
        "purpose": purpose,
        "deck_pool": deck_pool,
        "seed_namespace": namespace,
        "games": games,
        "max_steps": max_steps,
        "pairings": [
            {
                "id": f"deck-pair-{index}",
                "decks": list(decks),
                "seed_base": f"{namespace}/deck-pair-{index}",
                "games_per_leg": games // legs,
            }
            for index, decks in enumerate(deck_pairs)
        ],
    }
    return {**panel, "panel_id": _identifier(panel)}


def validate_panel(panel: dict) -> None:
    """Refuse a changed or incomplete manifest before playing any games."""
    content = {key: value for key, value in panel.items() if key != "panel_id"}
    if panel.get("panel_id") != _identifier(content):
        raise ValueError("evaluation panel identifier does not match its contents")
    if panel.get("version") != EVALUATION_VERSION:
        raise ValueError("unsupported evaluation panel version")
    purpose = panel.get("purpose")
    if purpose not in ("selection", "holdout"):
        raise ValueError("invalid evaluation panel purpose")
    prefix = f"{EVALUATION_VERSION}/{purpose}/"
    if not str(panel.get("seed_namespace", "")).startswith(prefix):
        raise ValueError("evaluation seed namespace does not match its purpose")
    # Panels written before pools existed cover the tournament decks.
    deck_pairs = evaluation_pairings(panel.get("deck_pool", "tournament"))
    legs = 2 * len(deck_pairs)
    pairings = panel.get("pairings", [])
    if [tuple(pair["decks"]) for pair in pairings] != list(deck_pairs):
        raise ValueError("evaluation panel must contain every deck pair of its pool")
    games = panel.get("games", 0)
    if not isinstance(games, int) or games < legs or games % legs:
        raise ValueError("evaluation games must be a positive multiple of the pool's legs")
    for index, pair in enumerate(pairings):
        if pair.get("id") != f"deck-pair-{index}":
            raise ValueError("evaluation deck-pair identifier is inconsistent")
        if pair.get("seed_base") != f"{panel['seed_namespace']}/deck-pair-{index}":
            raise ValueError("evaluation deck-pair seed is inconsistent")
        if pair.get("games_per_leg") != games // legs:
            raise ValueError("evaluation panel is not balanced across decks and seats")
    if panel.get("max_steps", 0) <= 0:
        raise ValueError("evaluation max_steps must be positive")


def paired_score_interval(scores: list[float], confidence: float = 0.95) -> list[float]:
    """Two-sided Hoeffding bound for independent bounded seed-pair scores.

    This conservative interval remains nonzero at an all-win/all-draw result.
    Its coverage applies to a fixed candidate; callers can adjust confidence
    for a prespecified number of comparisons, and must reserve a final holdout.
    """
    if not 0 < confidence < 1:
        raise ValueError("confidence must be between zero and one")
    if not scores:
        return [0.0, 1.0]
    if any(not math.isfinite(value) or not 0 <= value <= 1 for value in scores):
        raise ValueError("paired scores must be finite values between zero and one")
    mean = sum(scores) / len(scores)
    radius = math.sqrt(math.log(2 / (1 - confidence)) / (2 * len(scores)))
    return [max(0.0, mean - radius), min(1.0, mean + radius)]


def _counts() -> dict:
    return {
        "games": 0,
        "valid_games": 0,
        "invalid_games": 0,
        "wins": 0,
        "draws": 0,
        "losses": 0,
        "terminal_reasons": {},
        "forced_concede_seats": {"p1": 0, "p2": 0},
    }


def _natural_score(outcome: dict, candidate_seat: int) -> tuple[float | None, str]:
    reason = outcome.get("terminationReason", "missing")
    if reason != "natural":
        return None, reason if reason in ("max_steps", "forced_concede", "missing") else "unknown"
    returns = outcome.get("r", [])
    if (
        not isinstance(returns, (list, tuple))
        or len(returns) != 2
        or any(value not in (-1, 0, 1) for value in returns)
        or sum(returns) != 0
        or outcome.get("forcedConcede") is not None
    ):
        return None, "invalid_returns"
    return (float(returns[candidate_seat]) + 1) / 2, "natural"


def _record(counts: dict, outcome: dict, score: float | None, reason: str) -> None:
    counts["games"] += 1
    reasons = counts["terminal_reasons"]
    reasons[reason] = reasons.get(reason, 0) + 1
    conceded = outcome.get("forcedConcede")
    if conceded in ("p1", "p2"):
        counts["forced_concede_seats"][conceded] += 1
    if score is None:
        counts["invalid_games"] += 1
        return
    counts["valid_games"] += 1
    counts["wins" if score == 1 else "draws" if score == 0.5 else "losses"] += 1


def _finish_counts(counts: dict) -> dict:
    valid = counts["valid_games"]
    return {
        **counts,
        "score": (counts["wins"] + 0.5 * counts["draws"]) / valid if valid else None,
        "win_rate": counts["wins"] / valid if valid else None,
        "draw_rate": counts["draws"] / valid if valid else None,
    }


def _run_leg(client, pair: dict, seat_policies: list, max_steps: int) -> list[dict]:
    result = client.bulk_self_play({
        "pairings": [pair["decks"]],
        "games": pair["games_per_leg"],
        "seed": pair["seed_base"],
        "maxSteps": max_steps,
        "seatPolicies": seat_policies,
        "trajectories": False,
    })
    outcomes = result["outcomes"]
    if len(outcomes) != pair["games_per_leg"]:
        raise ValueError("bridge returned an unexpected evaluation game count")
    return outcomes


def _play_legs(client, seats, legs, indices, max_steps):
    """Play `legs[index]` for each index in `indices`, in order, on one bridge."""
    candidate_seat, opponent_seat = seats
    played = {}
    for index in indices:
        pair, candidate_first = legs[index]
        ordered = [candidate_seat, opponent_seat] if candidate_first else [opponent_seat, candidate_seat]
        played[index] = _run_leg(client, pair, ordered, max_steps)
    return played


def _run_legs(client, seats, legs, max_steps, workers, seat_loader, client_factory):
    """Return each leg's outcomes keyed by its position in `legs`.

    Every leg is one bridge call whose games are fixed by its deck pair and
    seed, so legs can run in any order on any number of bridge processes
    without changing a result. One worker plays them in order on the caller's
    client, exactly as a sequential run does; more workers give each extra
    bridge an interleaved subset. Aggregation stays in `legs` order.
    """
    if not isinstance(workers, int) or isinstance(workers, bool) or workers < 1:
        raise ValueError("workers must be a positive integer")
    indices = list(range(len(legs)))
    if workers == 1:
        return _play_legs(client, seats, legs, indices, max_steps)
    if client_factory is None:
        # Only a parallel run spawns bridges of its own.
        from bridge_client import BridgeClient

        client_factory = BridgeClient
    count = min(workers, len(legs))
    extras = [client_factory() for _ in range(count - 1)]
    try:
        # A checkpoint's policy id belongs to the bridge that loaded it, so
        # every extra bridge loads its own seats; named strategies need no loader.
        loaded = [seat_loader(bridge) for bridge in extras] if seat_loader else [seats] * len(extras)
        played = {}
        with ThreadPoolExecutor(max_workers=count) as pool:
            for subset in pool.map(
                _play_legs,
                [client, *extras],
                [seats, *loaded],
                repeat(legs),
                [indices[bucket::count] for bucket in range(count)],
                repeat(max_steps),
            ):
                played.update(subset)
        return played
    finally:
        for bridge in extras:
            bridge.close()


def evaluate_panel(
    client,
    candidate_seat,
    opponent_seat,
    panel: dict,
    *,
    confidence: float = 0.95,
    workers: int = 1,
    seat_loader=None,
    client_factory=None,
) -> dict:
    """Play precisely the manifest's games and retain terminal classifications.

    `workers` > 1 plays the panel's legs on that many bridge processes at once
    and changes nothing else. A seat that carries a checkpoint (a dict) holds a
    policy id local to `client`, so such a panel also needs `seat_loader`,
    called with each extra bridge to return its own `(candidate, opponent)`.
    `client_factory` creates those bridges; tests substitute fakes.
    """
    validate_panel(panel)
    paired_score_interval([], confidence)
    if workers > 1 and seat_loader is None and any(isinstance(seat, dict) for seat in (candidate_seat, opponent_seat)):
        raise ValueError("workers > 1 needs seat_loader: a checkpoint's policy id is local to one bridge process")
    legs = [(pair, candidate_first) for pair in panel["pairings"] for candidate_first in (True, False)]
    played = _run_legs(
        client, (candidate_seat, opponent_seat), legs, panel["max_steps"], workers, seat_loader, client_factory
    )
    overall = _counts()
    seats = {str(seat): _counts() for seat in (0, 1)}
    per_pairing = {}
    paired_scores: list[float] = []
    pair_results = []
    for pair_index, pair in enumerate(panel["pairings"]):
        counts = _counts()
        legs_outcomes = [played[2 * pair_index], played[2 * pair_index + 1]]
        for game_index, outcomes in enumerate(zip(*legs_outcomes, strict=True)):
            scores = []
            reasons = []
            for candidate_position, outcome in enumerate(outcomes):
                score, reason = _natural_score(outcome, candidate_position)
                scores.append(score)
                reasons.append(reason)
                for aggregate in (overall, counts, seats[str(candidate_position)]):
                    _record(aggregate, outcome, score, reason)
            if all(score is not None for score in scores):
                paired_scores.append(sum(scores) / 2)
            pair_results.append({
                "deck_pair_id": pair["id"],
                "engine_seed": f"{pair['seed_base']}:{game_index}",
                "candidate_scores": scores,
                "termination_reasons": reasons,
                "steps": [outcome["steps"] for outcome in outcomes],
            })
        per_pairing[pair["id"]] = {"decks": pair["decks"], **_finish_counts(counts)}
    assert overall["games"] == panel["games"]
    return {
        "version": EVALUATION_VERSION,
        "panel_id": panel["panel_id"],
        "purpose": panel["purpose"],
        **_finish_counts(overall),
        "paired_samples": len(paired_scores),
        "paired_score": sum(paired_scores) / len(paired_scores) if paired_scores else None,
        "score_interval": paired_score_interval(paired_scores, confidence),
        "confidence": confidence,
        "interval_method": "two-sided Hoeffding bound on independent seed-pair means",
        "per_pairing": per_pairing,
        "per_seat": {seat: _finish_counts(counts) for seat, counts in seats.items()},
        "paired_scores": paired_scores,
        "pairs": pair_results,
    }


def selection_decision(result: dict, *, min_improvement: float = 0.0) -> dict:
    """Require clean direct evidence of improvement over the incumbent."""
    if not 0 <= min_improvement < 0.5:
        raise ValueError("minimum improvement must be between zero and 0.5")
    required = 0.5 + min_improvement
    if result.get("invalid_games", 0):
        reason = "invalid_evaluation_games"
    elif not result.get("paired_samples"):
        reason = "no_complete_seed_pairs"
    elif result.get("games") != 2 * result["paired_samples"] or result.get("valid_games") != result.get("games"):
        reason = "incomplete_evaluation"
    elif result["score_interval"][0] <= required:
        reason = "improvement_not_established"
    else:
        reason = "improvement_established"
    return {
        "promote": reason == "improvement_established",
        "reason": reason,
        "score": result.get("score"),
        "score_interval": result["score_interval"],
        "confidence": result["confidence"],
        "required_lower_bound": required,
        "panel_id": result["panel_id"],
    }


def read_checkpoint(path: str | Path) -> tuple[np.ndarray, dict]:
    checkpoint = Path(path).resolve()
    payload = checkpoint.read_bytes()
    with np.load(io.BytesIO(payload), allow_pickle=False) as saved:
        weights = np.ascontiguousarray(saved["weights"], dtype=np.float32)
        obs_size = int(saved["obs_size"])
        hidden = int(saved["hidden"]) if "hidden" in saved else 0
        action_encoding_version = checkpoint_action_encoding_version(saved)
        ordinary_action_temperature = checkpoint_ordinary_action_temperature(saved, obs_size)
        mulligan_temperature = checkpoint_mulligan_temperature(saved)
    if obs_size <= 0 or hidden < 0 or not np.isfinite(weights).all():
        raise ValueError("checkpoint dimensions and weights must be finite and valid")
    if hidden:
        output_weights = weights.size - hidden * obs_size
        if output_weights <= 0 or output_weights % hidden:
            raise ValueError("invalid MLP checkpoint layout")
        num_actions = output_weights // hidden
    else:
        if weights.size == 0 or weights.size % obs_size:
            raise ValueError("invalid linear checkpoint layout")
        num_actions = weights.size // obs_size
    identity = {
        "weights_sha256": hashlib.sha256(memoryview(weights).cast("B")).hexdigest(),
        "obs_size": obs_size,
        "hidden": hidden,
        "num_actions": num_actions,
        "action_encoding_version": action_encoding_version,
    }
    if ordinary_action_temperature != 1.0:
        identity["ordinary_action_temperature"] = ordinary_action_temperature
    if mulligan_temperature != 1.0:
        identity["mulligan_temperature"] = mulligan_temperature
    return weights, {
        "path": str(checkpoint),
        "file_sha256": hashlib.sha256(payload).hexdigest(),
        **identity,
        "ordinary_action_temperature": ordinary_action_temperature,
        "mulligan_temperature": mulligan_temperature,
        "policy_sha256": _identifier(identity),
    }


def checkpoint_metadata(path: str | Path) -> dict:
    return read_checkpoint(path)[1]


def source_metadata() -> dict:
    """Fingerprint the engine and bridge sources, including uncommitted edits."""
    this_file = Path(__file__).resolve()
    repository = this_file.parents[5]
    tool = this_file.parents[1]
    game = this_file.parents[3]
    paths = set((tool / "python").glob("*.py"))
    roots = [tool / "src", *(game / "packages" / package / "src" for package in ("engine", "cards", "types", "utils"))]
    for root in roots:
        paths.update(path for path in root.rglob("*") if path.is_file() and path.suffix in (".ts", ".tsx", ".json"))
    source_files = {
        str(path.relative_to(repository)): hashlib.sha256(path.read_bytes()).hexdigest()
        for path in sorted(paths)
    }
    git = subprocess.run(
        ["git", "rev-parse", "HEAD"], cwd=repository, capture_output=True, text=True, check=False
    )
    return {
        "git_head": git.stdout.strip() if git.returncode == 0 else None,
        "source_sha256": _identifier(source_files),
        "source_file_count": len(source_files),
        "source_files": source_files,
    }


def load_checkpoint(
    client,
    path: str | Path,
    *,
    expected_obs_size: int | None = None,
    expected_num_actions: int | None = None,
    execution_temperature_multiplier: float = 1.0,
    checkpoint: tuple[np.ndarray, dict] | None = None,
) -> tuple[dict, dict]:
    """Load `path` as a bridge seat.

    `checkpoint` is a `read_checkpoint` result to load instead of reading the
    file again, so several bridges execute the same bytes even if the file
    changes underneath the run.
    """
    weights, metadata = checkpoint if checkpoint is not None else read_checkpoint(path)
    if expected_obs_size is not None and metadata["obs_size"] != expected_obs_size:
        raise ValueError("checkpoint observation width does not match the evaluation engine")
    if expected_num_actions is not None and metadata["num_actions"] != expected_num_actions:
        raise ValueError("checkpoint action count does not match the evaluation engine")
    multiplier = float(execution_temperature_multiplier)
    if not math.isfinite(multiplier) or multiplier <= 0:
        raise ValueError("execution_temperature_multiplier must be finite and positive")
    # Execution-only sharpening: scale the uploaded ordinary temperature, keep
    # the stored artifact and its identity untouched, and never touch the
    # mulligan temperature (the opening choice is not an ordinary action).
    effective_ordinary_temperature = validate_ordinary_action_temperature(
        metadata["ordinary_action_temperature"] * multiplier, metadata["obs_size"]
    )
    policy_id = client.load_policy(
        weights,
        metadata["obs_size"],
        hidden=metadata["hidden"],
        compress=metadata["hidden"] > 0,
        action_encoding_version=metadata["action_encoding_version"],
        ordinary_action_temperature=effective_ordinary_temperature,
    )
    policy = {"linear": policy_id}
    if metadata["mulligan_temperature"] != 1.0:
        policy["mulliganTemperature"] = metadata["mulligan_temperature"]
    executed = dict(metadata)
    if multiplier != 1.0:
        executed["execution_temperature_multiplier"] = multiplier
        executed["effective_ordinary_action_temperature"] = effective_ordinary_temperature
    return policy, executed
