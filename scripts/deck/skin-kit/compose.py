"""Eclipse & Prism face compositor (preview). Exact source crops where they exist; numbered cards and aces from
the kit's plates and pip art; missing pip suits made from the same materials."""
import os, sys, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops

KIT = sys.argv[1]; OUT = sys.argv[2]
A = os.path.join(KIT, 'assets')
W, H = 360, 524                      # the game's card proportions (167 x 243)
U = W / 100                          # the kit's 100-wide canvas
FONT = sys.argv[3]
RANKS = ['A','2','3','4','5','6','7','8','9','10','J','Q','K']
EXACT = {'eclipse': {'AS', '7H'}, 'prism': {'AS', 'KC'}}
X = {'L': 33, 'R': 67, 'C': 50}
def layout(rank):
    pair = lambda y: [(X['L'], y), (X['R'], y)]; mid = lambda y: [(X['C'], y)]
    L = {'A': mid(72.5), '2': mid(31)+mid(114), '3': mid(31)+mid(72.5)+mid(114), '4': pair(31)+pair(114),
         '5': pair(31)+mid(72.5)+pair(114), '6': pair(31)+pair(72.5)+pair(114),
         '7': pair(31)+mid(52)+pair(72.5)+pair(114), '8': pair(31)+mid(52)+pair(72.5)+mid(93)+pair(114),
         '9': pair(31)+pair(58.5)+mid(72.5)+pair(86)+pair(114),
         '10': pair(31)+mid(45)+pair(58.5)+pair(86)+mid(100)+pair(114)}
    return [(x, y, 180 if y > 73 else 0) for x, y in L[rank]]

def load(n): return Image.open(os.path.join(A, n + '.png')).convert('RGBA')
def fit(im): return im.resize((W, H), Image.LANCZOS)

def shape_mask(ch, size):
    """A suit silhouette from the serif-free symbol font, cropped to its ink."""
    f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', size * 2)
    m = Image.new('L', (size * 3, size * 3), 0); ImageDraw.Draw(m).text((size * 1.5, size * 1.5), ch, font=f, fill=255, anchor='mm')
    return m.crop(m.getbbox())

def vgrad(w, h, stops):
    a = np.zeros((h, w, 3))
    ys = np.linspace(0, 1, h)
    pos = [p for p, _ in stops]; cols = np.array([c for _, c in stops], float)
    for i in range(3): a[:, :, i] = np.interp(ys, pos, cols[:, i])[:, None]
    return Image.fromarray(a.astype(np.uint8), 'RGB')

def rim(mask, width, stops):
    """A metallic rim along a mask's edge."""
    inner = mask.filter(ImageFilter.MinFilter(width * 2 + 1))
    ring = ImageChops.subtract(mask, inner)
    g = vgrad(mask.width, mask.height, stops).convert('RGBA'); g.putalpha(ring)
    return g, inner

GOLD = [(0, (255, 246, 201)), (.35, (230, 173, 65)), (.72, (139, 72, 11)), (1, (255, 230, 155))]
SILVER = [(0, (255, 255, 255)), (.35, (196, 214, 240)), (.72, (98, 116, 150)), (1, (255, 240, 206))]
RED = [(0, (255, 214, 200)), (.35, (255, 75, 69)), (.72, (160, 8, 25)), (1, (255, 135, 101))]

def material_pip(src, ch, size=240, rim_stops=None, rim_w=10):
    """A suit made from another pip's material: its texture stretched into the new silhouette, with a rim."""
    m = shape_mask(ch, size)
    tex = src.resize(m.size, Image.LANCZOS)
    # Use the source's colour, but its own alpha only where the new shape is.
    rgb = tex.convert('RGB')
    if src.getbbox():
        # Fill transparent parts of the stretched texture with its average colour, so the new shape is solid.
        arr = np.asarray(tex).astype(float); al = arr[..., 3:4] / 255
        mean = (arr[..., :3] * al).sum((0, 1)) / max(al.sum(), 1)
        rgb = Image.fromarray((arr[..., :3] * al + mean * (1 - al)).astype(np.uint8), 'RGB')
    out = rgb.convert('RGBA'); out.putalpha(m)
    if rim_stops:
        r, _ = rim(m, rim_w, rim_stops); out.alpha_composite(r)
    # bevel: light top-left, dark bottom-right
    hl = ImageChops.subtract(m, ImageChops.offset(m, 4, 4)).filter(ImageFilter.GaussianBlur(2))
    dk = ImageChops.subtract(m, ImageChops.offset(m, -4, -4)).filter(ImageFilter.GaussianBlur(2))
    out.alpha_composite(Image.merge('RGBA', [Image.new('L', m.size, 255)] * 3 + [hl.point(lambda v: v * .7)]))
    out.alpha_composite(Image.merge('RGBA', [Image.new('L', m.size, 0)] * 3 + [dk.point(lambda v: v * .6)]))
    return out

