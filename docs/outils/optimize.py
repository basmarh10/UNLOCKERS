"""Redimensionne et compresse une image générée pour le jeu.

Usage : python -I optimize.py <entrée> <sortie> <largeur max> [rogner]
- sortie .webp : décor (qualité 82)
- sortie .png  : objet détouré (transparence conservée), rogné au contenu si « rogner »
"""
import sys
from PIL import Image

src, dst, width = sys.argv[1], sys.argv[2], int(sys.argv[3])
crop = len(sys.argv) > 4 and sys.argv[4] == "rogner"

img = Image.open(src)
img.load()
if crop and img.mode == "RGBA":
    box = img.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
    if box:
        img = img.crop(box)
if img.width > width:
    img = img.resize((width, round(img.height * width / img.width)), Image.LANCZOS)
if dst.endswith(".webp"):
    mode = "RGBA" if img.mode == "RGBA" else "RGB"
    img.convert(mode).save(dst, "WEBP", quality=82, method=6)
else:
    img.save(dst, "PNG", optimize=True)
print(dst, img.size, img.mode)
