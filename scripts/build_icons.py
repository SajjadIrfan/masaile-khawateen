"""
Generate PWA icons from a user-supplied source-icon.png in the repo root.

Usage:
    python scripts/build_icons.py
"""
from pathlib import Path
import sys

try:
    from PIL import Image, ImageOps
except ImportError:
    print("Pillow is required. Install with: pip install pillow")
    sys.exit(1)

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "source-icon.png"
OUT_DIR = ROOT / "icons"


def main():
    if not SRC.exists():
        print(f"Missing {SRC}. Place your square PNG at the repo root and re-run.")
        sys.exit(1)

    img = Image.open(SRC).convert("RGBA")
    w, h = img.size
    side = min(w, h)
    # Center-crop to square
    left = (w - side) // 2
    top = (h - side) // 2
    square = img.crop((left, top, left + side, top + side))

    OUT_DIR.mkdir(parents=True, exist_ok=True)

    # Standard "any" icons
    for size in (192, 512):
        out = square.resize((size, size), Image.Resampling.LANCZOS)
        out.save(OUT_DIR / f"icon-{size}.png", format="PNG")
        print(f"[OK] Generated icons/icon-{size}.png ({size}x{size})")

    # Maskable 512x512 icon with safe-zone padding matching top-left edge color
    edge_color = square.getpixel((0, 0))
    canvas = Image.new("RGBA", (512, 512), edge_color)
    inner_size = int(512 * 0.68)
    inner = square.resize((inner_size, inner_size), Image.Resampling.LANCZOS)
    offset = (512 - inner_size) // 2
    canvas.paste(inner, (offset, offset), inner)
    canvas.save(OUT_DIR / "icon-512-maskable.png", format="PNG")
    print("[OK] Generated icons/icon-512-maskable.png (512x512, safe-zone padded)")


if __name__ == "__main__":
    main()
