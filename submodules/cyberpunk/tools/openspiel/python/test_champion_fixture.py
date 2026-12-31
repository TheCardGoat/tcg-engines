"""Canonical champion regression fixture; no engine or bridge process.

Pins the promoted canonical checkpoint's identity (file/policy/weights hashes,
dimensions, action encoding, ordinary and mulligan temperatures) and a handful
of policy decisions on deterministic fixture states. The artifact is a local
gitignored file, so a fresh checkout skips these tests gracefully. A later
authorized promotion must update the EXPECTED constants below as part of its
receipt procedure.
"""

from __future__ import annotations

import os
import unittest
from pathlib import Path

import numpy as np

from evaluation import checkpoint_metadata
from policy_temperature import action_temperature
from train_reinforce import MLPPolicy

CHAMPION_RELPATH = Path("runs/champions/enriched-mlp-v2.npz")

# Canonical champion promoted by round c680be0a5bea4b1ca8e4afb8568f4e80
# (2026-12-21): the verified broad round-13 checkpoint
# runs/strategy-12h-20261112/round-13/campaign/checkpoints/iter-000030.npz.
EXPECTED = {
    "file_sha256": "90dc198ea26415a9bd5154e2a22faac17e511dae239184fdc7e24a291466d4b1",
    "weights_sha256": "13c2cbea44099108dc99753ebbe29db12465e5700ae181263ed67703ff0e99a9",
    "policy_sha256": "52302f351075dcc32cf86524c89ff891408a5492687ffa8aa2faa23d2dc672e9",
    "obs_size": 260,
    "hidden": 146,
    "num_actions": 65536,
    "action_encoding_version": 2,
    "ordinary_action_temperature": 151.34302367392812,
    "mulligan_temperature": 310.2264314485328,
}


def champion_path() -> Path:
    return Path(os.environ.get("TCG_CHAMPION_NPZ", str(CHAMPION_RELPATH)))


class ChampionFixtureTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        path = champion_path()
        if not path.exists():
            raise unittest.SkipTest(
                "canonical champion artifact absent in this checkout "
                "(local gitignored file; set TCG_CHAMPION_NPZ to point at it)"
            )
        cls.path = path
        cls.metadata = checkpoint_metadata(path)

    def test_canonical_identity_matches_the_promoted_artifact(self):
        for key, expected in EXPECTED.items():
            self.assertEqual(self.metadata[key], expected, key)

    def test_policy_decisions_pinned_on_seeded_fixture_states(self):
        # Rebuild the MLP from the checkpoint and evaluate deterministic
        # states sampled from a fixed seed. This pins what the champion
        # computes offline; bridge/learner parity is covered separately.
        with np.load(self.path) as saved:
            policy = MLPPolicy(
                obs_size=int(saved["obs_size"]), num_actions=65536,
                hidden=int(saved["hidden"]), seed=0, lr=0.01,
                ordinary_action_temperature=float(saved["ordinary_action_temperature"]),
            )
            policy.weights[:] = saved["weights"].astype(np.float32)
        rng = np.random.default_rng(20261221)
        ordinary = np.zeros(260, dtype=np.float32)
        ordinary[3] = 1  # main phase, action prompt, no pending choice
        ordinary[61] = 1
        ordinary[64] = 0
        pinned = []
        for index in range(8):
            observation = ordinary.copy()
            observation[82:] = rng.standard_normal(178).astype(np.float32) * 0.25
            legal = np.sort(rng.choice(65536, size=5, replace=False)).astype(np.int64)
            probs = policy.probs(observation, legal)
            temperature = action_temperature(observation, policy.ordinary_action_temperature)
            top = int(legal[int(np.argmax(probs))])
            pinned.append({
                "state": index,
                "temperature": temperature,
                "top_action": top,
                "top_probability": round(float(probs.max()), 8),
            })
        # Decisions recorded from the promoted canonical artifact. A mismatch
        # means the canonical file changed without a promotion receipt.
        self.assertEqual(pinned, [
            {"state": 0, "temperature": EXPECTED["ordinary_action_temperature"], "top_action": 57058, "top_probability": 0.20074843},
            {"state": 1, "temperature": EXPECTED["ordinary_action_temperature"], "top_action": 17680, "top_probability": 0.20080028},
            {"state": 2, "temperature": EXPECTED["ordinary_action_temperature"], "top_action": 15581, "top_probability": 0.20053419},
            {"state": 3, "temperature": EXPECTED["ordinary_action_temperature"], "top_action": 36189, "top_probability": 0.2012711},
            {"state": 4, "temperature": EXPECTED["ordinary_action_temperature"], "top_action": 14331, "top_probability": 0.20079419},
            {"state": 5, "temperature": EXPECTED["ordinary_action_temperature"], "top_action": 27982, "top_probability": 0.20056953},
            {"state": 6, "temperature": EXPECTED["ordinary_action_temperature"], "top_action": 46358, "top_probability": 0.20034723},
            {"state": 7, "temperature": EXPECTED["ordinary_action_temperature"], "top_action": 49627, "top_probability": 0.20213825},
        ])


if __name__ == "__main__":
    unittest.main()
