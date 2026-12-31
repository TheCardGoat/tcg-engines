"""The exported JSON spec decodes byte-for-byte like the bridge's wire format."""

from __future__ import annotations

import base64
import json
import tempfile
import unittest
from pathlib import Path

import numpy as np

from export_spec import checkpoint_to_spec, spec_weights_sha256


def save_checkpoint(directory: Path, name: str, **fields) -> Path:
    path = directory / name
    np.savez(path, **fields)
    return path


class ExportSpecTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.directory = Path(self.tmp.name)

    def test_linear_spec_decodes_to_the_saved_float32_sequence(self):
        weights = np.arange(5 * 3, dtype=np.float32) * 0.25 - 1.0
        path = save_checkpoint(
            self.directory,
            "linear.npz",
            weights=weights.reshape(5, 3),
            obs_size=np.int64(3),
            hidden=np.int64(0),
            action_encoding_version=np.int64(1),
        )
        spec = checkpoint_to_spec(path)
        self.assertEqual(spec["obsSize"], 3)
        self.assertEqual(spec["hidden"], 0)
        self.assertEqual(spec["numActions"], 5)
        # A legacy checkpoint keeps the encoding its weights were trained with.
        self.assertEqual(spec["actionEncodingVersion"], 1)
        self.assertEqual(spec["ordinaryActionTemperature"], 1.0)
        self.assertEqual(spec["mulliganTemperature"], 1.0)
        decoded = np.frombuffer(base64.b64decode(spec["weightsBase64"]), dtype="<f4")
        self.assertEqual(decoded.dtype.byteorder, "=")
        self.assertEqual(decoded.tolist(), weights.tolist())
        self.assertEqual(spec_weights_sha256(spec), spec_weights_sha256(checkpoint_to_spec(path)))
        self.assertEqual(len(decoded), 5 * 3)

    def test_mlp_spec_keeps_w1_then_w2_in_one_array(self):
        w1 = np.linspace(-1.0, 1.0, 2 * 90, dtype=np.float32).reshape(2, 90)
        w2 = np.linspace(2.0, -2.0, 4 * 2, dtype=np.float32).reshape(4, 2)
        path = save_checkpoint(
            self.directory,
            "mlp.npz",
            weights=np.concatenate([w1.ravel(), w2.ravel()]),
            obs_size=np.int64(90),
            hidden=np.int64(2),
            action_encoding_version=np.int64(2),
            ordinary_action_temperature=np.float64(151.34302367392812),
            mulligan_temperature=np.float64(2.5),
        )
        spec = checkpoint_to_spec(path)
        decoded = np.frombuffer(base64.b64decode(spec["weightsBase64"]), dtype="<f4")
        self.assertEqual(decoded.size, 2 * 90 + 4 * 2)
        self.assertTrue(np.array_equal(decoded[: 2 * 90], w1.ravel()))
        self.assertTrue(np.array_equal(decoded[2 * 90 :], w2.ravel()))
        self.assertEqual(spec["numActions"], 4)
        self.assertEqual(spec["actionEncodingVersion"], 2)
        # The default execution multiplier 1.0 keeps the stored checkpoint
        # temperatures, exactly like the bridge's load_checkpoint.
        self.assertEqual(spec["ordinaryActionTemperature"], 151.34302367392812)
        self.assertEqual(spec["mulliganTemperature"], 2.5)

    def test_execution_multiplier_scales_only_the_ordinary_temperature(self):
        weights = np.zeros(5 * 90, dtype=np.float32)
        path = save_checkpoint(
            self.directory,
            "tempered.npz",
            weights=weights.reshape(5, 90),
            obs_size=np.int64(90),
            hidden=np.int64(0),
            ordinary_action_temperature=np.float64(4.0),
            mulligan_temperature=np.float64(8.0),
        )
        scaled = checkpoint_to_spec(path, execution_temperature_multiplier=2.0)
        self.assertEqual(scaled["ordinaryActionTemperature"], 8.0)
        self.assertEqual(scaled["mulliganTemperature"], 8.0)
        with self.assertRaises(ValueError):
            checkpoint_to_spec(path, execution_temperature_multiplier=0.0)
        # The bridge itself rejects a non-unit ordinary temperature without the
        # 82-feature observation prefix, before the multiplier even applies.
        tiny = save_checkpoint(
            self.directory,
            "tiny.npz",
            weights=np.zeros(2 * 3, dtype=np.float32).reshape(2, 3),
            obs_size=np.int64(3),
            hidden=np.int64(0),
            ordinary_action_temperature=np.float64(4.0),
        )
        with self.assertRaises(ValueError):
            checkpoint_to_spec(tiny)

    def test_json_round_trip_is_a_plain_json_object(self):
        weights = np.ones(4 * 2, dtype=np.float32)
        path = save_checkpoint(
            self.directory,
            "plain.npz",
            weights=weights.reshape(4, 2),
            obs_size=np.int64(2),
            hidden=np.int64(0),
            action_encoding_version=np.int64(2),
        )
        spec = checkpoint_to_spec(path)
        parsed = json.loads(json.dumps(spec))
        self.assertEqual(
            set(parsed),
            {
                "weightsBase64",
                "obsSize",
                "hidden",
                "numActions",
                "actionEncodingVersion",
                "ordinaryActionTemperature",
                "mulliganTemperature",
            },
        )
        decoded = np.frombuffer(base64.b64decode(parsed["weightsBase64"]), dtype="<f4")
        self.assertEqual(decoded.tolist(), weights.tolist())


if __name__ == "__main__":
    unittest.main()
