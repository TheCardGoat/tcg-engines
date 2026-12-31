"""Conditional exploration contracts and gradients; no game process is used."""

from __future__ import annotations

import base64
import contextlib
import hashlib
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import numpy as np

import campaign
import distill_expert
import eval_ladder
import policy_vs_expert
from bridge_client import BridgeClient
from calibrate_policy import calibrate_checkpoint, policy_logits, probabilities
from evaluation import checkpoint_metadata, load_checkpoint
from policy_temperature import (
    MULLIGAN_DECISION_SLOTS, action_temperature, checkpoint_mulligan_temperature,
    is_mulligan_decision, is_ordinary_action_observation, validate_ordinary_action_temperature,
)
from policy_update import bounded_reinforce_update
from test_campaign_handoff import InlinePool, UpdatingLearner
from train_reinforce import LinearSoftmaxPolicy, MLPPolicy

MULLIGAN_FIXTURE = Path(__file__).resolve().parents[1] / "tests/fixtures/mulligan-temperature-fixture.json"
# The observation's phase one-hot starts at index 1 (engine automation/learned/observation.ts).
SETUP_PHASE_INDEX = 1


def observation(*, ordinary=True, choice=False, active=False):
    obs = np.zeros(82, dtype=np.float32)
    obs[0] = 1
    obs[3 if ordinary else 1] = 1
    obs[61] = 1
    obs[64] = choice
    obs[81] = active
    return obs


def save(path, temperature=None):
    fields = {"weights": np.zeros((3, 82), dtype=np.float32), "obs_size": 82,
              "hidden": 0, "action_encoding_version": 2}
    if temperature is not None:
        fields["ordinary_action_temperature"] = temperature
    np.savez_compressed(path, **fields)


class RecordingClient:
    def __init__(self):
        self.uploads = []

    def load_policy(self, weights, obs_size, **options):
        self.uploads.append(options)
        return f"p{len(self.uploads)}"

    def bulk_self_play(self, params):
        return {"outcomes": [{"r": [1, -1], "steps": 0, "trajectory": []} for _ in range(params["games"])]}


