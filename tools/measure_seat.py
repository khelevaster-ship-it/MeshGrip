"""Where a handle lies in the hand, measured from ContactPose (Brahmbhatt et al., ECCV 2020; data MIT licence).

ContactPose gives each grasp's 21 hand joints in the object's own frame, and the object's mesh in that same frame, so
the handle's line can be read in the hand's own frame. For each grasp this measures, in the palm frame
  a: across the palm, from the little-finger knuckle to the index knuckle
  f: up the palm, from the wrist to the middle-finger knuckle (made square to a)
  n: out of the palm, the side the fingertips curl to
  - slant: the angle in the palm between the handle's line (pointing to its working end, the end farther from the hand)
    and a, in degrees (0 = straight across toward the index side, 90 = up along the fingers)
  - tilt: degrees the handle's line leaves the palm plane (toward n positive)
  - where: the point of the handle's line nearest the palm centre (the middle of the wrist and the middle knuckle), as
    (a, f, n) in hand lengths (wrist to middle knuckle), so it scales to any hand
  - thick: the handle's thickness in mm where the hand holds it (the object's width across its line within 2 cm)
Writes the median and the 5th and 95th percentile per object to grips/reference/contactpose_seat.json.

Usage: python3 -I tools/measure_seat.py <annotations folder> <meshes folder>
(the per-grasp joint files fullN_<intent>_<object>.json and <object>.glb from https://contactpose.cc.gatech.edu/contactpose_data/)
"""
import json, math, os, struct, sys

OBJECTS = {"hammer": "use", "knife": "use", "flashlight": "use", "pan": "use", "water_bottle": "use", "mug": "use", "cup": "use", "toothbrush": "use"}
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "grips", "reference", "contactpose_seat.json")
add = lambda a, b: [a[i] + b[i] for i in range(3)]
sub = lambda a, b: [a[i] - b[i] for i in range(3)]
mul = lambda a, s: [x * s for x in a]
dot = lambda a, b: sum(a[i] * b[i] for i in range(3))
cross = lambda a, b: [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
norm = lambda a: mul(a, 1 / math.sqrt(dot(a, a)))


def glb_points(path):
    """the mesh's points in metres (its node's scale applied)"""
    b = open(path, "rb").read(); jl = struct.unpack_from("<I", b, 12)[0]; j = json.loads(b[20:20 + jl]); bin0 = 20 + jl + 8
    node = j["nodes"][0]; s = node.get("scale", [1, 1, 1]); pts = []
    for prim in j["meshes"][node["mesh"]]["primitives"]:
        a = j["accessors"][prim["attributes"]["POSITION"]]; v = j["bufferViews"][a["bufferView"]]
        off = bin0 + v.get("byteOffset", 0) + a.get("byteOffset", 0); st = v.get("byteStride", 12)
        for i in range(a["count"]):
            x, y, z = struct.unpack_from("<3f", b, off + i * st); pts.append([x * s[0], y * s[1], z * s[2]])
    return pts


def long_axis(pts):
    """the principal axis (power iteration on the covariance) and the centroid"""
    c = mul([sum(p[i] for p in pts) for i in range(3)], 1 / len(pts)); C = [[0.0] * 3 for _ in range(3)]
    for p in pts:
        d = sub(p, c)
        for i in range(3):
            for k in range(3): C[i][k] += d[i] * d[k]
    v = [1.0, 0.7, 0.3]
    for _ in range(100): v = norm([dot(C[i], v) for i in range(3)])
    return v, c


def pct(xs, q):
    xs = sorted(xs); k = (len(xs) - 1) * q; f = int(k); return xs[f] + (xs[min(f + 1, len(xs) - 1)] - xs[f]) * (k - f)


def measure(J, pts, axis, cen):
    w, i5, m9, p17 = J[0], J[5], J[9], J[17]
    a = norm(sub(i5, p17)); f0 = sub(m9, w); L = math.sqrt(dot(f0, f0)); f = norm(sub(f0, mul(a, dot(f0, a)))); n = cross(a, f)
    tips = mul(add(add(J[8], J[12]), add(J[16], J[20])), 0.25); pc = mul(add(w, m9), 0.5)
    if dot(sub(tips, pc), n) < 0: n = mul(n, -1)
    # the handle's line through where the hand holds it: the points within 2 cm of the palm centre's place along the axis
    t0 = dot(sub(pc, cen), axis); near = [p for p in pts if abs(dot(sub(p, cen), axis) - t0) < 0.02]
    if len(near) < 10: return None
    c = mul([sum(p[i] for p in near) for i in range(3)], 1 / len(near))
    # working end: the end of the object farther from the hand
    ts = [dot(sub(p, c), axis) for p in pts]; d = axis if max(ts) > -min(ts) else mul(axis, -1)
    q = add(c, mul(d, dot(sub(pc, c), d))); r = sub(q, pc)
    da, df, dn = dot(d, a), dot(d, f), dot(d, n)
    # thickness: the widest spread across the line in the held stretch
    e1 = norm(cross(d, a if abs(dot(d, a)) < 0.9 else f)); e2 = cross(d, e1)
    w1 = max(dot(sub(p, c), e1) for p in near) - min(dot(sub(p, c), e1) for p in near); w2 = max(dot(sub(p, c), e2) for p in near) - min(dot(sub(p, c), e2) for p in near)
    return {"slant": math.degrees(math.atan2(df, da)), "tilt": math.degrees(math.asin(max(-1, min(1, dn)))), "where_a": dot(r, a) / L, "where_f": dot(r, f) / L, "where_n": dot(r, n) / L,
            "thick": 1000 * min(w1, w2), "hand_len_mm": 1000 * L}


def main():
    ann, meshes = sys.argv[1], sys.argv[2]; out = {"source": "contactpose (Brahmbhatt et al., ECCV 2020, MIT licence): the handle's line in the palm frame, see tools/measure_seat.py", "objects": {}}
    for obj, intent in OBJECTS.items():
        mp = os.path.join(meshes, obj + ".glb")
        if not os.path.exists(mp): print("no mesh for", obj); continue
        pts = glb_points(mp); axis, cen = long_axis(pts); rows = []
        for fn in sorted(os.listdir(ann)):
            if not fn.endswith("_" + intent + "_" + obj + ".json"): continue
            d = json.load(open(os.path.join(ann, fn)))
            for h in d["hands"]:
                if not h.get("valid") or not any(any(x) for x in h["joints"]): continue
                m = measure(h["joints"], pts, axis, cen)
                if m: rows.append(m)
        if not rows: print("no grasps for", obj); continue
        out["objects"][obj] = {"hands": len(rows), **{k: {"p5": round(pct([r[k] for r in rows], 0.05), 3), "median": round(pct([r[k] for r in rows], 0.5), 3), "p95": round(pct([r[k] for r in rows], 0.95), 3)} for k in rows[0]}}
        o = out["objects"][obj]; print("%-13s %3d hands  slant %6.1f (%6.1f..%6.1f)  tilt %5.1f  where a %.2f f %.2f n %.2f  thick %.0f mm" % (obj, len(rows), o["slant"]["median"], o["slant"]["p5"], o["slant"]["p95"], o["tilt"]["median"], o["where_a"]["median"], o["where_f"]["median"], o["where_n"]["median"], o["thick"]["median"]))
    json.dump(out, open(OUT, "w"), indent=1); print("wrote", OUT)


if __name__ == "__main__": main()
