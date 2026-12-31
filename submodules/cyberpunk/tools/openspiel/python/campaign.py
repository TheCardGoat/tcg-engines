"""Parallel Cyberpunk training with fixed-panel model selection.

Workers generate games from the latest checkpoint. The learner retains each
game's result and updates only candidate actions. Candidate checkpoints play
fixed reference opponents and the selected incumbent on paired seeds. The
incumbent changes only after clean, statistically sufficient direct evidence
and reference nonregression. A separate holdout panel is reserved, never used
during training. Checkpoints support warm starts in a new run directory.
"""

from __future__ import annotations

import argparse
import base64
import hashlib
import json
import math
import multiprocessing
from multiprocessing.util import Finalize
import os
import time
from pathlib import Path

import numpy as np

import checkpoint_retention
from deck_pools import DECK_POOLS, chunk_pairings
from evaluation import checkpoint_metadata, evaluate_panel, make_panel, read_checkpoint, selection_decision, source_metadata
from action_encoding import checkpoint_action_encoding_version, validate_action_encoding_version
from policy_temperature import (
    checkpoint_mulligan_temperature, checkpoint_ordinary_action_temperature, validate_ordinary_action_temperature,
)

DRAW_PENALTY = -0.3  # anti-stall shaping: a draw is slightly worse than nothing

_WORKER: dict = {}


def _worker_init(max_steps: int, batch: int, hidden: int = 0, league_path: str = "",
                 deck_pool: str = "tournament", eval_workers: int = 1) -> None:
    from bridge_client import BridgeClient

    client = BridgeClient()
    client.ping()
    # Recycled pool workers must also close their private engine process.
    Finalize(client, client.close, exitpriority=10)
    _WORKER["client"] = client
    _WORKER["max_steps"] = max_steps
    _WORKER["batch"] = batch
    _WORKER["hidden"] = hidden
    _WORKER["league_path"] = league_path
    _WORKER["deck_pool"] = deck_pool
    _WORKER["eval_workers"] = eval_workers
    _WORKER["league_id"] = None
    _WORKER["policy_cache"] = {}


def _upload_weights(client, weights: np.ndarray, obs_size: int = 82, hidden: int = 0,
                    action_encoding_version: int = 1, ordinary_action_temperature: float = 1.0) -> str:
    return client.load_policy(weights, obs_size, hidden=hidden, compress=hidden > 0,
                              action_encoding_version=action_encoding_version,
                              ordinary_action_temperature=ordinary_action_temperature)


def _league_policy() -> dict | None:
    """Upload the frozen league opponent once per worker (cached)."""
    league_path = _WORKER.get("league_path")
    if not league_path:
        return None
    if _WORKER.get("league_id") is None:
        _WORKER["league_id"] = _seat_descriptor(_WORKER["client"], league_path)
    return _WORKER["league_id"]


def _seat_descriptor(client, path: str, *, provenance: dict | None = None,
                     checkpoint: tuple[np.ndarray, dict] | None = None) -> dict:
    """Seat policy descriptor carrying the checkpoint's own mulligan temperature.

    A calibrated checkpoint must keep playing (and being evaluated) with its
    recorded mulligan temperature; dropping it from the descriptor would change
    the played policy without changing the stored artifact.

    `checkpoint` is a `read_checkpoint` result to load instead of reading the
    file again.
    """
    records = {} if provenance is None else provenance
    policy_id = _load_npz_policy(client, path, provenance=records, checkpoint=checkpoint)
    descriptor = {"linear": policy_id}
    temperature = records.get("mulligan_temperature", 1.0)
    if temperature != 1.0:
        descriptor["mulliganTemperature"] = float(temperature)
    return descriptor


def _load_npz_policy(client, path: str, *, provenance: dict | None = None,
                     checkpoint: tuple[np.ndarray, dict] | None = None) -> str:
    resolved = Path(path).resolve()
    weights, metadata = checkpoint if checkpoint is not None else read_checkpoint(resolved)
    # Version changes alter policy semantics even when numeric weights match.
    key = (str(resolved), metadata["file_sha256"])
    cache = _WORKER.setdefault("policy_cache", {}) if _WORKER.get("client") is client else {}
    if key in cache:
        policy_id, mulligan_temperature, loaded = cache[key]
        if provenance is not None:
            provenance.update(loaded)
        return policy_id
    obs_size, hidden = metadata["obs_size"], metadata["hidden"]
    policy_id = _upload_weights(client, weights, obs_size=obs_size, hidden=hidden,
                                action_encoding_version=metadata["action_encoding_version"],
                                ordinary_action_temperature=metadata["ordinary_action_temperature"])
    mulligan_temperature = metadata["mulligan_temperature"]
    # Hash the actual uploaded array in the worker, not the parent's path.
    loaded = dict(
            checkpoint=str(resolved),
            weights_sha256=hashlib.sha256(memoryview(weights).cast("B")).hexdigest(),
            policy_sha256=metadata["policy_sha256"],
            action_encoding_version=metadata["action_encoding_version"],
            ordinary_action_temperature=metadata["ordinary_action_temperature"],
            mulligan_temperature=mulligan_temperature,
            worker_pid=os.getpid(),
            obs_size=obs_size,
            hidden=hidden,
            policy_id=policy_id,
    )
    cache[key] = (policy_id, mulligan_temperature, loaded)
    if provenance is not None:
        provenance.update(loaded)
    return policy_id


