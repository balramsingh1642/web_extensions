"""Scaffold a new Manifest V3 extension from templates/mv3-starter."""

from __future__ import annotations

import argparse
import re
from pathlib import Path

from generate_icons import generate_extension_icons

ROOT = Path(__file__).resolve().parent.parent
TEMPLATE_DIR = ROOT / "templates" / "mv3-starter"
EXTENSIONS_DIR = ROOT / "extensions"


def sanitize_slug(value: str) -> str:
    slug = re.sub(r"[^a-z0-9-]+", "-", value.lower()).strip("-")
    if not slug:
        raise ValueError("Slug must contain alphanumeric characters")
    return slug


def create_extension(
    name: str,
    slug: str,
    description: str,
    badge: str,
    color: str,
) -> Path:
    dest = EXTENSIONS_DIR / slug
    if dest.exists():
        raise FileExistsError(f"Extension already exists: {dest}")

    dest.mkdir(parents=True, exist_ok=False)
    for src in TEMPLATE_DIR.rglob("*"):
        if src.is_dir():
            continue
        rel = src.relative_to(TEMPLATE_DIR)
        out = dest / rel
        out.parent.mkdir(parents=True, exist_ok=True)
        content = src.read_text(encoding="utf-8")
        content = (
            content.replace("{{NAME}}", name)
            .replace("{{SLUG}}", slug)
            .replace("{{DESCRIPTION}}", description[:132])
            .replace("{{BADGE}}", badge[:2].upper())
            .replace("{{COLOR}}", color)
        )
        out.write_text(content, encoding="utf-8")

    generate_extension_icons(dest / "icons", text=badge, bg_top=color, bg_bottom=color)
    return dest


def main() -> int:
    parser = argparse.ArgumentParser(description="Create a new browser extension from template")
    parser.add_argument("--name", required=True, help="Display name of the extension")
    parser.add_argument("--slug", help="Folder slug (defaults to kebab-case of name)")
    parser.add_argument(
        "--description",
        default="A lightweight, privacy-first browser utility extension.",
        help="Short description (<= 132 chars for Web Store)",
    )
    parser.add_argument("--badge", help="1-2 letter badge for generated icon")
    parser.add_argument("--color", default="#5B5FF6", help="Primary hex accent color")
    args = parser.parse_args()

    slug = sanitize_slug(args.slug or args.name)
    badge = args.badge or "".join(w[0] for w in args.name.split()[:2]) or "EX"
    dest = create_extension(args.name, slug, args.description, badge, args.color)
    print(f"Created extension at {dest.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
