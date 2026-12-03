#!/usr/bin/env python3
"""Draw the Net Worth home-screen icons. Safe to re-run."""

from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"

BG = (16, 19, 26, 255)
TRACK = (42, 48, 59, 255)
GOLD = (228, 196, 138, 255)
SAGE = (157, 204, 178, 255)
BLUE = (142, 180, 212, 255)
CLAY = (224, 179, 154, 255)


def icon(size: int, inset_ratio: float) -> Image.Image:
    image = Image.new("RGBA", (size, size), BG)
    draw = ImageDraw.Draw(image)
    center = size / 2
    radius = size * (0.5 - inset_ratio) * 0.86
    width = max(4, int(round(size * 0.078)))
    box = [center - radius, center - radius, center + radius, center + radius]
    draw.arc(box, 0, 360, fill=TRACK, width=width)

    # Pillow measures arcs clockwise from 3 o'clock. 270 is 12 o'clock.
    # Four gaps of 10 degrees, remaining sweep split 46 / 22 / 14 / 18.
    gaps = 10
    sweep = 360 - gaps * 4
    weights = (0.46, 0.22, 0.14, 0.18)
    colors = (GOLD, SAGE, BLUE, CLAY)
    start = 270
    for color, weight in zip(colors, weights, strict=True):
        end = start + sweep * weight
        draw.arc(box, start=start, end=end, fill=color, width=width)
        start = end + gaps
    return image


def save(image: Image.Image, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    image.convert("RGB").save(path, "PNG", optimize=True)


master = icon(1024, 0.06)
maskable = icon(1024, 0.2)
save(master.resize((192, 192), Image.Resampling.LANCZOS), PUBLIC / "icons" / "icon-192.png")
save(master.resize((512, 512), Image.Resampling.LANCZOS), PUBLIC / "icons" / "icon-512.png")
save(master.resize((180, 180), Image.Resampling.LANCZOS), PUBLIC / "apple-touch-icon.png")
save(master.resize((32, 32), Image.Resampling.LANCZOS), PUBLIC / "favicon-32.png")
save(maskable.resize((512, 512), Image.Resampling.LANCZOS), PUBLIC / "icons" / "icon-512-maskable.png")
print("wrote icons")
