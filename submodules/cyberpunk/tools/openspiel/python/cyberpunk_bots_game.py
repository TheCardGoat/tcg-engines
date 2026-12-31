"""Cyberpunk TCG as an OpenSpiel game, backed by the TypeScript engine server.

The Python side is a thin adapter: every state is one bridge session served by
`src/serve.ts` (see `bridge_client.py`). Legal actions, application, cloning,
and observations all run in the real engine, so rules fidelity is the engine's,
never a reimplementation. Register with `pyspiel.register_game` under the name
"cyberpunk_bots"; deck pairing is a game parameter (ids from src/decks.ts).

Example:
    import cyberpunk_bots_game  # registers the game
    game = pyspiel.load_game("cyberpunk_bots", {
        "decks": "openspiel-4y2r-smasher-tempo|openspiel-4b2g-towerfall-control",
        "seed": "42",
    })
    state = game.new_initial_state()
    while not state.is_terminal():
        state.apply_action(min(state.legal_actions()))
    print(state.returns())
"""

from __future__ import annotations

import atexit
from typing import Any

import numpy as np
import pyspiel

from bridge_client import BridgeClient, BridgeError

GAME_NAME = "cyberpunk_bots"
NUM_PLAYERS = 2
DEFAULT_ACTION_SPACE = 65536
DEFAULT_MAX_STEPS = 3000

# Filled lazily from the server's info response.
_OBS_SIZE: int | None = None

_CLIENT: BridgeClient | None = None


def client() -> BridgeClient:
    global _CLIENT
    if _CLIENT is None:
        _CLIENT = BridgeClient()
        atexit.register(_CLIENT.close)
    return _CLIENT


def close_client() -> None:
    global _CLIENT
    if _CLIENT is not None:
        _CLIENT.close()
        _CLIENT = None


_DECKS_PARAM = "decks"
_SEED_PARAM = "seed"
_MAX_STEPS_PARAM = "max_steps"

_GAME_TYPE = pyspiel.GameType(
    short_name=GAME_NAME,
    long_name="Cyberpunk TCG (bridge to the TypeScript engine)",
    dynamics=pyspiel.GameType.Dynamics.SEQUENTIAL,
    chance_mode=pyspiel.GameType.ChanceMode.DETERMINISTIC,
    information=pyspiel.GameType.Information.IMPERFECT_INFORMATION,
    utility=pyspiel.GameType.Utility.GENERAL_SUM,
    reward_model=pyspiel.GameType.RewardModel.REWARDS,
    max_num_players=NUM_PLAYERS,
    min_num_players=NUM_PLAYERS,
    provides_information_state_string=True,
    provides_information_state_tensor=True,
    provides_observation_string=True,
    provides_observation_tensor=True,
    # Plain defaults (open_spiel 2.x pip build has no GameParameter wrapper).
    parameter_specification={
        # "deckA|deckB" — bridge deck ids from src/decks.ts.
        _DECKS_PARAM: "openspiel-4y2r-smasher-tempo|openspiel-4b2g-towerfall-control",
        _SEED_PARAM: "openspiel",
        _MAX_STEPS_PARAM: DEFAULT_MAX_STEPS,
    },
)


def parse_decks(decks_param: str) -> tuple[str, str]:
    parts = decks_param.split("|")
    if len(parts) != 2:
        raise ValueError(f"decks parameter must be 'deckA|deckB', got {decks_param!r}")
    return parts[0].strip(), parts[1].strip()