def _generate_chunk(task: dict) -> dict:
    """Worker: upload current weights, play one opponent-mix slice, return
    trajectory records (kept as plain dicts for pickling)."""
    client = _WORKER["client"]
    generation_policy: dict = {}
    learner_policy = _seat_descriptor(client, task["weights_path"], provenance=generation_policy)
    league_policy = _league_policy()
    records: list[dict] = []
    # The bridge deals each deck pair as (seat 0, seat 1), so an opponent slice
    # played from one seat would train the learner mostly on the pool's early
    # decks. Every opponent plays both seats.
    slices = [
        ("self", [learner_policy, learner_policy], int(task["games_self"])),
        ("vs_random", [learner_policy, "random"], int(task["games_vs_random"])),
        ("as_random", ["random", learner_policy], int(task["games_as_random"])),
        ("vs_greedy", [learner_policy, "greedy"], int(task["games_vs_greedy"])),
        ("as_greedy", ["greedy", learner_policy], int(task.get("games_as_greedy", 0))),
        ("vs_oracle", [learner_policy, "oracle-fast"], int(task["games_vs_oracle"])),
        ("as_oracle", ["oracle-fast", learner_policy], int(task["games_as_oracle"])),
    ]
    if task.get("games_vs_league") and league_policy:
        # Frozen league opponent: a stable strong incumbent from the champion
        # lineage. Population opposition gives graded, honest signal — the
        # policy cannot claim progress it doesn't also show against the bar
        # it will be promoted on.
        slices.append(
            (
                "vs_league",
                [learner_policy, league_policy],
                int(task["games_vs_league"]),
            )
        )
        slices.append(
            (
                "as_league",
                [league_policy, learner_policy],
                int(task["games_vs_league"]),
            )
        )
    for kind, seat_policies, games in slices:
        if games <= 0:
            continue
        # An opponent's two slices (vs_/as_) draw the same pairs, so a chunk
        # plays them with the learner in each seat.
        opponent = kind.split("_", 1)[1] if kind.startswith(("vs_", "as_")) else kind
        result = client.bulk_self_play(
            {
                "pairings": chunk_pairings(_WORKER.get("deck_pool", "tournament"), f"{task['seed_base']}:{opponent}"),
                "games": games,
                "seed": f"{task['seed_base']}:{kind}",
                "maxSteps": _WORKER["max_steps"],
                "seatPolicies": seat_policies,
                "trajectories": True,
            }
        )
        for game_index, outcome in enumerate(result["outcomes"]):
            records.append(
                {
                    "kind": kind,
                    "seed": f"{task['seed_base']}:{kind}:{game_index}",
                    "returns": outcome["r"],
                    "steps": outcome["steps"],
                    "trajectory": outcome.get("trajectory", []),
                }
            )
    return {
        "records": records,
        "generation_policy": generation_policy,
        "games": task["games_self"]
        + task["games_vs_random"]
        + task["games_as_random"]
        + task["games_vs_greedy"]
        + int(task.get("games_as_greedy", 0))
        + task["games_vs_oracle"]
        + task["games_as_oracle"]
        + 2 * int(task.get("games_vs_league", 0)),
    }


def _evaluation_seats(task: dict, candidate_file: tuple[np.ndarray, dict],
                      opponent_file: tuple[np.ndarray, dict] | None):
    """Seats on one more bridge: a policy id belongs to the bridge that loaded it."""
    def seats(bridge):
        candidate = _seat_descriptor(bridge, task["candidate_path"], checkpoint=candidate_file)
        opponent = task["opponent"]
        if opponent_file is not None:
            opponent = _seat_descriptor(bridge, task["opponent_weights_path"], checkpoint=opponent_file)
        return candidate, opponent
    return seats


def _evaluate_chunk(task: dict) -> dict:
    """Evaluate one immutable checkpoint on the shared, fixed paired panel."""
    client = _WORKER["client"]
    # Read each checkpoint once: every bridge of the panel plays the same bytes
    # even if a file changes underneath the run.
    candidate_file = read_checkpoint(task["candidate_path"])
    opponent_file = read_checkpoint(task["opponent_weights_path"]) if task.get("opponent_weights_path") else None
    candidate = _seat_descriptor(client, task["candidate_path"], checkpoint=candidate_file)
    opponent = task["opponent"]
    if opponent_file is not None:
        opponent = _seat_descriptor(client, task["opponent_weights_path"], checkpoint=opponent_file)
    # A wide pool makes a long panel; more bridges play its legs at once
    # without changing a result (see evaluation.evaluate_panel).
    workers = int(_WORKER.get("eval_workers", 1))
    client_factory = None
    if workers > 1:
        from bridge_client import BridgeClient

        client_factory = BridgeClient
    result = evaluate_panel(
        client, candidate, opponent, task["panel"],
        confidence=task.get("confidence", 0.95), workers=workers,
        seat_loader=_evaluation_seats(task, candidate_file, opponent_file),
        client_factory=client_factory,
    )
    return {**result, "opponent": task["opponent"]}


