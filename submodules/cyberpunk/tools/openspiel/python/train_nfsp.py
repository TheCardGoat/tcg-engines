#!/usr/bin/env python3
"""Self-play NFSP training over the headless Cyberpunk engine.

Requires the ``train`` extra (torch):
    python/setup-env.sh            # creates .venv and installs everything
    .venv/bin/python train_nfsp.py --episodes 200 --save checkpoints/nfsp-1

Both seats share one NFSP setup (separate agent instances, one per player).
Every episode gets a fresh engine seed, so shuffles differ between episodes.
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import pyspiel

import tcg_cyberpunk_openspiel  # noqa: F401  (registers tcg_cyberpunk)
from tcg_cyberpunk_openspiel.policies import NfspJointPolicy, UniformPolicy, play_match, save_nfsp_agents

from open_spiel.python import rl_environment
from open_spiel.python.pytorch import nfsp

DEFAULT_DECKS = "openspiel-4y2r-smasher-tempo"



def mean_loss(agent) -> float:
    """Torch NFSP accumulates per-step losses; average whatever it holds."""
    loss = agent.loss
    if loss is None:
        return 0.0
    if isinstance(loss, (tuple, list)):
        values = [float(value) for value in loss if value is not None]
        return round(sum(values) / len(values), 4) if values else 0.0
    return round(float(loss), 4)




def build_game(args: argparse.Namespace) -> pyspiel.Game:
    params: dict = {"decks": args.decks, "seed": str(args.seed_base)}
    if args.action_space_size:
        params["action_space_size"] = args.action_space_size
    if args.max_steps:
        params["max_steps"] = args.max_steps
    return pyspiel.load_game("tcg_cyberpunk", params)


def build_agents(env: rl_environment.Environment, args: argparse.Namespace):
    info_state_size = env.observation_spec()["info_state"][0]
    num_actions = env.action_spec()["num_actions"]
    hidden = [int(size) for size in args.hidden_layers.split(",")]
    kwargs = {
        "replay_buffer_capacity": args.replay_buffer_capacity,
        "reservoir_buffer_capacity": args.reservoir_buffer_capacity,
        "min_buffer_size_to_learn": args.min_buffer_size_to_learn,
        "anticipatory_param": args.anticipatory,
        "batch_size": args.batch_size,
        "learn_every": args.learn_every,
        "rl_learning_rate": args.rl_learning_rate,
        "sl_learning_rate": args.sl_learning_rate,
        "optimizer_str": args.optimizer,
        "loss_str": args.loss,
        "update_target_network_every": args.update_target_network_every,
        "discount_factor": 1.0,
        "epsilon_decay_duration": args.epsilon_decay_duration or args.episodes * 40,
        "epsilon_start": 0.06,
        "epsilon_end": 0.001,
    }
    return [nfsp.NFSP(player_id, info_state_size, num_actions, hidden, **kwargs) for player_id in (0, 1)]


def evaluate_vs_uniform(game: pyspiel.Game, joint: NfspJointPolicy, episodes: int, seed_base: int) -> dict:
    rng_seed = seed_base
    wins = 0
    draws = 0
    steps_total = 0
    for episode in range(episodes):
        eval_game = pyspiel.load_game(
            "tcg_cyberpunk",
            {"decks": game.get_parameters()["decks"], "seed": f"{seed_base}:{episode}n"},
        )
        rng_seed += 1
        import random

        result = play_match(
            eval_game,
            [joint, UniformPolicy(eval_game)],
            rng=random.Random(rng_seed),
        )
        if result["winner"] == 0:
            wins += 1
        elif result["winner"] is None:
            draws += 1
        steps_total += result["steps"]
    return {
        "episodes": episodes,
        "winRate": wins / episodes,
        "drawRate": draws / episodes,
        "avgSteps": steps_total / episodes,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--episodes", type=int, default=100)
    parser.add_argument("--save", type=str, default="checkpoints/nfsp")
    parser.add_argument("--decks", type=str, default=DEFAULT_DECKS,
                        help="comma-separated tournament deck names (mirror if one)")
    parser.add_argument("--seed-base", type=int, default=1000)
    parser.add_argument("--eval-every", type=int, default=25)
    parser.add_argument("--eval-episodes", type=int, default=5)
    parser.add_argument("--save-every", type=int, default=50)
    parser.add_argument("--hidden-layers", type=str, default="128")
    parser.add_argument("--action-space-size", type=int, default=0)
    parser.add_argument("--max-steps", type=int, default=0)
    parser.add_argument("--replay-buffer-capacity", type=int, default=100_000)
    parser.add_argument("--reservoir-buffer-capacity", type=int, default=200_000)
    parser.add_argument("--min-buffer-size-to-learn", type=int, default=500)
    parser.add_argument("--anticipatory", type=float, default=0.1)
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--learn-every", type=int, default=16)
    parser.add_argument("--rl-learning-rate", type=float, default=1e-2)
    parser.add_argument("--sl-learning-rate", type=float, default=5e-3)
    parser.add_argument("--optimizer", type=str, default="sgd")
    parser.add_argument("--loss", type=str, default="mse")
    parser.add_argument("--update-target-network-every", type=int, default=1000)
    parser.add_argument("--epsilon-decay-duration", type=int, default=0)
    args = parser.parse_args()

    game = build_game(args)
    env = rl_environment.Environment(game)
    agents = build_agents(env, args)
    save_dir = Path(args.save)
    save_dir.mkdir(parents=True, exist_ok=True)

    started = time.time()
    running_steps = 0
    for episode in range(1, args.episodes + 1):
        time_step = env.reset()
        while not time_step.last():
            player_id = time_step.observations["current_player"]
            agent_output = agents[player_id].step(time_step)
            time_step = env.step([agent_output.action])
            running_steps += 1
        for agent in agents:
            agent.step(time_step)

        if episode % args.eval_every == 0 or episode == args.episodes:
            joint = NfspJointPolicy(env.game, agents, nfsp.MODE.AVERAGE_POLICY)
            metrics = evaluate_vs_uniform(env.game, joint, args.eval_episodes, args.seed_base)
            elapsed = time.time() - started
            print(
                json.dumps(
                    {
                        "episode": episode,
                        "engineSteps": running_steps,
                        "elapsedSeconds": round(elapsed, 1),
                        "avgLoss": [mean_loss(agent) for agent in agents],
                        **metrics,
                    }
                ),
                flush=True,
            )
        if episode % args.save_every == 0 or episode == args.episodes:
            save_nfsp_agents(agents, save_dir)

    save_nfsp_agents(agents, save_dir)
    (save_dir / "training-config.json").write_text(
        json.dumps({**vars(args), "game": "tcg_cyberpunk"}, indent=2, default=str)
    )
    print(f"saved checkpoints to {save_dir}", flush=True)


if __name__ == "__main__":
    main()