class CyberpunkBotsGame(pyspiel.Game):
    """OpenSpiel game wrapper; owns only configuration, never engine state."""

    def __init__(self, params: Any) -> None:
        params = dict(params or {})
        self._decks = parse_decks(str(params.get(_DECKS_PARAM, "")))
        self._seed = str(params.get(_SEED_PARAM, "openspiel"))
        self._max_steps = int(params.get(_MAX_STEPS_PARAM, DEFAULT_MAX_STEPS))
        self._info: dict[str, Any] | None = None
        game_info = pyspiel.GameInfo(
            num_distinct_actions=DEFAULT_ACTION_SPACE,
            max_chance_outcomes=1,
            num_players=NUM_PLAYERS,
            min_utility=-1.0,
            max_utility=1.0,
            max_game_length=self._max_steps,
            utility_sum=0.0,
        )
        super().__init__(_GAME_TYPE, game_info, params)

    def _bridge_info(self) -> dict[str, Any]:
        if self._info is None:
            self._info = client().info()
        return self._info

    def num_distinct_actions(self) -> int:
        return int(self._bridge_info().get("actionSpaceSize", DEFAULT_ACTION_SPACE))

    def max_game_length(self) -> int:
        return self._max_steps

    def max_chance_outcomes(self) -> int:
        return 0

    def get_parameters(self) -> dict[str, Any]:
        return {
            _DECKS_PARAM: "|".join(self._decks),
            _SEED_PARAM: self._seed,
            _MAX_STEPS_PARAM: self._max_steps,
        }

    def new_initial_state(self) -> "CyberpunkBotsState":
        return CyberpunkBotsState(self)

    def observation_tensor_shape(self) -> list[int]:
        global _OBS_SIZE
        if _OBS_SIZE is None:
            _OBS_SIZE = int(self._bridge_info()["observationShape"][0])
        return [_OBS_SIZE]

    def observation_tensor_size(self) -> int:
        return self.observation_tensor_shape()[0]

    def information_state_tensor_shape(self) -> list[int]:
        return self.observation_tensor_shape()

    def information_state_tensor_size(self) -> int:
        return self.observation_tensor_size()

    def min_utility(self) -> float:
        return -1.0

    def max_utility(self) -> float:
        return 1.0

    def utility_sum(self) -> float:
        return 0.0

    @property
    def decks(self) -> tuple[str, str]:
        return self._decks