REFERENCE_WEIGHTS = {"random": 0.25, "greedy": 0.20, "oracle-fast": 0.55}


def reference_score(evaluations: dict[str, dict]) -> float:
    """Use the same normalized score scale for the enabled reference set."""
    total = sum(REFERENCE_WEIGHTS[name] for name in evaluations)
    return sum(REFERENCE_WEIGHTS[name] * (result["score"] or 0.0) for name, result in evaluations.items()) / total


def challenger_rank(candidate: dict) -> tuple[float, float, int] | None:
    """Rank valid development results against the frozen champion."""
    direct = candidate["champion_head_to_head"]
    results = [direct, *candidate["references"].values()]
    if any(
        result["invalid_games"]
        or result["score"] is None
        or result["games"] != 2 * result["paired_samples"]
        for result in results
    ):
        return None
    return direct["score"], candidate["composite"], -candidate["iteration"]


def promotion_decision(
    candidate: dict[str, dict], incumbent: dict[str, dict], head_to_head: dict,
    *, min_improvement: float = 0.0, max_regression: float = 0.05,
) -> dict:
    decision = selection_decision(head_to_head, min_improvement=min_improvement)
    problems = []
    if not decision["promote"]:
        problems.append(decision["reason"])
    if set(candidate) != set(incumbent):
        problems.append("reference opponents differ")
    for name, result in candidate.items():
        previous = incumbent.get(name)
        if result["invalid_games"] or (previous and previous["invalid_games"]):
            problems.append(f"invalid reference games: {name}")
        if previous and result["panel_id"] != previous["panel_id"]:
            problems.append(f"reference panels differ: {name}")
        if previous and result["score"] is not None and previous["score"] is not None and result["score"] < previous["score"] - max_regression:
            problems.append(f"reference regression: {name}")
    if reference_score(candidate) < reference_score(incumbent):
        problems.append("composite reference score regressed")
    return {**decision, "promote": not problems, "reason": "; ".join(problems) if problems else "passed all selection gates"}


def _write_json(path: Path, value: dict) -> None:
    temporary = path.with_suffix(path.suffix + ".tmp")
    temporary.write_text(json.dumps(value, indent=2) + "\n")
    temporary.replace(path)


def save_checkpoint(path: Path, learner: "Learner") -> None:
    """Write one training checkpoint with its complete policy identity."""
    np.savez_compressed(path, weights=learner.policy.weights,
                        obs_size=learner.obs_size, hidden=learner.hidden,
                        action_encoding_version=learner.action_encoding_version,
                        ordinary_action_temperature=learner.ordinary_action_temperature,
                        mulligan_temperature=learner.mulligan_temperature)


