"""First OpenSpiel training run for Cyberpunk: linear-softmax REINFORCE
self-play over the three tournament lists.

The policy is a linear function of the bridge's seat-relative observation
tensor (softmax restricted to legal action slots), trained in pure numpy.
Performance notes (this trainer generates and learns from ~80 decisions per
game):
- scores are computed only for legal slots (`weights[idx] @ x`), never as a
  full action-space matvec;
- the REINFORCE update touches only legal rows (sparse row deltas summed per
  episode), never a dense 65536x82 gradient;
- one rl_environment per deck pairing is reused across episodes.

Usage (from python/, with the venv):
    ./.venv/bin/python train_reinforce.py --episodes 300 --matchup-cycle
    ./.venv/bin/python train_reinforce.py --episodes 300 --decks A|B --eval-every 50

Artifacts land in checkpoints/ (weights) and checkpoints/train_log.json.
"""

from __future__ import annotations

import argparse
import json
import time
from pathlib import Path

import numpy as np
from open_spiel.python import rl_environment

import cyberpunk_bots_game  # noqa: F401 - registers cyberpunk_bots
from cyberpunk_bots_game import close_client, create_game
from policy_optimizer import output_row_preconditioner
from policy_temperature import (
    action_temperature, validate_mulligan_temperature, validate_ordinary_action_temperature,
)

DECK_A = "openspiel-4y2r-smasher-tempo"
DECK_B = "openspiel-4b2g-towerfall-control"
DECK_C = "openspiel-4r2g-smasher-steel-dragon"

PAIRINGS = [(DECK_A, DECK_B), (DECK_B, DECK_C), (DECK_C, DECK_A)]

CHECKPOINT_DIR = Path(__file__).resolve().parent / "checkpoints"


def _decision_temperature(policy, observation: np.ndarray, legal_indices) -> float:
    """The temperature the bridge samples this decision at, so that the
    learner's probabilities and gradients describe the distribution its
    actions came from."""
    return action_temperature(
        observation, policy.ordinary_action_temperature,
        legal=np.asarray(legal_indices, dtype=np.int64), mulligan_temperature=policy.mulligan_temperature,
    )


def _transition_advantages(advantage: float | np.ndarray, count: int) -> np.ndarray:
    """Accept one episode advantage or one advantage per batched transition."""
    values = np.asarray(advantage, dtype=np.float32)
    if values.ndim == 0:
        values = np.full(count, values.item(), dtype=np.float32)
    if values.shape != (count,):
        raise ValueError(f"expected {count} transition advantages, got shape {values.shape}")
    if not np.isfinite(values).all():
        raise ValueError("transition advantages must be finite")
    return values


