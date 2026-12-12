"""Package validated extensions into clean .zip archives for Web Store upload or direct sharing."""

from __future__ import annotations

import json
import sys
import zipfile
from pathlib import Path

from validate import validate_extension

ROOT = Path(__file__).resolve().parent.parent
EXTENSIONS_DIR = ROOT / "extensions"
DIST_DIR = ROOT / "dist"

EXCLUDED_NAMES = {
    ".DS_Store",
    "Thumbs.db",
    "STORE_LISTING.md",
    "README.md",
}
EXCLUDED_SUFFIXES = {".map", ".pyc", ".log"}


def should_include(path: Path) -> bool:
    if path.name in EXCLUDED_NAMES:
        return False
    if path.name.startswith("."):
        return False
    if path.suffix in EXCLUDED_SUFFIXES:
        return False
    if "__pycache__" in path.parts or "tests" in path.parts:
        return False
    return True


def package_extension(ext_dir: Path) -> Path:
    errors, _ = validate_extension(ext_dir)
    if errors:
        raise ValueError(f"Validation failed for {ext_dir.name}: {'; '.join(errors)}")

    manifest = json.loads((ext_dir / "manifest.json").read_text(encoding="utf-8"))
    version = manifest["version"]
    DIST_DIR.mkdir(parents=True, exist_ok=True)
    out_zip = DIST_DIR / f"{ext_dir.name}-v{version}.zip"

    with zipfile.ZipFile(out_zip, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for file_path in sorted(ext_dir.rglob("*")):
            if file_path.is_file() and should_include(file_path):
                arcname = file_path.relative_to(ext_dir).as_posix()
                zf.write(file_path, arcname)

    return out_zip


def main() -> int:
    targets = sys.argv[1:]
    if targets:
        dirs = [EXTENSIONS_DIR / t for t in targets]
    else:
        dirs = sorted(p for p in EXTENSIONS_DIR.iterdir() if p.is_dir())

    if not dirs:
        print("No extensions found to package.")
        return 1

    for ext_dir in dirs:
        out_zip = package_extension(ext_dir)
        size_kb = out_zip.stat().st_size / 1024.0
        print(f"Packaged {ext_dir.name} -> {out_zip.relative_to(ROOT)} ({size_kb:.1f} KB)")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