class Learner:
    """Sparse REINFORCE over trajectory records (mirrors train_reinforce)."""

    def __init__(
        self,
        weights_path: str | None,
        seed: int,
        lr: float,
        clip: float = 8.0,
        update_steps: int = 0,
        hidden: int = 0,
        obs_size: int = 82,
        max_update_kl: float | None = None,
        temperature_preconditioning: bool = False,
    ) -> None:
        from train_reinforce import LinearSoftmaxPolicy, MLPPolicy

        self.hidden = hidden
        self.obs_size = obs_size
        self.action_encoding_version = 1
        self.ordinary_action_temperature = 1.0
        self.mulligan_temperature = 1.0
        self.temperature_preconditioning = temperature_preconditioning
        if hidden > 0:
            self.policy = MLPPolicy(
                obs_size=obs_size, num_actions=65536, hidden=hidden, seed=seed, lr=lr,
                temperature_preconditioning=temperature_preconditioning,
            )
        else:
            self.policy = LinearSoftmaxPolicy(
                obs_size=obs_size, num_actions=65536, seed=seed, lr=lr,
                temperature_preconditioning=temperature_preconditioning,
            )
        if weights_path:
            saved = np.load(weights_path)
            self.action_encoding_version = checkpoint_action_encoding_version(saved)
            self.ordinary_action_temperature = checkpoint_ordinary_action_temperature(saved, int(saved["obs_size"]))
            validate_ordinary_action_temperature(self.ordinary_action_temperature, obs_size)
            self.policy.ordinary_action_temperature = self.ordinary_action_temperature
            # A calibrated checkpoint's mulligan temperature is part of its
            # policy identity. Resume must carry it into every saved
            # checkpoint, every generated game descriptor, and the policy the
            # learner trains: the bridge samples opening choices with it, so
            # the learner's probabilities and gradients must use it too.
            self.mulligan_temperature = checkpoint_mulligan_temperature(saved)
            self.policy.mulligan_temperature = self.mulligan_temperature
            source_hidden = int(saved["hidden"]) if "hidden" in saved else 0
            weights = saved["weights"].astype(np.float32)
            if hidden > 0 and source_hidden == 0:
                # Warm start: an MLP seeded to play exactly like the linear
                # checkpoint over the shared observation prefix (append-only
                # encoders), with extra relu capacity to learn on top.
                self.policy.warm_start_linear(weights)
            else:
                if hidden > 0 and source_hidden != hidden:
                    raise ValueError(
                        f"checkpoint hidden={source_hidden} does not match --hidden {hidden}"
                    )
                if hidden > 0:
                    # MLP payload: copy into the existing buffer so the w1/w2
                    # views (created in the policy constructor) stay valid —
                    # rebinding .weights would silently skip the load.
                    expected = hidden * obs_size + 65536 * hidden
                    if weights.size != expected:
                        raise ValueError(
                            f"checkpoint holds {weights.size} floats; the "
                            f"(obs {obs_size}, hidden {hidden}, slots 65536) "
                            f"layout expects {expected}"
                        )
                    self.policy.weights[:] = weights.astype(np.float32)
                elif weights.ndim == 2:
                    # Linear checkpoint from an older observation width: pad
                    # unknown columns with zeros (ignored features), or
                    # truncate if the current encoder is narrower.
                    resized = np.zeros((weights.shape[0], obs_size), dtype=np.float32)
                    width = min(weights.shape[1], obs_size)
                    resized[:, :width] = weights[:, :width]
                    self.policy.weights = resized.astype(np.float32)
                else:
                    self.policy.weights = weights.astype(np.float32)
        self.baseline = 0.0
        self.clip = clip
        # 0 = one update per iteration; N>0 updates after at least N
        # learner actions, keeping complete game/seat trajectories together.
        self.update_steps = update_steps
        self.last_max_delta = 0.0
        self.refused_updates = 0
        if max_update_kl is not None and (not np.isfinite(max_update_kl) or max_update_kl <= 0):
            raise ValueError("max_update_kl must be finite and positive")
        self.max_update_kl = max_update_kl

    def learn_iteration(self, records: list[dict], *, audit: list[dict] | None = None) -> dict:
        """Train only the candidate's actions, with each game's own return.

        The baseline is fixed within an update batch. Opponent moves never
        become candidate samples, including moves from a frozen league model.
        """
        learner_seats_by_kind = {
            "self": (0, 1),
            "vs_random": (0,),
            "as_random": (1,),
            "vs_greedy": (0,),
            "as_greedy": (1,),
            "vs_oracle": (0,),
            "as_oracle": (1,),
            "vs_league": (0,),
            "as_league": (1,),
        }
        stats = {
            f"seat{seat}": {
                "games": 0,
                "steps": 0,
                "z_mean": 0.0,
                "advantage_min": None,
                "advantage_max": None,
            }
            for seat in (0, 1)
        }
        stats.update({"games": len(records), "steps": 0, "updates": 0, "ignored_opponent_steps": 0})
        pending: list[dict] = []
        pending_steps = 0
        refused_before = self.refused_updates
        self.last_max_delta = 0.0
        for record in records:
            kind = record["kind"]
            if kind not in learner_seats_by_kind:
                raise ValueError(f"unknown campaign opponent mix: {kind}")
            learner_seats = learner_seats_by_kind[kind]
            stats["ignored_opponent_steps"] += sum(
                step["p"] not in learner_seats for step in record["trajectory"]
            )
            for seat in learner_seats:
                raw_return = float(record["returns"][seat])
                reward = raw_return
                if reward == 0:
                    reward = DRAW_PENALTY
                transitions = []
                for step in record["trajectory"]:
                    if step["p"] != seat:
                        continue
                    if validate_action_encoding_version(step.get("actionEncodingVersion", 1)) != self.action_encoding_version:
                        raise ValueError("learner trajectory action encoding differs from its checkpoint")
                    raw = base64.b64decode(step["o"])
                    observation = np.frombuffer(raw, dtype=np.uint8).astype(np.float32) / 255.0
                    legal = np.asarray(step["l"], dtype=np.int64)
                    transitions.append((observation, legal, int(step["a"])))
                seat_stats = stats[f"seat{seat}"]
                seat_stats["games"] += 1
                seat_stats["steps"] += len(transitions)
                seat_stats["z_mean"] += reward
                if not transitions:
                    continue
                episode = {"seat": seat, "reward": reward, "transitions": transitions}
                if audit is not None:
                    episode["audit"] = {"seed": record["seed"], "kind": kind, "raw_return": raw_return}
                pending.append(episode)
                pending_steps += len(transitions)
            if self.update_steps > 0 and pending_steps >= self.update_steps:
                self._flush(pending, stats, audit)
                pending_steps = 0
        self._flush(pending, stats, audit)
        for seat in (0, 1):
            seat_stats = stats[f"seat{seat}"]
            if seat_stats["games"]:
                seat_stats["z_mean"] /= seat_stats["games"]
        stats["refused"] = self.refused_updates - refused_before
        stats["max_delta"] = self.last_max_delta
        return stats

    def _flush(self, pending: list[dict], stats: dict, audit: list[dict] | None) -> None:
        if not pending:
            return
        baseline = self.baseline
        transitions = []
        advantages = []
        rewards = []
        for episode in pending:
            advantage = episode["reward"] - baseline
            episode_transitions = episode["transitions"]
            transitions.extend(episode_transitions)
            advantages.extend([advantage] * len(episode_transitions))
            rewards.append(episode["reward"])
            seat_stats = stats[f"seat{episode['seat']}"]
            previous_min = seat_stats["advantage_min"]
            previous_max = seat_stats["advantage_max"]
            seat_stats["advantage_min"] = min(previous_min, advantage) if previous_min is not None else advantage
            seat_stats["advantage_max"] = max(previous_max, advantage) if previous_max is not None else advantage
            if audit is not None:
                audit.append({
                    **episode["audit"],
                    "seat": episode["seat"],
                    "return": episode["reward"],
                    "baseline": baseline,
                    "advantage": advantage,
                    "steps": len(episode_transitions),
                    "actions": [transition[2] for transition in episode_transitions],
                    "action_encoding_version": self.action_encoding_version,
                    "ordinary_action_temperature": self.ordinary_action_temperature,
                    "mulligan_temperature": self.mulligan_temperature,
                    "temperature_preconditioning": self.temperature_preconditioning,
                })
        if self.max_update_kl is not None:
            from policy_update import bounded_reinforce_update

            update = bounded_reinforce_update(
                self.policy, transitions, np.asarray(advantages, dtype=np.float32),
                clip=self.clip, max_update_kl=self.max_update_kl,
            )
            stats.setdefault("policy_updates", []).append(update)
            if update["rejected"]:
                self.refused_updates += 1
            else:
                self.last_max_delta = max(self.last_max_delta, update["max_delta"])
        else:
            weights_before = self.policy.weights.copy()
            max_delta = self.policy.reinforce_update(
                transitions, np.asarray(advantages, dtype=np.float32), clip=self.clip
            )
            if not np.isfinite(self.policy.weights).all():
                # Preserve MLP layer views when restoring a rejected update.
                self.policy.weights[...] = weights_before
                self.refused_updates += 1
            else:
                self.last_max_delta = max(self.last_max_delta, max_delta)
        self.baseline = 0.9 * baseline + 0.1 * float(np.mean(rewards))
        stats["steps"] += len(transitions)
        stats["updates"] += 1
        pending.clear()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--iterations", type=int, default=10)
    parser.add_argument("--games-per-iteration", type=int, default=5000)
    parser.add_argument("--workers", type=int, default=max(1, multiprocessing.cpu_count() - 2))
    parser.add_argument("--batch", type=int, default=100)
    parser.add_argument("--max-steps", type=int, default=500)
    parser.add_argument("--lr", type=float, default=0.05)
    parser.add_argument("--update-clip", type=float, default=8.0)
    parser.add_argument("--update-steps", type=int, default=0)
    parser.add_argument("--max-update-kl", type=float, default=0.01,
                        help="bound mean policy KL on sampled choice states (0 disables)")
    parser.add_argument("--temperature-preconditioning", action=argparse.BooleanOptionalAction,
                        default=True, help="condition output rows by their minimum observed temperature squared; inference is unchanged")
    parser.add_argument("--hidden", type=int, default=0)
    parser.add_argument("--obs-size", type=int, default=0)
    parser.add_argument("--seed", type=int, default=20261110)
    parser.add_argument("--init-weights", type=str)
    parser.add_argument("--champion-weights", type=str,
                        help="freeze this promotion incumbent separately from the training initializer")
    parser.add_argument("--run-dir", type=str)
    parser.add_argument("--deck-pool", choices=tuple(DECK_POOLS), default="tournament",
                        help="decks for training games and every panel")
    parser.add_argument("--eval-games", type=int, default=180,
                        help="total games per opponent, a multiple of the pool's legs (18 for tournament)")
    parser.add_argument("--champion-eval-games", type=int,
                        help="games for the fixed champion comparison; defaults to --eval-games")
    parser.add_argument("--eval-workers", type=int, default=1,
                        help="bridge processes playing each evaluation panel at once; results are unchanged")
    parser.add_argument("--eval-every", type=int, default=1,
                        help="evaluate every N fresh rollout/update iterations, and always the last")
    parser.add_argument("--selection-seed", type=str)
    parser.add_argument("--holdout-seed", type=str)
    parser.add_argument("--holdout-games", type=int, default=1800,
                        help="reserve this final panel in the manifest; never evaluate it during training")
    parser.add_argument("--min-improvement", type=float, default=0.0)
    parser.add_argument("--max-reference-regression", type=float, default=0.05)
    parser.add_argument("--self-fraction", type=float, default=0.6)
    parser.add_argument("--greedy-fraction", type=float, default=0.2)
    parser.add_argument("--oracle-fraction", type=float, default=0.15)
    parser.add_argument("--eval-oracle", action="store_true")
    parser.add_argument("--league-fraction", type=float, default=0.0)
    parser.add_argument("--league-weights", type=str, default="runs/champions/enriched-mlp-v2.npz")
    parser.add_argument("--audit-learning", action="store_true")
    parser.add_argument("--no-retention", action="store_true",
                        help="skip post-training maintenance of older runs")
    args = parser.parse_args()
    if args.iterations < 1 or args.workers < 1 or args.games_per_iteration < args.workers:
        parser.error("positive iterations/workers and at least one game per worker are required")
    if args.eval_every < 1 or args.eval_workers < 1 or not math.isfinite(args.max_update_kl) or args.max_update_kl < 0:
        parser.error("eval-every and eval-workers must be positive and max-update-kl finite and nonnegative")
    if args.max_update_kl and args.update_steps:
        parser.error("bounded updates require fresh rollouts; use smaller games-per-iteration instead of update-steps")
    fractions = (args.self_fraction, args.greedy_fraction, args.oracle_fraction, args.league_fraction)
    if any(value < 0 for value in fractions) or sum(fractions) + args.league_fraction > 1:
        parser.error("opponent fractions must be nonnegative and sum to at most 1 (league uses both seats)")
    if args.min_improvement < 0 or not 0 <= args.max_reference_regression <= 1:
        parser.error("invalid promotion thresholds")

    selection_seed = args.selection_seed or str(args.seed)
    reference_names = ["random", "greedy", *(["oracle-fast"] if args.eval_oracle else [])]

    def panel(seed: str, games: int, purpose: str) -> dict:
        try:
            return make_panel(seed, games, purpose=purpose, max_steps=args.max_steps, deck_pool=args.deck_pool)
        except ValueError as error:
            parser.error(str(error))

    panels = {
        name: panel(f"{selection_seed}:{name}", args.eval_games, "selection")
        for name in reference_names
    }
    champion_games = args.eval_games if args.champion_eval_games is None else args.champion_eval_games
    panels["incumbent"] = panel(f"{selection_seed}:incumbent", champion_games, "selection")
    holdout = panel(args.holdout_seed or str(args.seed), args.holdout_games, "holdout")
    evaluation_count = math.ceil(args.iterations / args.eval_every)
    confidence = 1.0 - 0.05 / evaluation_count
    run_dir = Path(args.run_dir or f"runs/campaign-{int(time.time())}").resolve()
    if (run_dir / "manifest.json").exists() or (run_dir / "checkpoints").exists():
        parser.error("run directory already contains a campaign; use a new directory and --init-weights to warm start")
    run_dir.mkdir(parents=True, exist_ok=True)
    ckpt_dir = run_dir / "checkpoints"
    ckpt_dir.mkdir()
    evaluation_dir = run_dir / "evaluations"
    evaluation_dir.mkdir()

    obs_size = args.obs_size
    bridge_info = None
    if obs_size <= 0:
        from bridge_client import BridgeClient
        with BridgeClient() as probe:
            probe.ping()
            bridge_info = probe.info()
            obs_size = int(bridge_info["observationShape"][0])
        print(f"auto-detected observation size: {obs_size}", flush=True)
    learner = Learner(args.init_weights, seed=args.seed, lr=args.lr, clip=args.update_clip,
                      update_steps=args.update_steps, hidden=args.hidden, obs_size=obs_size,
                      max_update_kl=args.max_update_kl or None,
                      temperature_preconditioning=args.temperature_preconditioning)
    weights_path = ckpt_dir / "iter-000000.npz"
    save_checkpoint(weights_path, learner)
    initial_metadata = checkpoint_metadata(weights_path)
    incumbent_path = weights_path
    if args.champion_weights:
        incumbent_path = ckpt_dir / "champion.npz"
        champion_metadata = checkpoint_metadata(args.champion_weights)
        if champion_metadata["obs_size"] != obs_size or champion_metadata["num_actions"] != initial_metadata["num_actions"]:
            raise ValueError("champion and training initializer use different observation/action spaces")
        checkpoint_retention.copy_checkpoint(args.champion_weights, incumbent_path)
    incumbent_metadata = checkpoint_metadata(incumbent_path)
    source = source_metadata()
    manifest = {
        "schema_version": 1, "config": vars(args), "source": source, "bridge": bridge_info,
        "initial_checkpoint": initial_metadata,
        "reference_champion": incumbent_metadata,
        "candidate_selection": "frozen_champion_score_then_reference_then_earliest",
        "warm_start": checkpoint_metadata(args.init_weights) if args.init_weights else None,
        "selection_panels": panels, "reserved_holdout_panel": holdout,
        "selection_confidence": confidence, "family_alpha": 0.05,
        "training_seed_prefix": f"train:{args.seed}",
    }
    _write_json(run_dir / "manifest.json", manifest)
    _write_json(run_dir / "holdout-panel.json", holdout)

    def reference_tasks(path: Path) -> list[dict]:
        return [{"candidate_path": str(path), "opponent": name,
                 "panel": panels[name], "confidence": confidence} for name in reference_names]

    started = time.time()
    challenger = None
    with multiprocessing.Pool(
        processes=args.workers, initializer=_worker_init,
        maxtasksperchild=8,
        initargs=(args.max_steps, args.batch, args.hidden,
                  args.league_weights if args.league_fraction > 0 else "",
                  args.deck_pool, args.eval_workers),
    ) as pool:
        initial_results = pool.map(_evaluate_chunk, reference_tasks(incumbent_path))
        incumbent_references = {result["opponent"]: result for result in initial_results}
        best = {"iteration": 0, "path": str(incumbent_path), "artifact": incumbent_metadata,
                "composite": reference_score(incumbent_references),
                "references": incumbent_references, "decision": {"promote": False, "reason": "initial incumbent"}}
        checkpoint_retention.copy_checkpoint(incumbent_path, ckpt_dir / "best.npz")
        _write_json(run_dir / "best.json", best)
        _write_json(evaluation_dir / "initial.json", best)
        print(f"initial incumbent reference score: {best['composite']:.3f}", flush=True)
        if incumbent_metadata["policy_sha256"] != initial_metadata["policy_sha256"]:
            student_results = pool.map(_evaluate_chunk, [
                *reference_tasks(weights_path),
                {"candidate_path": str(weights_path), "opponent": "incumbent",
                 "opponent_weights_path": str(incumbent_path), "panel": panels["incumbent"],
                 "confidence": confidence},
            ])
            _write_json(evaluation_dir / "student-initial.json", {
                "artifact": initial_metadata, "incumbent_artifact": incumbent_metadata,
                "references": {result["opponent"]: result for result in student_results[:-1]},
                "head_to_head": student_results[-1], "purpose": "initializer control; no promotion",
            })
            print(f"initial student vs champion: {student_results[-1]['score']}", flush=True)
        for iteration in range(1, args.iterations + 1):
            iter_started = time.time()
            tasks = []
            for chunk in range(args.workers):
                count = args.games_per_iteration // args.workers + (chunk < args.games_per_iteration % args.workers)
                self_games = int(count * args.self_fraction)
                greedy_games = int(count * args.greedy_fraction)
                oracle_games = int(count * args.oracle_fraction) // 2
                league_games = int(count * args.league_fraction)
                rest = count - self_games - greedy_games - 2 * oracle_games - 2 * league_games
                tasks.append({
                    "weights_path": str(weights_path), "games_self": self_games,
                    "games_vs_random": rest - rest // 2, "games_as_random": rest // 2,
                    "games_vs_greedy": greedy_games - greedy_games // 2,
                    "games_as_greedy": greedy_games // 2, "games_vs_oracle": oracle_games,
                    "games_as_oracle": oracle_games, "games_vs_league": league_games,
                    "seed_base": f"train:{args.seed}:{iteration}:{chunk}",
                })
            results = pool.map(_generate_chunk, tasks)
            records = [record for result in results for record in result["records"]]
            generated = sum(result["games"] for result in results)
            generate_seconds = time.time() - iter_started
            learn_started = time.time()
            learning_audit = [] if args.audit_learning else None
            stats = learner.learn_iteration(records, audit=learning_audit)
            if learning_audit is not None:
                with (run_dir / f"learning-audit-{iteration:06d}.jsonl").open("w") as stream:
                    for entry in learning_audit:
                        stream.write(json.dumps(entry) + "\n")
            learn_seconds = time.time() - learn_started
            iter_weights = ckpt_dir / f"iter-{iteration:06d}.npz"
            save_checkpoint(iter_weights, learner)
            # Training follows the latest candidate even when selection rejects it.
            weights_path = iter_weights
            artifact = checkpoint_metadata(iter_weights)
            if iteration % args.eval_every and iteration != args.iterations:
                if source_metadata()["source_sha256"] != source["source_sha256"]:
                    raise RuntimeError("training source changed; restart in a new run directory")
                summary = {
                    "iteration": iteration, "games": generated,
                    "generation_policies": [result["generation_policy"] for result in results],
                    "generate_s": round(generate_seconds, 1), "learn_s": round(learn_seconds, 1),
                    "eval_s": 0, "seats": stats, "refused_updates": learner.refused_updates,
                    "selection": {"promote": False, "reason": "evaluation_not_scheduled"},
                    "evaluation_path": None, "best_iteration": best["iteration"],
                    "total_minutes": round((time.time() - started) / 60, 1),
                }
                with (run_dir / "campaign_log.jsonl").open("a") as log_file:
                    log_file.write(json.dumps(summary) + "\n")
                print(f"iter {iteration:3d}: {generated} fresh games; update complete "
                      f"| {summary['total_minutes']}min", flush=True)
                continue
            eval_started = time.time()
            evaluations = pool.map(_evaluate_chunk, [
                *reference_tasks(iter_weights),
                {"candidate_path": str(iter_weights), "opponent": "incumbent",
                 "opponent_weights_path": best["path"], "panel": panels["incumbent"],
                 "confidence": confidence},
            ])
            references = {result["opponent"]: result for result in evaluations[:-1]}
            head_to_head = evaluations[-1]
            champion_head_to_head = head_to_head
            if best["iteration"] != 0:
                champion_head_to_head, = pool.map(_evaluate_chunk, [{
                    "candidate_path": str(iter_weights), "opponent": "incumbent",
                    "opponent_weights_path": str(incumbent_path), "panel": panels["incumbent"],
                    "confidence": confidence,
                }])
            decision = promotion_decision(
                references, incumbent_references, head_to_head,
                min_improvement=args.min_improvement, max_regression=args.max_reference_regression,
            )
            composite = reference_score(references)
            candidate = {"iteration": iteration, "path": str(iter_weights), "artifact": artifact,
                         "composite": composite, "references": references,
                         "head_to_head": head_to_head, "incumbent_artifact": best["artifact"],
                         "champion_head_to_head": champion_head_to_head,
                         "champion_artifact": incumbent_metadata,
                         "decision": decision}
            inputs_unchanged = (
                source_metadata()["source_sha256"] == source["source_sha256"]
                and checkpoint_metadata(iter_weights)["file_sha256"] == artifact["file_sha256"]
                and checkpoint_metadata(best["path"])["file_sha256"] == best["artifact"]["file_sha256"]
                and checkpoint_metadata(incumbent_path)["file_sha256"] == incumbent_metadata["file_sha256"]
            )
            if not inputs_unchanged:
                decision.update(promote=False, reason="evaluation inputs changed")
            _write_json(evaluation_dir / f"iter-{iteration:06d}.json", candidate)
            if not inputs_unchanged:
                raise RuntimeError("evaluation inputs changed; incumbent preserved, restart in a new run directory")
            # Keep the strongest newly trained candidate separately from the gated incumbent.
            # This permits one final holdout test even if no candidate passed promotion.
            rank = challenger_rank(candidate)
            if rank is not None and (challenger is None or rank > challenger_rank(challenger)):
                challenger = candidate
                checkpoint_retention.copy_checkpoint(iter_weights, ckpt_dir / "candidate.npz")
                _write_json(run_dir / "candidate.json", candidate)
            if decision["promote"]:
                best = candidate
                incumbent_references = references
                checkpoint_retention.copy_checkpoint(iter_weights, ckpt_dir / "best.npz")
                _write_json(run_dir / "best.json", best)
            eval_seconds = time.time() - eval_started
            summary = {
                "iteration": iteration, "games": generated,
                "generation_policies": [result["generation_policy"] for result in results],
                "generate_s": round(generate_seconds, 1), "learn_s": round(learn_seconds, 1),
                "eval_s": round(eval_seconds, 1),
                "games_per_s": round(generated / max(generate_seconds, 1e-9)),
                "vs_random": references["random"]["score"], "vs_greedy": references["greedy"]["score"],
                "vs_oracle": references.get("oracle-fast", {}).get("score"),
                "vs_best": head_to_head["score"], "vs_champion": champion_head_to_head["score"],
                "composite": composite,
                "selection": decision, "evaluation_path": str(evaluation_dir / f"iter-{iteration:06d}.json"),
                "seats": stats, "refused_updates": learner.refused_updates,
                "total_minutes": round((time.time() - started) / 60, 1), "best_iteration": best["iteration"],
            }
            with (run_dir / "campaign_log.jsonl").open("a") as log_file:
                log_file.write(json.dumps(summary) + "\n")
            print(f"iter {iteration:3d}: {generated} games | reference {composite:.3f} "
                  f"| vs incumbent {head_to_head['score']} | promote={decision['promote']} "
                  f"| best=iter{best['iteration']} | {summary['total_minutes']}min", flush=True)

    end_source = source_metadata()
    # Git HEAD is provenance, not a model input: unrelated workspace commits
    # must not invalidate unchanged measured engine/training source content.
    source_unchanged = end_source["source_sha256"] == source["source_sha256"]
    completion = {"completed": True, "best": best, "candidate": challenger,
                  "source_unchanged": source_unchanged,
                  "final_git_head": end_source.get("git_head"),
                  "elapsed_seconds": time.time() - started}
    _write_json(run_dir / "completion.json", completion)
    if not source_unchanged:
        raise RuntimeError("training source changed during the run; do not use these results for release")
    print(f"Best checkpoint: {best['path']} (iteration {best['iteration']})", flush=True)
    if challenger:
        print(f"Holdout candidate: {challenger['path']} (frozen champion score {challenger['champion_head_to_head']['score']:.3f})", flush=True)
    if not args.no_retention:
        checkpoint_retention.maintain(run_dir)


if __name__ == "__main__":
    main()
