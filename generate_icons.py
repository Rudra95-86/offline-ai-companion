#!/usr/bin/env python3
"""
generate_icons.py
Run this once to create the PWA icon PNGs from the SVG.

Usage:
    pip install cairosvg  (or: pip install Pillow)
    python scripts/generate_icons.py

Output:
    frontend/public/icons/icon-192.png
    frontend/public/icons/icon-512.png
"""

import sys
from pathlib import Path

SVG_PATH    = Path(__file__).parent.parent / "public" / "icons" / "icon.svg"
ICONS_DIR   = Path(__file__).parent.parent / "public" / "icons"
ICONS_DIR.mkdir(parents=True, exist_ok=True)


def generate_with_cairosvg():
    import cairosvg
    for size in [192, 512]:
        out = ICONS_DIR / f"icon-{size}.png"
        cairosvg.svg2png(url=str(SVG_PATH), write_to=str(out),
                         output_width=size, output_height=size)
        print(f"  ✓ {out.name}")


def generate_with_pillow():
    """Fallback: draw a simple icon in Pillow without cairosvg."""
    from PIL import Image, ImageDraw, ImageFont

    for size in [192, 512]:
        img  = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        draw = ImageDraw.Draw(img)

        # Rounded background
        radius = size // 5
        draw.rounded_rectangle([0, 0, size-1, size-1], radius=radius, fill="#1a1410")

        # Book shape
        m = size // 10
        bx1, by1 = m*2, m*2
        bx2, by2 = size - m*2, size - m*2
        draw.rounded_rectangle([bx1, by1, bx2, by2], radius=m//2, fill="#c94f1e")

        # Spine
        draw.rounded_rectangle([bx1, by1, bx1+m, by2], radius=m//4, fill="#8b3010")

        # Lines
        lx1, lx2 = bx1 + m + m//2, bx2 - m//2
        for i, ly in enumerate([by1+m, by1+m*2, by1+m*3]):
            w = lx2 - lx1 if i < 2 else (lx2 - lx1) * 3 // 4
            draw.rounded_rectangle([lx1, ly, lx1+w, ly+m//2], radius=2, fill="white")

        # AI badge
        cx, cy, cr = size - m*2, m*2, m
        draw.ellipse([cx-cr, cy-cr, cx+cr, cy+cr], fill="#e8763d")

        out = ICONS_DIR / f"icon-{size}.png"
        img.save(str(out), "PNG")
        print(f"  ✓ {out.name}")


if __name__ == "__main__":
    print("Generating PWA icons…")
    try:
        generate_with_cairosvg()
        print("Done (cairosvg)")
    except ImportError:
        print("cairosvg not found, using Pillow fallback…")
        try:
            generate_with_pillow()
            print("Done (Pillow)")
        except Exception as e:
            print(f"Error: {e}")
            print("Install cairosvg:  pip install cairosvg")
            sys.exit(1)
