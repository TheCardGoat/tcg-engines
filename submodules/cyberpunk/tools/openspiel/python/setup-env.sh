#!/usr/bin/env bash
# Set up the Python environment for OpenSpiel training on the Riftbound engine.
# Creates .venv here (python 3.11+; the open-spiel wheel ships for 3.11-3.14)
# and installs the bridge package plus the torch training extra.
set -euo pipefail
cd "$(dirname "$0")"

PYTHON="${PYTHON:-python3}"

if [ ! -x .venv/bin/python ]; then
  "$PYTHON" -m venv .venv
fi
.venv/bin/pip install --upgrade --quiet pip
.venv/bin/pip install --quiet -e ".[train]"

echo "venv ready: $(pwd)/.venv"
echo "smoke test: .venv/bin/python selftest.py"
