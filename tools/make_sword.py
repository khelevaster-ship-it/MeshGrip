"""Makes the page's sword (Load the test model): a one-handed steel sword, all by code: shape, colours and surface.
A straight tapering blade 74 cm long with a fuller, a gently curved guard 18 cm wide, a leather-wrapped oval grip 10 cm
long (its own piece, named Handle) between two bronze collars, and a wheel pommel. Plus y runs to the point, the blade is
wide along x. The plain measuring sword the checks use is made by make_test_prop.js and is not this one.
  python3 tools/make_sword.py            writes test_model/sword.glb and test_model/sword.js
Needs numpy and Pillow."""
import base64, io, json, os, struct
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
bump = lambda x, c, w: np.exp(-((x - c) / w) ** 2)


# ---------- noise in space, so no texture has a seam ----------
def lattice(i, j, k, seed):
    h = (i * 374761393 + j * 668265263 + k * 2147483647 + seed * 1274126177) & 0xFFFFFFFF
    h = ((h ^ (h >> 13)) * 1274126177) & 0xFFFFFFFF
    return ((h ^ (h >> 16)) & 0xFFFF) / 65535.0


def noise(p, size, seed=0):
    q = p / np.asarray(size, float) + 1000.0
    i = np.floor(q).astype(np.int64); f = q - i; f = f * f * (3 - 2 * f); out = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = (f[..., 0] if a else 1 - f[..., 0]) * (f[..., 1] if b else 1 - f[..., 1]) * (f[..., 2] if c else 1 - f[..., 2])
                out = out + w * lattice(i[..., 0] + a, i[..., 1] + b, i[..., 2] + c, seed)
    return out


TURN = np.linalg.qr(np.array([[0.8, 0.5, 0.33], [-0.41, 0.77, 0.49], [0.13, -0.52, 0.84]]))[0]


def fbm(p, size, seed=0, n=4):
    out, amp, tot, s = 0, 1.0, 0, np.asarray(size, float)
    if np.ndim(size) == 0: p = p @ TURN          # even noise is laid at a slant, so its grid never shows
    for o in range(n):
        out = out + amp * noise(p, s, seed + 17 * o); tot += amp; amp *= 0.5; s = s / 2
    return out / tot


# ---------- shapes: each a function of (u, v) in 0..1, giving points; closed round u where wrap is True ----------
Y0, LEN = 0.104, 0.745           # where the blade leaves the guard's middle, and its length from there


def half_width(t):               # along the blade, 0 at the guard to 1 at the point
    body = 0.0250 - 0.0082 * t ** 1.15
    return body * (1 - np.clip((t - 0.83) / 0.17, 0, 1) ** 2.3)   # an even curve in to a true point


def fuller(t):
    return 1 - smooth(0.60, 0.70, t)


def blade(u, v, side):           # u across from edge to edge, v along
    s, t = 2 * u - 1, v
    w = half_width(t); a = np.abs(s)
    thick = (0.0029 - 0.0014 * t) * np.clip(w / 0.010, 0, 1)
    z = thick * (1 - 0.94 * smooth(0.50, 1.0, a) ** 0.9)
    z = z - 0.0011 * fuller(t) * np.clip(1 - (a / 0.36) ** 2.6, 0, 1)
    x = s * w * (1 if side > 0 else -1)
    return np.stack([x, Y0 + LEN * t, side * np.maximum(z, 0.00008)], -1)


def super_ring(u, n):            # a rounded rectangle, as cos and sin pulled out toward the corners
    c, s = np.cos(2 * np.pi * u), np.sin(2 * np.pi * u)
    return np.sign(c) * np.abs(c) ** (2 / n), np.sign(s) * np.abs(s) ** (2 / n)


def guard(u, v):
    x = 0.09 * (2 * v - 1)
    a = np.abs(2 * v - 1); cap = np.sqrt(np.clip(1 - np.clip((a - 0.955) / 0.045, 0, 1) ** 2, 0, 1))
    hy = (0.0078 - 0.0030 * smooth(0.10, 0.62, a) + 0.0027 * smooth(0.66, 0.95, a)) * cap
    hz = (0.0135 - 0.0068 * smooth(0.04, 0.42, a) + 0.0030 * smooth(0.66, 0.95, a)) * cap
    c, s = super_ring(u, 3.4)
    return np.stack([x, 0.1075 + 0.0105 * a ** 2.2 + hy * c, hz * s], -1)


