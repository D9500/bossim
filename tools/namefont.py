# Writes src/namefont-data.js: the letters of the game's name tags. The game draws
# a player's name in Arial 12 px without smoothing (seen 2026-12-21: the pixels of
# "Nigihayami", "YoungPotato" and "BlackJack7" are exactly those), so each letter
# is one fixed pattern of pixels. Needs Python with Pillow and Windows' arial.ttf.
#   python tools/namefont.py
import string
from PIL import Image, ImageDraw, ImageFont

font = ImageFont.truetype("C:/Windows/Fonts/arial.ttf", 12)
out = []
for ch in string.ascii_uppercase + string.ascii_lowercase + string.digits:
    # Drawn after an "H", as in a name: alone, a letter may come out a row higher or lower.
    im = Image.new("1", (60, 40), 0)
    d = ImageDraw.Draw(im)
    d.fontmode = "1"
    d.text((10, 25), "H" + ch, font=font, fill=1, anchor="ls")
    px = im.load()
    pen = 10 + round(font.getlength("H"))
    base = max(y for y in range(40) for x in range(10, pen) if px[x, y]) + 1  # the H stands on the baseline
    ink = [(x, y) for y in range(40) for x in range(pen - 2, 60) if px[x, y] and not (x < pen and any(px[x, yy] for yy in range(base - 9, base)) and x < pen - 1)]
    ink = [(x, y) for x, y in ink if x >= pen - 1 or ch in "AJTVWXYfjvwxy"]
    x0, x1 = min(x for x, _ in ink), max(x for x, _ in ink)
    y0, y1 = min(y for _, y in ink), max(y for _, y in ink)
    rows = [sum(1 << (x - x0) for x in range(x0, x1 + 1) if (x, y) in set(ink)) for y in range(y0, y1 + 1)]
    out.append(f'  "{ch}": [{round(font.getlength(ch))}, {x0 - pen}, {y0 - base}, {x1 - x0 + 1}, [{", ".join(map(str, rows))}]],')
with open("src/namefont-data.js", "w", encoding="utf-8", newline="\n") as f:
    f.write("// Made by tools/namefont.py: each letter of the name tags as\n")
    f.write("// [advance, left, top (from the baseline, up is negative), width, rows (bit x of a row = pixel x)].\n")
    f.write("export const GLYPHS = {\n" + "\n".join(out) + "\n};\n")
print(len(out), "letters")
