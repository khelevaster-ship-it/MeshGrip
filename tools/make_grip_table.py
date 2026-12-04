"""Builds grip_table.js (what the page and the checks load) from grips/grip_table.json and grips/reference/.

Every number in the output carries its source. A recipe whose numbers have no source is refused, unless the recipe
is marked missing (then it ships greyed with its reason). Usage: python3 -I tools/make_grip_table.py
"""
import json, os
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
FINGERS = ["thumb", "index", "middle", "ring", "pinky"]


def load(p): return json.load(open(os.path.join(ROOT, p)))


def main():
    table, pub, cp = load("grips/grip_table.json"), load("grips/reference/published.json"), load("grips/reference/contactpose.json")
    seat_ref = load("grips/reference/contactpose_seat.json")
    # limits: per finger and joint, the larger of the active range and the 95th percentile over every ContactPose grasp
    limits, limit_src = {}, {}
    for f in FINGERS:
        act = pub["active_range"]["thumb"] if f == "thumb" else pub["active_range"]["fingers"]
        p95 = [max(g[f]["p95"][i] for g in cp["grasps"].values()) for i in range(len(act))]
        limits[f] = [round(max(a, b), 1) for a, b in zip(act, p95)]
        limit_src[f] = ["aaos_hendriks_2020" if a >= b else "contactpose_p95" for a, b in zip(act, p95)]
    active = {f: list(pub["active_range"]["thumb"] if f == "thumb" else pub["active_range"]["fingers"]) for f in FINGERS}
    out = {"limits": limits, "limitSources": limit_src, "activeRange": active, "activeRangeSource": pub["active_range"]["source"], "sources": dict(pub["sources"]), "recipes": []}
    out["sources"]["contactpose"] = cp["source"]; out["sources"]["contactpose_seat"] = seat_ref["source"]
    for r in table["recipes"]:
        rec = {k: r[k] for k in ("id", "label", "hands", "stage") if k in r}
        rec["shape"] = r.get("shape", ""); rec["labels"] = r.get("labels", [])
        if r.get("missing"): rec["missing"] = r["missing"]; out["recipes"].append(rec); continue
        if not r.get("source"): raise SystemExit("recipe %s has numbers with no source" % r["id"])
        b = r.get("bend", {})
        if b.get("all") == 0:
            rec["bend"] = {f: [0.0] * len(limits[f]) for f in FINGERS}; rec["source"] = r["source"]
        elif b.get("from") == "resting":
            rec["bend"] = {f: [float(x) for x in pub["resting"][f]] for f in FINGERS}; rec["source"] = pub["resting"]["source"]
        elif b.get("toward") == "limits":
            rec["toward"] = "limits"; rec["stops"] = b["stops"]; rec["source"] = "limits"
            if b.get("thumb") == "contactpose_max_p95":
                # the thumb closes only as far as real hands bend it in the measured grasps (the largest 95th percentile)
                rec["toward"] = {f: list(limits[f]) for f in FINGERS}  # a tight fist: the fingers close to their limits
                rec["toward"]["thumb"] = [max(g["thumb"]["p95"][i] for g in cp["grasps"].values()) for i in range(2)]
                rec["towardSource"] = {"fingers": "limits", "thumb": "contactpose_p95"}
            if b.get("thumb_base") == "contactpose_folded":
                # the thumb's base folds it across the palm, over the fingers: as far into the palm (palmar) and as close
                # to the index finger (side) as the measured hands go (their 95th and 5th percentiles)
                tb = cp["thumb_base"]; rec["thumbBase"] = [tb["p95"][0], tb["p5"][1]]; rec["thumbBaseSource"] = "contactpose_thumb_base"
                # on a hand whose fingers close tight the thumb may have to stand further out of the palm to pass over
                # them: it may go up to the clinical limit of the thumb base, never past it
                rec["thumbBaseMax"] = pub["thumb_cmc_abduction_max"]["degrees"]; rec["thumbBaseMaxSource"] = pub["thumb_cmc_abduction_max"]["source"]
                # on a thick handle the resting thumb can sit inside it: it stands back toward the palm's plane first, at
                # most to the least palmar angle measured hands hold (their 5th percentile), then folds onto the handle
                rec["thumbOpen"] = tb["p5"][0]; rec["thumbOpenSource"] = "contactpose_thumb_base"
        if r.get("out") and "thumb_base" not in b:
            # a thumb not folded across still stands out of a thick grip first, as far as measured hands hold it
            tb = cp["thumb_base"]; rec["thumbOpen"] = tb["p5"][0]; rec["thumbOpenSource"] = "contactpose_thumb_base"
        if r.get("seat"):
            # where the handle lies in the palm: the median over the measured grasps of the named objects (tools/measure_seat.py)
            ss = r["seat"]; objs = [seat_ref["objects"][o] for o in ss["from"]]
            med = lambda k: round(sorted(o[k]["median"] for o in objs)[len(objs) // 2], 3)
            rec["seat"] = {"slant": med("slant"), "tilt": med("tilt"), "where": [med("where_a"), med("where_f"), med("where_n")], "thick": med("thick"), "thickRange": [min(o["thick"]["p5"] for o in objs), max(o["thick"]["p95"] for o in objs)],
                           "end": ss["end"], "carry": bool(ss.get("carry")), "from": ss["from"], "why": ss["why"], "source": "contactpose_seat"}
            rec["seat"]["slantRange"] = [round(min(o["slant"]["p5"] for o in objs), 3), round(max(o["slant"]["p95"] for o in objs), 3)]
            for k in ("roll", "guard", "depthOn"):
                if k in ss: rec["seat"][k] = ss[k]
            if ss.get("fist"):
                # a handle held in a tight fist: all four fingers stacked round it, the handle deep in the palm. The line
                # across the palm is the tight end of the measured range (its p5), not the median; the depth is taken on
                # the handle alone, so a pommel or guard wider than the handle does not hold it out on the fingertips
                rec["seat"]["fist"] = True; rec["seat"]["slantMedian"] = rec["seat"]["slant"]
                rec["seat"]["slant"] = rec["seat"]["slantRange"][0]; rec["seat"]["slantSource"] = "contactpose_seat_p5"
                rec["seat"]["depthOn"] = "handle"
        if r.get("out"):
            # fingers kept out of the wrap (the pistol's index): each with its own source
            for f, o in r["out"].items():
                if o.get("source") not in out["sources"]: raise SystemExit("recipe %s: the %s finger kept out has no source" % (r["id"], f))
            rec["out"] = r["out"]
            if "index" in r["out"] and rec.get("seat"): rec["seat"]["indexOut"] = True
        if r.get("reference"):
            ref = [cp["grasps"][k] for k in r["reference"]]
            rec["reference"] = {f: [round(sorted(g[f]["median"][i] for g in ref)[len(ref) // 2], 1) for i in range(len(limits[f]))] for f in FINGERS}
            rec["referenceFrom"] = r["reference"]; rec["source"] = "contactpose"
        out["recipes"].append(rec)
    js = ("// Made by tools/make_grip_table.py from grips/grip_table.json and grips/reference/. Do not edit by hand.\n"
          "(function (root) { const T = " + json.dumps(out, indent=1) + ";\n"
          "  if (typeof module !== \"undefined\" && module.exports) module.exports = T; if (root) root.MeshGripTable = T;\n"
          "})(typeof window !== \"undefined\" ? window : typeof globalThis !== \"undefined\" ? globalThis : this);\n")
    open(os.path.join(ROOT, "grip_table.js"), "w").write(js)
    print("grip_table.js:", len(out["recipes"]), "recipes; limits", limits)


if __name__ == "__main__":
    main()
