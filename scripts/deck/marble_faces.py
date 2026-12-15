"""
Renders the Marble face skin (src/ui/deck-marble, one WebP per card): white Carrara marble with a gold double
frame, charcoal and burgundy suits edged in gold, and the owner's sculpted marble court art.

The court art arrives as one sheet of twelve cards (rows: spades, hearts, diamonds, clubs; columns: Jack, Queen,
King). Each court card keeps its own marble and figure, cut inside its painted frame and trimmed at the sides to the
deck's proportions; the deck's own frame and corner indices are drawn over it. The number cards use a generated
marble in the same tones, with the same frame and indices.

Run: python3 scripts/deck/marble_faces.py <court sheet.png> <serif bold .ttf>
(needs Pillow, numpy and the DejaVu fonts; the serif is used for the ranks, e.g. Libre Caslon Text bold)
"""
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops

sys.path.insert(0, os.path.dirname(__file__))
from skin_faces import CW, CH, R, S, SYM, ROOT, RANKS, SUITS, X, LAYOUTS, TOP, BOTTOM, bevel_masks

GOLD, GOLD_LIGHT, GOLD_DARK = (201, 164, 92), (236, 211, 150), (150, 112, 50)
INK = {False: (44, 47, 44), True: (124, 30, 36)}      # charcoal for black suits, burgundy for red ones
COURT_ROWS, COURT_COLS = 'SHDC', 'JQK'

