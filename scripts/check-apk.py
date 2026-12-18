"""Fail a release if 64-bit shared libraries lack 16 KiB LOAD alignment."""
import re
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path


def aligned(report):
    loads = [line.split() for line in report.splitlines() if line.strip().startswith("LOAD ")]
    return bool(loads) and all(
        int(row[-1], 0) >= 16384 and (int(row[1], 0) - int(row[2], 0)) % 16384 == 0
        for row in loads
    )


def check(apk):
    with zipfile.ZipFile(apk) as files, tempfile.TemporaryDirectory() as folder:
        libs = [item for item in files.infolist()
                if re.fullmatch(r"lib/(arm64-v8a|x86_64)/[^/]+\.so", item.filename)]
        if not any(item.filename.startswith("lib/arm64-v8a/") for item in libs):
            raise SystemExit("Missing arm64 native libraries")
        path = Path(folder) / "library.so"
        for item in libs:
            path.write_bytes(files.read(item))
            report = subprocess.check_output(["readelf", "-lW", path], text=True)
            if not aligned(report):
                raise SystemExit("Review native library alignment for " + item.filename)
        print("Verified 64-bit LOAD alignment for", len(libs), "libraries")


if __name__ == "__main__":
    check(sys.argv[1])
