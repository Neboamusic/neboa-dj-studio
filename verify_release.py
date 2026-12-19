#!/usr/bin/env python3
"""Read-only integrity gate before starting NEBOA HYBRID."""
import hashlib
import json
import shutil
import subprocess
from pathlib import Path
BASE = Path(__file__).resolve().parent
def sha(p):
    h = hashlib.sha256()
    with p.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()
def verify():
    subprocess.run(["sha256sum", "--check", "--strict", "evidence/SHA256SUMS"], cwd=BASE, check=True)
    slots = json.loads((BASE / "assets/slots.json").read_text())
    assert set(slots) == {"voice-1", "voice-2", "voice-3", "loop"}, "Invalid clip manifest"
    for name, info in slots.items():
        p = BASE / "lv2/neboa-hybrid.lv2/clips" / (name + ".f32")
        frames = info["frames"]
        assert isinstance(frames, int) and 2400 <= frames <= 576000, name + ": invalid length"
        assert p.stat().st_size == frames * 4, name + ": size mismatch"
        assert sha(p) == info["clip_sha256"], name + ": checksum mismatch"
        if name == "loop":
            bpm = float(info["bpm"])
            assert 100 <= bpm <= 180 and abs(frames - round(4*60*48000/bpm)) <= 1, "Invalid loop timing"
        if "original" in info:
            original = (BASE / info["original"]).resolve(strict=True)
            assert original.is_relative_to(BASE / "assets/imports"), "Unexpected source path"
            assert sha(original) == info["source_sha256"], name + ": imported source mismatch"
        print("CLIP_OK", name)
    free = shutil.disk_usage(BASE).free
    assert free >= 1024**3, "Less than 1 GiB available"
    print("FREE_GIB", round(free/1024**3, 2))
    print("DISK_RELEASE_INTEGRITY_PASS")
if __name__ == "__main__":
    try:
        verify()
    except Exception as exc:
        raise SystemExit("INTEGRITY_BLOCKED: " + str(exc))
