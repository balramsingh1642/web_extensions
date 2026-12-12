"""Validate Manifest V3 extensions for browser loading and Web Store submission."""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EXTENSIONS_DIR = ROOT / "extensions"

SEMVER_RE = re.compile(r"^\d+(\.\d+){0,3}$")


def validate_extension(ext_dir: Path) -> tuple[list[str], list[str]]:
    errors: list[str] = []
    warnings: list[str] = []

    manifest_path = ext_dir / "manifest.json"
    if not manifest_path.exists():
        return [f"Missing manifest.json in {ext_dir.name}"], warnings

    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        return [f"Invalid JSON in {ext_dir.name}/manifest.json: {exc}"], warnings

    if manifest.get("manifest_version") != 3:
        errors.append("manifest_version must be 3")

    name = manifest.get("name", "")
    if not name:
        errors.append("Missing 'name'")
    elif len(name) > 75:
        warnings.append(f"Name is {len(name)} chars (Chrome Web Store max is 75)")

    version = manifest.get("version", "")
    if not version or not SEMVER_RE.match(version):
        errors.append(f"Invalid version '{version}' (expected 1 to 4 dot-separated integers)")

    desc = manifest.get("description", "")
    if not desc:
        errors.append("Missing 'description'")
    elif len(desc) > 132:
        errors.append(f"Description is {len(desc)} chars (Chrome Web Store limit is 132)")

    icons = manifest.get("icons", {})
    for size in ("16", "48", "128"):
        rel = icons.get(size)
        if not rel:
            warnings.append(f"Missing icon size {size} in manifest.icons")
        elif not (ext_dir / rel).exists():
            errors.append(f"Icon file not found: {rel}")

    action = manifest.get("action", {})
    popup = action.get("default_popup")
    if popup and not (ext_dir / popup).exists():
        errors.append(f"Popup HTML not found: {popup}")

    bg = manifest.get("background", {})
    sw = bg.get("service_worker")
    if sw and not (ext_dir / sw).exists():
        errors.append(f"Background service worker not found: {sw}")

    options_page = manifest.get("options_page") or manifest.get("options_ui", {}).get("page")
    if options_page and not (ext_dir / options_page).exists():
        errors.append(f"Options page not found: {options_page}")

    for cs in manifest.get("content_scripts", []):
        for js_file in cs.get("js", []):
            if not (ext_dir / js_file).exists():
                errors.append(f"Content script not found: {js_file}")
        for css_file in cs.get("css", []):
            if not (ext_dir / css_file).exists():
                errors.append(f"Content stylesheet not found: {css_file}")

    # Store readiness checks
    if not (ext_dir / "STORE_LISTING.md").exists():
        warnings.append("Missing STORE_LISTING.md (recommended for Web Store upload prep)")

    return errors, warnings


def main() -> int:
    targets = sys.argv[1:]
    if targets:
        dirs = [EXTENSIONS_DIR / t for t in targets]
    else:
        dirs = sorted(p for p in EXTENSIONS_DIR.iterdir() if p.is_dir())

    if not dirs:
        print("No extensions found in extensions/")
        return 1

    has_errors = False
    for ext_dir in dirs:
        if not ext_dir.exists():
            print(f"[FAIL] {ext_dir.name}: directory does not exist")
            has_errors = True
            continue
        errors, warnings = validate_extension(ext_dir)
        if errors:
            has_errors = True
            print(f"[FAIL] {ext_dir.name}")
            for err in errors:
                print(f"  ERROR: {err}")
        else:
            print(f"[PASS] {ext_dir.name}")
        for warn in warnings:
            print(f"  WARN:  {warn}")

    return 1 if has_errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
