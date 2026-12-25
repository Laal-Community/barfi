"""Shared helpers for the tutor face tools: the mesh in bind pose, a front orthographic rasteriser (x right, y up,
looking down -Z at Barfi's face) and a UV-space rasteriser (3D position + normal per atlas texel)."""
import json, os
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.path.join(HERE, "work")
FACES = os.path.join(HERE, "..", "..", "public", "3d", "faces")
ATLAS = 1024

def load_mesh():
    cache = os.path.join(WORK, "mesh.npz")
    if os.path.exists(cache):
        d = np.load(cache); return d["P"], d["U"], d["I"], d["N"]
    d = json.load(open(os.path.join(WORK, "mesh.json")))
    P = np.array(d["P"]).reshape(-1, 3); U = np.array(d["U"]).reshape(-1, 2)
    I = np.array(d["I"]).reshape(-1, 3); N = np.array(d["N"]).reshape(-1, 3)
    N = N / np.maximum(1e-9, np.linalg.norm(N, axis=1, keepdims=True))
    np.savez(cache, P=P, U=U, I=I, N=N)
    return P, U, I, N

def face_tex(name):
    return np.asarray(Image.open(os.path.join(FACES, f"barfi-face-{name}.jpg")).convert("RGB"))

def _raster(xy, z, I, W, H, attrs):
    """Barycentric rasteriser with a z-buffer (largest z wins). xy: (n,2) pixel coords, attrs: (n,k)."""
    zb = np.full((H, W), -1e9); out = np.zeros((H, W, attrs.shape[1])); cov = np.zeros((H, W), bool)
    for t in I:
        xs = xy[t, 0]; ys = xy[t, 1]
        x0 = max(int(np.floor(xs.min())), 0); x1 = min(int(np.ceil(xs.max())), W - 1)
        y0 = max(int(np.floor(ys.min())), 0); y1 = min(int(np.ceil(ys.max())), H - 1)
        if x0 > x1 or y0 > y1: continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        den = (ys[1] - ys[2]) * (xs[0] - xs[2]) + (xs[2] - xs[1]) * (ys[0] - ys[2])
        if abs(den) < 1e-12: continue
        w0 = ((ys[1] - ys[2]) * (gx - xs[2]) + (xs[2] - xs[1]) * (gy - ys[2])) / den
        w1 = ((ys[2] - ys[0]) * (gx - xs[2]) + (xs[0] - xs[2]) * (gy - ys[2])) / den
        w2 = 1 - w0 - w1
        m = (w0 >= -1e-4) & (w1 >= -1e-4) & (w2 >= -1e-4)
        if not m.any(): continue
        zz = w0 * z[t[0]] + w1 * z[t[1]] + w2 * z[t[2]]
        yy = gy.astype(int); xx = gx.astype(int)
        up = m & (zz > zb[yy, xx])
        if not up.any(): continue
        a = w0[up, None] * attrs[t[0]] + w1[up, None] * attrs[t[1]] + w2[up, None] * attrs[t[2]]
        zb[yy[up], xx[up]] = zz[up]; out[yy[up], xx[up]] = a; cov[yy[up], xx[up]] = True
    return out, zb, cov

class Front:
    """Front orthographic view of the box x0..x1, y0..y1 (metres) at ppm pixels per metre."""
    def __init__(self, x0, x1, y0, y1, ppm):
        self.x0, self.x1, self.y0, self.y1, self.ppm = x0, x1, y0, y1, ppm
        self.W = int(round((x1 - x0) * ppm)); self.H = int(round((y1 - y0) * ppm))
        P, U, I, N = load_mesh()
        keep = I[(P[I][:, :, 1].max(1) > y0 - 0.02) & (P[I][:, :, 1].min(1) < y1 + 0.02) & (P[I][:, :, 0].max(1) > x0 - 0.02) & (P[I][:, :, 0].min(1) < x1 + 0.02)]
        uv, self.zb, self.cov = _raster(self.px(P), P[:, 2], keep, self.W, self.H, U)
        self.uv = uv
    def px(self, P):
        return np.stack([(P[:, 0] - self.x0) * self.ppm, (self.y1 - P[:, 1]) * self.ppm], 1)
    def render(self, tex):
        th, tw, _ = tex.shape
        tx = np.clip((self.uv[..., 0] * tw).astype(int), 0, tw - 1); ty = np.clip((self.uv[..., 1] * th).astype(int), 0, th - 1)
        img = tex[ty, tx].copy(); img[~self.cov] = 40
        return img

def uv_maps():
    """Per atlas texel: 3D position, normal and coverage (cached in work/uvmap.npz)."""
    cache = os.path.join(WORK, "uvmap.npz")
    if os.path.exists(cache):
        d = np.load(cache); return d["pos"], d["nrm"], d["cov"]
    P, U, I, N = load_mesh()
    # only the head matters (y > 0.5 m)
    keep = I[P[I][:, :, 1].min(1) > 0.5]
    attrs = np.concatenate([P, N], 1)
    # z for the uv raster: none needed (islands don't overlap); use a constant so later triangles don't fight
    out, _, cov = _raster(U * ATLAS, np.zeros(len(P)), keep, ATLAS, ATLAS, attrs)
    pos, nrm = out[..., :3], out[..., 3:]
    np.savez(cache, pos=pos, nrm=nrm, cov=cov)
    return pos, nrm, cov
