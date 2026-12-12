"""Pure-Python PNG icon generator for browser extensions (16, 48, 128 px).

Generates clean rounded-square PNG icons with optional centered badge letter/glyphs
using only the Python standard library (zlib + struct).
"""

from __future__ import annotations

import math
import os
import struct
import zlib
from pathlib import Path
from typing import Iterable, Tuple

RGBA = Tuple[int, int, int, int]

# Simple 5x7 bitmap font for crisp icon monograms
FONT_5X7 = {
    "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    "B": ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
    "C": ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
    "D": ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
    "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    "F": ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
    "G": ["01111", "10000", "10000", "10111", "10001", "10001", "01111"],
    "H": ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
    "I": ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
    "L": ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
    "M": ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
    "N": ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    "P": ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
    "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
    "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    "V": ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
    "W": ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
    "X": ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
    "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
}


def hex_to_rgba(hex_color: str, alpha: int = 255) -> RGBA:
    color = hex_color.lstrip("#")
    return (
        int(color[0:2], 16),
        int(color[2:4], 16),
        int(color[4:6], 16),
        alpha,
    )


def _png_chunk(tag: bytes, data: bytes) -> bytes:
    return (
        struct.pack(">I", len(data))
        + tag
        + data
        + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
    )


def encode_png(width: int, height: int, pixels: list[RGBA]) -> bytes:
    raw = bytearray()
    for y in range(height):
        raw.append(0)  # filter type 0
        row_start = y * width
        for r, g, b, a in pixels[row_start : row_start + width]:
            raw.extend((r, g, b, a))

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    idat = zlib.compress(bytes(raw), level=9)
    return (
        b"\x89PNG\r\n\x1a\n"
        + _png_chunk(b"IHDR", ihdr)
        + _png_chunk(b"IDAT", idat)
        + _png_chunk(b"IEND", b"")
    )


def _rounded_rect_alpha(x: float, y: float, size: int, radius: float) -> float:
    """Return coverage in [0, 1] for an anti-aliased rounded square."""
    margin = size * 0.06
    x0, y0 = margin, margin
    x1, y1 = size - margin, size - margin
    cx = min(max(x, x0 + radius), x1 - radius)
    cy = min(max(y, y0 + radius), y1 - radius)
    dist = math.hypot(x - cx, y - cy) - radius
    # Smooth 1px edge
    return min(max(0.5 - dist, 0.0), 1.0)


def _blend(bg: RGBA, fg: RGBA, alpha_scale: float = 1.0) -> RGBA:
    a = (fg[3] / 255.0) * alpha_scale
    inv = 1.0 - a
    return (
        int(round(fg[0] * a + bg[0] * inv)),
        int(round(fg[1] * a + bg[1] * inv)),
        int(round(fg[2] * a + bg[2] * inv)),
        max(bg[3], int(round(255 * a))),
    )


def render_badge_icon(
    size: int,
    bg_top: str,
    bg_bottom: str,
    text: str,
    fg_color: str = "#FFFFFF",
) -> bytes:
    top = hex_to_rgba(bg_top)
    bot = hex_to_rgba(bg_bottom)
    fg = hex_to_rgba(fg_color)
    radius = size * 0.22
    pixels: list[RGBA] = [(0, 0, 0, 0)] * (size * size)

    for y in range(size):
        t = y / max(size - 1, 1)
        row_color = (
            int(top[0] + (bot[0] - top[0]) * t),
            int(top[1] + (bot[1] - top[1]) * t),
            int(top[2] + (bot[2] - top[2]) * t),
            255,
        )
        for x in range(size):
            cov = _rounded_rect_alpha(x + 0.5, y + 0.5, size, radius)
            if cov > 0:
                pixels[y * size + x] = (
                    row_color[0],
                    row_color[1],
                    row_color[2],
                    int(round(255 * cov)),
                )

    glyphs = [FONT_5X7[ch] for ch in text.upper() if ch in FONT_5X7][:2]
    if glyphs:
        glyph_w = 5
        glyph_h = 7
        gap = 1 if len(glyphs) > 1 else 0
        total_w = len(glyphs) * glyph_w + gap
        scale = max(1.0, (size * 0.56) / max(total_w, glyph_h))
        draw_w = total_w * scale
        draw_h = glyph_h * scale
        start_x = (size - draw_w) / 2.0
        start_y = (size - draw_h) / 2.0

        for idx, glyph in enumerate(glyphs):
            gx_offset = idx * (glyph_w + gap)
            for gy in range(glyph_h):
                for gx in range(glyph_w):
                    if glyph[gy][gx] != "1":
                        continue
                    px0 = int(math.floor(start_x + (gx_offset + gx) * scale))
                    px1 = int(math.ceil(start_x + (gx_offset + gx + 1) * scale))
                    py0 = int(math.floor(start_y + gy * scale))
                    py1 = int(math.ceil(start_y + (gy + 1) * scale))
                    for py in range(max(0, py0), min(size, py1)):
                        for px in range(max(0, px0), min(size, px1)):
                            pixels[py * size + px] = _blend(pixels[py * size + px], fg)

    return encode_png(size, size, pixels)


