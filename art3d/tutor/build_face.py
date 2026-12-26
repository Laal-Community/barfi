"""Builds the tutor's face layers for 3D Barfi from his existing face textures (public/3d/faces/barfi-face-*.jpg):

  public/3d/tutor/barfi-mouths.png  one cell per viseme (15, the set in src/tutor/types.ts), cropped from the atlas
                                    regions the mouth covers (alpha = where the mouth layer replaces the face)
  public/3d/tutor/barfi-eyes.png    closed eyes (from the blink face), cropped the same way, for blinks over any face
  public/3d/faces/barfi-face-confused.jpg   a full face: one brow raised, one worried, a small frown
  src/tutor/stage/barfiFaceLayers.json      where each crop sits in the atlas and in its strip

The face is painted into the body atlas across several UV islands, so mouths are drawn in a front orthographic
projection of the head (in the style of Barfi's own open-mouth grin: navy mouth, pink tongue, dark outline) over a
"clean plate" of the neutral face (its mouth line painted out), then baked back through the mesh into atlas texels.
Run: node mesh_dump.mjs ../../public/3d/barfi.glb work/mesh.json && python3 build_face.py
"""
import json, os
import numpy as np, cv2
from PIL import Image, ImageDraw
from scipy import ndimage
from common import Front, uv_maps, face_tex, WORK, HERE, ATLAS

OUT_PUBLIC = os.path.join(HERE, "..", "..", "public", "3d", "tutor")
OUT_FACES = os.path.join(HERE, "..", "..", "public", "3d", "faces")
OUT_JSON = os.path.join(HERE, "..", "..", "src", "tutor", "stage", "barfiFaceLayers.json")
os.makedirs(OUT_PUBLIC, exist_ok=True); os.makedirs(WORK, exist_ok=True)

PPM = 1500
F = Front(-0.15, 0.13, 0.56, 0.84, PPM)
CX = -0.010            # the face's centre line (philtrum) in metres
NOSE_Y = 0.6735        # bottom of the nose (start of the philtrum)
TOP_Y = 0.6365         # centre of the upper lip while speaking
CURL = 0.016           # how far the mouth corners sit above the centre (Barfi always smiles a little)
SS = 4                 # supersampling for the drawn mouths

INK = (22, 22, 44); MOUTH = (32, 30, 74); TONGUE = (234, 140, 150); TONGUE_LINE = (205, 108, 122); TEETH = (244, 242, 240)

def px(x, y): return ((x - F.x0) * PPM, (F.y1 - y) * PPM)
def lum(img): return img.astype(float).mean(2)

front = {n: F.render(face_tex(n)) for n in ["neutral", "blink", "sad", "surprised", "smile"]}
for n, im in front.items(): Image.fromarray(im).save(os.path.join(WORK, f"front_{n}.png"))

# --- clean plate: the neutral face with its mouth line and philtrum painted out -----------------------------------
neu = front["neutral"]
yy, xx = np.mgrid[0:F.H, 0:F.W]
ym = F.y1 - (yy + 0.5) / PPM; xm = F.x0 + (xx + 0.5) / PPM
zone = (ym < NOSE_Y - 0.0005) & (ym > 0.60) & (np.abs(xm - CX) < 0.13)
line = zone & (lum(neu) < 150)
line = ndimage.binary_dilation(line, iterations=3) & zone
plate = cv2.inpaint(np.ascontiguousarray(neu), line.astype(np.uint8) * 255, 7, cv2.INPAINT_TELEA)
plate = cv2.GaussianBlur(plate, (0, 0), 0.6) * line[..., None] + plate * (~line[..., None])
plate = plate.astype(np.uint8)
Image.fromarray(plate).save(os.path.join(WORK, "plate.png"))

# --- parametric mouth --------------------------------------------------------------------------------------------
def top_y(s, curl): return TOP_Y + curl * s * s

def outline_pts(W, H, r, curl, n=48):
    """Opening polygon (metres): a smile-crescent (r=0) blending into an ellipse (r=1). Returns top & bottom edges."""
    s = np.linspace(-1, 1, n)
    # crescent: top follows the smiling upper lip; bottom drops by H at the centre
    tc = top_y(s, curl); bc = tc - H * np.power(np.clip(1 - s * s, 0, 1), 0.75)
    # ellipse hanging from the centre of the upper lip
    yc = TOP_Y - H / 2 + 0.001; e = np.sqrt(np.clip(1 - s * s, 0, 1))
    te = yc + (H / 2) * e; be = yc - (H / 2) * e
    x = CX + W * s
    return x, tc * (1 - r) + te * r, bc * (1 - r) + be * r

