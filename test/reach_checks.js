// Hand reach checks (node), stage 3 of the hands plan, on the two test bodies' right hands, through the hand model's
// controls only: the thumb's pad (not its nail or side) reaches the touch spots of the hand surgeon's thumb test (the
// Kapandji test) on the index, middle and ring fingers; as it reaches across the palm its pad turns steadily to face the
// palm; a closed hand's fingertips come together toward the ball of the thumb. On a body with the palm's two bones (test/data/boy_palm.glb:
// the boy brought up to date by MeshTailor's tools/fix_knuckles.js: thumbs where measured, palm bones added) the palm
// cups and the pad also reaches the little fingertip.   node test/reach_checks.js
"use strict";
const G = require("../glb_core.js"), H = require("../hand_core.js"), HF = require("../hand_frames.js"), HM = require("../hand_model.js"), P = require("../pose_core.js"), F = require("./fixtures.js"), { check, done } = require("./check.js");
const rules = require("../skeleton_rules.json");
const BREAKS = { nospread: "the thumb spreads flat only to its old limit (49 degrees from the index), short of a real thumb", abdback: "the thumb's base opens toward the back of the hand", nailround: "the thumb bends toward the index fingertip, not square to its nail", nocup: "the palm's two bones are not used: the palm never cups", firstskin: "the skeleton is read from the first skin (a garment's, without the palm bones), not the body's" };
module.exports = { BREAKS };
if (require.main !== module) return;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(a[0], a[1], a[2]), nz = a => { const l = len(a) || 1; return a.map(x => x / l); };
const ap = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
const apv = (m, v) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2], m[1] * v[0] + m[5] * v[1] + m[9] * v[2], m[2] * v[0] + m[6] * v[1] + m[10] * v[2]];
const PALM = require("path").join(__dirname, "data", "boy_palm.glb");
for (const [name, file] of [["boy", F.BOY], ["man", F.TOBB], ["boy with palm bones", PALM]]) {
  const body = H.readBody(F.read(file), rules), skel = body.skel, W = skel.world, side = "r", fr = HF.handFrames(body, side), rep = body.hands[side], ch = rep.chains, T = fr.fingers.thumb, inv = W.map(x => G.invert(x)), mm = fr.scale / 80, tag = name + ": ";
  const pose = c => { const Wp = H.poseWorlds(skel, P.turnsArray(skel, HF.turnsFor(body, fr, HM.anglesFor(c)))); const S = j => G.mul(Wp[j], inv[j]), St = S(ch.thumb[2]); return { tip: ap(St, T.tip), pad: nz(apv(St, T.pad)), S }; };
  // 0. spread flat: the thumb's base bone opens in the palm's plane to the measured range (radial abduction 63 +- 4
  //    degrees from the index's palm bone, Barakat 2013, 100 hands; the owner's own clips reach at least 67)
  //    (on the body with its thumbs where measured and the palm's bones: the older test bodies' thumbs are placed by hand)
  if (file === PALM) { const Wp = H.poseWorlds(skel, P.turnsArray(skel, HF.turnsFor(body, fr, HM.anglesFor({ thumb: { wide: HM.WIDE_MAX } })))), at = j => [Wp[j][12], Wp[j][13], Wp[j][14]];
    const t = sub(at(ch.thumb[1]), at(ch.thumb[0])), ix = sub(at(ch.index[0]), at(rep.hand)), n = nz([ix[1] * sub(at(ch.pinky[0]), at(rep.hand))[2] - ix[2] * sub(at(ch.pinky[0]), at(rep.hand))[1], ix[2] * sub(at(ch.pinky[0]), at(rep.hand))[0] - ix[0] * sub(at(ch.pinky[0]), at(rep.hand))[2], ix[0] * sub(at(ch.pinky[0]), at(rep.hand))[1] - ix[1] * sub(at(ch.pinky[0]), at(rep.hand))[0]]);
    const spread = Math.acos(dot(nz(t), nz(ix))) * 180 / Math.PI, outOf = Math.asin(Math.abs(dot(nz(t), n))) * 180 / Math.PI;
    check(tag + "the thumb spreads flat to a real thumb's range: 58 to 72 degrees from the index, within 20 of the palm's plane (break nospread)", spread >= 58 && spread <= 72 && outOf <= 20, spread.toFixed(0) + " degrees, " + outOf.toFixed(0) + " out of the plane"); }
  // 1. the touch spots: the side of the index finger's middle bone, then the index, middle and ring fingertips. Searched
  //    over the thumb's three controls and the finger's curl (a coarse grid); the pad must face the spot (at least 60
  //    degrees toward it) and come within 10 mm (scaled to the hand)
  const palm = file === PALM, spots = [["the side of the index finger", "index", 1, null], ["the index fingertip", "index", 2, "index"], ["the middle fingertip", "middle", 2, "middle"], ["the ring fingertip", "ring", 2, "ring"]].concat(palm ? [["the little fingertip", "pinky", 2, "pinky"]] : []);
  for (const [lab, f, k, tipOf] of spots) {
    const hd = j => [W[j][12], W[j][13], W[j][14]], bone = ch[f][k], p = tipOf ? rep.tips[tipOf].at : hd(ch[f][1]).map((x, i) => (x + hd(ch[f][2])[i]) / 2);
    let best = Infinity, flat = Infinity;
    for (const cup of palm ? [0, 0.5, 1] : [0]) for (let a = 0; a <= (f === "pinky" ? 12 : 10); a += (f === "pinky" ? 1 : 2)) for (let o = 0; o <= 6; o += 2) for (let b = 0; b <= 10; b++) for (const wd of k === 1 ? [0, 0.25] : [0]) for (let cu = 0; cu <= 6; cu++) {
      const r = pose({ thumb: { across: a / 10, out: o / 6, bend: b / 10, wide: wd }, [f]: { curl: cu / 6 }, cup }), tg = ap(r.S(bone), p), d = len(sub(tg, r.tip));
      if (dot(r.pad, nz(sub(tg, r.tip))) >= 0.5) { if (d < best) best = d; if (!cup && d < flat) flat = d; } }
    check(tag + "the thumb's pad reaches " + lab, best < 10 * mm, isFinite(best) ? (best * 1000).toFixed(1) + " mm short" : "the pad never faces it");
    if (palm && f === "pinky") check(tag + "the palm's cup brings the little fingertip at least 5 mm nearer the thumb's pad than a flat palm", flat - best > 5 * mm, (flat * 1000).toFixed(1) + " -> " + (best * 1000).toFixed(1) + " mm");
  }
  // 2. reaching across, the pad turns steadily to face the palm (the nail turns outward: Kapandji's opposition)
  const face = []; for (let k = 0; k <= 10; k++) face.push(dot(pose({ thumb: { across: k / 10 } }).pad, fr.normal.map(x => -x)));
  check(tag + "reaching across, the thumb's pad turns steadily to face the palm", face.every((v, i) => !i || v >= face[i - 1] - 1e-9) && face[10] > 0.85, face.map(v => v.toFixed(2)).join(" "));
  // 3. a closed hand: the fingertips come together, the little finger's toward the ball of the thumb
  const tipsAt = c => { const r = pose(c); return ["index", "pinky"].map(f => ap(r.S(ch[f][2]), rep.tips[f].at)); };
  const [i0, p0] = [rep.tips.index.at, rep.tips.pinky.at], [i1, p1] = tipsAt({ index: { curl: 1 }, middle: { curl: 1 }, ring: { curl: 1 }, pinky: { curl: 1 } });
  check(tag + "a closed hand's fingertips come closer together than the open hand's", len(sub(i1, p1)) < len(sub(i0, p0)) - 5 * mm, ((len(sub(i0, p0)) - len(sub(i1, p1))) * 1000).toFixed(1) + " mm closer");
}
done();