def render_ocr_icon(size: int) -> bytes:
    """Render a scanner/crop-frame icon matching OCR - Image Reader."""
    bg = (0, 0, 0, 0)
    blue = hex_to_rgba("#1D75B8")
    pixels: list[RGBA] = [bg] * (size * size)

    def fill_rect(x0: float, y0: float, x1: float, y1: float, color: RGBA) -> None:
        for y in range(max(0, int(round(y0))), min(size, int(round(y1)))):
            for x in range(max(0, int(round(x0))), min(size, int(round(x1)))):
                pixels[y * size + x] = color

    pad = size * 0.1
    thick = max(1.5, size * 0.1)
    arm = size * 0.25

    # Top-left bracket
    fill_rect(pad, pad, pad + arm, pad + thick, blue)
    fill_rect(pad, pad, pad + thick, pad + arm, blue)
    # Top-right bracket
    fill_rect(size - pad - arm, pad, size - pad, pad + thick, blue)
    fill_rect(size - pad - thick, pad, size - pad, pad + arm, blue)
    # Bottom-left bracket
    fill_rect(pad, size - pad - thick, pad + arm, size - pad, blue)
    fill_rect(pad, size - pad - arm, pad + thick, size - pad, blue)
    # Bottom-right bracket
    fill_rect(size - pad - arm, size - pad - thick, size - pad, size - pad, blue)
    fill_rect(size - pad - thick, size - pad - arm, size - pad, size - pad, blue)
    # Center solid square
    inner = size * 0.28
    fill_rect(inner, inner, size - inner, size - inner, blue)

    return encode_png(size, size, pixels)


def generate_extension_icons(
    icons_dir: Path,
    text: str,
    bg_top: str = "#6366F1",
    bg_bottom: str = "#4F46E5",
    mode: str = "badge",
    sizes: Iterable[int] = (16, 48, 128),
) -> list[Path]:
    icons_dir.mkdir(parents=True, exist_ok=True)
    written: list[Path] = []
    for size in sizes:
        out_path = icons_dir / f"icon{size}.png"
        if mode == "ocr":
            data = render_ocr_icon(size)
        else:
            data = render_badge_icon(size, bg_top, bg_bottom, text)
        out_path.write_bytes(data)
        written.append(out_path)
    return written


if __name__ == "__main__":
    root = Path(__file__).resolve().parent.parent / "extensions"
    configs = [
        ("pattern-masker", "NC", "#7176FF", "#555BF6", "badge"),
        ("date-format-finder", "V3", "#6D67F6", "#4F46E5", "badge"),
        ("ocr-image-reader", "OC", "#1D75B8", "#0E5A94", "ocr"),
    ]
    for slug, text, top, bot, mode in configs:
        ext_dir = root / slug
        if ext_dir.exists():
            paths = generate_extension_icons(ext_dir / "icons", text, top, bot, mode=mode)
            print(f"Generated {len(paths)} icons for {slug}")