def draw_mouth(spec):
    big = Image.fromarray(plate).resize((F.W * SS, F.H * SS), Image.BICUBIC)
    d = ImageDraw.Draw(big)
    P = lambda x, y: (px(x, y)[0] * SS, px(x, y)[1] * SS)
    lw = spec.get("lw", 4.2) * SS
    W, H, r = spec["W"], spec["H"], spec.get("r", 0.0); curl = spec.get("curl", CURL) * (1 - r)
    x, t, b = outline_pts(W, H, r, curl)
    top_c = t[len(t) // 2]
    if H <= 0.0015:   # closed: one lip line
        pts = [P(a, c) for a, c in zip(x, t)]
        d.line(pts, fill=INK, width=int(lw * spec.get("press", 1.0)), joint="curve")
    else:
        poly = [P(a, c) for a, c in zip(x, t)] + [P(a, c) for a, c in zip(x[::-1], b[::-1])]
        mask = Image.new("L", big.size, 0); ImageDraw.Draw(mask).polygon(poly, fill=255)
        inner = Image.new("RGB", big.size, MOUTH); di = ImageDraw.Draw(inner)
        h_px = H * PPM * SS
        tongue = spec.get("tongue")
        if tongue:
            # a soft pink tongue: low in the mouth, or its tip raised towards the teeth (l, n, th)
            ty = {"low": min(b) + H * 0.28, "up": top_c - H * 0.55, "tip": top_c - H * 0.35}[tongue]
            tw = W * (0.62 if r < 0.5 else 0.75); th = H * (0.55 if tongue == "low" else 0.5)
            cx_, cy_ = P(CX, ty)
            di.ellipse([cx_ - tw * PPM * SS, cy_ - th * PPM * SS * 0.5, cx_ + tw * PPM * SS, cy_ + th * PPM * SS * 1.2], fill=TONGUE)
            di.line([(cx_, cy_ - th * PPM * SS * 0.2), (cx_, cy_ + th * PPM * SS * 0.5)], fill=TONGUE_LINE, width=int(1.4 * SS))
        teeth = spec.get("teeth", 0.0)
        if teeth > 0:   # upper teeth: a band under the upper lip
            band = [P(a, c) for a, c in zip(x, t)] + [P(a, c - H * teeth) for a, c in zip(x[::-1], t[::-1])]
            di.polygon(band, fill=TEETH)
        if spec.get("lower_teeth"):
            band = [P(a, c) for a, c in zip(x, b)] + [P(a, c + H * spec["lower_teeth"]) for a, c in zip(x[::-1], b[::-1])]
            di.polygon(band, fill=TEETH)
        big.paste(inner, (0, 0), mask)
        d.line(poly + [poly[0]], fill=INK, width=int(lw), joint="curve")
    if r < 0.5:   # Barfi's little smile hooks at the mouth corners
        for side in (-1, 1):
            cxp, cyp = x[0 if side < 0 else -1], t[0 if side < 0 else -1]
            hx = [cxp + side * 0.006 * k / 6 for k in range(7)]; hy = [cyp + 0.0045 * (k / 6) ** 1.6 for k in range(7)]
            d.line([P(a, c) for a, c in zip(hx, hy)], fill=INK, width=int(lw * 0.85), joint="curve")
    # the philtrum from the nose to the upper lip
    d.line([P(CX, NOSE_Y + 0.0015), P(CX, top_c)], fill=INK, width=int(spec.get("lw", 4.2) * SS * 0.9))
    if spec.get("lip"):   # f/v: the lower lip tucked under the teeth, a soft shadow line below the mouth
        d.line([P(a, c - 0.007) for a, c in zip(x[6:-6], t[6:-6])], fill=(150, 150, 170), width=int(1.6 * SS), joint="curve")
    img = np.asarray(big.resize((F.W, F.H), Image.LANCZOS))
    return img

# The 15 visemes of src/tutor/types.ts. sil = Barfi's own resting smile (the neutral face, untouched).
V = {
    "PP": dict(W=0.078, H=0.0, curl=0.009, press=1.25),
    "FF": dict(W=0.07, H=0.0075, curl=0.010, teeth=0.95, lip=True),
    "TH": dict(W=0.07, H=0.015, curl=0.011, teeth=0.35, tongue="tip"),
    "DD": dict(W=0.074, H=0.019, curl=0.012, teeth=0.25, tongue="low"),
    "kk": dict(W=0.076, H=0.025, curl=0.012, tongue="low"),
    "CH": dict(W=0.054, H=0.021, r=0.45, teeth=0.32, lower_teeth=0.22),
    "SS": dict(W=0.08, H=0.011, curl=0.013, teeth=0.5, lower_teeth=0.4),
    "nn": dict(W=0.07, H=0.017, curl=0.012, tongue="up"),
    "RR": dict(W=0.05, H=0.022, r=0.6, tongue="low"),
    "aa": dict(W=0.086, H=0.05, curl=0.014, teeth=0.1, tongue="low"),
    "E": dict(W=0.09, H=0.032, curl=0.015, teeth=0.18, tongue="low"),
    "I": dict(W=0.092, H=0.019, curl=0.016, teeth=0.3, lower_teeth=0.25),
    "O": dict(W=0.045, H=0.043, r=1.0, tongue="low"),
    "U": dict(W=0.029, H=0.027, r=1.0),
}
ORDER = ["sil", "PP", "FF", "TH", "DD", "kk", "CH", "SS", "nn", "RR", "aa", "E", "I", "O", "U"]
mouths = {"sil": neu}
for k, spec in V.items(): mouths[k] = draw_mouth(spec)
Image.fromarray(np.concatenate([np.concatenate([mouths[k][int(F.H*0.38):int(F.H*0.85)] for k in ORDER[i:i+5]], 1) for i in (0, 5, 10)], 0)).save(os.path.join(WORK, "visemes_front.png"))

# --- front-space masks -------------------------------------------------------------------------------------------
def feather(m, grow, soft):
    m = ndimage.binary_dilation(m, iterations=grow) if grow else m
    return np.clip(ndimage.gaussian_filter(m.astype(float), soft) * 1.6, 0, 1) * (ndimage.binary_dilation(m, iterations=int(soft * 2)))
changed = np.zeros((F.H, F.W), bool)
for k in ORDER: changed |= np.abs(mouths[k].astype(int) - neu.astype(int)).sum(2) > 30
# the base faces' own mouths (the smile's corners, the confused/sad frown) must hide under the layer too
for k in ("smile", "sad"): changed |= np.abs(front[k].astype(int) - neu.astype(int)).sum(2) > 45
changed &= zone | ((ym < NOSE_Y + 0.001) & (np.abs(xm - CX) < 0.004))
mouth_mask = feather(changed, 5, 3.0)
mouth_mask[ym > NOSE_Y + 0.003] = 0
eyes_zone = (ym > 0.695) & (ym < 0.80)
eye_changed = eyes_zone & (np.abs(front["blink"].astype(int) - neu.astype(int)).sum(2) > 40)
eye_changed = ndimage.binary_opening(eye_changed, iterations=1)
eye_mask = feather(eye_changed, 6, 3.0)

# --- bake front images into atlas texels -------------------------------------------------------------------------
pos, nrm, cov = uv_maps()
fx = (pos[..., 0] - F.x0) * PPM - 0.5; fy = (F.y1 - pos[..., 1]) * PPM - 0.5
inside = cov & (fx >= 0) & (fx < F.W - 1) & (fy >= 0) & (fy < F.H - 1) & (nrm[..., 2] > 0.05)
zf = np.full(inside.shape, -1e9); zf[inside] = F.zb[np.clip(fy[inside].round().astype(int), 0, F.H - 1), np.clip(fx[inside].round().astype(int), 0, F.W - 1)]
visible = inside & (np.abs(pos[..., 2] - zf) < 0.006)

def sample(img, chans=True):
    if chans:
        out = np.zeros((ATLAS, ATLAS, img.shape[2]))
        for c in range(img.shape[2]): out[..., c][visible] = ndimage.map_coordinates(img[..., c].astype(float), [fy[visible], fx[visible]], order=1)
        return out
    out = np.zeros((ATLAS, ATLAS)); out[visible] = ndimage.map_coordinates(img.astype(float), [fy[visible], fx[visible]], order=1); return out

def gutter(color, alpha, src_mask, reach=10):
    """Push colours and alpha from baked texels into the empty texels beside them (no seams under mipmapping)."""
    dist, (iy, ix) = ndimage.distance_transform_edt(~src_mask, return_indices=True)
    fill = (~src_mask) & (dist <= reach) & (alpha[iy, ix] > 0)
    color = color.copy(); alpha = alpha.copy()
    color[fill] = color[iy[fill], ix[fill]]; alpha[fill] = alpha[iy[fill], ix[fill]]
    return color, alpha

neu_atlas = face_tex("neutral").astype(float)
def bake_layer(images, mask):
    a = sample(mask, chans=False); a[a < 0.02] = 0
    layers = {}
    for k, img in images.items():
        col = neu_atlas.copy()
        s = sample(img)
        # inside the mask the baked colour; outside it the atlas itself (alpha 0 there anyway)
        col[visible] = s[visible]
        col2, a2 = gutter(col, a, visible & (a > 0))
        layers[k] = col2
    _, a2 = gutter(neu_atlas, a, visible & (a > 0))
    return layers, a2

def rects_of(alpha, pad=3):
    lab, n = ndimage.label(ndimage.binary_dilation(alpha > 0, iterations=pad))
    out = []
    for sl in ndimage.find_objects(lab):
        y0, y1, x0, x1 = sl[0].start, sl[0].stop, sl[1].start, sl[1].stop
        if (y1 - y0) * (x1 - x0) < 20: continue
        out.append([x0, y0, x1, y1])
    return sorted(out)

def strip(layers, alpha, order, name):
    rects = rects_of(alpha)
    cw = max(r[2] - r[0] for r in rects) + 2          # +2: a 1px border between cells (bilinear filtering)
    rows = []; y = 0
    for r in rects: rows.append(y); y += (r[3] - r[1]) + 2
    Wd, Ht = cw * len(order), y
    img = np.zeros((Ht, Wd, 4), np.uint8)
    for si, k in enumerate(order):
        for r, oy in zip(rects, rows):
            x0, y0, x1, y1 = r
            img[oy + 1: oy + 1 + (y1 - y0), si * cw + 1: si * cw + 1 + (x1 - x0), :3] = np.clip(layers[k][y0:y1, x0:x1], 0, 255)
            img[oy + 1: oy + 1 + (y1 - y0), si * cw + 1: si * cw + 1 + (x1 - x0), 3] = np.clip(alpha[y0:y1, x0:x1] * 255, 0, 255)
    Image.fromarray(img, "RGBA").save(os.path.join(OUT_PUBLIC, name), optimize=True)
    return {"file": name, "size": [Wd, Ht], "cell": cw, "slots": order,
            "rects": [{"atlas": [r[0], r[1], r[2], r[3]], "strip": [1, oy + 1]} for r, oy in zip(rects, rows)]}

mouth_layers, mouth_alpha = bake_layer(mouths, mouth_mask)
eye_layers, eye_alpha = bake_layer({"closed": front["blink"]}, eye_mask)
info = {"atlas": ATLAS, "mouth": strip(mouth_layers, mouth_alpha, ORDER, "barfi-mouths.png"), "eyes": strip(eye_layers, eye_alpha, ["closed"], "barfi-eyes.png")}

# --- the confused face: viewer-left eye worried (sad), viewer-right brow raised (surprised), a small frown --------
conf = neu.copy().astype(float)
left = (xm < CX) & (ym > 0.69); right = (xm >= CX) & (ym > 0.69)
soft = ndimage.gaussian_filter(left.astype(float), 6)
for src, w in ((front["sad"], soft), (front["surprised"], 1 - soft)):
    region = (ym > 0.69) & (ym < 0.84)
    ww = (w * region)[..., None]
    conf = conf * (1 - ww) + src.astype(float) * ww
conf = conf.astype(np.uint8)
frown = feather(zone & (np.abs(front["sad"].astype(int) - neu.astype(int)).sum(2) > 30), 4, 2.5)
conf = (conf * (1 - frown[..., None]) + front["sad"] * frown[..., None]).astype(np.uint8)
Image.fromarray(conf).save(os.path.join(WORK, "front_confused.png"))
cmask = np.clip(ndimage.gaussian_filter(((ym > 0.69) & (ym < 0.83) & (np.abs(xm - CX) < 0.14)).astype(float), 4) + frown, 0, 1)
a = sample(cmask, chans=False)
s = sample(conf)
atlas = neu_atlas.copy(); atlas[visible] = atlas[visible] * (1 - a[visible, None]) + s[visible] * a[visible, None]
col, _ = gutter(atlas, a, visible & (a > 0))
Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)).save(os.path.join(OUT_FACES, "barfi-face-confused.jpg"), quality=85, optimize=True)

json.dump(info, open(OUT_JSON, "w"), indent=1)
print("mouth rects", info["mouth"]["rects"], info["mouth"]["size"]); print("eye rects", info["eyes"]["rects"], info["eyes"]["size"])
