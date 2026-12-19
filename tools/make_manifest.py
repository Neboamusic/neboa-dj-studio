"""Generate checksums for a trusted local build, not a signature."""
from pathlib import Path
import hashlib
root=Path(__file__).resolve().parents[1]
paths=["src/hybrid.cpp","src/metadata.py","src/ports.json","lv2/neboa-hybrid.lv2/hybrid.so","lv2/neboa-hybrid.lv2/hybrid.ttl","lv2/neboa-hybrid.lv2/manifest.ttl","rack.py","station.py","patterns.py","x1_native.py","x1_led_native.py","x1-layout.json","pro_link.py","launch.sh","build.sh","clip_studio.py","verify_release.py","tools/make_manifest.py","LAYOUT.md"]
(root/"evidence").mkdir(exist_ok=True)
(root/"evidence/SHA256SUMS").write_text("".join(hashlib.sha256((root/p).read_bytes()).hexdigest()+"  "+p+"\n" for p in paths))
