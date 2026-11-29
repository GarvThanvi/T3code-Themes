"""Re-encode PNG data URLs from stdin (JSON object) as small palette PNGs.

Sprite sheets (objects with a url) are cell art in a handful of palette
colors plus antialiased glyph edges, so 12 colors keep them faithful. Plain
data URLs (dithered gradients and scatter tiles) keep up to 48 colors.
Alpha is quantized to a few levels.
"""
import base64, io, json, sys
from PIL import Image

def shrink(url, colors):
    image = Image.open(io.BytesIO(base64.b64decode(url.split(',', 1)[1]))).convert('RGBA')
    image.putdata([(r, g, b, (a * 5 // 255) * 51) for r, g, b, a in image.getdata()])
    out = io.BytesIO()
    image.quantize(colors=colors, method=Image.Quantize.FASTOCTREE).save(out, 'PNG', optimize=True)
    return 'data:image/png;base64,' + base64.b64encode(out.getvalue()).decode()

data = json.load(sys.stdin)
json.dump({key: ({**value, 'url': shrink(value['url'], 12)} if isinstance(value, dict) else shrink(value, 48)) for key, value in data.items()}, sys.stdout)
