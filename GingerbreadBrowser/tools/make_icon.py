#!/usr/bin/env python3
"""Uygulama simgesini (ic_launcher.png) üretir. Gereksinim: pip install pillow

Çıktılar app/src/main/res/drawable-{mdpi,hdpi,xhdpi}/ic_launcher.png
"""
import os
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
RES = os.path.join(HERE, "..", "app", "src", "main", "res")

BG = (139, 69, 19, 255)      # zencefil kurabiyesi kahvesi
FG = (255, 248, 231, 255)    # krema
SUPER = 4                    # kenar yumuşatma için büyük ölçekte çiz
MASTER = 192 * SUPER


def draw_master():
    img = Image.new("RGBA", (MASTER, MASTER), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # Yuvarlatılmış kare arka plan
    radius = int(MASTER * 0.22)
    d.rounded_rectangle([0, 0, MASTER - 1, MASTER - 1], radius=radius, fill=BG)

    # "G" harfi: halka + orta çubuk (sağ üstte açıklık bırakılır)
    cx = cy = MASTER // 2
    r = int(MASTER * 0.30)
    w = int(MASTER * 0.11)
    box = [cx - r, cy - r, cx + r, cy + r]
    # PIL açıları saat yönünde ve 0° = 3 saat. 20°'den 340°'ye kadar çiz (sağ taraf açık).
    d.arc(box, start=20, end=340, fill=FG, width=w)
    # Orta çubuk
    bar_left = cx + int(r * 0.10)
    bar_right = cx + r - w // 2
    bar_top = cy - w // 2
    bar_bottom = cy + w // 2
    d.rectangle([bar_left, bar_top, bar_right, bar_bottom], fill=FG)
    # Alt kısımda sağdan yukarı inen kısa dikey çizgi ile G'nin sağ ayağını kapat
    d.rectangle([cx + r - w, cy, cx + r, cy + int(r * 0.55)], fill=FG)
    return img


def main():
    master = draw_master()
    for folder, size in (("drawable-mdpi", 48), ("drawable-hdpi", 72), ("drawable-xhdpi", 96)):
        out_dir = os.path.join(RES, folder)
        os.makedirs(out_dir, exist_ok=True)
        master.resize((size, size), Image.LANCZOS).save(os.path.join(out_dir, "ic_launcher.png"), optimize=True)
        print("yazildi:", os.path.normpath(os.path.join(out_dir, "ic_launcher.png")))


if __name__ == "__main__":
    main()