class PolicyTemperatureTests(unittest.TestCase):
    def test_predicate_includes_rival_actions_but_excludes_setup_choices_and_waiting(self):
        for active in (False, True):
            self.assertTrue(is_ordinary_action_observation(observation(active=active)))
        for obs in (observation(ordinary=False), observation(choice=True)):
            self.assertFalse(is_ordinary_action_observation(obs))
            self.assertEqual(action_temperature(obs, 100), 1)
        waiting = observation()
        waiting[61], waiting[63] = 0, 1
        self.assertFalse(is_ordinary_action_observation(waiting))
        self.assertEqual(action_temperature(np.array([1]), 1), 1)

    def test_invalid_metadata_and_unknown_observation_layout_fail(self):
        for value in (False, True, "2", [2], -1, 0.5, float("nan"), float("inf")):
            with self.subTest(value=value), self.assertRaises(ValueError):
                validate_ordinary_action_temperature(value, 82)
        with self.assertRaisesRegex(ValueError, "82-feature"):
            validate_ordinary_action_temperature(2, 81)
        self.assertEqual(validate_ordinary_action_temperature(1, 2), 1)
        self.assertEqual(validate_ordinary_action_temperature(np.float32(2), 82), 2)

    def test_bridge_python_fixture_parity_for_real_policy_probabilities(self):
        fixture = Path(__file__).resolve().parents[1] / "tests/fixtures/policy-temperature.json"
        for case in json.loads(fixture.read_text())["cases"]:
            obs = np.asarray(case["observation"], dtype=np.float32)
            temperature = case["ordinary_action_temperature"]
            self.assertEqual(action_temperature(obs, temperature), case["effective_temperature"])
            # A unit input lets each real policy produce the fixture's exact logits.
            if not obs.size:
                # The shared helper's legacy fast path accepts an absent prefix;
                # actual policies still need a nonempty matrix input.
                obs = np.array([1], dtype=np.float32)
            nonzero = np.flatnonzero(obs)
            self.assertTrue(nonzero.size)
            column = int(nonzero[0])
            legal = np.arange(len(case["logits"]))
            for kind in ("linear", "mlp"):
                with self.subTest(case=case["name"], kind=kind):
                    if kind == "linear":
                        policy = LinearSoftmaxPolicy(len(obs), len(legal), 1, ordinary_action_temperature=temperature)
                        policy.weights.fill(0)
                        policy.weights[:, column] = case["logits"]
                    else:
                        policy = MLPPolicy(len(obs), len(legal), 1, 1, 0.1, ordinary_action_temperature=temperature)
                        policy.w1[0, column] = 1
                        policy.w2[:, 0] = case["logits"]
                    np.testing.assert_allclose(policy.probs(obs, legal), case["probabilities"], rtol=1e-12, atol=1e-15)
                    np.testing.assert_allclose(np.exp(policy.log_probs(obs, legal)), case["probabilities"], rtol=1e-12, atol=1e-15)
                    logits = policy_logits(policy.weights, len(obs), 0 if kind == "linear" else 1,
                                           [(obs, legal)], ordinary_action_temperature=temperature)
                    np.testing.assert_allclose(probabilities(logits)[0], case["probabilities"], rtol=1e-12, atol=1e-15)

    def test_conditional_gradient_matches_finite_difference_for_both_layers_and_signals(self):
        states = [(observation(), np.array([0, 1, 2]), 0),
                  (observation(choice=True), np.array([0, 1]), 1)]
        for kind in ("linear", "mlp"):
            for advantages in (0.7, np.array([1.0, -0.6], dtype=np.float32)):
                with self.subTest(kind=kind, advantages=advantages):
                    if kind == "linear":
                        policy = LinearSoftmaxPolicy(82, 3, 1, lr=0.1, ordinary_action_temperature=5)
                        policy.weights.fill(0.02)
                        policy.weights[:3, 0] = [0.3, -0.1, 0.1]
                    else:
                        policy = MLPPolicy(82, 3, 2, 1, 0.1, ordinary_action_temperature=5)
                        policy.w1[:] = 0.1
                        policy.w2[:] = [[0.3, 0.1], [-0.1, 0.2], [0.1, -0.1]]
                    original = policy.weights.copy()
                    values = np.broadcast_to(advantages, (len(states),))
                    def objective():
                        total = sum(float(adv) * policy.log_probs(obs, legal)[np.flatnonzero(legal == action)[0]]
                                    for (obs, legal, action), adv in zip(states, values, strict=True))
                        return total / len(states) if kind == "mlp" else total
                    numerical = np.zeros_like(policy.weights).reshape(-1)
                    flat = policy.weights.reshape(-1)
                    for index in range(flat.size):
                        value = flat[index]
                        flat[index] = value + 1e-3
                        upper = objective()
                        flat[index] = value - 1e-3
                        lower = objective()
                        flat[index] = value
                        numerical[index] = (upper - lower) / 2e-3
                    policy.reinforce_update(states, advantages)
                    actual = (policy.weights - original).reshape(-1) / policy.lr
                    np.testing.assert_allclose(actual, numerical, rtol=3e-3, atol=3e-5)

    def test_default_temperature_keeps_legacy_identity_and_nondefault_changes_policy_identity(self):
        with tempfile.TemporaryDirectory() as directory:
            paths = [Path(directory) / f"{index}.npz" for index in range(3)]
            for path, value in zip(paths, (None, 1.0, 5.0), strict=True):
                save(path, value)
            old, explicit, hot = map(checkpoint_metadata, paths)
            identity = {key: old[key] for key in ("weights_sha256", "obs_size", "hidden", "num_actions", "action_encoding_version")}
            previous_hash = hashlib.sha256(json.dumps(identity, sort_keys=True, separators=(",", ":")).encode()).hexdigest()
            self.assertEqual(old["policy_sha256"], previous_hash)
            self.assertEqual(old["policy_sha256"], explicit["policy_sha256"])
            self.assertEqual(old["weights_sha256"], hot["weights_sha256"])
            self.assertNotEqual(old["policy_sha256"], hot["policy_sha256"])

    def test_checkpoint_worker_bridge_and_learner_keep_temperature(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "policy.npz"
            save(path, 5)
            client = RecordingClient()
            load_checkpoint(client, path)
            provenance = {}
            campaign._load_npz_policy(client, str(path), provenance=provenance)
            self.assertTrue(all(item["ordinary_action_temperature"] == 5 for item in client.uploads))
            self.assertEqual(provenance["ordinary_action_temperature"], 5)
            learner = campaign.Learner(str(path), seed=1, lr=.01, obs_size=82)
            self.assertEqual(learner.policy.ordinary_action_temperature, 5)
            requests = []
            bridge = BridgeClient()
            with patch.object(bridge, "call", side_effect=lambda item: requests.append(item) or {"policyId": "p"}):
                bridge.load_policy(np.zeros((3, 82), dtype=np.float32), 82, ordinary_action_temperature=5)
            self.assertEqual(requests[0]["ordinaryActionTemperature"], 5)
            for invalid in (True, "2", [2], np.nan):
                save(path, invalid)
                with self.assertRaises(ValueError):
                    load_checkpoint(client, path)

    def test_ordinary_calibration_changes_only_metadata_and_ordinary_distributions(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source, output, data = root / "source.npz", root / "student.npz", root / "records.json"
            weights = np.zeros((3, 82), dtype=np.float32)
            weights[:, 0] = [50, 0, -10]
            np.savez_compressed(source, weights=weights, obs_size=82, action_encoding_version=2,
                                ordinary_action_temperature=2.0, note="keep")
            steps = [{"p": 0, "l": [0, 1, 2], "o": base64.b64encode((obs * 255).astype(np.uint8)).decode(),
                      "actionEncodingVersion": 2} for obs in (observation(), observation(choice=True), observation(ordinary=False))]
            data.write_text(json.dumps([{"kind": "self", "trajectory": steps}]))
            report = calibrate_checkpoint(source, data, output, scope="ordinary", target_entropy=.3)
            self.assertGreater(report["ordinary_action_temperature_after"], 2)
            self.assertGreaterEqual(report["ordinary_after"]["mean_normalized_entropy"], .3 - 1e-10)
            self.assertTrue(report["other_probabilities_unchanged"] and report["numeric_weights_unchanged"])
            self.assertEqual(report["ordinary_sampled_states"], 1)
            self.assertEqual(report["other_sampled_states"], 2)
            self.assertEqual(report["other_before"], report["other_after"])
            self.assertEqual(report["argmax_changes"], 0)
            with np.load(output) as saved:
                np.testing.assert_array_equal(saved["weights"], weights)
                self.assertEqual(saved["note"], "keep")
            # Global calibration must apply an additional output scale, not T twice.
            second = root / "global.npz"
            global_report = calibrate_checkpoint(output, data, second, scope="global", target_entropy=.6)
            self.assertEqual(global_report["ordinary_action_temperature_after"], report["ordinary_action_temperature_after"])
            self.assertGreaterEqual(global_report["after"]["mean_normalized_entropy"], .6 - 1e-6)

    def test_ordinary_states_are_filtered_before_the_sampling_cap(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source, output, data = root / "source.npz", root / "student.npz", root / "records.json"
            weights = np.zeros((3, 82), dtype=np.float32)
            weights[:, 0] = [50, 0, -10]
            np.savez_compressed(source, weights=weights, obs_size=82)
            # A global two-state sample would select only the two endpoints,
            # skipping the ordinary state at the center of this trajectory.
            observations = [observation(choice=True)] * 10
            observations[5] = observation()
            steps = [{"p": 0, "l": [0, 1, 2],
                      "o": base64.b64encode((obs * 255).astype(np.uint8)).decode()} for obs in observations]
            data.write_text(json.dumps([{"kind": "self", "trajectory": steps}]))
            report = calibrate_checkpoint(source, data, output, scope="ordinary", target_entropy=.3, max_states=2)
            self.assertEqual(report["ordinary_sampled_states"], 1)
            self.assertEqual(report["other_sampled_states"], 2)
            self.assertEqual(report["development_data"]["ordinary_choice_states"], 1)
            self.assertGreaterEqual(report["ordinary_after"]["mean_normalized_entropy"], .3 - 1e-10)

    def test_campaign_saves_temperature_and_evaluates_metadata_only_initializer_change(self):
        class TemperedLearner(UpdatingLearner):
            def __init__(self, *args, **kwargs):
                super().__init__(*args, **kwargs)
                self.obs_size = 82
                self.weights = np.zeros((2, 82), dtype=np.float32)
                self.ordinary_action_temperature = 5.0

        def evaluate(task):
            return {"opponent": task["opponent"], "games": 18, "valid_games": 18,
                    "wins": 9, "draws": 0, "score": .5, "invalid_games": 0, "paired_samples": 9,
                    "score_interval": [.1, .9], "confidence": task["confidence"], "panel_id": task["panel"]["panel_id"]}

        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            champion, run = root / "champion.npz", root / "run"
            np.savez_compressed(champion, weights=np.zeros((2, 82), dtype=np.float32), obs_size=82, hidden=0)
            argv = ["campaign.py", "--iterations", "2", "--workers", "1", "--games-per-iteration", "2",
                    "--obs-size", "82", "--self-fraction", "1", "--greedy-fraction", "0", "--oracle-fraction", "0",
                    "--eval-games", "18", "--run-dir", str(run), "--champion-weights", str(champion)]
            client = RecordingClient()
            with (patch("sys.argv", argv), patch.object(campaign, "Learner", TemperedLearner),
                  patch.object(campaign.multiprocessing, "Pool", InlinePool),
                  patch.object(campaign, "_evaluate_chunk", side_effect=evaluate),
                  patch.object(campaign, "source_metadata", return_value={"source_sha256": "test"}),
                  patch.dict(campaign._WORKER, {"client": client, "max_steps": 500}, clear=True),
                  contextlib.redirect_stdout(io.StringIO())):
                campaign.main()
            control = json.loads((run / "evaluations/student-initial.json").read_text())
            self.assertEqual(control["artifact"]["ordinary_action_temperature"], 5)
            self.assertEqual(control["artifact"]["weights_sha256"], control["incumbent_artifact"]["weights_sha256"])
            for checkpoint in (run / "checkpoints").glob("iter-*.npz"):
                self.assertEqual(checkpoint_metadata(checkpoint)["ordinary_action_temperature"], 5)

    def test_execution_temperature_multiplier_scales_upload_without_changing_identity(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            tempered = root / "tempered.npz"
            save(tempered, 5)
            client = RecordingClient()
            _, metadata = load_checkpoint(client, tempered)
            base_hash = metadata["policy_sha256"]
            self.assertEqual(client.uploads[-1]["ordinary_action_temperature"], 5)
            self.assertNotIn("execution_temperature_multiplier", metadata)
            policy, metadata = load_checkpoint(client, tempered, execution_temperature_multiplier=0.5)
            self.assertEqual(client.uploads[-1]["ordinary_action_temperature"], 2.5)
            self.assertEqual(metadata["execution_temperature_multiplier"], 0.5)
            self.assertEqual(metadata["effective_ordinary_action_temperature"], 2.5)
            # The stored artifact identity is execution-invariant.
            self.assertEqual(metadata["policy_sha256"], base_hash)
            self.assertNotIn("mulliganTemperature", policy)
            calibrated = root / "calibrated.npz"
            np.savez_compressed(calibrated, weights=np.zeros((3, 82), dtype=np.float32), obs_size=82,
                                hidden=0, action_encoding_version=2,
                                ordinary_action_temperature=5.0, mulligan_temperature=12.5)
            policy, metadata = load_checkpoint(client, calibrated, execution_temperature_multiplier=0.5)
            # The opening choice is not an ordinary action: the mulligan
            # temperature passes through untouched.
            self.assertEqual(policy["mulliganTemperature"], 12.5)
            self.assertEqual(metadata["mulligan_temperature"], 12.5)
            for invalid in (0, -1, float("nan"), float("inf")):
                with self.assertRaises(ValueError):
                    load_checkpoint(client, tempered, execution_temperature_multiplier=invalid)
            plain = root / "plain.npz"
            save(plain)
            with self.assertRaises(ValueError):
                load_checkpoint(client, plain, execution_temperature_multiplier=0.5)

    def test_eval_ladder_records_execution_multipliers_for_both_arms(self):
        fake_client = RecordingClient()
        fake_client.ping = lambda: None
        fake_client.info = lambda: {"observationShape": [82], "actionSpaceSize": 3}

        class FakeBridge:
            def __enter__(self):
                return fake_client

            def __exit__(self, *args):
                return False

        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            weights = root / "same.npz"
            save(weights, 5)
            output = root / "report.json"
            argv = ["eval_ladder.py", "--weights", str(weights), "--vs-weights", str(weights),
                    "--opponents", "", "--games", "18", "--seed", "exec-test",
                    "--execution-temperature-multiplier", "0.5", "--output", str(output)]
            with patch("sys.argv", argv), patch("eval_ladder.BridgeClient", FakeBridge):
                eval_ladder.main()
            report = json.loads(output.read_text())
            self.assertEqual(report["policy_mode"]["execution_temperature_multiplier"], 0.5)
            self.assertEqual(report["policy_mode"]["incumbent_execution_temperature_multiplier"], 1.0)
            self.assertEqual(report["candidate"]["execution_temperature_multiplier"], 0.5)
            self.assertNotIn("execution_temperature_multiplier", report["incumbent"])
            uploads = fake_client.uploads
            self.assertEqual(uploads[0]["ordinary_action_temperature"], 2.5)
            self.assertEqual(uploads[1]["ordinary_action_temperature"], 5)


def mulligan_fixture():
    """The bridge's opening mulligan decision and how it sampled it
    (tests/mulligan-temperature.test.ts keeps the file in step with the bridge)."""
    return json.loads(MULLIGAN_FIXTURE.read_text())


def opening_transition(case):
    opening = case["opening"]
    legal = np.asarray(opening["legal"], dtype=np.int64)
    observation = np.frombuffer(base64.b64decode(opening["observation"]), dtype=np.uint8).astype(np.float32) / 255.0
    return observation, legal, {"o": opening["observation"], "actionEncodingVersion": opening["action_encoding_version"]}


def opening_policy(fixture, temperature, kind="linear"):
    """The fixture's policy: only keepHand scores, and only through the
    setup-phase feature, so every opening state has the same two logits."""
    slots, keep = fixture["slots"]["keepHand"] + 1, fixture["slots"]["keepHand"]
    score = fixture["keep_hand_score"]
    if kind == "linear":
        policy = LinearSoftmaxPolicy(fixture["obs_size"], slots, 1, lr=0.5, mulligan_temperature=temperature)
        policy.weights.fill(0)
        policy.weights[keep, SETUP_PHASE_INDEX] = score
    else:
        policy = MLPPolicy(fixture["obs_size"], slots, 2, 1, 0.5, mulligan_temperature=temperature)
        policy.w1[0, SETUP_PHASE_INDEX] = 1
        policy.w2[keep, 0] = score
    return policy


def bridge_frequency(case, slot):
    return case["sampled"].get(str(slot), 0) / case["decisions"]


class MulliganTemperatureTests(unittest.TestCase):
    """The bridge samples opening choices from logits divided by the
    checkpoint's mulligan temperature. The learner must describe, differentiate
    and bound that same distribution."""

    def test_opening_decision_is_recognized_from_the_bridge_legal_set(self):
        fixture = mulligan_fixture()
        later = np.asarray(fixture["cases"][0]["later"]["legal"], dtype=np.int64)
        observation, legal, _ = opening_transition(fixture["cases"][0])
        self.assertEqual(MULLIGAN_DECISION_SLOTS, {fixture["slots"]["mulligan"], fixture["slots"]["keepHand"]})
        self.assertTrue(is_mulligan_decision(legal))
        self.assertFalse(is_mulligan_decision(later))
        self.assertFalse(is_ordinary_action_observation(observation))
        self.assertEqual(action_temperature(observation, 1, legal=legal, mulligan_temperature=12.5), 12.5)
        self.assertEqual(action_temperature(observation, 1, legal=later, mulligan_temperature=12.5), 1)
        # Without the legal set, or without a calibrated checkpoint, nothing changes.
        self.assertEqual(action_temperature(observation, 1, mulligan_temperature=12.5), 1)
        self.assertEqual(action_temperature(observation, 1, legal=legal), 1)

    def test_probabilities_match_the_bridge_sampler_for_both_layers(self):
        fixture = mulligan_fixture()
        for kind in ("linear", "mlp"):
            for case in fixture["cases"]:
                temperature = case["mulligan_temperature"]
                observation, legal, _ = opening_transition(case)
                policy = opening_policy(fixture, temperature, kind)
                probs = policy.probs(observation, legal)
                np.testing.assert_allclose(np.exp(policy.log_probs(observation, legal)), probs, rtol=1e-12, atol=1e-15)
                for slot, count in case["sampled"].items():
                    probability = probs[int(np.flatnonzero(legal == int(slot))[0])]
                    expected = probability * case["decisions"]
                    tolerance = 4 * np.sqrt(expected * (1 - probability)) + 0.5
                    with self.subTest(kind=kind, temperature=temperature, slot=slot):
                        self.assertLessEqual(abs(count - expected), tolerance)
                        if temperature != 1:
                            # The untempered policy is not the sampler the bridge ran.
                            untempered = opening_policy(fixture, 1, kind).probs(observation, legal)
                            untempered_count = untempered[int(np.flatnonzero(legal == int(slot))[0])] * case["decisions"]
                            self.assertGreater(abs(untempered_count - count), tolerance)

    def test_gradient_matches_finite_difference_at_the_opening(self):
        fixture = mulligan_fixture()
        observation, legal, _ = opening_transition(fixture["cases"][0])
        keep, mulligan = fixture["slots"]["keepHand"], fixture["slots"]["mulligan"]
        states = [(observation, legal, keep), (observation, legal, mulligan)]
        advantages = np.array([1.0, -0.6], dtype=np.float32)
        for kind in ("linear", "mlp"):
            with self.subTest(kind=kind):
                policy = opening_policy(fixture, 12.5, kind)

                def objective():
                    total = sum(float(advantage) * policy.log_probs(obs, actions)[np.flatnonzero(actions == action)[0]]
                                for (obs, actions, action), advantage in zip(states, advantages, strict=True))
                    return total / len(states) if kind == "mlp" else total

                hidden = policy.hidden * policy.obs_size if kind == "mlp" else 0
                width = policy.hidden if kind == "mlp" else policy.obs_size
                groups = ([(policy.weights[keep], keep * width), (policy.weights[mulligan], mulligan * width)]
                          if kind == "linear" else
                          [(policy.w1[0], 0), (policy.w2[keep], hidden + keep * width),
                           (policy.w2[mulligan], hidden + mulligan * width)])
                flat = policy.weights.reshape(-1)
                numerical = {}
                for parameter, base in groups:
                    for index in range(parameter.size):
                        flat_index = base + index
                        value = flat[flat_index]
                        flat[flat_index] = value + 1e-3
                        upper = objective()
                        flat[flat_index] = value - 1e-3
                        lower = objective()
                        flat[flat_index] = value
                        numerical[flat_index] = (upper - lower) / 2e-3
                before = policy.weights.copy()
                policy.reinforce_update(states, advantages)
                changed = ((policy.weights - before) / policy.lr).reshape(-1)
                expected = np.zeros_like(changed)
                for flat_index, value in numerical.items():
                    expected[flat_index] = value
                np.testing.assert_allclose(changed, expected, rtol=3e-3, atol=3e-5)

    def test_bounded_update_measures_kl_against_the_sampling_distribution(self):
        fixture = mulligan_fixture()
        observation, legal, _ = opening_transition(fixture["cases"][0])
        keep = fixture["slots"]["keepHand"]
        temperature = 12.5
        policy = opening_policy(fixture, temperature)

        def proposal(transitions, advantage, clip=None):
            policy.weights[keep, SETUP_PHASE_INDEX] = 30.0
            return 24.0

        def divergence(scale, at):
            """KL(old → new) of the opening choice after `scale` of the proposal."""
            old = 1 / (1 + np.exp(-fixture["keep_hand_score"] / at))
            new = 1 / (1 + np.exp(-(fixture["keep_hand_score"] + scale * (30.0 - fixture["keep_hand_score"])) / at))
            return old * np.log(old / new) + (1 - old) * np.log((1 - old) / (1 - new))

        # Raising keepHand's score from 6 to 30 is a 0.32-nat move on the
        # policy the bridge samples (T=12.5) but only 0.06 nats at T=1. Under
        # a 0.06 bound it must be refused, and the weights restored.
        self.assertGreater(divergence(1, temperature), 0.06)
        self.assertLess(divergence(1, 1), 0.06)
        with patch.object(policy, "reinforce_update", proposal):
            refused = bounded_reinforce_update(policy, [(observation, legal, keep)], 1.0,
                                               max_update_kl=0.06, max_state_kl_multiplier=20, max_backtracks=0)
        self.assertTrue(refused["rejected"])
        self.assertEqual(refused["reason"], "kl_limit")
        np.testing.assert_array_equal(policy.weights[keep], opening_policy(fixture, temperature).weights[keep])
        # With room to backtrack it is shrunk until it fits, and the KL it
        # reports is the tempered one at the accepted scale.
        with patch.object(policy, "reinforce_update", proposal):
            update = bounded_reinforce_update(policy, [(observation, legal, keep)], 1.0,
                                              max_update_kl=0.01, max_state_kl_multiplier=20)
        self.assertEqual((update["accepted"], update["backtracks"], update["accepted_scale"]), (True, 3, 0.125))
        self.assertGreater(divergence(0.25, temperature), 0.01)
        self.assertAlmostEqual(update["max_kl"], divergence(0.125, temperature), places=12)
        self.assertAlmostEqual(update["by_decision"]["other_choices"]["max_kl"], divergence(0.125, temperature), places=12)
        self.assertNotAlmostEqual(update["max_kl"], divergence(0.125, 1), places=4)

    def test_resumed_learner_trains_the_distribution_the_bridge_sampled(self):
        fixture = mulligan_fixture()
        case = next(item for item in fixture["cases"] if item["mulligan_temperature"] == 4)
        observation, legal, step = opening_transition(case)
        keep, mulligan = fixture["slots"]["keepHand"], fixture["slots"]["mulligan"]
        weights = np.zeros((fixture["action_space_size"], fixture["obs_size"]), dtype=np.float32)
        weights[keep, SETUP_PHASE_INDEX] = fixture["keep_hand_score"]
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "opening.npz"
            np.savez_compressed(path, weights=weights, obs_size=fixture["obs_size"], hidden=0,
                                action_encoding_version=step["actionEncodingVersion"], mulligan_temperature=4)
            learner = campaign.Learner(str(path), seed=1, lr=0.5, obs_size=fixture["obs_size"])
        self.assertEqual((learner.mulligan_temperature, learner.policy.mulligan_temperature), (4, 4))
        probs = learner.policy.probs(observation, legal)
        position = int(np.flatnonzero(legal == keep)[0])
        self.assertLessEqual(abs(probs[position] - bridge_frequency(case, keep)), 0.05)
        # One game: seat 0 kept and won, seat 1 threw back and lost. With
        # advantages +1 and -1 the two REINFORCE steps add up to exactly
        # lr / T on each opening row, whatever the probabilities are.
        game = {"kind": "self", "seed": "opening", "returns": [1.0, -1.0], "trajectory": [
            {**step, "p": 0, "l": legal.tolist(), "a": keep},
            {**step, "p": 1, "l": legal.tolist(), "a": mulligan},
        ]}
        audit = []
        before = learner.policy.weights.copy()
        learner.learn_iteration([game], audit=audit)
        expected = np.zeros_like(weights)
        expected[keep] = learner.policy.lr / 4 * observation
        expected[mulligan] = -learner.policy.lr / 4 * observation
        np.testing.assert_allclose(learner.policy.weights - before, expected, rtol=1e-5, atol=1e-7)
        self.assertEqual({entry["mulligan_temperature"] for entry in audit}, {4})

    def test_mulligan_metadata_is_validated_and_legacy_tools_refuse_it(self):
        self.assertEqual(checkpoint_mulligan_temperature({}), 1.0)
        self.assertEqual(checkpoint_mulligan_temperature({"mulligan_temperature": np.float32(2)}), 2)
        for invalid in (True, "2", [2], 0.5, np.nan, np.inf):
            with self.subTest(value=invalid), self.assertRaisesRegex(ValueError, "mulligan_temperature"):
                checkpoint_mulligan_temperature({"mulligan_temperature": invalid})
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            calibrated = root / "calibrated.npz"
            np.savez_compressed(calibrated, weights=np.zeros((2, 82), dtype=np.float32), obs_size=82, hidden=0,
                                mulligan_temperature=2)
            self.assertEqual(checkpoint_metadata(calibrated)["mulligan_temperature"], 2)
            with self.assertRaisesRegex(ValueError, "mulligan temperature"):
                policy_vs_expert.load_weights(str(calibrated))
            with patch("sys.argv", ["distill_expert.py", "--init-weights", str(calibrated),
                                    "--out", str(root / "distilled")]):
                with self.assertRaisesRegex(ValueError, "mulligan temperature"):
                    distill_expert.main()

    def test_calibration_reports_the_tempered_opening_distribution(self):
        fixture = mulligan_fixture()
        observation, legal, step = opening_transition(fixture["cases"][1])
        keep, mulligan = fixture["slots"]["keepHand"], fixture["slots"]["mulligan"]
        weights = np.zeros((keep + 1, fixture["obs_size"]), dtype=np.float32)
        weights[keep, SETUP_PHASE_INDEX] = fixture["keep_hand_score"]
        logits = policy_logits(weights, fixture["obs_size"], 0, [(observation, legal)], mulligan_temperature=4)
        np.testing.assert_allclose(logits[0], [0, fixture["keep_hand_score"] / 4])
        ordinary = observation.copy()
        ordinary[SETUP_PHASE_INDEX], ordinary[3] = 0, 1
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source, output, data = root / "source.npz", root / "student.npz", root / "records.json"
            np.savez_compressed(source, weights=weights, obs_size=fixture["obs_size"], mulligan_temperature=4)
            encode = lambda obs: base64.b64encode(np.rint(obs * 255).astype(np.uint8)).decode()  # noqa: E731
            steps = [{"p": 0, "l": legal.tolist(), "a": keep, "o": step["o"]},
                     {"p": 0, "l": [0, 1, 2], "a": 0, "o": encode(ordinary)}]
            data.write_text(json.dumps([{"kind": "self", "trajectory": steps}]))
            report = calibrate_checkpoint(source, data, output, scope="ordinary", target_entropy=.3)
        keep_probability = 1 / (1 + np.exp(-fixture["keep_hand_score"] / 4))
        entropy = -keep_probability * np.log(keep_probability) - (1 - keep_probability) * np.log(1 - keep_probability)
        self.assertEqual(report["other_sampled_states"], 1)
        self.assertAlmostEqual(report["other_before"]["mean_entropy_nats"], entropy, places=5)
        self.assertTrue(report["other_probabilities_unchanged"])


if __name__ == "__main__":
    unittest.main()