class LinearSoftmaxPolicy:
    """Masked linear softmax; all math is over the legal slot subset."""

    def __init__(self, obs_size: int, num_actions: int, seed: int, lr: float = 0.05,
                 ordinary_action_temperature: float = 1.0,
                 temperature_preconditioning: bool = False,
                 mulligan_temperature: float = 1.0) -> None:
        if not isinstance(temperature_preconditioning, bool):
            raise ValueError("temperature_preconditioning must be a boolean")
        self.temperature_preconditioning = temperature_preconditioning
        self.last_preconditioning: dict = {}
        rng = np.random.default_rng(seed)
        self.weights = rng.normal(scale=0.01, size=(num_actions, obs_size)).astype(np.float32)
        self.obs_size = obs_size
        self.ordinary_action_temperature = validate_ordinary_action_temperature(ordinary_action_temperature, obs_size)
        self.mulligan_temperature = validate_mulligan_temperature(mulligan_temperature)
        self.lr = lr
        self.rng = rng

    def scores(self, observation: np.ndarray, legal_indices: np.ndarray) -> np.ndarray:
        x = observation.astype(np.float32)
        return self.weights[legal_indices] @ x

    def probs(self, observation: np.ndarray, legal_indices: np.ndarray) -> np.ndarray:
        scores = self.scores(observation, legal_indices)
        scores = scores - scores.max()
        temperature = _decision_temperature(self, observation, legal_indices)
        exp = np.exp(scores.astype(np.float64) / temperature)
        total = exp.sum()
        if not np.isfinite(total) or total <= 0:
            return np.full(len(legal_indices), 1.0 / max(len(legal_indices), 1))
        return exp / total

    def log_probs(self, observation: np.ndarray, legal_indices: np.ndarray) -> np.ndarray:
        """Keep finite log probabilities when softmax tails underflow."""
        scores = self.scores(observation, legal_indices).astype(np.float64)
        temperature = _decision_temperature(self, observation, legal_indices)
        shifted = (scores - scores.max()) / temperature
        return shifted - np.log(np.exp(shifted).sum())

    def act(
        self,
        observation: np.ndarray,
        legal_indices: np.ndarray,
        greedy: bool = False,
    ) -> int:
        if len(legal_indices) == 0:
            raise ValueError("No legal actions")
        if greedy:
            return int(legal_indices[int(np.argmax(self.scores(observation, legal_indices)))])
        probs = self.probs(observation, legal_indices)
        choice = self.rng.choice(len(legal_indices), p=probs)
        return int(legal_indices[int(choice)])

    def reinforce_update(
        self,
        transitions: list[tuple[np.ndarray, np.ndarray, int]],
        advantage: float | np.ndarray,
        clip: float | None = None,
    ) -> float:
        """One REINFORCE step for episode transitions or a batch of episodes.

        transitions: (seat-relative observation, legal slot indices, action)
        per step. Only legal rows move: dW[j] = adv * (1[j==a] - pi(j)) * x,
        accumulated across the batch and applied once. A scalar advantage
        applies to every step; a vector preserves each step's game result.
        """
        if not transitions:
            return 0.0
        advantages = _transition_advantages(advantage, len(transitions))
        row_scales, diagnostics = output_row_preconditioner(
            transitions, self.weights.shape[0], self.ordinary_action_temperature,
            self.temperature_preconditioning,
        )
        self.last_preconditioning = diagnostics
        x32 = lambda observation: observation.astype(np.float32)  # noqa: E731
        deltas: dict[int, np.ndarray] = {}
        max_delta = 0.0
        for index, (observation, legal_indices, action) in enumerate(transitions):
            step_advantage = advantages[index] / _decision_temperature(self, observation, legal_indices)
            probs = self.probs(observation, legal_indices)
            x = x32(observation)
            # subtractive part for every legal row
            subtract = probs.astype(np.float32)[:, None] * x[None, :]
            subtract *= step_advantage
            for position, row in enumerate(legal_indices):
                row = int(row)
                delta = deltas.get(row)
                if delta is None:
                    deltas[row] = -subtract[position]
                else:
                    delta -= subtract[position]
            # additive part for the taken action
            delta = deltas.get(int(action))
            if delta is None:
                deltas[int(action)] = x32(observation) * step_advantage
            else:
                delta += x * step_advantage
            if deltas[int(action)] is not None:
                max_delta = max(max_delta, float(np.abs(deltas[int(action)]).max()))
        raw_max = max((float(np.abs(delta).max()) for delta in deltas.values()), default=0.0)
        preconditioned_max = 0.0
        clipped_parameters = 0
        for row, delta in deltas.items():
            if row_scales is not None:
                delta *= row_scales[row]
            preconditioned_max = max(preconditioned_max, float(np.abs(delta).max()))
            # Deltas sum across the whole transition batch, so their magnitude
            # grows with episode count; without a cap late-game batches move
            # weights by hundreds per update and the policy diverges.
            if clip is not None:
                clipped_parameters += int(np.count_nonzero(np.abs(delta) > clip))
                np.clip(delta, -clip, clip, out=delta)
            self.weights[row] += self.lr * delta.astype(np.float32)
        diagnostics.update({"raw_output_gradient_max": raw_max,
                            "preconditioned_output_gradient_max": preconditioned_max,
                            "clipped_output_parameters": clipped_parameters})
        if row_scales is not None:
            max_delta = max((float(np.abs(delta).max()) for delta in deltas.values()), default=0.0)
        return max_delta


