"""Finger bends measured from ContactPose (Brahmbhatt et al., ECCV 2020; data MIT licence).

ContactPose recorded 2,306 real grasps: 50 people holding 25 household objects, each hand as 21 3D joints (the
OpenPose order: 0 wrist; 1-4 thumb CMC, MCP, IP, tip; then index, middle, ring, little: MCP, PIP, DIP, tip).
This reads the per-grasp joint files the project's own explorer page serves, and writes, for each object and intent,
the median and the 5th and 95th percentile bend at each joint, in degrees, to grips/reference/contactpose.json.

A bend is the angle between a joint's two bone lines (0 = straight), the same measure hand_core uses on a figure.
The joint files are not kept in this repo (2,258 of them, about 4 MB); only the numbers are.

Usage: python3 -I tools/measure_contactpose.py <folder of fullN_intent_object.json files> [--fetch]
--fetch downloads them first from https://contactpose.cc.gatech.edu/contactpose_data/ (its datapoints.json lists them).
"""
import json, math, os, sys, urllib.request

BASE = "https://contactpose.cc.gatech.edu/contactpose_data/"
FINGERS = {"thumb": [1, 2, 3, 4], "index": [5, 6, 7, 8], "middle": [9, 10, 11, 12], "ring": [13, 14, 15, 16], "pinky": [17, 18, 19, 20]}
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "grips", "reference", "contactpose.json")


def sub(a, b): return [a[i] - b[i] for i in range(3)]
def bend(a, b):
    la, lb = math.sqrt(sum(x * x for x in a)), math.sqrt(sum(x * x for x in b))
    c = sum(a[i] * b[i] for i in range(3)) / (la * lb)
    return math.degrees(math.acos(max(-1.0, min(1.0, c))))


def bends(J):
    """the bends of one hand: fingers MCP/PIP/DIP (the MCP against the wrist-to-knuckle line), thumb MCP/IP"""
    out = {}
    for f, (a, b, c, d) in FINGERS.items():
        if f == "thumb": out[f] = [bend(sub(J[b], J[a]), sub(J[c], J[b])), bend(sub(J[c], J[b]), sub(J[d], J[c]))]
        else: out[f] = [bend(sub(J[a], J[0]), sub(J[b], J[a])), bend(sub(J[b], J[a]), sub(J[c], J[b])), bend(sub(J[c], J[b]), sub(J[d], J[c]))]
    return out


def thumb_base(J):
    """where the thumb's first bone (CMC to MCP) points, in the palm's own frame: degrees out of the palm toward the
    side the fingers curl to (palmar), and degrees away from the index knuckle line toward the thumb's side (side)"""
    nz = lambda v: [x / math.sqrt(sum(y * y for y in v)) for x in v]
    dot = lambda a, b: sum(a[i] * b[i] for i in range(3))
    cross = lambda a, b: [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
    x = nz(sub(J[5], J[0])); n = nz(cross(sub(J[5], J[0]), sub(J[17], J[0])))
    cue = 0
    for m, t in ((5, 8), (9, 12), (13, 16), (17, 20)):
        d = sub(J[t], J[m]); cue += dot([d[i] - x[i] * dot(d, x) for i in range(3)], n)
    if cue < 0: n = [-v for v in n]
    y = nz(cross(n, x))
    if dot(sub(J[1], J[0]), y) < 0: y = [-v for v in y]
    m = nz(sub(J[2], J[1]))
    return [math.degrees(math.asin(max(-1.0, min(1.0, dot(m, n))))), math.degrees(math.atan2(dot(m, y), dot(m, x)))]


def pct(xs, p):
    xs = sorted(xs); k = (len(xs) - 1) * p / 100.0; f = math.floor(k); c = min(f + 1, len(xs) - 1)
    return xs[f] + (xs[c] - xs[f]) * (k - f)


def fetch(folder):
    os.makedirs(folder, exist_ok=True)
    pts = json.load(urllib.request.urlopen(BASE + "datapoints.json"))
    for intent, objs in pts.items():
        for obj, people in objs.items():
            if obj == "palm_print": continue  # not served
            for p in people:
                name = "full%d_%s_%s.json" % (p, intent, obj); path = os.path.join(folder, name)
                if not os.path.exists(path):
                    with open(path, "wb") as fh: fh.write(urllib.request.urlopen(BASE + "annotations/" + name).read())


def main():
    folder = sys.argv[1]
    if "--fetch" in sys.argv: fetch(folder)
    groups, base = {}, []
    files = sorted(f for f in os.listdir(folder) if f.endswith(".json") and f.startswith("full"))
    for name in files:
        stem = name[:-5].split("_"); intent = stem[1]; obj = "_".join(stem[2:])
        d = json.load(open(os.path.join(folder, name)))
        for h in d["hands"]:
            if not h.get("valid"): continue
            groups.setdefault((intent, obj), []).append(bends(h["joints"])); base.append(thumb_base(h["joints"]))
    out = {
        "source": "ContactPose: A Dataset of Grasps with Object Contact and Hand Pose. S. Brahmbhatt, C. Tang, C. D. Twigg, C. C. Kemp, J. Hays. ECCV 2020. https://contactpose.cc.gatech.edu/ (data: MIT licence, https://github.com/facebookresearch/ContactPose)",
        "measure": "bend in degrees between a joint's two bone lines from the 21 measured 3D joints; fingers [MCP, PIP, DIP], thumb [MCP, IP]",
        "files_read": len(files),
        "grasps": {},
    }
    out["thumb_base"] = {"measure": "the thumb's first bone (CMC to MCP joint) in the palm's frame, degrees: [palmar (out of the palm toward the curl side), side (away from the index knuckle line toward the thumb)], over every hand", "hands": len(base)}
    out["thumb_base"].update({q: [round(pct([b[i] for b in base], p), 1) for i in range(2)] for q, p in (("p5", 5), ("median", 50), ("p95", 95))})
    for (intent, obj), hands in sorted(groups.items()):
        g = {"hands": len(hands)}
        for f in FINGERS:
            k = len(hands[0][f])
            g[f] = {q: [round(pct([h[f][i] for h in hands], p), 1) for i in range(k)] for q, p in (("p5", 5), ("median", 50), ("p95", 95))}
        out["grasps"][intent + "/" + obj] = g
    with open(OUT, "w") as fh: json.dump(out, fh, indent=1)
    print("wrote", OUT, len(out["grasps"]), "grasps from", len(files), "files")


if __name__ == "__main__":
    main()