GRIP = (0.0, 0.10)


def grip(u, v):
    y = GRIP[0] + (GRIP[1] - GRIP[0]) * v
    swell = 1 + 0.05 * np.sin(np.pi * np.clip(v, 0, 1)) - 0.05 * v
    rise = 0.0009 * (bump(y, 0.0075, 0.0021) + bump(y, 0.050, 0.0021) + bump(y, 0.0925, 0.0021))
    a = 2 * np.pi * u
    return np.stack([(0.0150 * swell + rise) * np.cos(a), y, -(0.0127 * swell + rise) * np.sin(a)], -1)


def collar(y0, y1, rx, rz):
    def f(u, v):
        r = 0.72 + 0.28 * np.sqrt(np.clip(1 - np.abs(2 * v - 1) ** 3.0, 0, 1)); a = 2 * np.pi * u
        return np.stack([rx * r * np.cos(a), y0 + (y1 - y0) * v + 0 * u, -rz * r * np.sin(a)], -1)
    return f


PR, PC = 0.0235, -0.0265          # the pommel's radius and middle


def pommel(u, v):                 # a wheel turned about z: flat bosses, a groove, a rounded rim
    s = 2 * v - 1; a = np.abs(s)                                       # -1 one face's middle, +1 the other's
    r = PR * np.interp(a, [0, 0.22, 0.34, 0.46, 0.54, 0.66, 1.0], [1.0, 0.985, 0.90, 0.72, 0.645, 0.60, 0.0])
    z = np.sign(s) * np.interp(a, [0, 0.22, 0.34, 0.46, 0.54, 0.66, 1.0], [0, 0.0062, 0.0088, 0.0096, 0.0112, 0.0140, 0.0148])
    g = 2 * np.pi * u
    return np.stack([r * np.cos(g), PC + r * np.sin(g), z], -1)


def peen(u, v):                   # the tang's end, hammered over below the pommel
    r = 0.0050 * np.sqrt(np.clip(1 - np.clip(v, 0, 1) ** 4, 0, 1)); a = 2 * np.pi * u
    return np.stack([1.25 * r * np.cos(a), PC - PR + 0.0015 - 0.0045 * v + 0 * u, r * np.sin(a)], -1)


# ---------- surfaces: colour, roughness, metal and a fine height (m), read at points in space ----------
def steel(p, uv, kind):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    blot = fbm(p, 0.022, 3); fine = fbm(p, 0.0035, 5, 3)
    if kind == "blade":           # ground lengthways at the middle, across at the bevel; darker down in the fuller
        t = (y - Y0) / LEN; a = np.abs(x) / np.maximum(half_width(t), 1e-4)
        lines = noise(p, (0.00022, 0.045, 0.01), 8) - 0.5; cross_ = noise(p, (0.012, 0.00035, 0.01), 9) - 0.5
        bev = smooth(0.48, 0.62, a); edge = smooth(0.80, 0.97, a); grind = lines * (1 - bev) + cross_ * bev * (1 - edge)
        deep = fuller(t) * np.clip(1 - (a / 0.38) ** 4, 0, 1); stain = smooth(0.52, 0.86, blot) * (0.15 + 0.30 * deep)
        val = 0.66 + 0.05 * grind * (1 - 0.6 * bev) + 0.03 * bev - 0.10 * deep - 0.13 * stain + 0.05 * (fine - 0.5)
        near = smooth(0.05, 0.0, t); val = val - 0.14 * near
        rough = 0.34 + 0.10 * np.abs(grind) * (1 - 0.6 * bev) + 0.10 * deep + 0.20 * stain - 0.05 * bev + 0.12 * near
        high = 2.2e-6 * grind + 5e-6 * (fine - 0.5)
        pits = smooth(0.80, 0.90, noise(p, 0.0016, 12)) * stain; val -= 0.10 * pits; high = high - 1.6e-5 * pits
        tint = np.stack([1.0 - 0.0 * stain, 0.995 - 0.03 * stain, 1.01 - 0.09 * stain], -1)
    else:                         # forged fittings: soft hammer marks, dark in the hollows, bright where hands rub
        ham = noise(p, 0.0062, 21); val = 0.47 + 0.10 * (ham - 0.5) + 0.12 * (blot - 0.5) + 0.06 * (fine - 0.5)
        rub = 0
        if kind == "guard":
            rub = smooth(0.070, 0.088, np.abs(x)); val = val - 0.13 * smooth(0.030, 0.014, np.abs(x)) * smooth(0.112, 0.116, y)
        if kind == "pommel":
            r = np.hypot(x, y - PC); groove = bump(r, PR * 0.70, 0.0016) + bump(r, PR * 0.90, 0.0010); rub = smooth(PR * 0.92, PR, r); val = val - 0.17 * np.clip(groove, 0, 1)
        val = val + 0.13 * rub; rough = 0.47 - 0.10 * rub + 0.14 * (blot - 0.5); high = 5.5e-5 * ham + 8e-6 * fine
        tint = np.broadcast_to(np.array([1.0, 0.985, 0.965]), p.shape)
    return np.clip(val, 0, 1)[..., None] * tint, np.clip(rough, 0.05, 1), np.full(val.shape, 0.92), high