def value_noise(w, h, cell, rng):
    g = rng.random((h // cell + 3, w // cell + 3)).astype(np.float32)
    return np.asarray(Image.fromarray((g * 255).astype(np.uint8)).resize(((w // cell + 3) * cell, (h // cell + 3) * cell), Image.BICUBIC))[:h, :w] / 255.0

def marble(seed, base_rgb=(236, 232, 226)):
    """White marble: a soft cloudy base with thin grey veins running from the lower left to the upper right."""
    rng = np.random.default_rng(seed)
    w, h = CW, CH
    turb = sum(value_noise(w, h, c, rng) * a for c, a in ((150, .55), (70, .3), (30, .15)))
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    base = np.array(base_rgb, np.float32) + (value_noise(w, h, 120, rng)[..., None] - .5) * np.array([10, 10, 12])
    out = base * np.ones((h, w, 1), np.float32)
    for freq, width, strength, warp in ((1 / 330, .06, .55, 5.5), (1 / 170, .035, .38, 4.5)):
        ang = rng.uniform(.55, .85)
        phase = (xx * np.cos(ang) - yy * np.sin(ang)) * freq * 2 * np.pi + warp * turb + rng.uniform(0, 6.28)
        v = np.abs(np.sin(phase))
        vein = np.clip(1 - v / width, 0, 1) ** 1.4
        vein = np.asarray(Image.fromarray((vein * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.9 * S))) / 255.0
        vein *= np.clip(value_noise(w, h, 80, rng) * 2.2 - .55, 0, 1)   # veins fade in and out
        out = out * (1 - vein[..., None] * strength) + np.array([140, 136, 134], np.float32) * vein[..., None] * strength
    return Image.fromarray(out.clip(0, 255).astype(np.uint8)).convert('RGBA')

def suit_colour(card, s):
    """The figure's dark robes take the suit's colour, so the courts tell apart at a glance: a clear red on hearts and
    diamonds, a deep navy on spades and clubs. Shading is kept by scaling the colour with each pixel's lightness;
    the gold, the marble and the sculpted faces are left alone."""
    a = np.asarray(card).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    lum = a.mean(axis=2)
    if s in 'DH':
        target, ref = np.array([186, 30, 42], np.float32), 86.0
        # Burgundy, not the gold's warm shade: green stays well under two thirds of red.
        mask = np.clip((r - g - 22) / 25, 0, 1) * np.clip((.6 - g / np.maximum(r, 1)) / .08, 0, 1) * np.clip((165 - lum) / 40, 0, 1)
    else:
        target, ref = np.array([26, 38, 78], np.float32), 62.0
        mask = np.clip((125 - lum) / 45, 0, 1) * np.clip((40 - (r - b)) / 25, 0, 1)
    tinted = target * np.clip(lum / ref, 0, 1.6)[..., None]
    out = a * (1 - mask[..., None]) + tinted * mask[..., None]
    return Image.fromarray(out.clip(0, 255).astype(np.uint8))

def court_art(sheet, rank, s):
    """One court card from the sheet: its painted frame cut away, trimmed at the sides to the deck's proportions."""
    a = np.asarray(sheet.convert('L')).astype(np.float32)
    col, row = COURT_COLS.index(rank), COURT_ROWS.index(s)
    w, h = sheet.size
    x0, x1 = int(w * col / 3), int(w * (col + 1) / 3)
    y0, y1 = int(h * row / 4), int(h * (row + 1) / 4)
    light = a[y0:y1, x0:x1] > 200
    xs = np.where(light.mean(axis=0) > .5)[0]; ys = np.where(light.mean(axis=1) > .5)[0]
    box = (x0 + xs[0], y0 + ys[0], x0 + xs[-1], y0 + ys[-1])
    card = sheet.crop(box)
    cw, ch = card.size
    inset = .05
    card = card.crop((int(cw * inset), int(ch * inset), int(cw * (1 - inset)), int(ch * (1 - inset))))
    cw, ch = card.size
    keep = ch * CW / CH                     # the width the deck's proportions allow at this height
    cut = max(0, (cw - keep) / 2)
    card = suit_colour(card.crop((int(cut), 0, int(cw - cut), ch)).convert('RGB'), s)
    ref = np.asarray(card).reshape(-1, 3)
    tone = tuple(int(v) for v in np.median(ref[ref.mean(axis=1) > 215], axis=0))   # the art's own marble
    w, h = int(CW * ART), int(CH * ART)
    art = card.resize((w, h), Image.LANCZOS).convert('RGBA')
    fx = np.clip(np.minimum(np.arange(w), np.arange(w)[::-1]) / (.07 * w), 0, 1)
    fy = np.clip(np.minimum(np.arange(h), np.arange(h)[::-1]) / (.05 * h), 0, 1)
    art.putalpha(Image.fromarray((np.minimum(fx[None, :], fy[:, None]) * 255).astype(np.uint8)))
    return art, tone

ART = .9   # share of the card the court art takes, so its crown and feet clear the frame and the indices

def raised(base, xy, txt, f, fill, gold_edge=True, depth=1.5):
    """Text cut in the suit's ink with a thin gold edge, a soft shadow below and a light lip above."""
    w, h = base.size
    edge = max(1, int(.9 * S)) if gold_edge else 0
    m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).text(xy, txt, font=f, fill=255, anchor='mm', stroke_width=edge)
    sh = Image.new('RGBA', (w, h), (60, 50, 40, 0))
    sh.putalpha(ImageChops.offset(m, int(depth * S), int(depth * S)).filter(ImageFilter.GaussianBlur(1.4 * S)).point(lambda v: v * 120 // 255))
    base.alpha_composite(sh)
    d = ImageDraw.Draw(base)
    if gold_edge:
        d.text(xy, txt, font=f, fill=GOLD, anchor='mm', stroke_width=edge, stroke_fill=GOLD)
    d.text(xy, txt, font=f, fill=fill, anchor='mm')

def frame(face):
    d = ImageDraw.Draw(face)
    d.rounded_rectangle([3 * S, 3 * S, CW - 3 * S, CH - 3 * S], R - 3 * S, outline=GOLD_LIGHT, width=int(2 * S))
    d.rounded_rectangle([4.5 * S, 4.5 * S, CW - 4.5 * S, CH - 4.5 * S], R - 4 * S, outline=GOLD, width=max(1, int(S)))
    d.rounded_rectangle([11 * S, 11 * S, CW - 11 * S, CH - 11 * S], R - 10 * S, outline=GOLD_DARK, width=max(1, int(.7 * S)))
    d.rounded_rectangle([11.6 * S, 11.6 * S, CW - 11.6 * S, CH - 11.6 * S], R - 10.5 * S, outline=GOLD, width=max(1, int(1.2 * S)))

def card(rank, s, bevel, sheet, serif, seed):
    red = s in 'DH'
    sym, ink = SUITS[s], INK[red]
    court = not rank.isdigit() and rank != 'A'
    if court:
        art, tone = court_art(sheet, rank, s)
        face = marble(seed, tone)
        face.alpha_composite(art, ((CW - art.width) // 2, (CH - art.height) // 2))
    else:
        face = marble(seed)
    frame(face)
    fr = ImageFont.truetype(serif, int((28 if rank == '10' else 34) * S)); fs = ImageFont.truetype(SYM, int(27 * S))
    for flip in (0, 1):
        lay = Image.new('RGBA', (CW, CH), (0, 0, 0, 0))
        raised(lay, (int(31 * S), int(41 * S)), rank, fr, ink, gold_edge=False, depth=1)
        raised(lay, (int(31 * S), int(73 * S)), sym, fs, ink, depth=1)
        if flip: lay = lay.rotate(180)
        face.alpha_composite(lay)
    if rank == 'A':
        d = ImageDraw.Draw(face)
        for r_, c, wd in [(80, GOLD, 2), (75, GOLD_LIGHT, 1)]:
            d.ellipse([CW / 2 - r_ * S, CH / 2 - r_ * S, CW / 2 + r_ * S, CH / 2 + r_ * S], outline=c, width=int(wd * S))
        raised(face, (CW // 2, CH // 2 + int(4 * S)), sym, ImageFont.truetype(SYM, int(140 * S)), ink, depth=3)
    elif not court:
        n = int(rank)
        size = 46 if n < 9 else 40
        for col, f in LAYOUTS[n]:
            px, py = X[col] * CW, (TOP + (BOTTOM - TOP) * f) * CH
            lay = Image.new('RGBA', (CW, CH), (0, 0, 0, 0))
            raised(lay, (int(px), int(py)), sym, ImageFont.truetype(SYM, int(size * S)), ink, depth=1.5)
            if f > .5: lay = lay.rotate(180, center=(px, py))
            face.alpha_composite(lay)
    # Bevelled edge: light toward the top-left, a soft shade toward the bottom-right.
    tl, br = bevel
    edge = Image.new('L', (CW, CH), 0); ImageDraw.Draw(edge).rounded_rectangle([0, 0, CW - 1, CH - 1], R, outline=255, width=int(4 * S))
    edge = edge.filter(ImageFilter.GaussianBlur(2 * S))
    face.alpha_composite(Image.merge('RGBA', [Image.new('L', (CW, CH), 255)] * 3 + [ImageChops.multiply(edge, tl).point(lambda v: v * 170 // 255)]))
    face.alpha_composite(Image.merge('RGBA', [Image.new('L', (CW, CH), 70)] * 3 + [ImageChops.multiply(edge, br).point(lambda v: v * 110 // 255)]))
    m = Image.new('L', (CW, CH), 0); ImageDraw.Draw(m).rounded_rectangle([0, 0, CW - 1, CH - 1], R, fill=255)
    face.putalpha(ImageChops.multiply(face.getchannel('A'), m))
    return face

if __name__ == '__main__':
    sheet = Image.open(sys.argv[1]).convert('RGB')
    serif = sys.argv[2]
    out = sys.argv[3] if len(sys.argv) > 3 else os.path.join(ROOT, 'deck-marble')
    os.makedirs(out, exist_ok=True)
    bevel = bevel_masks()
    for i, s in enumerate('CDHS'):
        for j, r in enumerate(RANKS):
            card(r, s, bevel, sheet, serif, 1000 + i * 13 + j).save(os.path.join(out, f'{r}{s}.webp'), quality=88, method=6)
    print('wrote the marble skin to', out)
