"""pyspiel game backed by the headless Cyberpunk 2077 TCG engine.

Registered as ``tcg_cyberpunk``; load with
``pyspiel.load_game("tcg_cyberpunk", {"decks": "openspiel-4y2r-smasher-tempo", ...})``.

Mirrors the Riftbound bridge game (submodules/riftbound/tools/openspiel) so
one client design drives both; Cyberpunk-specifics: string engine seeds, a
``first_player_chooser`` (the named player decides who starts), a per-session
``max_steps`` cap, and the harness's deterministic wedge concession (a stuck
engine is a loss for the active side, surfaced as ``forcedConcede``).

Model
-----
Sequential, two-player, imperfect-information, zero-sum, terminal rewards.
Shuffles and hidden prompt contents resolve inside the seeded engine
(chance mode SAMPLED_STOCHASTIC); clones fork the engine deterministically.

Actions
-------
``legal_actions(player)`` returns the engine-validated command enumeration
(moves plus pending-choice variants) hashed into ``action_space_size`` slots
by canonical encoding (stable across states).

Observations
------------
Fixed-size float vector over the per-viewer ``FilteredMatchView`` (layout in
packages/engine/src/automation/learned/observation.ts); the exact size comes
from ``info`` at game construction. String observations are compact text and
never include opponent-private identities.
"""

from __future__ import annotations

import uuid
from typing import Any

import numpy as np
import pyspiel

from . import bridge as bridge_mod

_DEFAULT_PARAMS: dict[str, Any] = {
    # Starting seed (string, engine-native); each new_initial_state() appends
    # an episode counter so one game instance yields distinct shuffles.
    "seed": "openspiel",
    # Comma-separated named lists from tools/openspiel/src/decks.ts, or an
    # authored spec / slug DeckList JSON via decks_json.
    "decks": "",
    "decks_json": "",
    # Player who chooses who starts; empty lets the engine pick a chooser.
    "first_player_chooser": "",
    # Engine commands after which an unfinished game is drawn (returns 0).
    "max_steps": 3000,
    "action_space_size": 65536,
}

_GAME_TYPE = pyspiel.GameType(
    short_name="tcg_cyberpunk",
    long_name="The Card Goat — Cyberpunk 2077 TCG duel (headless engine bridge)",
    dynamics=pyspiel.GameType.Dynamics.SEQUENTIAL,
    chance_mode=pyspiel.GameType.ChanceMode.SAMPLED_STOCHASTIC,
    information=pyspiel.GameType.Information.IMPERFECT_INFORMATION,
    utility=pyspiel.GameType.Utility.ZERO_SUM,
    reward_model=pyspiel.GameType.RewardModel.TERMINAL,
    max_num_players=2,
    min_num_players=2,
    provides_information_state_string=True,
    provides_information_state_tensor=True,
    provides_observation_string=True,
    provides_observation_tensor=True,
    # OpenSpiel 2.0 accepts plain python values here.
    parameter_specification=_DEFAULT_PARAMS,
)


def _plain_params(params: dict[str, Any] | None) -> dict[str, Any]:
    """OpenSpiel 2.0 passes plain python values; accept legacy maps too."""
    return dict(params or {})


class CyberpunkGame(pyspiel.Game):
    """Loads once per training/evaluation run; states share the engine server."""

    def __init__(self, params: dict[str, Any] | None = None):
        merged = dict(_DEFAULT_PARAMS)
        for key, value in _plain_params(params).items():
            merged[key] = value
        self._params = merged
        self._action_space_size = int(merged["action_space_size"])
        self._bridge = bridge_mod.shared_bridge()
        self._info = self._bridge.info()
        self._episode = 0
        self._params["seed"] = str(self._params["seed"])
        game_info = pyspiel.GameInfo(
            num_distinct_actions=self._action_space_size,
            max_chance_outcomes=0,
            num_players=2,
            min_utility=-1.0,
            max_utility=1.0,
            utility_sum=0.0,
            max_game_length=int(merged["max_steps"]),
        )
        super().__init__(_GAME_TYPE, game_info, dict(_plain_params(params)))

    # -- params ------------------------------------------------------------

    def _create_params(self, seed: str) -> dict[str, Any]:
        params: dict[str, Any] = {"seed": seed, "max_steps": int(self._params["max_steps"])}
        if self._params["decks"]:
            names = [name.strip() for name in str(self._params["decks"]).split(",")]
            params["decks"] = names if len(names) > 1 else [names[0], names[0]]
        elif self._params["decks_json"]:
            import json

            decks = json.loads(str(self._params["decks_json"]))
            params["decks"] = decks if isinstance(decks, list) else [decks, decks]
        if self._params["first_player_chooser"]:
            params["firstPlayerChooser"] = str(self._params["first_player_chooser"])
        return params

    # -- pyspiel.Game API ----------------------------------------------------

    def new_initial_state(self) -> CyberpunkState:
        seed = f"{self._params['seed']}:{self._episode}"
        self._episode += 1
        return CyberpunkState(self, seed)

    def make_py_observer(self, iig_obs_type=None, params=None):
        if params:
            raise ValueError(f"Observation parameters not supported: {params}")
        return CyberpunkObserver(self)

    def observation_tensor_shape(self) -> list[int]:
        return list(self._info["observationShape"])

    def observation_tensor_size(self) -> int:
        return int(np.prod(self.observation_tensor_shape()))

    def information_state_tensor_shape(self) -> list[int]:
        return self.observation_tensor_shape()

    def information_state_tensor_size(self) -> int:
        return self.observation_tensor_size()

    def get_parameters(self) -> dict[str, Any]:
        return dict(self._params)


