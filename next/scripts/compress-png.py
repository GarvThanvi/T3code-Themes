"""Re-encode PNG data URLs from stdin (JSON object) as small palette PNGs.

Masks only need their alpha, so alpha is quantized to a few levels and colour
is kept for the dither gradients, which already use a handful of colours.
"""
import base64, io, json, sys
from PIL import Image

def shrink(url):
    image = Image.open(io.BytesIO(base64.b64decode(url.split(',', 1)[1]))).convert('RGBA')
    pixels = image.getdata()
    quantized = [(r, g, b, (a * 5 // 255) * 51) for r, g, b, a in pixels]
    image.putdata(quantized)
    out = io.BytesIO()
    image.quantize(colors=48, method=Image.Quantize.FASTOCTREE).save(out, 'PNG', optimize=True)
    return 'data:image/png;base64,' + base64.b64encode(out.getvalue()).decode()

data = json.load(sys.stdin)
json.dump({key: ({**value, 'url': shrink(value['url'])} if isinstance(value, dict) else shrink(value)) for key, value in data.items()}, sys.stdout)
