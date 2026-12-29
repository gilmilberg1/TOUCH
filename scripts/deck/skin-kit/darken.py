"""Darken the glowing Eclipse and Prism faces (owner request): the center background becomes near black,
and Prism's crystal frame is slightly dimmer. Pips, ranks and court figures keep their brightness.
Usage: python3 darken.py <deck folder> <eclipse|prism>  (rewrites the .webp faces in place)."""
import sys, os
from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter

W, H = 360, 524


def figure(mx):
    """The court figure's silhouette: bright detail closed over, so dark robe folds inside it are kept."""
    bright = mx.point([255 if v > 130 else 0 for v in range(256)])
    shape = bright.filter(ImageFilter.MaxFilter(31)).filter(ImageFilter.MinFilter(31)).filter(ImageFilter.MinFilter(7))
    return shape.filter(ImageFilter.GaussianBlur(6))


def center(o, f=.25, court=False):
    a = o.getchannel('A'); rgb = o.convert('RGB')
    dark = rgb.point([int(v * f) for v in range(256)] * 3)
    r, g, b = rgb.split(); mx = ImageChops.lighter(ImageChops.lighter(r, g), b)
    # Only dim, dark background pixels darken; anything brighter than the background stays.
    bg = mx.point([255 if v < 75 else max(0, int(255 * (120 - v) / 45)) for v in range(256)])
    z = Image.new('L', (W, H), 0); ImageDraw.Draw(z).rounded_rectangle((38, 38, W - 38, H - 38), 30, fill=255)
    z = z.filter(ImageFilter.GaussianBlur(12))
    if court: z = ImageChops.subtract(z, figure(mx))
    x = Image.composite(dark, rgb, ImageChops.multiply(bg, z)).convert('RGBA'); x.putalpha(a); return x


def frame(o, b=.62, s=.8):
    a = o.getchannel('A'); rgb = o.convert('RGB')
    lo = ImageEnhance.Color(rgb).enhance(s).point([int(v * (1 - (1 - b) * min(1, v / 150))) for v in range(256)] * 3)
    m = Image.new('L', (W, H), 255); ImageDraw.Draw(m).rounded_rectangle((34, 34, W - 34, H - 34), 30, fill=0)
    m = m.filter(ImageFilter.GaussianBlur(9))
    k = Image.new('L', (W, H), 0); q = ImageDraw.Draw(k)
    q.pieslice((W - 105, -105, W + 105, 105), 90, 180, fill=255); q.pieslice((-105, H - 105, 105, H + 105), 270, 360, fill=255)
    m = ImageChops.lighter(m, k.filter(ImageFilter.GaussianBlur(9)))
    r = Image.composite(lo, rgb, m).convert('RGBA'); r.putalpha(a); return r


if __name__ == '__main__':
    folder, skin = sys.argv[1], sys.argv[2]
    for name in sorted(os.listdir(folder)):
        if not name.endswith('.webp'): continue
        path = os.path.join(folder, name); o = Image.open(path).convert('RGBA')
        court = name[0] in 'JQK'
        out = center(o, court=court) if skin == 'eclipse' else frame(center(o, court=court))
        out.save(path, 'WEBP', quality=90, method=6)
