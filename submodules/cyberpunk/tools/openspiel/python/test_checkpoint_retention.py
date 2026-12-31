import json
from pathlib import Path
import tempfile
import time
import unittest
from unittest.mock import patch

import numpy as np

import checkpoint_retention as retention


class CheckpointRetentionTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name).resolve()
        self.run = self.root / "example"
        self.folder = self.run / "checkpoints"
        self.folder.mkdir(parents=True)
        rows = []
        for i in range(10):
            np.savez_compressed(self.step(i), weights=np.array([-0., i], dtype="f4"),
                                hidden=2, ordinary_action_temperature=1.5)
            if i:
                rows.append(dict(iteration=i, best_iteration=0, evaluation_path=None,
                                 selection=dict(promote=False, reason="evaluation_not_scheduled")))
        (self.run / "campaign_log.jsonl").write_text("\n".join(map(json.dumps, rows)))
        self.write("manifest", dict(config=dict(iterations=9, eval_every=4),
                                    initial_checkpoint=dict(file_sha256=retention.digest(self.step(0)))))
        done = dict(completed=True, source_unchanged=True)
        for key, i in [("best", 2), ("candidate", 3)]:
            p = self.step(i)
            (self.folder / f"{key}.npz").write_bytes(p.read_bytes())
            done[key] = dict(path=str(p), artifact=dict(file_sha256=retention.digest(p)))
            self.write(key, done[key])
        self.write("completion", done)

    def write(self, name, obj):
        (self.run / f"{name}.json").write_text(json.dumps(obj))

    def step(self, i):
        return self.folder / f"iter-{i:06d}.npz"

    def plans(self):
        return list(retention.plans(self.root, time.time() + 60))

    def test_round_trip_and_pins(self):
        nested = self.root / "another"
        nested.mkdir()
        (nested / "manifest.json").write_text(json.dumps({"config": {"init_weights": str(self.step(5))}}))
        before = {p: p.read_bytes() for p in self.folder.iterdir()}
        self.assertEqual(self.plans(), [(self.run, [self.step(1), self.step(6)])])
        retention.compact(self.plans()[0])
        self.assertEqual(set(before) - set(self.folder.iterdir()), {self.step(1), self.step(6)})
        self.assertEqual(self.plans(), [])
        retention.unpack(self.folder / retention.ARCHIVE, self.folder, restore=True)
        self.assertEqual(before, {p: p.read_bytes() for p in before})

    def test_recent_incomplete_or_inconsistent_runs(self):
        self.assertFalse(list(retention.plans(self.root, time.time() - retention.GRACE)))
        (self.run / ".keep").touch()
        self.assertFalse(self.plans())
        (self.run / ".keep").unlink()
        (self.folder / "candidate.npz").write_bytes(b"changed")
        self.assertFalse(self.plans())
        (self.run / "completion.json").unlink()
        self.assertFalse(self.plans())

    def test_verification_failure_preserves_originals(self):
        plan = self.plans()[0]
        with patch.object(retention, "unpack", return_value={}):
            with self.assertRaises(ValueError):
                retention.compact(plan)
        self.assertFalse((self.folder / retention.ARCHIVE).exists())
        self.assertTrue(all(p.exists() for p in plan[1]))

    def test_restore_does_not_replace_changed_checkpoint(self):
        retention.compact(self.plans()[0])
        self.step(1).write_bytes(b"other")
        with self.assertRaises(FileExistsError):
            retention.unpack(self.folder / retention.ARCHIVE, self.folder, restore=True)
        self.assertEqual(self.step(1).read_bytes(), b"other")

    def test_explicit_failure_only(self):
        (self.run / "completion.json").unlink()
        self.assertFalse(self.plans())
        (self.run / ".failed").touch()
        self.assertEqual(self.plans()[0][1], [self.step(1), self.step(5), self.step(6)])

    def test_automatic_sweep_and_scratch_scope(self):
        scratch = self.root / "scratch"
        scratch.mkdir()
        old = scratch / "trajectories-123.jsonl"
        recent = scratch / "trajectories-456.jsonl"
        fixture = self.run / old.name
        for p in (old, fixture, scratch / "trajectories-test.jsonl"):
            p.touch()
        with (patch.object(retention, "RUNS", self.root),
              patch.object(retention.time, "time", return_value=time.time() + retention.GRACE + 60)):
            retention.maintain(self.root.parent / "other")
            self.assertTrue(old.exists())
            retention.maintain(self.root / "current")
            self.assertTrue((self.folder / retention.ARCHIVE).exists())
            self.assertFalse(old.exists())
            self.assertTrue(fixture.exists())
            self.assertTrue((scratch / "trajectories-test.jsonl").exists())
        recent.touch()
        self.assertFalse(list(retention.scratch_trajectories(self.root, time.time() - retention.GRACE)))

    def test_promotion_and_symlinks(self):
        self.write("promotion", {"promoted_checkpoint": {"path": str(self.step(1))}})
        self.assertNotIn(self.step(1), self.plans()[0][1])
        self.step(5).unlink()
        self.step(5).symlink_to(self.step(4))
        self.assertFalse(self.plans())

    def test_archive_cannot_replace_mutated_base(self):
        retention.compact(self.plans()[0])
        self.step(0).write_bytes(b"other")
        with self.assertRaisesRegex(ValueError, "initial checkpoint changed"):
            retention.unpack(self.folder / retention.ARCHIVE, self.folder, restore=True)
        self.assertFalse(self.step(1).exists())

    def test_change_during_verification_stops_cleanup(self):
        plan = self.plans()[0]
        unpack = retention.unpack

        def change_selection(*args, **kwargs):
            result = unpack(*args, **kwargs)
            self.write("best", {"iteration": 5})
            return result

        with patch.object(retention, "unpack", side_effect=change_selection):
            with self.assertRaisesRegex(ValueError, "campaign changed"):
                retention.compact(plan)
        self.assertTrue(all(path.exists() for path in plan[1]))
        self.assertFalse((self.folder / retention.ARCHIVE).exists())

    def test_checkpoint_copy_is_independent_on_write_and_replacement(self):
        src, dst = self.step(1), self.folder / "best.npz"
        original = src.read_bytes()
        retention.copy_checkpoint(str(src), dst)
        self.assertEqual(original, dst.read_bytes())
        self.assertFalse(src.samefile(dst))
        dst.write_bytes(b"new")
        self.assertEqual(original, src.read_bytes())
        retention.copy_checkpoint(src, dst)
        src.write_bytes(b"changed")
        self.assertEqual(original, dst.read_bytes())

    def test_failed_copy_preserves_existing_model(self):
        dst = self.folder / "candidate.npz"
        original = dst.read_bytes()
        with self.assertRaises(FileNotFoundError):
            retention.copy_checkpoint(self.folder / "absent.npz", dst)
        self.assertEqual(original, dst.read_bytes())

    def test_regular_copy_fallback(self):
        src, dst = self.step(2), self.folder / "incumbent.npz"
        with patch.object(retention.sys, "platform", "linux"):
            retention.copy_checkpoint(src, dst)
        self.assertEqual(src.read_bytes(), dst.read_bytes())
        self.assertFalse(src.samefile(dst))
