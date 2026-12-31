"""Compact old Cyberpunk campaign checkpoints without changing selected policies."""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import zipfile
from pathlib import Path

import numpy as np

RUNS = Path(__file__).resolve().parent / "runs"
ARCHIVE = "training-steps.zip"
GRACE = 7 * 86400
INITIAL = "iter-000000.npz"


def copy_checkpoint(source: str | Path, destination: Path) -> None:
    """Publish an independent copy. APFS clones share blocks until either file changes."""
    with tempfile.TemporaryDirectory(dir=destination.parent) as tmp:
        staged = Path(tmp) / "checkpoint"
        if sys.platform == "darwin":
            # cp -c requests clonefile and falls back to copying on other volumes.
            subprocess.run(["/bin/cp", "-c", Path(source).resolve(strict=True), staged], check=True)
        else:
            shutil.copyfile(source, staged)
        staged.replace(destination)


def digest(path: Path) -> str:
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def read(path: Path) -> dict:
    return json.loads(path.read_text())


def eligible(run: Path, cutoff: float, pinned: set[Path]) -> list[Path]:
    """Fail closed on legacy, partial, recently touched or inconsistent campaigns."""
    folder = run / "checkpoints"
    failed = (run / ".failed").is_file() and not (run / "completion.json").exists()
    if (folder.is_symlink() or (run / ".keep").exists()
            or (folder / ARCHIVE).exists() or not (run / "manifest.json").is_file()):
        return []
    if any(p.is_symlink() or p.stat().st_mtime > cutoff
           for p in [run, *run.iterdir(), *folder.iterdir()]):
        return []
    done = {} if failed else read(run / "completion.json")
    if not failed and (done.get("completed") is not True or done.get("source_unchanged") is not True):
        return []
    manifest = read(run / "manifest.json")
    config = manifest["config"]
    count, every = config["iterations"], config.get("eval_every", 1)
    if count <= 3 or every <= 1:
        return []
    rows = [json.loads(line) for line in (run / "campaign_log.jsonl").read_text().splitlines()]
    if failed:
        # Only logged, unevaluated updates from explicitly abandoned runs.
        count = len(rows)
    if len(rows) != count or digest(folder / INITIAL) != manifest["initial_checkpoint"]["file_sha256"]:
        return []
    for key in ("best", "candidate"):
        if failed and not (run / f"{key}.json").exists() and not (folder / f"{key}.npz").exists():
            continue
        record = read(run / f"{key}.json")
        if not record or (not failed and record != done.get(key)):
            return []
        sha = record["artifact"]["file_sha256"]
        source = folder / Path(record["path"]).name
        if digest(folder / f"{key}.npz") != sha or digest(source) != sha:
            return []
        pinned.add(source)
    result = []
    for i, row in enumerate(rows, 1):
        path = folder / f"iter-{i:06d}.npz"
        if row["iteration"] != i or not path.is_file():
            return []
        if (i <= count - 3 and i % every and path not in pinned
                and row["selection"] == {"promote": False, "reason": "evaluation_not_scheduled"}
                and row["evaluation_path"] is None and row["best_iteration"] != i
                and not (run / "evaluations" / f"{path.stem}.json").exists()):
            result.append(path)
    return result


def plans(root: Path, cutoff: float):
    pinned = {path.resolve() for path in root.rglob("*.npz") if path.is_symlink()}
    for path in root.rglob("manifest.json"):
        config = read(path).get("config", {})
        for key in ("init_weights", "league_weights", "champion_weights"):
            if config.get(key):
                pinned.add((root.parent / config[key]).resolve())
    for path in root.rglob("promotion.json"):
        for record in read(path).values():
            if isinstance(record, dict) and record.get("path"):
                pinned.add((root.parent / record["path"]).resolve())
    for file in sorted([*root.rglob("completion.json"), *root.rglob(".failed")]):
        run = file.parent
        if file.name == ".failed" and (run / "completion.json").exists():
            continue
        if run.resolve() != run or not (run / "checkpoints" / INITIAL).is_file():
            continue
        try:
            paths = eligible(run, cutoff, pinned.copy())
        except (OSError, ValueError, TypeError, KeyError) as exc:
            print(f"Skipping inconsistent campaign {run}: {exc}", file=sys.stderr)
            continue
        if paths:
            yield run, paths


def transform(data: bytes, base: np.ndarray, *, restore: bool) -> bytes:
    # XOR the bytes, not floating-point values. The same operation restores
    # every bit, including signed zeros. Keep all other NPZ metadata intact.
    with np.load(io.BytesIO(data), allow_pickle=False) as saved:
        fields = dict(saved)
    weights = fields["weights"]
    if weights.dtype != base.dtype or weights.shape != base.shape:
        raise ValueError("incompatible checkpoint")
    fields["weights"] = np.bitwise_xor(weights.view("u1"), base.view("u1")).view(base.dtype)
    buf = io.BytesIO()
    save = np.savez_compressed if restore else np.savez
    save(buf, **fields)
    return buf.getvalue()


