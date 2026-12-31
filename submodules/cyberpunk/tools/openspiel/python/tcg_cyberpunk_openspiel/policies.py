"""Policies and match plumbing for evaluating agents over the bridge."""

from __future__ import annotations

import random
from pathlib import Path
from typing import Any

import numpy as np
import pyspiel
from open_spiel.python import policy

from . import bridge as bridge_mod


class BridgePolicy(policy.Policy):
    """Asks the engine server for a move (policies: first/random/expert).

    ``random`` resolves uniformly on the client from state.legal_actions —
    no round trip. ``first`` and ``expert`` call the server's suggest op.
    """

    def __init__(
        self,
        game: pyspiel.Game,
        policy_name: str = "expert",
        player_ids: list[int] | None = None,
        seed: int | None = None,
    ):
        super().__init__(game, player_ids or [0, 1])
        self.policy_name = policy_name
        self._rng = random.Random(seed)
        self.stats: dict[str, int] = {"requests": 0, "fallbacks": 0}

    def action_probabilities(self, state, player_id=None):
        current = state.current_player()
        if current < 0:
            return {}
        legal = state.legal_actions(current)
        if not legal:
            return {}
        if self.policy_name == "random":
            return {action: 1.0 / len(legal) for action in legal}
        session = getattr(state, "_session", None)
        if session is None:
            raise ValueError("BridgePolicy needs a RiftboundState (server session)")
        bridge: bridge_mod.Bridge = state._bridge
        self.stats["requests"] += 1
        response = bridge.suggest(session, self.policy_name)
        if response.get("fallback"):
            self.stats["fallbacks"] += 1
        return {int(response["slot"]): 1.0}


class UniformPolicy(policy.Policy):
    """Uniformly random legal moves, resolved entirely client-side."""

    def __init__(self, game: pyspiel.Game, player_ids: list[int] | None = None):
        super().__init__(game, player_ids or [0, 1])

    def action_probabilities(self, state, player_id=None):
        current = state.current_player()
        if current < 0:
            return {}
        legal = state.legal_actions(current)
        return {action: 1.0 / len(legal) for action in legal} if legal else {}


def play_match(
    game: pyspiel.Game,
    policies: list[policy.Policy],
    rng: random.Random | None = None,
) -> dict[str, Any]:
    """Play one full game; deterministic policies take the argmax, otherwise sample."""
    state = game.new_initial_state()
    steps = 0
    max_steps = game.get_parameters().get("max_actions")
    limit = int(max_steps) + 2 if max_steps else 4000
    while not state.is_terminal() and steps <= limit:
        current = state.current_player()
        probabilities = policies[current].action_probabilities(state, current)
        actions = list(probabilities)
        if not actions:
            break
        if len(actions) == 1:
            action = actions[0]
        elif rng is not None:
            weights = [probabilities[action] for action in actions]
            action = rng.choices(actions, weights=weights, k=1)[0]
        else:
            action = max(actions, key=lambda a: probabilities[a])
        state.apply_action(int(action))
        steps += 1
    returns = state.returns()
    winner = None
    if returns[0] > returns[1]:
        winner = 0
    elif returns[1] > returns[0]:
        winner = 1
    return {
        "returns": returns,
        "winner": winner,
        "steps": steps,
        "terminal": state.is_terminal(),
    }



class NfspJointPolicy(policy.Policy):
    """Joint policy over two NFSP agents in a fixed mode (average or full)."""

    def __init__(self, game: pyspiel.Game, agents: list[Any], mode: str):
        super().__init__(game, [0, 1])
        self._agents = agents
        self._mode = mode

    def action_probabilities(self, state, player_id=None):
        current = state.current_player()
        if current < 0:
            return {}
        legal = state.legal_actions(current)
        if not legal:
            return {}
        info_state = state.information_state_tensor(current)
        timestep = _timestep_for(state, current, info_state, legal)
        agent = self._agents[current]
        with agent.temp_mode_as(self._mode):
            probabilities = agent.step(timestep, is_evaluation=True).probs
        return {action: float(probabilities[action]) for action in legal}


def _timestep_for(state, current: int, info_state: np.ndarray, legal: list[int]):
    from open_spiel.python import rl_environment

    observations = {
        "info_state": [None, None],
        "legal_actions": [None, None],
        "current_player": current,
    }
    observations["info_state"][current] = info_state
    observations["legal_actions"][current] = legal
    return rl_environment.TimeStep(
        observations=observations,
        rewards=None,
        discounts=None,
        step_type=None,
    )


def save_nfsp_agents(agents: list[Any], save_dir) -> None:
    """Serialize NFSP agents' networks into one torch file per agent.

    open_spiel's pytorch NFSP.save() writes a directory *and* a file at the
    same path (open_spiel issue), so we store both networks ourselves.
    """
    import torch

    save_dir = Path(save_dir)
    save_dir.mkdir(parents=True, exist_ok=True)
    for index, agent in enumerate(agents):
        torch.save(
            {
                "iteration": agent._iteration,
                "avg_network": agent._avg_network.state_dict(),
                "q_network": agent._rl_agent._q_network.state_dict(),
            },
            save_dir / f"agent{index}.pt",
        )


def load_nfsp_agent(agent: Any, checkpoint_path) -> None:
    """Inverse of save_nfsp_agents for a freshly constructed agent."""
    import torch

    payload = torch.load(checkpoint_path, weights_only=False)
    agent._iteration = payload["iteration"]
    agent._avg_network.load_state_dict(payload["avg_network"])
    agent._rl_agent._q_network.load_state_dict(payload["q_network"])