def bronze(p, uv, kind):
    blot = fbm(p, 0.010, 31); fine = fbm(p, 0.0016, 33, 3); val = 0.80 + 0.30 * (blot - 0.5) + 0.10 * (fine - 0.5)
    return np.clip(val[..., None] * np.array([0.80, 0.56, 0.30]), 0, 1), np.clip(0.42 + 0.3 * (blot - 0.5), 0, 1), np.full(val.shape, 0.9), 2e-5 * blot


def leather(p, uv, kind):         # a strip wound round the grip over cord, its overlap pressed flat; darker where it is held
    u, v = uv; y = p[..., 1]; pitch = 0.0105; ph = (y / pitch + u) % 1.0
    ridge = 0.00030 * smooth(0.0, 0.10, ph) * (1 - 0.55 * ph)
    grain = fbm(p, 0.0011, 41, 3); pores = smooth(0.62, 0.80, noise(p, 0.00065, 43)); crease = smooth(0.60, 0.78, fbm(p, (0.006, 0.0016, 0.006), 47, 3))
    ring = bump(y, 0.0075, 0.0024) + bump(y, 0.050, 0.0024) + bump(y, 0.0925, 0.0024); worn = np.clip(ring, 0, 1) * 0.6 + 0.35 * fbm(p, 0.02, 49)
    edge = np.exp(-((ph) / 0.035) ** 2) + np.exp(-((1 - ph) / 0.02) ** 2)
    val = 0.92 + 0.30 * (grain - 0.5) - 0.16 * pores - 0.20 * crease + 0.42 * worn - 0.42 * edge
    high = ridge + 5.5e-5 * grain - 3.0e-5 * pores - 5.0e-5 * crease
    base = np.array([0.33, 0.185, 0.098]); warm = np.array([0.46, 0.285, 0.165]); k = np.clip(worn, 0, 1)[..., None]
    return np.clip(val[..., None] * (base * (1 - k) + warm * k), 0, 1), np.clip(0.66 - 0.16 * worn + 0.12 * edge + 0.1 * (grain - 0.5), 0, 1), np.zeros(val.shape), high