def play_training_episode(env: rl_environment.Environment, policy: LinearSoftmaxPolicy):
    """Self-play one episode; returns (per-seat transitions, rewards)."""
    time_step = env.reset()
    transitions: list[list[tuple[np.ndarray, np.ndarray, int]]] = [[], []]
    while not time_step.last():
        player = time_step.observations["current_player"]
        if player not in (0, 1):
            # Server-side concession landed mid-collection; returns are final.
            break
        observation = np.asarray(time_step.observations["info_state"][player])
        legal_indices = np.asarray(time_step.observations["legal_actions"][player], dtype=np.int64)
        action = policy.act(observation, legal_indices)
        transitions[player].append((observation, legal_indices, action))
        time_step = env.step([action])
    return transitions, time_step.rewards


def evaluate(
    env: rl_environment.Environment,
    policy: LinearSoftmaxPolicy,
    opponent,
    games: int,
    seed: int,
) -> float:
    """Seat-0 policy win rate against an opponent callable over `games` games."""
    rng = np.random.default_rng(seed)
    score = 0.0
    for _episode in range(games):
        time_step = env.reset()
        while not time_step.last():
            player = time_step.observations["current_player"]
            if player not in (0, 1):
                break
            observation = np.asarray(time_step.observations["info_state"][player])
            legal_indices = np.asarray(
                time_step.observations["legal_actions"][player], dtype=np.int64
            )
            if player == 0:
                action = policy.act(observation, legal_indices, greedy=True)
            else:
                action = opponent(observation, legal_indices, rng)
            time_step = env.step([action])
        rewards = time_step.rewards
        if rewards[0] > 0:
            score += 1.0
        elif rewards[0] == 0:
            score += 0.5
    return score / games


def random_opponent(_observation, legal_indices, rng) -> int:
    return int(rng.choice(legal_indices))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--episodes", type=int, default=300)
    parser.add_argument("--seed", type=int, default=7)
    parser.add_argument("--lr", type=float, default=0.05)
    parser.add_argument("--eval-every", type=int, default=25)
    parser.add_argument("--eval-games", type=int, default=10)
    parser.add_argument(
        "--decks",
        type=str,
        default=f"{DECK_A}|{DECK_B}",
        help="training pairing 'deckA|deckB' (bridge deck ids)",
    )
    parser.add_argument(
        "--matchup-cycle",
        action="store_true",
        help="cycle training through all three list pairings each episode",
    )
    args = parser.parse_args()

    pairings = [tuple(args.decks.split("|"))]
    if args.matchup_cycle:
        pairings = list(PAIRINGS)

    # One env per pairing, built once and reused for the whole run.
    envs = {
        pairing: rl_environment.Environment(
            create_game(pairing[0], pairing[1], seed=str(args.seed))
        )
        for pairing in pairings
    }
    obs_size = int(next(iter(envs.values())).observation_spec()["info_state"][0])
    num_actions = next(iter(envs.values())).game.num_distinct_actions()
    policy = LinearSoftmaxPolicy(obs_size, num_actions, seed=args.seed, lr=args.lr)

    baseline = {"p0": 0.0, "p1": 0.0}
    baseline_rate = 0.05
    log: dict[str, object] = {
        "pairings": [list(pairing) for pairing in pairings],
        "episodes": args.episodes,
        "lr": args.lr,
        "eval": [],
    }
    started = time.time()
    for episode in range(1, args.episodes + 1):
        pairing = pairings[(episode - 1) % len(pairings)]
        env = envs[pairing]
        transitions, rewards = play_training_episode(env, policy)
        for seat, seat_transitions in enumerate(transitions):
            z = float(rewards[seat])
            key = f"p{seat}"
            baseline[key] = (1 - baseline_rate) * baseline[key] + baseline_rate * z
            advantage = z - baseline[key]
            policy.reinforce_update(seat_transitions, advantage)

        if episode % args.eval_every == 0 or episode == args.episodes:
            win_rate = evaluate(env, policy, random_opponent, args.eval_games, args.seed + episode)
            entry = {
                "episode": episode,
                "vs_random_seat0": win_rate,
                "baseline_p0": baseline["p0"],
                "baseline_p1": baseline["p1"],
                "minutes": round((time.time() - started) / 60, 2),
            }
            log["eval"].append(entry)  # type: ignore[index]
            print(
                f"episode {episode:4d}: vs random seat-0 win rate {win_rate:.2f} "
                f"(baselines {baseline['p0']:+.2f}/{baseline['p1']:+.2f}, "
                f"{entry['minutes']} min)"
            )

    CHECKPOINT_DIR.mkdir(parents=True, exist_ok=True)
    weights_path = CHECKPOINT_DIR / "reinforce_linear.npz"
    np.savez_compressed(weights_path, weights=policy.weights, obs_size=obs_size)
    log_path = CHECKPOINT_DIR / "train_log.json"
    log_path.write_text(json.dumps(log, indent=2))
    print(f"\nSaved weights to {weights_path}")
    print(f"Saved training log to {log_path}")
    close_client()


