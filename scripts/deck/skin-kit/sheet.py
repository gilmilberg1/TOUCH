import os, sys
from PIL import Image, ImageDraw, ImageFont
out, theme = sys.argv[1], sys.argv[2]
R = ['A','2','3','4','5','6','7','8','9','10','J','Q','K']
w, h, g = 120, 175, 8
sheet = Image.new('RGB', (13 * (w + g) + g, 4 * (h + g) + g), (16, 22, 34))
d = ImageDraw.Draw(sheet); f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 13)
for j, s in enumerate('SHCD'):
    for i, r in enumerate(R):
        x, y = g + i * (w + g), g + j * (h + g)
        p = os.path.join(out, theme, r + s + '.png')
        if os.path.exists(p):
            im = Image.open(p).resize((w, h), Image.LANCZOS); sheet.paste(im, (x, y), im)
        else:
            d.rounded_rectangle([x, y, x + w, y + h], 8, outline=(120, 120, 140), width=1)
            d.text((x + w / 2, y + h / 2), r + s + '\nmissing art', font=f, fill=(170, 170, 190), anchor='mm', align='center')
sheet.save(os.path.join(out, theme + '-sheet.png'))
