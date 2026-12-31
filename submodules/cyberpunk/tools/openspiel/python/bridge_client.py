"""JSON-line client for the Cyberpunk OpenSpiel bridge server.

Spawns `node --experimental-transform-types src/serve.ts` (the TypeScript
engine server next to this directory) and speaks the newline-delimited JSON
protocol from `src/protocol.ts`. One process serves many sessions, so an
OpenSpiel self-play loop keeps a single engine subprocess alive.

Mirrors the Riftbound bridge protocol so the client design carries across
games; deck ids are Cyberpunk bridge decks (src/decks.ts).
"""

from __future__ import annotations

import json
import os
import subprocess
import threading
from pathlib import Path
from typing import Any

TOOL_ROOT = Path(__file__).resolve().parents[1]


class BridgeError(RuntimeError):
    """The server answered ok=false or the pipe failed."""


class BridgeClient:
    """Long-lived connection to one bridge server subprocess."""

    def __init__(
        self,
        server_command: list[str] | None = None,
        cwd: Path | None = None,
    ) -> None:
        # bun resolves the engine's linked packages (which import ".js"
        # specifiers for ".ts" files); fall back to node's type stripping.
        self._command = server_command or ["bun", "src/serve.ts"]
        self._node_command = ["node", "--experimental-transform-types", "src/serve.ts"]
        self._cwd = Path(cwd) if cwd else TOOL_ROOT
        self._process: subprocess.Popen[str] | None = None
        self._lock = threading.Lock()
        self._counter = 0

    # -- plumbing ----------------------------------------------------------

    def _spawn(self, command: list[str]) -> subprocess.Popen[str]:
        environment = dict(os.environ)
        return subprocess.Popen(  # noqa: S603 - fixed argv
            command,
            cwd=str(self._cwd),
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            encoding="utf-8",
            bufsize=1,
            env=environment,
        )

    def _ensure_process(self) -> subprocess.Popen[str]:
        if self._process is not None and self._process.poll() is None:
            return self._process
        try:
            self._process = self._spawn(self._command)
        except FileNotFoundError:
            self._process = self._spawn(self._node_command)
        return self._process

    def call(self, request: dict[str, Any]) -> dict[str, Any]:
        """Send one request, return one response; raises BridgeError on failure."""
        with self._lock:
            process = self._ensure_process()
            assert process.stdin is not None and process.stdout is not None
            line = json.dumps(request, separators=(",", ":"))
            try:
                process.stdin.write(line + "\n")
                process.stdin.flush()
            except (BrokenPipeError, ValueError) as error:
                self.close()
                raise BridgeError(f"bridge server pipe closed: {error}") from error
            response_line = process.stdout.readline()
            if not response_line:
                stderr = ""
                if process.stderr is not None:
                    stderr = process.stderr.read() or ""
                self.close()
                raise BridgeError(
                    f"bridge server produced no response; stderr: {stderr.strip()}"
                )
            response = json.loads(response_line)
        if not response.get("ok"):
            raise BridgeError(str(response.get("error", "unknown bridge error")))
        return response

    def close(self) -> None:
        process = self._process
        self._process = None
        if process is None:
            return
        try:
            if process.stdin is not None:
                process.stdin.close()
        except OSError:
            pass
        try:
            process.wait(timeout=5)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait(timeout=5)

    def __enter__(self) -> "BridgeClient":
        return self

    def __exit__(self, *_args: object) -> None:
        self.close()

    # -- protocol ops --------------------------------------------------------

    def ping(self) -> str:
        return str(self.call({"op": "ping"})["version"])

    def info(self) -> dict[str, Any]:
        return self.call({"op": "info"})

    def next_session(self) -> str:
        with self._lock:
            self._counter += 1
            return f"s{self._counter}"

    def create(
        self,
        session: str,
        decks: tuple[Any, Any] | None = None,
        seed: int | str | None = None,
        max_steps: int | None = None,
    ) -> dict[str, Any]:
        params: dict[str, Any] = {}
        if decks is not None:
            params["decks"] = list(decks)
        if seed is not None:
            params["seed"] = seed
        if max_steps is not None:
            params["maxSteps"] = max_steps
        return self.call({"op": "create", "session": session, "params": params})

    def clone(self, session: str, new_session: str) -> dict[str, Any]:
        return self.call({"op": "clone", "session": session, "newSession": new_session})

    def drop(self, session: str) -> dict[str, Any]:
        return self.call({"op": "drop", "session": session})

    def actor(self, session: str) -> dict[str, Any]:
        return self.call({"op": "actor", "session": session})

    def legal(self, session: str, player: str | None = None) -> list[dict[str, Any]]:
        request: dict[str, Any] = {"op": "legal", "session": session}
        if player is not None:
            request["player"] = player
        return list(self.call(request)["legal"])

    def legal_full(self, session: str, player: str | None = None) -> dict[str, Any]:
        """Full legal response: {actor, terminal, legal} — terminal can flip
        server-side (wedge concession), so callers re-sync from it."""
        request: dict[str, Any] = {"op": "legal", "session": session}
        if player is not None:
            request["player"] = player
        return self.call(request)

    def apply(self, session: str, slot: int) -> dict[str, Any]:
        return self.call({"op": "apply", "session": session, "slot": slot})

    def step(
        self,
        session: str,
        slot: int,
        obs: str = "both",
    ) -> dict[str, Any]:
        """apply + next legal + returns + observation tensors in one round trip."""
        return self.call({"op": "step", "session": session, "slot": slot, "obs": obs})

    def action_desc(self, session: str, slot: int) -> str:
        return str(self.call({"op": "actionDesc", "session": session, "slot": slot})["desc"])

    def load_policy(
        self,
        weights_f32: Any,
        obs_size: int,
        hidden: int = 0,
        compress: bool = False,
        action_encoding_version: int = 1,
        ordinary_action_temperature: float = 1.0,
    ) -> str:
        """Upload float32 weights for server-side play.

        hidden=0 uploads a linear policy (rows = action slots). hidden>0
        uploads an MLP: flat layout [w1 (hidden x obs), w2 (slots x hidden)].
        compress=True sends gzip+base64 (large MLPs compress ~30x).
        """
        import base64
        import gzip

        from action_encoding import validate_action_encoding_version
        from policy_temperature import validate_ordinary_action_temperature

        version = validate_action_encoding_version(action_encoding_version)
        temperature = validate_ordinary_action_temperature(ordinary_action_temperature, obs_size)

        flat = weights_f32.astype("<f4").reshape(-1)
        raw = gzip.compress(flat.tobytes(), 1) if compress else flat.tobytes()
        payload = base64.b64encode(raw).decode("ascii")
        request: dict[str, Any] = {"op": "loadPolicy", "weights": payload, "obsSize": obs_size}
        request["actionEncodingVersion"] = version
        request["ordinaryActionTemperature"] = temperature
        if hidden:
            request["hidden"] = int(hidden)
        if compress:
            request["encoding"] = "gzip+base64"
        return str(self.call(request)["policyId"])

    def bulk_self_play(self, params: dict[str, Any]) -> dict[str, Any]:
        """Play a whole batch of complete games server-side in one request."""
        return self.call({"op": "bulkSelfPlay", "params": params})

    def obs(self, session: str, player: str) -> dict[str, Any]:
        return self.call({"op": "obs", "session": session, "player": player})

    def view(self, session: str, player: str | None = None) -> Any:
        request: dict[str, Any] = {"op": "view", "session": session}
        if player is not None:
            request["player"] = player
        return self.call(request)["view"]

    def suggest(self, session: str, policy: str, player: str | None = None) -> dict[str, Any]:
        request: dict[str, Any] = {"op": "suggest", "session": session, "policy": policy}
        if player is not None:
            request["player"] = player
        return self.call(request)