if __name__ == "__main__":
    main()


class MLPPolicy:
    """One-hidden-layer relu policy with the LinearSoftmaxPolicy interface.

    The flat `weights` array packs w1 [hidden x obs] then w2 [slots x hidden]
    so npz checkpoints and server uploads need no restructuring. With
    `warm_start_linear` (identity block + zero extra output columns) the
    initial policy is numerically identical to the source linear champion,
    and REINFORCE then trains both layers.
    """

    def __init__(self, obs_size: int, num_actions: int, hidden: int, seed: int, lr: float,
                 ordinary_action_temperature: float = 1.0,
                 temperature_preconditioning: bool = False,
                 mulligan_temperature: float = 1.0):
        if not isinstance(temperature_preconditioning, bool):
            raise ValueError("temperature_preconditioning must be a boolean")
        self.temperature_preconditioning = temperature_preconditioning
        self.last_preconditioning: dict = {}
        self.obs_size = obs_size
        self.num_actions = num_actions
        self.ordinary_action_temperature = validate_ordinary_action_temperature(ordinary_action_temperature, obs_size)
        self.mulligan_temperature = validate_mulligan_temperature(mulligan_temperature)
        self.hidden = hidden
        self.lr = lr
        self.weights = np.zeros(hidden * obs_size + num_actions * hidden, dtype=np.float32)
        self.w1 = self.weights[: hidden * obs_size].reshape(hidden, obs_size)
        self.w2 = self.weights[hidden * obs_size :].reshape(num_actions, hidden)
        rng = np.random.default_rng(seed)
        self._extra_init = (rng.standard_normal((hidden, obs_size)) * 0.01).astype(np.float32)
        self._dw2_buf: np.ndarray | None = None

    def warm_start_linear(self, linear_weights: np.ndarray) -> None:
        """Make this policy numerically identical to a linear champion.

        The champion maps `prefix` observation dims (its own obs width) to
        actions; when the current observation extends that prefix (append-only
        encoders), identity rows over the prefix reproduce the champion
        exactly while the remaining hidden units and observation columns give
        REINFORCE fresh capacity to learn on."""
        prefix = min(self.hidden, linear_weights.shape[1])
        if prefix < linear_weights.shape[1]:
            raise ValueError(
                f"hidden {self.hidden} is smaller than the checkpoint's "
                f"observation width {linear_weights.shape[1]}; cannot warm start"
            )
        self.w1[:] = self._extra_init
        self.w1[:prefix, :prefix] = np.eye(prefix, dtype=np.float32)
        self.w1[:prefix, prefix:] = 0
        self.w2[:] = 0
        self.w2[:, :prefix] = linear_weights.astype(np.float32)

    def probs(self, observation: np.ndarray, legal_indices: np.ndarray):
        x = observation.astype(np.float32)
        pre = self.w1 @ x
        h = np.maximum(pre, 0)
        z = self.w2[np.asarray(legal_indices, dtype=np.int64)] @ h
        z = z - z.max()
        temperature = _decision_temperature(self, observation, legal_indices)
        exponential = np.exp(z.astype(np.float64) / temperature)
        total = exponential.sum()
        return exponential / total

    def log_probs(self, observation: np.ndarray, legal_indices: np.ndarray) -> np.ndarray:
        """Keep finite log probabilities when softmax tails underflow."""
        x = observation.astype(np.float32)
        h = np.maximum(self.w1 @ x, 0)
        scores = (self.w2[np.asarray(legal_indices, dtype=np.int64)] @ h).astype(np.float64)
        temperature = _decision_temperature(self, observation, legal_indices)
        shifted = (scores - scores.max()) / temperature
        return shifted - np.log(np.exp(shifted).sum())

    def reinforce_update(
        self,
        transitions: list[tuple[np.ndarray, np.ndarray, int]],
        advantage: float | np.ndarray,
        clip: float | None = None,
    ) -> float:
        """Vectorized REINFORCE step for the MLP.

        Hidden activations and the dW1 reduction run as batched matmuls; the
        only per-step loop is the variable-length legal softmax and its W2
        scatter. Each step's advantage weights its gradient before the
        reduction, so different games retain their own learning signals.
        Scalar advantages remain supported for single episodes and imitation.
        """
        if not transitions:
            return 0.0
        count = len(transitions)
        advantages = _transition_advantages(advantage, count)
        row_scales, diagnostics = output_row_preconditioner(
            transitions, self.num_actions, self.ordinary_action_temperature,
            self.temperature_preconditioning,
        )
        self.last_preconditioning = diagnostics
        if self._dw2_buf is None:
            self._dw2_buf = np.zeros((self.num_actions, self.hidden), dtype=np.float32)
        dw2 = self._dw2_buf
        dw2.fill(0.0)
        stacked = np.stack([t[0] for t in transitions]).astype(np.float32)
        pre = stacked @ self.w1.T  # [count x hidden]
        h = np.maximum(pre, 0).astype(np.float32)
        d_h = np.zeros((count, self.hidden), dtype=np.float32)
        for index in range(count):
            legal = np.asarray(transitions[index][1], dtype=np.int64)
            z = self.w2[legal] @ h[index]
            z = z - z.max()
            temperature = _decision_temperature(self, stacked[index], legal)
            exponential = np.exp(z.astype(np.float64) / temperature)
            pi = (exponential / exponential.sum()).astype(np.float32)
            # d log softmax(z/T)(a) / d z = (onehot(a) - pi) / T.
            # The same derivative drives both W2 and the hidden-layer update.
            gz = -pi
            action_position = int(np.where(legal == transitions[index][2])[0][0])
            gz[action_position] += 1.0
            gz *= advantages[index] / temperature
            d_h[index] = self.w2[legal].T @ gz
            # Legal rows are unique within a step, so fancy-index add is safe.
            dw2[legal] += gz[:, None].astype(np.float32) * h[index]
        # Mean-normalize the weighted gradients: raw sums grow with the
        # chunk size and would blow past the champion's ~0.05-scale weights in
        # a single update (observed: 92% -> 33% vs random after one pass).
        dw2 /= count
        # relu gate: units with non-positive pre-activation get no gradient.
        d_h[pre <= 0] = 0
        d_h /= count
        dw1 = d_h.T @ stacked
        # Apply a positive diagonal transform to the accumulated exact output
        # gradient. Hidden gradients retain their original derivative/scale.
        diagnostics["raw_output_gradient_max"] = float(np.abs(dw2).max())
        if row_scales is not None:
            dw2 *= row_scales[:, None]
        diagnostics["preconditioned_output_gradient_max"] = float(np.abs(dw2).max())
        diagnostics["clipped_output_parameters"] = (
            int(np.count_nonzero(np.abs(dw2) > clip)) if clip is not None else 0
        )
        max_delta = 0.0
        for row, delta in ((row, dw2[row]) for row in np.nonzero(dw2.any(axis=1))[0]):
            if clip is not None:
                np.clip(delta, -clip, clip, out=delta)
            max_delta = max(max_delta, float(np.abs(delta).max()))
            self.w2[row] += self.lr * delta
        if clip is not None:
            np.clip(dw1, -clip, clip, out=dw1)
        max_delta = max(max_delta, float(np.abs(dw1).max()))
        self.w1 += self.lr * dw1
        return max_delta
