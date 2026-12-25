"""Jaw / lip morph targets for 3D Barfi, one per viseme (viseme_PP ... viseme_U; viseme_sil is the rest pose).

Barfi's mouth is painted (build_face.py draws the viseme mouths); these targets move the geometry under it so the
mouth reads in 3D too: the jaw swings down and back about a pivot behind the muzzle, lips round (corners in, muzzle
forward) or widen (corners out). Writes work/morphs.json (world-space metre deltas) for add_morphs.mjs.
"""
import json, os
import numpy as np
from common import load_mesh, WORK

P, U, I, N = load_mesh()
CX, TOP_Y, CURL = -0.010, 0.6365, 0.016
x, y, z = P[:, 0] - CX, P[:, 1], P[:, 2]

def smooth(e0, e1, v):
    t = np.clip((v - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)

front = smooth(0.17, 0.24, z)                          # the muzzle and chin, not the cheeks' sides or the back
side = 1 - smooth(0.07, 0.14, np.abs(x))               # fades out towards the jaw corners
lip = TOP_Y + CURL * np.clip(x / 0.09, -1, 1) ** 2      # the upper lip line
below = smooth(lip - 0.001, lip - 0.010, y)           # 0 on/above the upper lip, 1 a centimetre below
chin = smooth(0.552, 0.585, y)                          # 0 at the neck
jaw_w = front * side * below * chin

# jaw: rotate about a pivot behind and above the mouth (radians at full)
piv = np.array([CX, 0.668, 0.14]); ang = 0.16
d = P - piv
c, s = np.cos(-ang), np.sin(-ang)
rot_y = d[:, 1] * c - d[:, 2] * s; rot_z = d[:, 1] * s + d[:, 2] * c
jaw = np.zeros_like(P); jaw[:, 1] = (rot_y - d[:, 1]) * jaw_w; jaw[:, 2] = (rot_z - d[:, 2]) * jaw_w

near = front * (1 - smooth(0.05, 0.11, np.hypot(x, (y - 0.630) * 1.3))) * smooth(0.56, 0.59, y) * (1 - smooth(0.668, 0.68, y))
roundd = np.zeros_like(P); roundd[:, 0] = -0.32 * x * near; roundd[:, 2] = 0.007 * near
wide = np.zeros_like(P); wide[:, 0] = 0.14 * x * near * smooth(0.0, 0.03, np.abs(x)); wide[:, 1] = 0.003 * near * smooth(0.02, 0.07, np.abs(x))

MIX = {  # jaw, round, wide
    "PP": (-0.06, 0.1, 0.0), "FF": (0.08, 0.0, 0.1), "TH": (0.16, 0.0, 0.1), "DD": (0.22, 0.0, 0.15),
    "kk": (0.3, 0.0, 0.1), "CH": (0.18, 0.55, 0.0), "SS": (0.08, 0.0, 0.3), "nn": (0.18, 0.0, 0.1),
    "RR": (0.2, 0.5, 0.0), "aa": (0.62, 0.0, 0.1), "E": (0.4, 0.0, 0.4), "I": (0.22, 0.0, 0.6),
    "O": (0.5, 0.85, 0.0), "U": (0.2, 1.0, 0.0),
}
out = {}
for k, (j, r, w) in MIX.items():
    dlt = jaw * j + roundd * r + wide * w
    idx = np.nonzero(np.abs(dlt).max(1) > 1e-5)[0]
    out[k] = {"idx": idx.tolist(), "d": np.round(dlt[idx], 6).tolist()}
    print(k, len(idx), np.abs(dlt).max().round(4))
json.dump(out, open(os.path.join(WORK, "morphs.json"), "w"))
