"""Court art from the owner's generated images, set into each deck's own plate, frame and corner indices."""
import sys, os, glob
BASE = sys.argv[1]
sys.argv = ['x', os.path.join(BASE, 'TOUCH_skin_kit'), os.path.join(BASE, 'out'), os.path.join(BASE, 'caslon-bold.ttf')]
os.chdir(BASE)
exec(open('compose.py').read().split("if __name__ == '__main__':")[0])
import numpy as np
from PIL import Image, ImageDraw, ImageChops, ImageFilter

INSET = {'eclipse': .055, 'prism': .10}       # the source frame's width, as a share of the card's width
WIN = (int(.085 * W), int(.07 * H), int(.915 * W), int(.93 * H))   # the plate's inner window

def card_box(im):
    """The generated card inside the image: everything that differs from the image's corner colour."""
    a = np.asarray(im.convert('RGB')).astype(int)
    bg = a[:8, :8].reshape(-1, 3).mean(0)
    diff = np.abs(a - bg).max(2) > 38
    rows = np.where(diff.mean(1) > .25)[0]; cols = np.where(diff.mean(0) > .25)[0]
    return cols.min(), rows.min(), cols.max(), rows.max()

def court(theme, rank, suit, path):
    src = Image.open(path).convert('RGBA')
    x0, y0, x1, y1 = card_box(src)
    i = int((x1 - x0) * INSET[theme])
    art = src.crop((x0 + i, y0 + i, x1 - i, y1 - i))
    ww, wh = WIN[2] - WIN[0], WIN[3] - WIN[1]
    k = min(ww / art.width, wh / art.height)
    art = art.resize((int(art.width * k), int(art.height * k)), Image.LANCZOS)
    # Feather the art's own edges so it melts into the plate's field.
    m = Image.new('L', art.size, 0); f = int(.06 * art.width)
    ImageDraw.Draw(m).rounded_rectangle([f, f, art.width - f, art.height - f], f, fill=255)
    art.putalpha(ImageChops.multiply(art.getchannel('A'), m.filter(ImageFilter.GaussianBlur(f * .6))))
    plate = fit(load(f'{theme}-plate-{"red" if suit in "HD" else "black"}'))
    card = plate.copy()
    card.alpha_composite(art, (WIN[0] + (ww - art.width) // 2, WIN[1] + (wh - art.height) // 2))
    ring = Image.new('L', (W, H), 255); ImageDraw.Draw(ring).rounded_rectangle(WIN, int(.05 * W), fill=0)
    fr = plate.copy(); fr.putalpha(ImageChops.multiply(fr.getchannel('A'), ring.filter(ImageFilter.GaussianBlur(4))))
    card.alpha_composite(fr)
    index(card, theme, rank, suit, pips(theme))
    card.putalpha(ImageChops.multiply(card.getchannel('A'), plate.getchannel('A')))
    return card

for theme in ('eclipse', 'prism'):
    for p in sorted(glob.glob(os.path.join(BASE, 'z-' + theme, '*.png'))):
        name = os.path.basename(p)[len(theme) + 1:-4]
        court(theme, name[0], name[1], p).save(os.path.join(BASE, 'out', theme, name + '.png'))
print('ok')
