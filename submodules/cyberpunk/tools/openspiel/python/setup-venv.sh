#!/bin/zsh
# Recreate the Python virtualenv used by the OpenSpiel bridge scripts.
# Mirrors the Riftbound bridge: a per-tool venv with the pip open_spiel build.
set -euo pipefail
cd "$(dirname "$0")"

if [[ ! -d .venv ]]; then
  python3 -m venv .venv
fi
./.venv/bin/pip install --quiet --upgrade pip
./.venv/bin/pip install --quiet "open_spiel==2.0.2" numpy
./.venv/bin/python - <<'PY'
import pyspiel
import numpy
print("pyspiel ok:", pyspiel.__file__)
print("numpy", numpy.__version__)
PY
