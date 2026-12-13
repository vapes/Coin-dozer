"""Cuts the cabinet backboard (logo, back wall, counter frames, bulbs) out of art/mockup.jpg.

Baked texts and numbers inside the counter frames are erased (the game draws live ones),
as is the ghost coin in the middle. Output: public/art/backboard.jpg.
Coordinates are mockup pixels (1344 x 2908); the game reads the same numbers from
src/config.ts -> skin, so keep both in sync.

Run: npm run art   (needs Pillow)
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'art' / 'mockup.jpg'
OUT = ROOT / 'public' / 'art' / 'backboard.jpg'

CUT_Y = 1110          # just below the bulb row: the 3D pusher top starts here
OUT_WIDTH = 1170      # 390 pt phone at 3x

# (x0, y0, x1, y1, mode): 'h' fills each row between its left and right borders,
# 'v' fills each column between the rows above and below (keeps vertical frame edges)
ERASE = [
    (230, 718, 450, 764, 'h'),    # "МОНЕТЫ"
    (280, 782, 405, 866, 'h'),    # coins value
    (875, 718, 1132, 764, 'h'),   # "ВЫИГРАНО"
    (945, 782, 1068, 866, 'h'),   # won value
    (705, 755, 848, 885, 'v'),    # ghost coin in the middle
]


def erase(im: Image.Image, box: tuple[int, int, int, int, str]) -> None:
    x0, y0, x1, y1, mode = box
    px = im.load()

    def avg(points):
        return [sum(px[p][c] for p in points) / len(points) for c in range(3)]

    if mode == 'h':
        for y in range(y0, y1):
            a = avg([(x0 - k, y) for k in range(2, 6)])
            b = avg([(x1 + k, y) for k in range(2, 6)])
            for x in range(x0, x1):
                t = (x - x0) / (x1 - x0)
                px[x, y] = tuple(int(a[c] * (1 - t) + b[c] * t) for c in range(3))
    else:
        for x in range(x0, x1):
            a = avg([(x, y0 - k) for k in range(2, 6)])
            b = avg([(x, y1 + k) for k in range(2, 6)])
            for y in range(y0, y1):
                t = (y - y0) / (y1 - y0)
                px[x, y] = tuple(int(a[c] * (1 - t) + b[c] * t) for c in range(3))


def main() -> None:
    im = Image.open(SRC).convert('RGB')
    for box in ERASE:
        erase(im, box)
    board = im.crop((0, 0, im.width, CUT_Y))
    h = round(CUT_Y * OUT_WIDTH / im.width)
    board = board.resize((OUT_WIDTH, h), Image.LANCZOS)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    board.save(OUT, quality=86, optimize=True, progressive=True)
    print(f'{OUT.relative_to(ROOT)}: {OUT_WIDTH}x{h}')


if __name__ == '__main__':
    main()