# ---------- a piece: its grid of points, and its rectangle of the picture painted at those same points ----------
class Sheet:
    def __init__(self, size):
        self.w, self.h = size; self.rgb = np.zeros((self.h, self.w, 3)); self.orm = np.zeros((self.h, self.w, 3)); self.nrm = np.zeros((self.h, self.w, 3)); self.nrm[..., 2] = 1; self.orm[..., 0] = 1
        self.P, self.N, self.T, self.I = [], [], [], []; self.count = 0

    def add(self, f, surface, kind, nu, nv, rect, wrap=True, vs=None, flip=False):
        us, v_ = np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1) if vs is None else np.asarray(vs)
        U, V = np.meshgrid(us, v_); at = lambda a, b: f(a % 1.0 if wrap else np.clip(a, 0, 1), np.clip(b, 0, 1)); P = f(U, V)
        # normals from the smooth shape itself, not from its faces
        e = 1e-4; span = lambda d: (at(U + e * (d == 0), V + e * (d == 1)) - at(U - e * (d == 0), V - e * (d == 1)))
        n = np.cross(span(0), span(1)); l = np.linalg.norm(n, axis=-1, keepdims=True); bad = l[..., 0] < 1e-13
        n = n / np.maximum(l, 1e-20)
        for r in range(n.shape[0]):   # (where a row closes to a point, the next row's mean)
            if bad[r].any():
                m = n[r + 1 if r == 0 else r - 1].mean(0); n[r][bad[r]] = m / max(np.linalg.norm(m), 1e-9)
        if flip: n = -n
        x0, y0, x1, y1 = rect; pad = 3
        self.T.append(np.stack([(x0 + pad + U * (x1 - x0 - 2 * pad)) / self.w, (y0 + pad + V * (y1 - y0 - 2 * pad)) / self.h], -1).reshape(-1, 2))
        self.P.append(P.reshape(-1, 3)); self.N.append(n.reshape(-1, 3))
        tris = []
        for j in range(len(v_) - 1):
            for i in range(nu):
                a = self.count + j * (nu + 1) + i; b = a + nu + 1
                for t in ((a, a + 1, b + 1), (a, b + 1, b)): tris.append(t if not flip else (t[0], t[2], t[1]))
        Q = np.concatenate(self.P); tris = [t for t in tris if np.linalg.norm(np.cross(Q[t[1]] - Q[t[0]], Q[t[2]] - Q[t[0]])) > 1e-13]
        # a closed piece must hold a volume, not the space round it
        C = P.reshape(-1, 3).mean(0)
        if wrap: assert sum(np.dot(Q[a] - C, np.cross(Q[b] - C, Q[c] - C)) for a, b, c in tris) > 0, "a piece is inside out: " + f.__qualname__
        self.I += tris; self.count += P.shape[0] * P.shape[1]
        # the picture
        w, h = x1 - x0, y1 - y0; pu = (np.arange(w) + 0.5 - pad) / (w - 2 * pad); pv = (np.arange(h) + 0.5 - pad) / (h - 2 * pad); A, B = np.meshgrid(pu, pv)
        p = at(A, B); rgb, rough, metal, high = surface(p, (A, B), kind)
        du = np.maximum(np.linalg.norm(at(A + 1 / w, B) - at(A - 1 / w, B), axis=-1) / 2, 2e-6); dv = np.maximum(np.linalg.norm(at(A, B + 1 / h) - at(A, B - 1 / h), axis=-1) / 2, 2e-6)
        g = np.gradient(high); sx = -1 if flip else 1; nx, ny = -g[1] / du * 1.0, g[0] / dv; nn = np.stack([nx, ny, np.ones_like(nx)], -1); nn[..., :2] = np.clip(nn[..., :2], -1.2, 1.2); nn /= np.linalg.norm(nn, axis=-1, keepdims=True)
        self.rgb[y0:y1, x0:x1] = rgb; self.orm[y0:y1, x0:x1, 1] = rough; self.orm[y0:y1, x0:x1, 2] = metal; self.nrm[y0:y1, x0:x1] = nn

    def images(self):
        j = lambda a, q: (lambda b: (Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)).save(b, "JPEG", quality=q, subsampling=0), b.getvalue())[1])(io.BytesIO())
        return j(self.rgb, 90), j(self.orm, 88), j(self.nrm * 0.5 + 0.5, 92)


def build():
    along = np.concatenate([np.linspace(0, 0.58, 9), np.linspace(0.60, 0.71, 5), np.linspace(0.76, 0.84, 3), np.linspace(0.865, 0.985, 8), [1.0]])
    m = Sheet((1024, 2048))
    # across the blade, points where its shape turns: the edges, the bevels, the fuller's lips
    across = np.array([0, 0.09, 0.17, 0.25, 0.32, 0.36, 0.42, 0.5]); across = np.concatenate([across, 1 - across[:-1][::-1]])
    for side, x in ((1, 0), (-1, 256)):
        m.add(lambda u, v, s=side: blade(np.interp(u, np.linspace(0, 1, 15), across), v, s), steel, "blade", 14, 0, (x, 0, x + 256, 2048), wrap=False, vs=along)
    rows = np.concatenate([[0, 0.006, 0.0225], np.linspace(0.08, 0.92, 23), [0.9775, 0.994, 1]])
    m.add(guard, steel, "guard", 20, 0, (512, 0, 1024, 1024), vs=rows)
    m.add(pommel, steel, "pommel", 36, 0, (512, 1024, 1024, 1664), vs=(1 + np.array([-1, -.66, -.54, -.46, -.34, -.22, -.1, 0, .1, .22, .34, .46, .54, .66, 1])) / 2)
    m.add(peen, steel, "peen", 14, 4, (512, 1664, 768, 1792))
    m.add(collar(-0.0045, 0.0035, 0.0168, 0.0146), bronze, "", 28, 6, (512, 1792, 1024, 1920))
    m.add(collar(0.0962, 0.1022, 0.0163, 0.0142), bronze, "", 28, 6, (512, 1920, 1024, 2048))
    g = Sheet((1024, 1024)); g.add(grip, leather, "", 28, 0, (0, 0, 1024, 1024), vs=np.unique(np.concatenate([np.linspace(0, 1, 15), [.045, .075, .105, .47, .5, .53, .895, .925, .955]])))
    return [("Sword", m), ("Handle", g)]


