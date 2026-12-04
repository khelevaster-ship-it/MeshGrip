"""The skinning reference for test/skin_checks.js: an independent reading of a body .glb (numpy only) that poses a few
bones and skins chosen points with all eight weights, written to test/skin_pins.json. The page's own skinning
(hand_core.js) must give the same numbers.   python3 -I tools/skin_ref.py test/data/boy_dressed.glb"""
import json, struct, sys, os
import numpy as np

src = sys.argv[1]
b = open(src, "rb").read()
n = struct.unpack("<I", b[12:16])[0]; j = json.loads(b[20:20 + n]); o = 20 + n
binb = b[o + 8:o + 8 + struct.unpack("<I", b[o:o + 4])[0]]
CT = {5121: ("u1", 1), 5123: ("<u2", 2), 5125: ("<u4", 4), 5126: ("<f4", 4)}
SZ = {"SCALAR": 1, "VEC3": 3, "VEC4": 4, "MAT4": 16}
def acc(i):
    a = j["accessors"][i]; bv = j["bufferViews"][a["bufferView"]]; dt, nb = CT[a["componentType"]]; k = SZ[a["type"]]
    stride = bv.get("byteStride", k * nb); base = bv.get("byteOffset", 0) + a.get("byteOffset", 0)
    rows = [np.frombuffer(binb, dtype=dt, count=k, offset=base + r * stride) for r in range(a["count"])]
    out = np.array(rows, dtype=np.float64)
    if a.get("normalized"): out /= {5121: 255, 5123: 65535}[a["componentType"]]
    return out
def local(nd):
    if "matrix" in nd: return np.array(nd["matrix"], dtype=np.float64).reshape(4, 4).T
    t = nd.get("translation", [0, 0, 0]); x, y, z, w = nd.get("rotation", [0, 0, 0, 1]); s = nd.get("scale", [1, 1, 1])
    R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    M = np.eye(4); M[:3, :3] = R * np.array(s); M[:3, 3] = t; return M
nodes = j["nodes"]; par = {c: i for i, nd in enumerate(nodes) for c in nd.get("children", [])}
def world(i, L):
    return L[i] if i not in par else world(par[i], L) @ L[i]
def rot(axis, deg):
    a = np.radians(deg); c, s = np.cos(a), np.sin(a); M = np.eye(4)
    i, k = {"x": (1, 2), "y": (2, 0), "z": (0, 1)}[axis]; M[i, i] = c; M[i, k] = -s; M[k, i] = s; M[k, k] = c; return M
POSE = {"upperarm_r": ("x", 50), "hand_r": ("y", 20), "index_02_r": ("z", 40), "thumb_01_r": ("x", -25)}
L = [local(nd) for nd in nodes]
name = {nd.get("name"): i for i, nd in enumerate(nodes)}
for bn, (ax, dg) in POSE.items(): L[name[bn]] = L[name[bn]] @ rot(ax, dg)
sk = j["skins"][0]; joints = sk["joints"]; ibm = acc(sk["inverseBindMatrices"]).reshape(-1, 4, 4).transpose(0, 2, 1)
Mj = [world(jn, L) @ ibm[k] for k, jn in enumerate(joints)]
body = next(nd for nd in nodes if "mesh" in nd and "JOINTS_1" in j["meshes"][nd["mesh"]]["primitives"][0]["attributes"])
pa = j["meshes"][body["mesh"]]["primitives"][0]["attributes"]
P = acc(pa["POSITION"]); J = np.hstack([acc(pa["JOINTS_0"]), acc(pa["JOINTS_1"])]).astype(int); W = np.hstack([acc(pa["WEIGHTS_0"]), acc(pa["WEIGHTS_1"])])
jn = [nodes[x]["name"] for x in joints]
fid = [jn.index(n) for n in ("index_02_r", "index_03_r", "thumb_02_r")]
eight = [v for v in range(len(P)) if W[v, 4:].sum() > 0.05 and any(J[v, c] == jn.index("upperarm_r") for c in range(8))][:8]
fing = [v for v in range(len(P)) if np.argmax(W[v]) < 8 and J[v, np.argmax(W[v])] in fid][:8]
pts = []
for v in eight + fing:
    out = np.zeros(3); sw = 0
    for c in range(8):
        w = W[v, c]
        if w == 0: continue
        sw += w; out += w * (Mj[J[v, c]] @ np.append(P[v], 1))[:3]
    if abs(sw - 1) > 1e-6: out /= sw
    pts.append({"v": int(v), "at": [round(float(x), 7) for x in out], "w5to8": round(float(W[v, 4:].sum()), 4)})
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
json.dump({"file": os.path.basename(src), "pose": POSE, "points": pts}, open(os.path.join(here, "test", "skin_pins.json"), "w"), indent=1)
print(len(pts), "points pinned;", sum(p["w5to8"] > 0.05 for p in pts), "with weight in slots 5-8")
