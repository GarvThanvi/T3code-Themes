"""Package the chosen logo direction (03 Ripple) as SVG, PNG and favicon files."""
import sys
from pathlib import Path
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).parent))
from directions import DIRECTIONS, PALETTE, svg  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'public' / 'brand'
GRID = DIRECTIONS['ripple'][2]


def png(size, tile=True):
    scale = 4
    big = size * scale
    image = Image.new('RGBA', (big, big), (0, 0, 0, 0))
    draw = ImageDraw.Draw(image)
    if tile:
        draw.rounded_rectangle([0, 0, big - 1, big - 1], radius=int(big * .22), fill=PALETTE['k'])
    cell = big / 16
    offset = big * 0.03
    for y, row in enumerate(GRID):
        for x, ch in enumerate(row):
            if ch != '.':
                draw.rectangle([x * cell, y * cell + offset, (x + 1) * cell - 1, (y + 1) * cell + offset - 1], fill=PALETTE[ch])
    return image.resize((size, size), Image.Resampling.NEAREST if size % 16 == 0 else Image.Resampling.LANCZOS)


OUT.mkdir(parents=True, exist_ok=True)
(OUT / 'mark.svg').write_text(svg(GRID))
(OUT / 'mark-glyph.svg').write_text(svg(GRID, tile=False))
for size in (16, 32, 48, 180, 192, 512):
    png(size).save(OUT / f'mark-{size}.png')
png(32).save(ROOT / 'app' / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)])
(ROOT / 'public' / 'assets' / 'mark.svg').write_text(svg(GRID))
print('wrote', sorted(p.name for p in OUT.iterdir()))
