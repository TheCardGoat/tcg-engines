#!/usr/bin/env python3
"""Export an OpenSpiel NFSP checkpoint as a server-MLP strategy (.npz).

train_nfsp.py saves each agent's networks as a torch payload
(avg_network + q_network state dicts for an obs -> hidden -> slots MLP with
relu between). This script converts the average-policy network into the flat
npz the bulk seat-policy path consumes — so an OpenSpiel-trained agent
becomes a first-class strategy: ladder, tournament, league, exportable
everywhere.

    ./.venv/bin/python export_nfsp.py --checkpoint checkpoints/nfsp-v2/agent0.pt \
        --obs-size 260 --hidden 146 --name nfsp-v2 \
        --out runs/champions/nfsp-v2.npz
"""

from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--checkpoint", type=str, required=True, help="agent0.pt from train_nfsp.py")
    parser.add_argument("--obs-size", type=int, required=True)
    parser.add_argument("--hidden", type=int, required=True,
                        help="hidden width the NFSP net was trained with")
    parser.add_argument("--out", type=str, required=True)
    args = parser.parse_args()

    import torch

    payload = torch.load(args.checkpoint, weights_only=False)
    state = payload["avg_network"]
    w1 = state["model.0.0.weight"].detach().cpu().numpy().astype(np.float32)
    w2 = state["model.1.weight"].detach().cpu().numpy().astype(np.float32)
    if w1.shape != (args.hidden, args.obs_size):
        raise SystemExit(
            f"avg network w1 is {w1.shape}, expected ({args.hidden}, {args.obs_size})"
        )
    if w2.shape[1] != args.hidden:
        raise SystemExit(f"avg network w2 is {w2.shape}, expected (*, {args.hidden})")
    flat = np.concatenate([w1.ravel(), w2.ravel()])
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(out, weights=flat, obs_size=args.obs_size, hidden=args.hidden)
    print(f"exported {args.checkpoint} -> {out} (hidden={args.hidden}, slots={w2.shape[0]})")


if __name__ == "__main__":
    main()
