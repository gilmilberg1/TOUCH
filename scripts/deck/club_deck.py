"""
Builds the club deck (src/ui/deck-club/*.svg): the faces used on the 3D photo tables, where far cards are small.
Large bold corner indices in Libre Caslon Text Bold (SIL Open Font License 1.1) drawn as outlines, vivid red and
black, standard pip layouts on white card stock, in the same proportions as the classic deck. Court cards carry only
their indices here; their pictures come from the classic deck, laid over the centre by the app.

Run: python3 scripts/deck/club_deck.py <path to LibreCaslonText[wght].ttf>
Needs fontTools (pip install fonttools).
"""
import os, sys
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

W, H = 167.087, 242.667
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'src', 'ui', 'deck-club')
RED, BLACK = '#c4122f', '#15171a'
# The classic deck's suit outlines, centred on the origin, 21 units tall (the club's 19).
SUITS = {
    'S': ('M7.989 3.103C7.747-.954.242-8.59 0-10.5-.242-8.591-7.747-.955-7.989 3.103c-.169 2.868 1.695 4.057 3.39 4.057 1.835-.022 3.35-2.8 3.873-3.341.242.716-1.603 6.682-2.179 6.682h5.811c-.576 0-2.421-5.966-2.179-6.682.457.496 1.797 3.258 3.874 3.341 1.694-.001 3.557-1.189 3.388-4.057', 0, 0, 21),
    'D': ('M3.243-4.725C1.126-7.59 0-10.5 0-10.5s-1.126 2.91-3.243 5.775C-5.361-1.862-8 0-8 0s2.639 1.861 4.757 4.726C-1.126 7.59 0 10.5 0 10.5s1.126-2.91 3.243-5.774C5.361 1.861 8 0 8 0S5.361-1.862 3.243-4.725', 0, 0, 21),
    'C': ('M50.291 22.698s2.375-1.9 2.375-4.534c0-1.542-1.369-4.102-4.534-4.102s-4.534 2.561-4.534 4.102c0 2.634 2.375 4.534 2.375 4.534-2.638-2.055-7.34-.652-7.34 3.455 0 2.056 1.68 4.318 4.317 4.318 3.165 0 4.534-3.455 4.534-3.455s.402 3.938-1.943 6.046h5.182c-2.345-2.107-1.943-6.046-1.943-6.046s1.37 3.455 4.534 3.455c2.64 0 4.318-2.263 4.318-4.318 0-4.107-4.703-5.51-7.34-3.455', 48.1325, 23.5615, 19),
    'H': ('M3.676-9C.433-9 0-5.523 0-5.523S-.433-9-3.676-9C-5.946-9-8-7.441-8-4.5-8-.614-1.42 3.294 0 9 1.352 3.299 8-.614 8-4.5 8-7.441 5.946-9 3.676-9', 0, 0, 18),
}
RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']

# Index: rank cap height, its centre line, the suit below it.
RANK_H, INDEX_X, RANK_TOP, SUIT_H, SUIT_GAP = 37, 19.5, 9, 23, 5
# Pips: height, columns and rows (top and bottom rows; the middle rows are spaced between them).
PIP_H, COLS, TOP, BOTTOM = 41, (56, W / 2, W - 56), 46, H - 46
LAYOUTS = {  # (column 0..2, row fraction 0 top .. 1 bottom)
    2: [(1, 0), (1, 1)],
    3: [(1, 0), (1, .5), (1, 1)],
    4: [(0, 0), (2, 0), (0, 1), (2, 1)],
    5: [(0, 0), (2, 0), (1, .5), (0, 1), (2, 1)],
    6: [(0, 0), (2, 0), (0, .5), (2, .5), (0, 1), (2, 1)],
    7: [(0, 0), (2, 0), (1, .25), (0, .5), (2, .5), (0, 1), (2, 1)],
    8: [(0, 0), (2, 0), (1, .25), (0, .5), (2, .5), (1, .75), (0, 1), (2, 1)],
    9: [(0, 0), (2, 0), (0, 1 / 3), (2, 1 / 3), (1, .5), (0, 2 / 3), (2, 2 / 3), (0, 1), (2, 1)],
    10: [(0, 0), (2, 0), (1, 1 / 6), (0, 1 / 3), (2, 1 / 3), (0, 2 / 3), (2, 2 / 3), (1, 5 / 6), (0, 1), (2, 1)],
}