class CyberpunkBotsState(pyspiel.State):
    """One bridge session: actor, legal slots, and returns live server-side."""

    def __init__(self, game: CyberpunkBotsGame) -> None:
        super().__init__(game)
        self._game = game
        self._session = client().next_session()
        created = client().create(
            self._session,
            decks=game.decks,
            seed=game._seed,
            max_steps=game._max_steps,
        )
        self._returns: tuple[float, float] = (0.0, 0.0)
        self._rewards: tuple[float, float] = (0.0, 0.0)
        self._actor: int | None = self._to_int(created.get("actor"))
        self._terminal = bool(created.get("terminal"))
        self._turn = int(created.get("turn", 1))
        self._last_desc: dict[int, str] = {}
        # Filled by the batched `step` op so legal_actions/observation_tensor
        # after an apply are pure cache reads (one round trip per decision).
        self._legal_cache: list[int] | None = None
        self._obs_cache: dict[int, np.ndarray] = {}

    # -- bridge helpers ------------------------------------------------------

    @staticmethod
    def _to_int(actor: Any) -> int | None:
        if actor == "p1":
            return 0
        if actor == "p2":
            return 1
        return None

    def _player_name(self, player: int) -> str:
        return "p1" if player == 0 else "p2"

    # -- OpenSpiel surface ----------------------------------------------------

    def current_player(self) -> Any:
        if self._terminal:
            return pyspiel.PlayerId.TERMINAL
        if self._actor is None:
            # The actor vanished without a terminal apply response — the server
            # conceded inside a wedge. Re-sync before answering.
            self._sync_terminal_returns()
            return pyspiel.PlayerId.TERMINAL
        return self._actor

    def is_terminal(self) -> bool:
        if not self._terminal and self._actor is None:
            # Mirror current_player: a vanished actor means the server-side
            # game ended (deterministic wedge concession) — re-sync so
            # step_type and observations stay consistent.
            self._sync_terminal_returns()
        return self._terminal

    def legal_actions(self, player: int | None = None) -> list[int]:
        if self._terminal:
            return []
        seat = player if player is not None else self._actor or 0
        if self._legal_cache is not None and seat == self._actor:
            return list(self._legal_cache)
        who = self._player_name(seat)
        try:
            response = client().legal_full(self._session, who)
        except BridgeError:
            return []
        # A non-actor seat legitimately has zero legal entries; only a server-
        # reported terminal (wedge concession) or a vanished actor means the
        # game ended out-of-band.
        if response.get("terminal") or response.get("actor") is None:
            if not self._terminal:
                self._sync_terminal_returns()
            return []
        return [int(entry["slot"]) for entry in response.get("legal", [])]

    def _sync_terminal_returns(self) -> None:
        """Terminal flipped server-side; adopt the winner from the view."""
        self._terminal = True
        self._actor = None
        self._legal_cache = None
        self._obs_cache = {}
        view = client().view(self._session, "p1")
        winner = view.get("winnerId") if isinstance(view, dict) else None
        if winner == "p1":
            new_returns = (1.0, -1.0)
        elif winner == "p2":
            new_returns = (-1.0, 1.0)
        else:
            new_returns = (0.0, 0.0)
        self._rewards = (
            new_returns[0] - self._returns[0],
            new_returns[1] - self._returns[1],
        )
        self._returns = new_returns

    def legal_actions_mask(self, player: int) -> list[int]:
        mask = [0] * self.get_game().num_distinct_actions()
        for slot in self.legal_actions(player):
            mask[slot] = 1
        return mask

    def chance_outcomes(self) -> list[tuple[int, float]]:
        return []

    def apply_action(self, action: int) -> None:
        if self._terminal:
            raise ValueError("Cannot apply action to a terminal Cyberpunk state")
        applied = client().step(self._session, int(action), obs="both")
        new_returns = tuple(float(value) for value in applied["returns"])
        self._rewards = (
            new_returns[0] - self._returns[0],
            new_returns[1] - self._returns[1],
        )
        self._returns = new_returns  # type: ignore[assignment]
        self._actor = self._to_int(applied.get("actor"))
        self._turn = int(applied.get("turn", self._turn))
        self._terminal = bool(applied.get("terminal")) or self._actor is None
        obs = applied.get("obs") or {}
        self._obs_cache = {
            seat: np.asarray(obs[name], dtype=np.float64)
            for seat, name in ((0, "p1"), (1, "p2"))
            if name in obs
        }
        next_actor = self._actor if not self._terminal else None
        self._legal_cache = (
            [int(entry["slot"]) for entry in applied.get("legal", [])]
            if next_actor is not None
            else None
        )

    def returns(self) -> tuple[float, ...]:
        return self._returns

    def rewards(self) -> tuple[float, ...]:
        return self._rewards

    def observation_tensor(self, player: int) -> np.ndarray:
        cached = self._obs_cache.get(player)
        if cached is not None:
            return cached
        data = client().obs(self._session, self._player_name(player))
        tensor = np.array(data["tensor"], dtype=np.float64)
        self._obs_cache[player] = tensor
        return tensor

    def information_state_tensor(self, player: int) -> np.ndarray:
        return self.observation_tensor(player)

    def observation_string(self, player: int) -> str:
        data = client().obs(self._session, self._player_name(player))
        return str(data["string"])

    def to_string(self) -> str:
        return self.observation_string(self._actor or 0)

    def action_to_string(self, player: int, action: int) -> str:
        try:
            return client().action_desc(self._session, int(action))
        except BridgeError:
            return f"slot {action}"

    def clone(self) -> "CyberpunkBotsState":
        clone = CyberpunkBotsState.__new__(CyberpunkBotsState)
        clone.__dict__.update(self.__dict__)
        clone._session = client().next_session()
        client().clone(self._session, clone._session)
        clone._last_desc = dict(self._last_desc)
        clone._legal_cache = None
        clone._obs_cache = {}
        return clone

    def __del__(self) -> None:  # best-effort cleanup; server evicts anyway
        try:
            if _CLIENT is not None:
                _CLIENT.drop(self._session)
        except Exception:  # noqa: BLE001 - interpreter shutdown is noisy
            pass


def create_game(
    deck_a: str,
    deck_b: str,
    seed: str = "openspiel",
    max_steps: int = DEFAULT_MAX_STEPS,
) -> pyspiel.Game:
    """Load the registered game with a deck pairing."""
    return pyspiel.load_game(
        GAME_NAME,
        {
            _DECKS_PARAM: f"{deck_a}|{deck_b}",
            _SEED_PARAM: seed,
            _MAX_STEPS_PARAM: max_steps,
        },
    )


pyspiel.register_game(_GAME_TYPE, CyberpunkBotsGame)
