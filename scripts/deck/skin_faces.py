"""
Renders the two premium face skins approved as sketches: src/ui/deck-ivory (ivory and gold) and src/ui/deck-noir
(black and gold), one WebP per card. The drawing follows the approved sketch script: diagonal or vertical face
gradient, double gold inner border, bevelled edge (light top-left, dark bottom-right), embossed rank, suit and pips,
and a soft sheen on the black skin. Court cards take the classic deck's own court pictures (no new court art, so
no crosses or chess symbols): the figure alone, its paper lifted, set between the indices. On black it keeps its own
line work, its lemon yellow warmed to gold, with a thin gold line around its silhouette.

Run: node scripts/deck/render_courts.cjs <folder> && python3 scripts/deck/skin_faces.py <folder>
(needs Pillow, numpy and the DejaVu fonts)
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops

S = 1.5                       # render scale: 360 x 523 px per face
CW, CH = int(240 * S), int(348.5 * S)   # the classic deck's proportions (167.087 x 242.667)
R = int(22 * S)
SERB = '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'
SYM = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'src', 'ui')
RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']
SUITS = {'C': '♣', 'D': '♦', 'H': '♥', 'S': '♠'}
X = (.3, .5, .7)
LAYOUTS = {  # (column, row fraction 0 top .. 1 bottom), the standard pip patterns
    2: [(1, 0), (1, 1)], 3: [(1, 0), (1, .5), (1, 1)], 4: [(0, 0), (2, 0), (0, 1), (2, 1)],
    5: [(0, 0), (2, 0), (1, .5), (0, 1), (2, 1)], 6: [(0, 0), (2, 0), (0, .5), (2, .5), (0, 1), (2, 1)],
    7: [(0, 0), (2, 0), (1, .25), (0, .5), (2, .5), (0, 1), (2, 1)],
    8: [(0, 0), (2, 0), (1, .25), (0, .5), (2, .5), (1, .75), (0, 1), (2, 1)],
    9: [(0, 0), (2, 0), (0, 1 / 3), (2, 1 / 3), (1, .5), (0, 2 / 3), (2, 2 / 3), (0, 1), (2, 1)],
    10: [(0, 0), (2, 0), (1, 1 / 6), (0, 1 / 3), (2, 1 / 3), (0, 2 / 3), (2, 2 / 3), (1, 5 / 6), (0, 1), (2, 1)],
}
TOP, BOTTOM = .2, .8

def font(p, s): return ImageFont.truetype(p, int(s * S))

def vgrad(w, h, c1, c2):
    im = Image.new('RGB', (w, h)); d = ImageDraw.Draw(im)
    for y in range(h):
        t = y / (h - 1); d.line([(0, y), (w, y)], fill=tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3)))
    return im

def dgrad(w, h, c1, c2):
    im = Image.new('RGB', (w, h)); px = im.load()
    for y in range(h):
        for x in range(w):
            t = x / w * .5 + y / h * .5
            px[x, y] = tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3))
    return im

def emboss_text(base, xy, txt, f, fill, depth=2, hi=(255, 255, 255), lo=(0, 0, 0), hia=110, loa=150):
    """Text with a soft dark offset shadow and a thin light highlight, so it reads as raised."""
    w, h = base.size
    m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).text(xy, txt, font=f, fill=255, anchor='mm')
    sh = Image.new('RGBA', (w, h), lo + (0,))
    sh.putalpha(ImageChops.offset(m, int(depth * S), int(depth * S)).filter(ImageFilter.GaussianBlur(1.5 * S)).point(lambda v: v * loa // 255))
    hl = Image.new('RGBA', (w, h), hi + (0,))
    hl.putalpha(ImageChops.offset(m, -max(1, int(S)), -max(1, int(S))).point(lambda v: v * hia // 255))
    base.alpha_composite(sh); base.alpha_composite(hl)
    if isinstance(fill, Image.Image):
        layer = fill.convert('RGBA').resize((w, h)); layer.putalpha(m); base.alpha_composite(layer)
    else:
        ImageDraw.Draw(base).text(xy, txt, font=f, fill=fill, anchor='mm')

def court_picture(path, noir):
    """The classic court figure alone, scaled to sit between the indices: the paper around it (the white connected
    to the picture's edge) is lifted, the whites inside the figure stay, and the straight cut at the frame fades out.
    On black, the dark line work turns gold so the figure's outline reads on the dark face."""
    im = Image.open(path).convert('RGBA').resize((CW, CH), Image.LANCZOS)
    im = im.crop((int(.138 * CW), int(.098 * CH), int(.862 * CW), int(.903 * CH)))
    a = np.asarray(im).astype(np.float32)
    rgb, alpha = a[..., :3], a[..., 3]
    w, h = im.size
    # Paper: light pixels reachable from the edge; a one-pixel light border lets the fill start everywhere.
    light = Image.new('L', (w + 2, h + 2), 255)
    light.paste(Image.fromarray(((rgb.min(axis=2) > 200) * 255).astype(np.uint8)), (1, 1))
    ImageDraw.floodfill(light, (0, 0), 128)
    paper = (np.asarray(light)[1:-1, 1:-1] == 128).astype(np.float32)
    paper = np.asarray(Image.fromarray((paper * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.8 * S))) / 255
    alpha = alpha * (1 - paper)
    # Fade the straight cut at the four edges.
    fx = np.clip(np.minimum(np.arange(w), np.arange(w)[::-1]) / (.035 * w), 0, 1)
    fy = np.clip(np.minimum(np.arange(h), np.arange(h)[::-1]) / (.025 * h), 0, 1)
    alpha = alpha * np.minimum(fx[None, :], fy[:, None])
    if noir:
        # The art keeps its own dark line work; only its harsh lemon yellow is warmed to the skin's gold.
        r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
        lemon = np.clip((np.minimum(r, g) - b - 90) / 60, 0, 1)[..., None]
        rgb = rgb * (1 - lemon) + np.array([214, 168, 70]) * lemon
    out = Image.fromarray(np.dstack([rgb, alpha]).clip(0, 255).astype(np.uint8), 'RGBA')
    return out.resize((int(out.width * .78), int(out.height * .78)), Image.LANCZOS)

def blackgold_figure(path):
    """The owner's Black & Gold court art (256 x 384, near-black field): the field lifted so the figure sits on the
    face's own gradient, kept at its 2:3 proportions and sized to stay clear of both corner indices."""
    im = Image.open(path).convert('RGB')
    a = np.asarray(im).astype(np.float32)
    field = np.median(np.concatenate([a[:6].reshape(-1, 3), a[-6:].reshape(-1, 3)]), axis=0)
    alpha = np.clip((np.abs(a - field).max(axis=2) - 10) / 26, 0, 1) * 255
    out = Image.fromarray(np.dstack([a, alpha]).astype(np.uint8), 'RGBA')
    h = int(FIGURE_H * CH); w = int(h * 2 / 3)
    return out.resize((w, h), Image.LANCZOS)

FIGURE_H = .78   # share of the card's height the Black & Gold court figure takes

def bevel_masks():
    tl = Image.new('L', (CW, CH)); br = Image.new('L', (CW, CH)); tp = tl.load(); bp = br.load()
    for y in range(CH):
        for x in range(CW):
            t = (x / CW + y / CH) / 2
            tp[x, y] = int(max(0, 1 - t * 2) * 255); bp[x, y] = int(max(0, t * 2 - 1) * 255)
    return tl, br

def card(skin, rank, s, bevel, courts, blackgold=None):
    red = s in 'DH'
    sym = SUITS[s]
    noir = skin == 'noir'
    if not noir:
        face = dgrad(CW, CH, (253, 248, 234), (232, 220, 192)).convert('RGBA')
        fill = (170, 24, 40) if red else (28, 26, 30)
        d = ImageDraw.Draw(face)
        d.rounded_rectangle([10 * S, 10 * S, CW - 10 * S, CH - 10 * S], R - 8 * S, outline=(196, 158, 72), width=int(3 * S))
        d.rounded_rectangle([16 * S, 16 * S, CW - 16 * S, CH - 16 * S], R - 12 * S, outline=(214, 184, 110), width=max(1, int(S)))
    else:
        face = vgrad(CW, CH, (38, 36, 44), (12, 12, 16)).convert('RGBA')
        gold = vgrad(CW, CH, (255, 236, 170), (176, 120, 30))
        bm = Image.new('L', (CW, CH), 0); bd = ImageDraw.Draw(bm)
        bd.rounded_rectangle([9 * S, 9 * S, CW - 9 * S, CH - 9 * S], R - 8 * S, outline=255, width=int(3 * S))
        bd.rounded_rectangle([15 * S, 15 * S, CW - 15 * S, CH - 15 * S], R - 12 * S, outline=255, width=max(1, int(S)))
        g = gold.convert('RGBA'); g.putalpha(bm); face.alpha_composite(g)
        fill = vgrad(CW, CH, (255, 120, 120), (150, 10, 30)) if red else gold
    hi = (255, 250, 220) if noir else (255, 255, 255)
    # Corner indices, the second one turned half a circle.
    fr = font(SERB, 27 if rank == '10' else 34); fs = font(SYM, 28)
    for flip in (0, 1):
        lay = Image.new('RGBA', (CW, CH), (0, 0, 0, 0))
        emboss_text(lay, (int(31 * S), int(40 * S)), rank, fr, fill, depth=1, hi=hi, hia=120)
        emboss_text(lay, (int(31 * S), int(74 * S)), sym, fs, fill, depth=1, hi=hi)
        if flip: lay = lay.rotate(180)
        face.alpha_composite(lay)
    if rank == 'A':
        if not noir:
            d = ImageDraw.Draw(face)
            for r_, c in [(78, (220, 196, 128)), (74, (248, 240, 220))]:
                d.ellipse([CW / 2 - r_ * S, CH / 2 - r_ * S, CW / 2 + r_ * S, CH / 2 + r_ * S], outline=c, width=int(2 * S))
        emboss_text(face, (CW // 2, CH // 2 + int(4 * S)), sym, font(SYM, 150), fill, depth=4, hi=hi, hia=170, loa=170)
    elif not rank.isdigit():
        if noir and blackgold:
            fig = blackgold_figure(os.path.join(blackgold, f'blackgold-{rank}{s}.png'))
            face.alpha_composite(fig, ((CW - fig.width) // 2, (CH - fig.height) // 2))
            pic = None
        else:
            pic = court_picture(os.path.join(courts, rank + s + '.png'), noir)
            at = ((CW - pic.width) // 2, (CH - pic.height) // 2)
        if pic is not None and noir:
            # A thin gold line around the figure's outer silhouette, so it stands out from the black face.
            sil = pic.getchannel('A').point(lambda v: 255 if v > 90 else 0)
            ring = ImageChops.subtract(sil.filter(ImageFilter.MaxFilter(5)), sil).filter(ImageFilter.GaussianBlur(.6))
            line = vgrad(pic.width, pic.height, (255, 236, 170), (176, 120, 30)).convert('RGBA'); line.putalpha(ring)
            face.alpha_composite(line, at)
        if pic is not None: face.alpha_composite(pic, at)
    else:
        n = int(rank)
        size = 46 if n < 9 else 40
        for col, f in LAYOUTS[n]:
            px, py = X[col] * CW, (TOP + (BOTTOM - TOP) * f) * CH
            lay = Image.new('RGBA', (CW, CH), (0, 0, 0, 0))
            emboss_text(lay, (int(px), int(py)), sym, font(SYM, size), fill, depth=2, hi=hi, hia=150)
            if f > .5: lay = lay.rotate(180, center=(px, py))
            face.alpha_composite(lay)
    # Bevelled edge: a light rim toward the top-left, a dark one toward the bottom-right.
    tl, br = bevel
    edge = Image.new('L', (CW, CH), 0); ImageDraw.Draw(edge).rounded_rectangle([0, 0, CW - 1, CH - 1], R, outline=255, width=int(5 * S))
    edge = edge.filter(ImageFilter.GaussianBlur(2 * S))
    hlA = ImageChops.multiply(edge, tl).point(lambda v: v * (120 if noir else 200) // 255)
    dkA = ImageChops.multiply(edge, br).point(lambda v: v * (200 if noir else 90) // 255)
    face.alpha_composite(Image.merge('RGBA', [Image.new('L', (CW, CH), 255)] * 3 + [hlA]))
    face.alpha_composite(Image.merge('RGBA', [Image.new('L', (CW, CH), 0)] * 3 + [dkA]))
    if noir:
        sheen = Image.new('L', (CW, CH), 0); ImageDraw.Draw(sheen).polygon([(0, 0), (CW * .75, 0), (0, CH * .42)], fill=34)
        sheen = sheen.filter(ImageFilter.GaussianBlur(30 * S))
        face.alpha_composite(Image.merge('RGBA', [Image.new('L', (CW, CH), 255)] * 3 + [sheen]))
    m = Image.new('L', (CW, CH), 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, CW - 1, CH - 1], R, fill=255)
    face.putalpha(ImageChops.multiply(face.getchannel('A'), m))
    return face

if __name__ == '__main__':
    courts = sys.argv[1]
    # Optional folder with the owner's Black & Gold court art (blackgold-JS.png ... blackgold-KC.png).
    blackgold = sys.argv[2] if len(sys.argv) > 2 else None
    bevel = bevel_masks()
    for skin in ('ivory', 'noir'):
        out = os.path.join(ROOT, 'deck-' + skin)
        os.makedirs(out, exist_ok=True)
        for s in 'CDHS':
            for r in RANKS:
                card(skin, r, s, bevel, courts, blackgold).save(os.path.join(out, f'{r}{s}.webp'), quality=88, method=6)
    print('wrote both skins')
