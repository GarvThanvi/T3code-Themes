"""Six logo directions for T3 Code themes, drawn on a 16x16 pixel grid.

Brief: a gallery of living, animated themes for T3 Code. The mark lives in
the site header, the favicon and social cards, always on a dark ground, and
uses the site's ASCII palette. Each direction is a pixel grid so it stays
crisp at 16 px.
"""
import json, sys
from pathlib import Path

PALETTE = {
    'o': '#ff8a4c', 'p': '#ff7ab6', 'b': '#7aa7ff', 'g': '#7ee08a', 'y': '#ffd166', 'v': '#b79cff',
    'w': '#f2f2f0', 'k': '#0a0a0a', 'd': '#2a2a2e', 'm': '#57575c',
}

DIRECTIONS = {
    'koi': ('Pixel koi', 'A koi, the gallery’s first theme, set in pixels with a cream saddle and pink spot.', [
        '................',
        '................',
        '................',
        '................',
        '.......oooo.....',
        '.....oowwwoo..o.',
        '....owwwwoooooo.',
        '...okwwwoopoooo.',
        '...oowwooppooo..',
        '....oooooooooooo',
        '.....oooooo...o.',
        '.......ooo......',
        '................',
        '................',
        '................',
        '................']),
    'dither-t3': ('Dither T3', '“T3” filled with an ordered dither running orange to blue.', None),
    'ripple': ('Ripple', 'The old ring-and-dot mark redrawn as a pixel ripple in the pond.', [
        '................',
        '.....bbbbbb.....',
        '...bb......bb...',
        '..b...vvvv...b..',
        '..b..v....v..b..',
        '.b..v..pp..v..b.',
        '.b..v.pppp.v..b.',
        '.b..v.pooo.v..b.',
        '.b..v..oo..v..b.',
        '.b...v....v...b.',
        '..b...vvvv...b..',
        '..b..........b..',
        '...bb......bb...',
        '.....bbbbbb.....',
        '................',
        '................']),
    'fish-glyph': ('><> glyph', 'The smallest ASCII fish, ><>, as the whole mark.', [
        '................',
        '................',
        '................',
        '................',
        '.y......o.......',
        '.yy....ooo......',
        '..yy..oo.oo.....',
        '...yyoo...oo....',
        '...ppoo...oo..w.',
        '..pp..oo.oo.....',
        '.pp....ooo......',
        '.p......o.......',
        '................',
        '................',
        '................',
        '................']),
    'swatch': ('Swatch T', 'A T built from four theme swatches, one per provider.', [
        '................',
        '................',
        '..oooopppbbbb...',
        '..oooopppbbbb...',
        '..oooopppbbbb...',
        '......ggg.......',
        '......ggg.......',
        '......ggg.......',
        '......yyy.......',
        '......yyy.......',
        '......yyy.......',
        '......vvv.......',
        '......vvv.......',
        '................',
        '................',
        '................']),
    'prompt': ('Prompt wave', 'A terminal prompt whose cursor turns into a wave.', [
        '................',
        '................',
        '................',
        '................',
        '..ww............',
        '...ww...........',
        '....ww..........',
        '.....ww.........',
        '....ww..........',
        '...ww...........',
        '..ww.....oo..pp.',
        '........o..pp..b',
        '................',
        '................',
        '................',
        '................']),
}

BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
T3 = [
    '................',
    '................',
    '.TTTTTT.333333..',
    '.TTTTTT.333333..',
    '...TT.......33..',
    '...TT.......33..',
    '...TT....3333...',
    '...TT....3333...',
    '...TT.......33..',
    '...TT.......33..',
    '...TT...333333..',
    '...TT...333333..',
    '................',
    '................',
    '................',
    '................']
ramp = ['o', 'p', 'v', 'b']

def dither_grid():
    rows = []
    for y, row in enumerate(T3):
        out = ''
        for x, ch in enumerate(row):
            if ch == '.':
                out += '.'
                continue
            t = x / 15 * (len(ramp) - 1)
            low = int(t)
            pick = low + (1 if t - low > (BAYER[(y % 4) * 4 + x % 4] + .5) / 16 else 0)
            out += ramp[min(pick, len(ramp) - 1)]
        rows.append(out)
    return rows

def svg(grid, tile=True, size=64):
    cell = size / 16
    rects = []
    for y, row in enumerate(grid):
        for x, ch in enumerate(row):
            if ch == '.':
                continue
            rects.append(f'<rect x="{x * cell:g}" y="{y * cell:g}" width="{cell:g}" height="{cell:g}" fill="{PALETTE[ch]}"/>')
    ground = f'<rect width="{size}" height="{size}" rx="{size * .22:g}" fill="#0a0a0a"/>' if tile else ''
    # Centre the 16 grid on its drawn rows.
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" shape-rendering="crispEdges">{ground}<g transform="translate(0 {size * 0.03:g})">{"".join(rects)}</g></svg>'

if __name__ == '__main__':
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    book = {}
    for key, (name, idea, grid) in DIRECTIONS.items():
        grid = grid or dither_grid()
        (out / f'{key}.svg').write_text(svg(grid))
        book[key] = {'name': name, 'idea': idea, 'svg': svg(grid)}
    (out / 'book.json').write_text(json.dumps(book))
    print('\n'.join(book))