def unpack(archive: Path, folder: Path, *, restore: bool) -> dict:
    """Verify every original NPZ hash before cleanup. Never overwrite an existing file."""
    with zipfile.ZipFile(archive) as src:
        hashes = json.loads(src.read("hashes.json"))
        if digest(folder / INITIAL) != hashes[INITIAL]:
            raise ValueError("initial checkpoint changed")
        with np.load(folder / INITIAL) as saved:
            base = saved["weights"]
        for name, sha in hashes.items():
            if name == INITIAL:
                continue
            if not re.fullmatch(r"iter-[0-9]{6,}[.]npz", name):
                raise ValueError("invalid archive member")
            data = transform(src.read(name), base, restore=True)
            if hashlib.sha256(data).hexdigest() != sha:
                raise ValueError(f"cannot reproduce {name} exactly")
            if restore:
                target = folder / name
                if target.exists() and digest(target) == sha:
                    continue
                with tempfile.NamedTemporaryFile(dir=folder) as temp:
                    temp.write(data)
                    temp.flush()
                    os.link(temp.name, target)
    return hashes


def compact(plan: tuple[Path, list[Path]]) -> int:
    run, paths = plan
    folder = run / "checkpoints"
    initial = folder / INITIAL
    # Stop if a campaign changes while this archive is built and verified.
    watched = [run, *run.iterdir(), *folder.iterdir()]

    def snapshot():
        return [(st.st_ino, st.st_mtime_ns) for st in map(Path.stat, watched)]

    original = snapshot()
    hashes = {INITIAL: digest(initial)}
    with np.load(initial) as saved:
        base = saved["weights"]
    archive = folder / ARCHIVE
    with tempfile.NamedTemporaryFile(dir=run.parent) as temp:
        with zipfile.ZipFile(temp, "w", zipfile.ZIP_DEFLATED, compresslevel=1) as out:
            for path in paths:
                data = path.read_bytes()
                hashes[path.name] = hashlib.sha256(data).hexdigest()
                out.writestr(path.name, transform(data, base, restore=False))
            out.writestr("hashes.json", json.dumps(hashes))
        temp.flush()
        os.fsync(temp.fileno())
        if unpack(Path(temp.name), folder, restore=False) != hashes:
            raise ValueError("archive inventory mismatch")
        if snapshot() != original or (run / ".keep").exists() or any(
                p.is_symlink() or digest(p) != hashes[p.name] for p in [initial, *paths]):
            raise ValueError(f"campaign changed: {run}")
        # Publish only a fully verified archive. A concurrent writer loses the link race.
        os.link(temp.name, archive)
    for path in paths:
        path.unlink()
    print(f"Verified and compacted {len(paths)} checkpoints in {run}", flush=True)
    return len(paths)


def scratch_trajectories(root: Path, cutoff: float):
    # Only the dedicated scratch directory opts into expiry. Never walk fixtures.
    scratch = root / "scratch"
    if scratch.is_symlink() or (scratch / ".keep").exists():
        return
    for path in scratch.glob("trajectories-*.jsonl"):
        if (re.fullmatch(r"trajectories-[0-9]+[.]jsonl", path.name)
                and not path.is_symlink() and path.is_file() and path.stat().st_mtime < cutoff):
            yield path


def maintain(run: Path) -> None:
    """Bound maintenance to one older campaign per successful training run."""
    if RUNS not in run.parents or RUNS.is_symlink():
        return
    cutoff = time.time() - GRACE
    try:
        for path in scratch_trajectories(RUNS, cutoff):
            path.unlink()
        plan = next(plans(RUNS, cutoff), None)
        if plan:
            compact(plan)
    except (OSError, ValueError, KeyError, TypeError, AttributeError, EOFError, zipfile.BadZipFile) as exc:
        print(f"Retention stopped: {exc}", file=sys.stderr)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=RUNS)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--apply", action="store_true")
    mode.add_argument("--restore", type=Path, metavar="CAMPAIGN")
    parser.add_argument("--workers", type=int, default=1)
    args = parser.parse_args()
    if args.workers < 1:
        parser.error("--workers must be positive")
    if args.restore:
        folder = args.restore / "checkpoints"
        unpack(folder / ARCHIVE, folder, restore=True)
        return
    root = args.root.resolve(strict=True)
    cutoff = time.time() - GRACE
    work = list(plans(root, cutoff))
    for path in scratch_trajectories(root, cutoff):
        print("Expired scratch trajectory", path)
        if args.apply:
            path.unlink()
    for run, paths in work:
        print(run, len(paths))
    print(f"{sum(len(paths) for _, paths in work)} steps in {len(work)} campaigns", flush=True)
    if args.apply:
        from concurrent.futures import ProcessPoolExecutor
        with ProcessPoolExecutor(max_workers=args.workers) as pool:
            print("Compacted", sum(pool.map(compact, work)))


if __name__ == "__main__":
    main()
