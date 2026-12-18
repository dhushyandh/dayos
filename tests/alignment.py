import runpy
from pathlib import Path

aligned = runpy.run_path(str(Path(__file__).resolve().parents[1] / "scripts/check-apk.py"))["aligned"]
valid = "  LOAD 0x000000 0x004000 0x0000 0x200 0x200 R E 0x4000"
assert aligned(valid)
assert not aligned("")
assert not aligned(valid + "\n LOAD 0x0 0x0 0 0 0 R 0x1000")
assert not aligned(valid.replace("0x004000", "0x005000"))
print("PASS 16 KiB alignment report fixtures")