def write(parts):
    j = {"asset": {"version": "2.0", "generator": "MeshGrip tools/make_sword.py"}, "scene": 0, "scenes": [{"name": "MeshGrip_sword", "nodes": []}], "nodes": [], "meshes": [], "materials": [], "textures": [], "images": [], "samplers": [{"magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071}], "accessors": [], "bufferViews": [], "buffers": [{}]}
    out = bytearray()

    def view(b, target=None):
        while len(out) % 4: out.append(0)
        j["bufferViews"].append(dict({"buffer": 0, "byteOffset": len(out), "byteLength": len(b)}, **({"target": target} if target else {}))); out.extend(b); return len(j["bufferViews"]) - 1

    def acc(a, typ, comp, target, mm=False):
        d = {"bufferView": view(a.tobytes(), target), "componentType": comp, "count": len(a) if typ != "SCALAR" else a.size, "type": typ}
        if mm: d["min"], d["max"] = a.min(0).tolist(), a.max(0).tolist()
        j["accessors"].append(d); return len(j["accessors"]) - 1
    for name, s in parts:
        P, N, T, I = np.concatenate(s.P).astype("<f4"), np.concatenate(s.N).astype("<f4"), np.concatenate(s.T).astype("<f4"), np.array(s.I, "<u2" if s.count < 65535 else "<u4").reshape(-1)
        tex = []
        for b in s.images():
            j["images"].append({"bufferView": view(b), "mimeType": "image/jpeg"}); j["textures"].append({"sampler": 0, "source": len(j["images"]) - 1}); tex.append(len(j["textures"]) - 1)
        j["materials"].append({"name": name, "pbrMetallicRoughness": {"baseColorTexture": {"index": tex[0]}, "metallicRoughnessTexture": {"index": tex[1]}}, "normalTexture": {"index": tex[2]}})
        j["meshes"].append({"name": name, "primitives": [{"attributes": {"POSITION": acc(P, "VEC3", 5126, 34962, True), "NORMAL": acc(N, "VEC3", 5126, 34962), "TEXCOORD_0": acc(T, "VEC2", 5126, 34962)}, "indices": acc(I, "SCALAR", 5123 if I.dtype == "<u2" else 5125, 34963), "material": len(j["materials"]) - 1}]})
        j["nodes"].append({"name": name, "mesh": len(j["meshes"]) - 1}); j["scenes"][0]["nodes"].append(len(j["nodes"]) - 1); print(name, len(P), "points", len(I) // 3, "faces")
    while len(out) % 4: out.append(0)
    j["buffers"][0]["byteLength"] = len(out); js = json.dumps(j, separators=(",", ":")).encode(); js += b" " * (-len(js) % 4)
    return struct.pack("<III", 0x46546C67, 2, 28 + len(js) + len(out)) + struct.pack("<II", len(js), 0x4E4F534A) + js + struct.pack("<II", len(out), 0x004E4942) + bytes(out)


if __name__ == "__main__":
    glb = write(build()); d = os.path.join(HERE, "test_model"); open(os.path.join(d, "sword.glb"), "wb").write(glb)
    with open(os.path.join(d, "sword.js"), "w") as f:
        f.write("// The sword of the test model (Load the test model), made by tools/make_sword.py, as base64 so the page can read it opened from disk.\n")
        f.write("(window.MeshGripTestModel = window.MeshGripTestModel || {})['Sword.glb'] = \"" + base64.b64encode(glb).decode() + "\";\n")
    print(len(glb), "bytes")
