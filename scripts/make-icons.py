#!/usr/bin/env python3
"""Конвертация src/icons/logo.svg в PNG 16/32/48/128 для расширения.

Квадратный холст, прозрачный фон, пропорции логотипа сохраняются (вписывание).
Зависимости: cairosvg, pillow (установлены в .venv проекта).
"""

import io
import sys
from pathlib import Path

import cairosvg
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC_SVG = ROOT / "src" / "icons" / "logo.svg"
OUT_DIR = ROOT / "src" / "icons"
SIZES = [16, 32, 48, 128]


def render_png(size: int) -> Image.Image:
    # Вписываем SVG в квадрат size x size, сохраняя пропорции
    svg_bytes = SRC_SVG.read_bytes()
    # Сначала узнаём естественные пропорции
    probe = cairosvg.svg2png(bytestring=svg_bytes)
    with Image.open(io.BytesIO(probe)) as im:
        w, h = im.size
    scale = size / max(w, h)
    new_w, new_h = max(1, round(w * scale)), max(1, round(h * scale))
    png_bytes = cairosvg.svg2png(
        bytestring=svg_bytes, output_width=new_w, output_height=new_h
    )
    logo = Image.open(io.BytesIO(png_bytes)).convert("RGBA")
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    canvas.paste(logo, ((size - new_w) // 2, (size - new_h) // 2), logo)
    return canvas


def main() -> int:
    if not SRC_SVG.exists():
        print(f"Ошибка: нет файла {SRC_SVG}", file=sys.stderr)
        return 1
    for size in SIZES:
        out = OUT_DIR / f"icon-{size}.png"
        img = render_png(size)
        img.save(out, "PNG")
        print(f"{out.name}: {img.size[0]}x{img.size[1]}")
    return 0


if __name__ == "__main__":
    sys.exit(main())