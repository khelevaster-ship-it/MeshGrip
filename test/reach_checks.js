// Hand reach checks (node), stage 3 of the hands plan, on the two test bodies' right hands, through the hand model's
// controls only: the thumb's pad (not its nail or side) reaches the touch spots of the hand surgeon's thumb test (the
// Kapandji test) on the index, middle and ring fingers; as it reaches across the palm its pad turns steadily to face the
// palm; a closed hand's fingertips come together toward the ball of the thumb. (The little finger's spots need the palm
// to cup, stage 5: they are measured and reported, not yet held.)   node test/reach_checks.js
"use strict";
const G = require("../glb_core.js"), H = require("../hand_core.js"), HF = require("../hand_frames.js"), HM = require("../hand_model.js"), P = require("../pose_core.js"), F = require("./fixtures.js"), { check, done } = require("./check.js");
const rules = require("../skeleton_rules.json");
const BREAKS = { abdback: "the thumb's base opens toward the back of the hand", nailround: "the thumb bends toward the index fingertip, not square to its nail" };
module.exports = { BREAKS };
if (require.main !== module) return;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(a[0], a[1], a[2]), nz = a => { const l = len(a) || 1; return a.map(x => x / l); };
const ap = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
const apv = (m, v) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2], m[1] * v[0] + m[5] * v[1] + m[9] * v[2], m[2] * v[0] + m[6] * v[1] + m[10] * v[2]];
for (const [name, file] of [["boy", F.BOY], ["man", F.TOBB]]) {
  const body = H.readBody(F.read(file), rules), skel = body.skel, W = skel.world, side = "r", fr = HF.handFrames(body, side), rep = body.hands[side], ch = rep.chains, T = fr.fingers.thumb, inv = W.map(x => G.invert(x)), mm = fr.scale / 80, tag = name + ": ";
  const pose = c => { const Wp = H.poseWorlds(skel, P.turnsArray(skel, HF.turnsFor(body, fr, HM.anglesFor(c)))); const S = j => G.mul(Wp[j], inv[j]), St = S(ch.thumb[2]); return { tip: ap(St, T.tip), pad: nz(apv(St, T.pad)), S }; };
  // 1. the touch spots: the side of the index finger's middle bone, then the index, middle and ring fingertips. Searched
  //    over the thumb's three controls and the finger's curl (a coarse grid); the pad must face the spot (at least 60
  //    degrees toward it) and come within 10 mm (scaled to the hand)
  const spots = [["the side of the index finger", "index", 1, null], ["the index fingertip", "index", 2, "index"], ["the middle fingertip", "middle", 2, "middle"], ["the ring fingertip", "ring", 2, "ring"]];
  for (const [lab, f, k, tipOf] of spots) {
    const hd = j => [W[j][12], W[j][13], W[j][14]], bone = ch[f][k], p = tipOf ? rep.tips[tipOf].at : hd(ch[f][1]).map((x, i) => (x + hd(ch[f][2])[i]) / 2);
    let best = Infinity;
    for (let a = 0; a <= 10; a += 2) for (let o = 0; o <= 6; o += 2) for (let b = 0; b <= 10; b++) for (let cu = 0; cu <= 6; cu++) {
      const r = pose({ thumb: { across: a / 10, out: o / 6, bend: b / 10 }, [f]: { curl: cu / 6 } }), tg = ap(r.S(bone), p), d = len(sub(tg, r.tip));
      if (d < best && dot(r.pad, nz(sub(tg, r.tip))) >= 0.5) best = d; }
    check(tag + "the thumb's pad reaches " + lab, best < 10 * mm, isFinite(best) ? (best * 1000).toFixed(1) + " mm short" : "the pad never faces it");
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