def suit(s, cx, cy, height, flip=False):
    d, ox, oy, h = SUITS[s]
    k = height / h
    rot = ' rotate(180)' if flip else ''
    return f'<path d="{d}" transform="translate({cx:.3f} {cy:.3f}){rot} scale({k:.4f}) translate({-ox} {-oy})"/>'

def glyphs(font_path):
    font = instancer.instantiateVariableFont(TTFont(font_path), {'wght': 700})
    cmap, gs = font.getBestCmap(), font.getGlyphSet()
    cap = font['OS/2'].sCapHeight
    out = {}
    for ch in 'A0123456789JQK':
        name = cmap[ord(ch)]
        pen = SVGPathPen(gs)
        g = gs[name]
        g.draw(pen)
        from fontTools.pens.boundsPen import BoundsPen
        bp = BoundsPen(gs); g.draw(bp)
        out[ch] = (pen.getCommands(), bp.bounds, g.width)
    return out, cap

def rank_paths(rank, G, cap):
    """The rank's outline, scaled to RANK_H cap height, centred on INDEX_X, top at RANK_TOP; '10' is condensed."""
    k = RANK_H / cap
    squeeze = .74 if rank == '10' else 1
    parts, x = [], 0
    for ch in rank:
        d, (x0, y0, x1, y1), adv = G[ch]
        parts.append((d, x, x0, x1))
        x += adv - (60 if rank == '10' else 0)
    left = parts[0][1] + parts[0][2]
    right = parts[-1][1] + parts[-1][3]
    width = (right - left) * k * squeeze
    paths = []
    for d, off, x0, x1 in parts:
        tx = INDEX_X - width / 2 + (off - left) * k * squeeze
        paths.append(f'<path d="{d}" transform="translate({tx:.3f} {RANK_TOP + RANK_H:.3f}) scale({k * squeeze:.5f} {-k:.5f})"/>')
    return ''.join(paths)

def card(rank, s, G, cap):
    color = RED if s in 'DH' else BLACK
    index = rank_paths(rank, G, cap) + suit(s, INDEX_X, RANK_TOP + RANK_H + SUIT_GAP + SUIT_H / 2, SUIT_H)
    body = []
    if rank == 'A':
        body.append(suit(s, W / 2, H / 2, 104))
    elif rank.isdigit():
        for col, f in LAYOUTS[int(rank)]:
            y = TOP + (BOTTOM - TOP) * f
            body.append(suit(s, COLS[col], y, PIP_H if int(rank) < 9 else PIP_H - 4, flip=f > .5))
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="222.783" height="323.556" viewBox="0 0 {W} {H}">'
            '<defs><linearGradient id="stock" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/>'
            '<stop offset=".6" stop-color="#fdfbf6"/><stop offset="1" stop-color="#f3eee3"/></linearGradient></defs>'
            f'<rect x=".4" y=".4" width="{W - .8:.3f}" height="{H - .8:.3f}" rx="7" fill="url(#stock)" stroke="#1d1a16" stroke-opacity=".38" stroke-width=".8"/>'
            f'<g fill="{color}"><g stroke="{color}" stroke-width=".9" stroke-linejoin="round">{index}<g transform="rotate(180 {W / 2:.4f} {H / 2:.4f})">{index}</g></g>{"".join(body)}</g></svg>')

if __name__ == '__main__':
    G, cap = glyphs(sys.argv[1])
    os.makedirs(OUT, exist_ok=True)
    for s in 'CDHS':
        for r in RANKS:
            with open(os.path.join(OUT, f'{r}{s}.svg'), 'w') as f:
                f.write(card(r, s, G, cap))
    print('wrote', len(RANKS) * 4, 'faces to', os.path.normpath(OUT))
