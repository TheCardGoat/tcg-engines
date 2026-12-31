"""Client for the headless Riftbound engine server (JSON lines over stdio).

The server is the TypeScript module at ``tools/openspiel/src/serve.ts`` run by
bun (or node with type stripping). Requests and responses are one JSON object
per line with strict alternation; every success response echoes the request
``op``.
"""

from __future__ import annotations

import atexit
import json
import os
import shlex
import shutil
import subprocess
import threading
from pathlib import Path
from typing import Any

_PACKAGE_ROOT = Path(__file__).resolve().parent
_TOOLS_ROOT = _PACKAGE_ROOT.parent.parent
_SERVER_ENTRY = _TOOLS_ROOT / "src" / "serve.ts"


class BridgeError(RuntimeError):
    """Server returned an error or died mid-request."""


def default_server_command() -> list[str]:
    """Resolve how to launch the engine server.

    Precedence: ``TCG_RIFTBOUND_SERVER`` env var (shell-quoted), the bun
    runtime, then node with type stripping.
    """
    env_command = os.environ.get("TCG_RIFTBOUND_SERVER")
    if env_command:
        return shlex.split(env_command)
    server = str(_SERVER_ENTRY)
    if not Path(server).exists():
        raise BridgeError(
            f"Engine server entry not found at {server}; run from a riftbound checkout "
            "or set TCG_RIFTBOUND_SERVER."
        )
    bun = shutil.which("bun") or str(Path.home() / ".vite-plus" / "bin" / "bun")
    if Path(bun).exists():
        return [bun, server]
    node = shutil.which("node")
    if node:
        return [node, "--experimental-transform-types", server]
    raise BridgeError("Neither bun nor node found on PATH; cannot start the engine server.")


class Bridge:
    """One engine-server subprocess. Sessions are addressed by string handles."""

    def __init__(self, command: list[str] | None = None):
        self._command = command or default_server_command()
        self._proc: subprocess.Popen | None = None
        self._stderr_lock = threading.Lock()
        self._stderr_tail: list[str] = []

    def start(self) -> Bridge:
        if self._proc is not None:
            return self
        self._proc = subprocess.Popen(
            self._command,
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
        )
        self._stderr_thread = threading.Thread(target=self._drain_stderr, daemon=True)
        self._stderr_thread.start()
        return self

    def _drain_stderr(self) -> None:
        assert self._proc and self._proc.stderr
        for raw in iter(self._proc.stderr.readline, b""):
            with self._stderr_lock:
                self._stderr_tail.append(raw.decode("utf-8", "replace").rstrip())
                self._stderr_tail = self._stderr_tail[-20:]

    def stderr_tail(self) -> str:
        with self._stderr_lock:
            return "\n".join(self._stderr_tail)

    def request(self, payload: dict[str, Any]) -> dict[str, Any]:
        if self._proc is None:
            self.start()
        assert self._proc and self._proc.stdin and self._proc.stdout
        try:
            self._proc.stdin.write((json.dumps(payload) + "\n").encode("utf-8"))
            self._proc.stdin.flush()
        except (BrokenPipeError, ValueError) as error:
            raise BridgeError(
                f"Engine server is not accepting requests ({error}). stderr tail:\n"
                + self.stderr_tail()
            ) from error
        line = self._proc.stdout.readline()
        if not line:
            raise BridgeError(
                "Engine server closed the connection. stderr tail:\n" + self.stderr_tail()
            )
        response = json.loads(line.decode("utf-8"))
        if not response.get("ok"):
            raise BridgeError(response.get("error", "unknown bridge error"))
        return response

    def close(self) -> None:
        if self._proc is None:
            return
        self._proc.terminate()
        try:
            self._proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            self._proc.kill()
        self._proc = None

    def __enter__(self) -> Bridge:
        return self.start()

    def __exit__(self, *_exc: Any) -> None:
        self.close()

    # Typed helpers -------------------------------------------------------

    def ping(self) -> dict[str, Any]:
        return self.request({"op": "ping"})

    def info(self) -> dict[str, Any]:
        return self.request({"op": "info"})

    def create(self, session: str, params: dict[str, Any] | None = None) -> dict[str, Any]:
        return self.request({"op": "create", "session": session, "params": params or {}})

    def clone(self, session: str, new_session: str) -> dict[str, Any]:
        return self.request({"op": "clone", "session": session, "newSession": new_session})

    def drop(self, session: str) -> dict[str, Any]:
        return self.request({"op": "drop", "session": session})

    def actor(self, session: str) -> dict[str, Any]:
        return self.request({"op": "actor", "session": session})

    def legal(self, session: str, player: str | None = None) -> dict[str, Any]:
        request: dict[str, Any] = {"op": "legal", "session": session}
        if player:
            request["player"] = player
        return self.request(request)

    def apply(self, session: str, slot: int) -> dict[str, Any]:
        return self.request({"op": "apply", "session": session, "slot": slot})

    def obs(self, session: str, player: str) -> dict[str, Any]:
        return self.request({"op": "obs", "session": session, "player": player})

    def view(self, session: str, player: str | None = None) -> dict[str, Any]:
        request: dict[str, Any] = {"op": "view", "session": session}
        if player:
            request["player"] = player
        return self.request(request)

    def suggest(self, session: str, policy_name: str, player: str | None = None) -> dict[str, Any]:
        request: dict[str, Any] = {"op": "suggest", "session": session, "policy": policy_name}
        if player:
            request["player"] = player
        return self.request(request)


_SHARED: dict[tuple, Bridge] = {}


def shared_bridge(command: list[str] | None = None) -> Bridge:
    """One server process shared by every game instance in this interpreter.

    RiftboundGame instances are cheap because sessions live on the server;
    sharing one subprocess keeps per-episode game loading free of process
    spawns. The process is shut down at interpreter exit.
    """
    key = tuple(command or default_server_command())
    found = _SHARED.get(key)
    if found is None:
        found = Bridge(list(key)).start()
        _SHARED[key] = found
        atexit.register(found.close)
    return found


def shutdown_shared_bridges() -> None:
    for found in _SHARED.values():
        found.close()
    _SHARED.clear()
