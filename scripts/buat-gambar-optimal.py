#!/usr/bin/env python3
"""Buat varian gambar optimal Sayur Online (WebP kecil) dari aset asli.

Jalankan manual bila foto/ikon diganti: python3 scripts/buat-gambar-optimal.py
Hasil di public/images-opt/ dan public/icons-opt/ (+ .b64 untuk snapshot push).
Bubble/list/keranjang memakai 256px persegi, pop detail 448px, ikon 84px,
logo dan troli 192px. Tampilan tidak berubah, hanya byte yang turun.
"""
import base64
import glob
import os

from PIL import Image, ImageOps

ROOT = os.path.join(os.path.dirname(__file__), "..", "public")


def save(img: Image.Image, path: str, quality: int) -> int:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    img.save(path, "WEBP", quality=quality, method=6)
    with open(path, "rb") as fh:
        data = fh.read()
    with open(path + ".b64", "wb") as fh:
        fh.write(base64.b64encode(data))
    return len(data)


def main() -> None:
    total = 0
    for src in sorted(glob.glob(os.path.join(ROOT, "images", "*.jpg"))):
        name = os.path.splitext(os.path.basename(src))[0]
        img = Image.open(src).convert("RGB")
        small = ImageOps.fit(img, (256, 256), Image.LANCZOS)
        large = ImageOps.fit(img, (448, 448), Image.LANCZOS)
        total += save(small, os.path.join(ROOT, "images-opt", name + ".webp"), 70)
        total += save(large, os.path.join(ROOT, "images-opt", name + "-lg.webp"), 74)
    for src in sorted(glob.glob(os.path.join(ROOT, "icons", "*.png"))):
        name = os.path.splitext(os.path.basename(src))[0]
        limit = 192 if name in ("logo-sayur-online", "keranjang-oren") else 84
        img = Image.open(src).convert("RGBA")
        img.thumbnail((limit, limit), Image.LANCZOS)
        total += save(img, os.path.join(ROOT, "icons-opt", name + ".webp"), 88)
    print(f"total varian optimal: {total} byte")


if __name__ == "__main__":
    main()