class CyberpunkState(pyspiel.State):
    """One engine session. Clone maps to a fresh server-side forked session."""

    def __init__(self, game: CyberpunkGame, seed: str):
        super().__init__(game)
        self._game_ref = game
        self._bridge = game._bridge
        self._seed = seed
        self._session = uuid.uuid4().hex
        created = self._bridge.create(self._session, game._create_params(seed))
        self._actor: str | None = created["actor"]
        self._terminal = bool(created["terminal"])
        self._turn = int(created["turn"])
        self._returns = [0.0, 0.0]
        self._rewards = [0.0, 0.0]
        self._legal_cache: dict[str, Any] | None = None
        self._obs_cache: dict[int, np.ndarray] = {}
        self._obs_string_cache: dict[int, str] = {}

    # -- pyspiel.State API ---------------------------------------------------

    def current_player(self) -> int:
        if self._terminal:
            return pyspiel.PlayerId.TERMINAL
        return 0 if self._actor == "p1" else 1

    def _legal_actions(self, player: int) -> list[int]:
        entries = self._legal_entries(player)
        return sorted(entry["slot"] for entry in entries)

    def _legal_entries(self, player: int | None = None) -> list[dict[str, Any]]:
        if self._legal_cache is None:
            response = self._bridge.legal(self._session)
            self._legal_cache = {"actor": response["actor"], "entries": response["legal"]}
        if player is not None:
            expected = 0 if player == 0 else 1
            if self._legal_cache["actor"] is None or (
                (0 if self._legal_cache["actor"] == "p1" else 1) != expected
            ):
                return []
        return self._legal_cache["entries"]

    def _apply_action(self, action: int) -> None:
        response = self._bridge.apply(self._session, int(action))
        self._rewards = [float(value) for value in response["rewards"]]
        self._returns = [float(value) for value in response["returns"]]
        self._actor = response["actor"]
        self._terminal = bool(response["terminal"])
        self._turn = int(response["turn"])
        self._legal_cache = None
        self._obs_cache.clear()
        self._obs_string_cache.clear()

    def _action_to_string(self, player: int, action: int) -> str:
        for entry in self._legal_entries(player):
            if entry["slot"] == action:
                return f"{entry['desc']} [{entry['canonical']}]"
        return f"slot {action}"

    def is_terminal(self) -> bool:
        return self._terminal

    def returns(self) -> list[float]:
        return list(self._returns)

    def rewards(self) -> list[float]:
        return list(self._rewards)

    def observation_tensor(self, player: int) -> np.ndarray:
        found = self._obs_cache.get(player)
        if found is None:
            name = "p1" if player == 0 else "p2"
            response = self._bridge.obs(self._session, name)
            found = np.asarray(response["tensor"], dtype=np.float64)
            self._obs_cache[player] = found
            self._obs_string_cache[player] = response["string"]
        return np.array(found, dtype=np.float64)

    def observation_string(self, player: int) -> str:
        if player not in self._obs_string_cache:
            name = "p1" if player == 0 else "p2"
            response = self._bridge.obs(self._session, name)
            self._obs_cache[player] = np.asarray(response["tensor"], dtype=np.float64)
            self._obs_string_cache[player] = response["string"]
        return self._obs_string_cache[player]

    def information_state_tensor(self, player: int) -> np.ndarray:
        return self.observation_tensor(player)

    def information_state_string(self, player: int) -> str:
        entries = self._legal_entries(player)
        legal = " | ".join(f"{entry['slot']}:{entry['canonical']}" for entry in entries)
        return f"{self.observation_string(player)}\nlegal: {legal or '(terminal)'}"

    def clone(self) -> CyberpunkState:
        other = CyberpunkState.__new__(CyberpunkState)
        pyspiel.State.__init__(other, self._game_ref)
        other._game_ref = self._game_ref
        other._bridge = self._bridge
        other._seed = self._seed
        other._session = uuid.uuid4().hex
        self._bridge.clone(self._session, other._session)
        other._actor = self._actor
        other._terminal = self._terminal
        other._turn = self._turn
        other._returns = list(self._returns)
        other._rewards = list(self._rewards)
        other._legal_cache = None
        other._obs_cache = {}
        other._obs_string_cache = {}
        return other

    # -- housekeeping --------------------------------------------------------

    def __del__(self) -> None:
        try:
            self._bridge.drop(self._session)
        except Exception:
            pass

    def __str__(self) -> str:
        state = "terminal" if self._terminal else f"actor={self._actor}"
        return f"tcg_cyberpunk(seed={self._seed} turn={self._turn} {state})"


pyspiel.register_game(_GAME_TYPE, CyberpunkGame)
