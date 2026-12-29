#!/usr/bin/env python3
"""qb লোগো থেকে PWA আইকন বানায় (সাদা OMR-শিট চিহ্ন, গোলাপি পটভূমি)।
চালান:  python3 scripts/make-icons.py
"""
from pathlib import Path

from PIL import Image, ImageDraw

PINK = "#ad1a5a"
WHITE = "#ffffff"
SRC = 32  # মূল SVG-র viewBox


def scaled(size: int, scale: float) -> int:
    return round(size * (1.0 if scale == 1.0 else 1.0))


def draw_mark(draw: ImageDraw.ImageDraw, s: int, pad: float) -> None:
    """Logo.tsx-এর চিহ্ন, pad করে (maskable safe zone-এর জন্য)।"""
    # pad = কতটা বাইরে সরানো/ছোট করা হবে (কেন্দ্রপূর্ণ)
    inner = s - pad * 2
    k = inner / SRC
    cx = lambda v: pad + v * k
    cy = lambda v: pad + v * k

    stroke = max(2, round(2.4 * k))
    # বাঁ বৃত্ত (‘q’-র ফাঁকা বৃত্ত)
    r1 = 4.4 * k
    c1 = (cx(9.8), cy(16))
    draw.ellipse(
        [c1[0] - r1, c1[1] - r1, c1[0] + r1, c1[1] + r1],
        outline=WHITE,
        width=stroke,
    )
    # দুই লম্বা রেখা
    draw.line([cx(14.2), cy(11.8), cx(14.2), cy(24.4)], fill=WHITE, width=stroke)
    draw.line([cx(17.8), cy(7.6), cx(17.8), cy(20.2)], fill=WHITE, width=stroke)
    # ডান ভরাট বৃত্ত (OMR-এর বুঝি)
    r2 = 5.6 * k
    c2 = (cx(22.2), cy(16))
    draw.ellipse(
        [c2[0] - r2, c2[1] - r2, c2[0] + r2, c2[1] + r2], fill=WHITE
    )


def make(size: int, maskable: bool = False) -> Image.Image:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    if maskable:
        # পুরো ক্যানভাস গোলাপি, চিহ্ন কেন্দ্রে ৮০% safe zone-এ
        draw.rounded_rectangle([0, 0, size - 1, size - 1], radius=0, fill=PINK)
        pad = size * 0.10
        draw_mark(draw, size, pad)
    else:
        radius = round(size * 6 / SRC)
        draw.rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=PINK)
        draw_mark(draw, size, 0)
    return img


def main() -> None:
    out = Path(__file__).resolve().parent.parent / "public" / "icons"
    out.mkdir(parents=True, exist_ok=True)
    jobs = {
        "icon-192.png": (192, False),
        "icon-512.png": (512, False),
        "icon-maskable-512.png": (512, True),
    }
    for name, (size, maskable) in jobs.items():
        path = out / name
        make(size, maskable).save(path, optimize=True)
        print(f"wrote {path} ({path.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