def gem_diamond(size=240):
    """A cut ruby diamond: facets from the centre, lit from the top-left, like the Prism hearts."""
    w, h = int(size * .78), size
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    c = (w / 2, h / 2); top, right, bot, left = (w / 2, 0), (w, h / 2), (w / 2, h), (0, h / 2)
    mids = [((top[0] + right[0]) / 2, (top[1] + right[1]) / 2), ((right[0] + bot[0]) / 2, (right[1] + bot[1]) / 2),
            ((bot[0] + left[0]) / 2, (bot[1] + left[1]) / 2), ((left[0] + top[0]) / 2, (left[1] + top[1]) / 2)]
    pts = [top, mids[0], right, mids[1], bot, mids[2], left, mids[3]]
    shades = [(255, 120, 110), (230, 40, 50), (200, 20, 35), (150, 8, 25), (120, 5, 20), (170, 12, 30), (235, 60, 60), (255, 150, 130)]
    for i in range(8):
        d.polygon([c, pts[i], pts[(i + 1) % 8]], fill=shades[i] + (255,))
    m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).polygon([top, right, bot, left], fill=255)
    r, _ = rim(m, 5, [(0, (255, 225, 200)), (.5, (255, 140, 120)), (1, (190, 40, 40))])
    im.putalpha(ImageChops.multiply(im.getchannel('A'), m)); im.alpha_composite(r)
    glint = Image.new('L', (w, h), 0); ImageDraw.Draw(glint).ellipse([w * .28, h * .22, w * .42, h * .3], fill=230)
    im.alpha_composite(Image.merge('RGBA', [Image.new('L', (w, h), 255)] * 3 + [glint.filter(ImageFilter.GaussianBlur(4))]))
    return im

def pips(theme):
    p = {}
    if theme == 'eclipse':
        p['S'] = load('eclipse-pip-S'); p['H'] = load('eclipse-pip-H')
        p['C'] = material_pip(p['S'], '♣', rim_stops=GOLD, rim_w=6)
        heart = p['H']; core = heart.crop((int(heart.width * .25), int(heart.height * .2), int(heart.width * .75), int(heart.height * .6)))
        p['D'] = material_pip(core, '♦', rim_stops=GOLD, rim_w=11)
    else:
        p['S'] = load('prism-pip-S'); p['H'] = load('prism-pip-H'); p['C'] = load('prism-pip-C')
        p['D'] = gem_diamond()
    return p

def place(card, pip, x, y, height, angle=0, glow=None):
    k = height / pip.height
    sp = pip.resize((max(1, int(pip.width * k)), max(1, int(height))), Image.LANCZOS)
    if angle: sp = sp.rotate(angle, expand=True)
    sh = Image.new('RGBA', sp.size, (0, 0, 0, 0)); sh.putalpha(sp.getchannel('A').point(lambda v: v * .8))
    sh = sh.filter(ImageFilter.GaussianBlur(2.5))
    px, py = int(x - sp.width / 2), int(y - sp.height / 2)
    if glow:
        g = Image.new('RGBA', sp.size, glow + (0,)); g.putalpha(sp.getchannel('A').filter(ImageFilter.GaussianBlur(10)).point(lambda v: v * .55))
        card.alpha_composite(g, (px, py))
    card.alpha_composite(sh, (px + 1, py + 3)); card.alpha_composite(sp, (px, py))

