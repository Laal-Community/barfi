"""Phone textures for the splash: back decal (Barfi logo on the phone's pearl-white back) and the lit screen.
usage: python3 make_phone_textures.py <repo>/public/img/barfi-logo.webp - tex/"""
import sys, os
from PIL import Image, ImageDraw, ImageFilter
logo, icon, out = sys.argv[1], sys.argv[2], sys.argv[3]
os.makedirs(out, exist_ok=True)
BACK = (244, 247, 252)
# back: 512x1024 (the phone's aspect is about 1:1.9); logo centred a bit above the middle, soft blue ring around it
W, H = 512, 1024
im = Image.new('RGB', (W, H), BACK)
d = ImageDraw.Draw(im)
for i in range(H):   # faint top-to-bottom pearl gradient
    k = i / H
    d.line([(0, i), (W, i)], fill=(int(244 - 10 * k), int(247 - 8 * k), int(252 - 3 * k)))
ring = Image.new('RGBA', (W, H), (0, 0, 0, 0)); rd = ImageDraw.Draw(ring)
cx, cy, r = W // 2, int(H * 0.5), 246
rd.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(79, 143, 224, 46))
rd.ellipse([cx - r + 14, cy - r + 14, cx + r - 14, cy + r - 14], fill=(255, 255, 255, 255))
im.paste(ring, (0, 0), ring)
lg = Image.open(logo).convert('RGBA').resize((430, 430), Image.LANCZOS)
im.paste(lg, (cx - 215, cy - 215), lg)
# wordmark under the logo
d = ImageDraw.Draw(im)
im.save(os.path.join(out, 'phone-back.jpg'), quality=88)
# screen: 256x512, Barfi blue-to-violet glow with the app icon (what Barfi is looking at)
W2, H2 = 256, 512
sc = Image.new('RGB', (W2, H2))
sd = ImageDraw.Draw(sc)
for i in range(H2):
    k = i / H2
    sd.line([(0, i), (W2, i)], fill=(int(79 + (122 - 79) * k), int(143 + (108 - 143) * k), int(224 + (240 - 224) * k)))
sd.rounded_rectangle([(W2 - 160) // 2, 140, (W2 + 160) // 2, 300], radius=40, fill=(255, 255, 255))
ic = Image.open(logo).convert('RGBA').resize((136, 136), Image.LANCZOS)
sc.paste(ic, ((W2 - 136) // 2, 152), ic)
for y in (340, 372, 404):
    sd.rounded_rectangle([40, y, W2 - 40, y + 16], radius=8, fill=(225, 236, 255))
sc.save(os.path.join(out, 'phone-screen.jpg'), quality=88)
print('OK')
