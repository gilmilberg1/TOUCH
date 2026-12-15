import sys
sys.argv=['x','TOUCH_skin_kit','out','caslon-500.ttf']
exec(open('compose.py').read().split("if __name__ == '__main__':")[0])
from PIL import Image, ImageDraw, ImageChops, ImageFilter
def court(theme, rank, suit, path, own_index):
    """Court art in the deck's frame with the deck's own corner indices. Art that came with its own
    indices has them covered by the plate first."""
    plate = fit(load(f'{theme}-plate-{"red" if suit in "HD" else "black"}'))
    im = Image.open(path).convert('RGBA').resize((W, H), Image.LANCZOS)
    if own_index:
        patch = Image.new('L', (W, H), 0); d = ImageDraw.Draw(patch)
        d.rounded_rectangle([0, 0, int(.30 * W), int(.33 * H)], 20, fill=255)
        patch = patch.filter(ImageFilter.GaussianBlur(10))
        patch = ImageChops.lighter(patch, patch.rotate(180))
        pl = plate.copy(); pl.putalpha(ImageChops.multiply(pl.getchannel('A'), patch)); im.alpha_composite(pl)
    ring = Image.new('L', (W, H), 255); ImageDraw.Draw(ring).rounded_rectangle([int(.085 * W), int(.07 * H), int(.915 * W), int(.93 * H)], int(.05 * W), fill=0)
    ring = ring.filter(ImageFilter.GaussianBlur(4))
    fr = plate.copy(); fr.putalpha(ImageChops.multiply(fr.getchannel('A'), ring)); im.alpha_composite(fr)
    index(im, theme, rank, suit, pips(theme))
    im.putalpha(ImageChops.multiply(im.getchannel('A'), plate.getchannel('A')))
    return im
court('prism', 'Q', 'C', 'courts/prism-QC.png', True).save('out/prism/QC.png')
court('prism', 'J', 'C', 'courts/prism-JC.png', False).save('out/prism/JC.png')