def text_layer(txt, size, stops):
    f = ImageFont.truetype(FONT, size)
    m = Image.new('L', (size * 3, size * 2), 0); ImageDraw.Draw(m).text((size * 1.5, size), txt, font=f, fill=255, anchor='mm')
    bb = m.getbbox(); m = m.crop(bb)
    g = vgrad(m.width, m.height, stops).convert('RGBA'); g.putalpha(m)
    hl = ImageChops.subtract(m, ImageChops.offset(m, 1, 1))
    g.alpha_composite(Image.merge('RGBA', [Image.new('L', m.size, 255)] * 3 + [hl.point(lambda v: v * .5)]))
    return g

# Corner index measured on the original crops (Prism A and K, Eclipse A and 7), in pixels on the 360 x 524 card.
IDX = {'prism': dict(x=62, rank_y=74, rank_h=54, suit_y=136, suit_h=52, font='caslon-bold.ttf'),
       'eclipse': dict(x=58, rank_y=68, rank_h=52, suit_y=131, suit_h=46, font='caslon-bold.ttf')}
IVORY = [(0, (255, 252, 244)), (.45, (232, 226, 214)), (.75, (150, 146, 140)), (1, (246, 240, 228))]
PRISM_RED = [(0, (255, 190, 190)), (.4, (240, 70, 80)), (.75, (170, 20, 40)), (1, (255, 150, 140))]

def index(card, theme, rank, suit, pipset):
    red = suit in 'HD'
    q = IDX[theme]
    stops = GOLD if theme == 'eclipse' else (PRISM_RED if red else IVORY)
    f = ImageFont.truetype(q['font'], 120)
    m = Image.new('L', (400, 220), 0); ImageDraw.Draw(m).text((200, 110), rank, font=f, fill=255, anchor='mm')
    m = m.crop(m.getbbox())
    k = q['rank_h'] / m.height
    m = m.resize((max(1, int(m.width * k * (.8 if rank == '10' else 1))), q['rank_h']), Image.LANCZOS)
    t = vgrad(m.width, m.height, stops).convert('RGBA'); t.putalpha(m)
    hl = ImageChops.subtract(m, ImageChops.offset(m, 1, 1))
    t.alpha_composite(Image.merge('RGBA', [Image.new('L', m.size, 255)] * 3 + [hl.point(lambda v: v * .5)]))
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    sh = Image.new('RGBA', t.size, (0, 0, 0, 0)); sh.putalpha(t.getchannel('A').filter(ImageFilter.GaussianBlur(2.5)).point(lambda v: v * .9))
    x0, y0 = int(q['x'] - t.width / 2), int(q['rank_y'] - t.height / 2)
    layer.alpha_composite(sh, (x0 + 1, y0 + 3)); layer.alpha_composite(t, (x0, y0))
    place(layer, pipset[suit], q['x'], q['suit_y'], q['suit_h'] * (1.1 if suit == 'D' else 1))
    card.alpha_composite(layer); card.alpha_composite(layer.rotate(180))

def face(theme, rank, suit, pipset):
    if rank + suit in EXACT[theme]: return fit(load(f'{theme}-{rank}{suit}'))
    if rank in 'JQK': return None
    red = suit in 'HD'
    card = fit(load(f'{theme}-plate-{"red" if red else "black"}'))
    if rank == 'A':
        glow = (255, 190, 90) if theme == 'eclipse' else ((255, 90, 90) if red else (150, 200, 255))
        place(card, pipset[suit], 50 * U, 72.5 * U, 54 * U * (1.15 if suit == 'D' else 1), glow=glow)
    else:
        n = int(rank); size = (17 if n >= 8 else 20) * U
        for x, y, ang in layout(rank):
            place(card, pipset[suit], x * U, y * U, size * (1.12 if suit == 'D' else 1), ang)
    index(card, theme, rank, suit, pipset)
    # Keep the plate's rounded corners.
    m = fit(load(f'{theme}-plate-black')).getchannel('A')
    card.putalpha(ImageChops.multiply(card.getchannel('A'), m))
    return card

if __name__ == '__main__':
    for theme in ('eclipse', 'prism'):
        ps = pips(theme)
        os.makedirs(os.path.join(OUT, theme), exist_ok=True)
        for s in 'SHCD':
            for r in RANKS:
                im = face(theme, r, s, ps)
                if im is not None: im.save(os.path.join(OUT, theme, f'{r}{s}.png'))
    print('done')
