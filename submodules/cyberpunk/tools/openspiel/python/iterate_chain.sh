#!/usr/bin/env bash
# Chain self-improvement campaigns: each campaign initializes from the
# previous one's best checkpoint and anneals the learning rate, so the loop
# can keep iterating without manual babysitting.
#
#   ./iterate_chain.sh <total-campaigns> [games-per-iteration] [iterations-per-campaign]
#
# Campaign state lives in runs/chain-<n>/; the current best weights are always
# runs/chain-<n>/checkpoints/best.npz (see campaign.py for the gate).
set -euo pipefail
cd "$(dirname "$0")"

CAMPAIGNS="${1:-3}"
GPI="${2:-20000}"
ITERS="${3:-30}"
WORKERS="${WORKERS:-16}"

INIT=""
for chain_index in $(seq 1 "$CAMPAIGNS"); do
  run_dir="runs/chain-${chain_index}"
  previous="runs/chain-$((chain_index - 1))/checkpoints/best.npz"
  if [ -f "$previous" ]; then INIT="$previous"; fi
  if [ "$chain_index" -eq 1 ] && [ -z "$INIT" ]; then
    # Continue from the strongest standalone campaign checkpoint if present.
    for candidate in runs/campaign-*/checkpoints/best.npz; do
      [ -f "$candidate" ] && INIT="$candidate"
    done
  fi
  # Anneal: later chains take smaller steps from a stronger policy.
  lr=$(python3 - <<PY
print(max(0.01, 0.05 / 2 ** ($chain_index - 1)))
PY
)
  echo "=== chain campaign ${chain_index}: run_dir=$run_dir init=${INIT:-fresh} lr=$lr"
  ./.venv/bin/python campaign.py \
    --run-dir "$run_dir" \
    --iterations "$ITERS" \
    --games-per-iteration "$GPI" \
    --eval-games 200 \
    --workers "$WORKERS" \
    --lr "$lr" \
    ${INIT:+--init-weights "$INIT"}
done
echo "chain complete; strongest weights: $(ls -t runs/chain-*/checkpoints/best.npz runs/campaign-*/checkpoints/best.npz 2>/dev/null | head -1)"
