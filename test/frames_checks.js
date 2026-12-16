// Hand frame checks (node), stage 1 of the hands plan: every joint bends about the hinge a real hand has. On the two test
// bodies, both hands: the thumbnail's side is found (the thumb's last bone is flat); the thumb's last two joints bend
// square to the nail, carrying the tip across the palm toward the little finger's side, never back toward the wrist (the
// owner's photos of 16 Dec); its base bends in the same plane and opens out of the palm square to it; each finger bends
// in one plane, toward the palm, and the little finger's plane leans so a fist closes toward the thumb.
//   node test/frames_checks.js
"use strict";
const G = require("../glb_core.js"), H = require("../hand_core.js"), HF = require("../hand_frames.js"), P = require("../pose_core.js"), F = require("./fixtures.js"), { check, done } = require("./check.js");
const rules = require("../skeleton_rules.json");
const BREAKS = { nailround: "the thumb bends toward the index fingertip, not square to its nail", notilt: "the fingers' planes do not lean" };
module.exports = { BREAKS };
if (require.main !== module) return;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = a => Math.hypot(a[0], a[1], a[2]), nz = a => { const l = len(a) || 1; return a.map(x => x / l); };
const perp = (v, u) => sub(v, u.map(x => x * dot(v, u)));
const apply = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
const deg = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(nz(a), nz(b))))) * 180 / Math.PI;

for (const [name, file] of [["boy", F.BOY], ["man", F.TOBB]]) {
  const body = H.readBody(F.read(file), rules), skel = body.skel, W = skel.world, hd = j => [W[j][12], W[j][13], W[j][14]];
  for (const side of ["l", "r"]) {
    const tag = name + " " + side + ": ", fr = HF.handFrames(body, side), T = fr.fingers.thumb, rep = body.hands[side], ch = rep.chains, n = fr.normal, mm = fr.scale / 80;
    // a point carried by a bone from rest into a pose
    const moved = (bends, bone, p) => { const Wp = H.poseWorlds(skel, P.turnsArray(skel, HF.turnsFor(body, fr, bends))); return apply(G.mul(Wp[bone], G.invert(W[bone])), p); };
    // 1. the nail is found: the thumb's last bone is clearly flatter one way than the other
    check(tag + "the thumbnail's side is found (the thumb's tip is flat)", T.nailFlatness > 1.3, "widest / thinnest " + (T.nailFlatness || 0).toFixed(2));
    // 2. the last two joints bend square to the nail, measured here afresh from the skin
    const tb = ch.thumb.map(hd), pts = []; for (const m of body.meshes) { const { lead } = H.leadBones(m); for (let v = 0; v < m.n; v++) if (lead[v] === ch.thumb[1] || lead[v] === ch.thumb[2]) pts.push([m.P[v * 3], m.P[v * 3 + 1], m.P[v * 3 + 2]]); }
    const fl = HF.flatSide(pts, tb[2], T.tip, 0.25 * fr.scale), uD = nz(sub(T.tip, tb[2]));
    const off = fl ? Math.abs(90 - deg(T.flex[2], fl.dir)) : 99;
    check(tag + "the thumb's end joint bends square to its nail", off < 3, "off square by " + off.toFixed(1) + " degrees");
    // (the knuckle's hinge is the end joint's, made square to its own bone: the model's thumb rests with its last bone
    // turned on the one before, so the two hinges differ by that much; bent alone it too carries the tip across)
    const tipK = moved({ thumb: [0, 0, 40, 0] }, ch.thumb[2], T.tip);
    check(tag + "the thumb's knuckle bends the tip across toward the little finger", dot(sub(tipK, T.tip), nz(sub(hd(ch.pinky[0]), hd(ch.index[0])))) > 3 * mm, (dot(sub(tipK, T.tip), nz(sub(hd(ch.pinky[0]), hd(ch.index[0])))) * 1000).toFixed(1) + " mm");
    // 3. bending the knuckle and end joint carries the tip across the palm, toward the little finger's side,
    //    not back toward the wrist
    const tip1 = moved({ thumb: [0, 0, 40, 60] }, ch.thumb[2], T.tip), d = sub(tip1, T.tip);
    const across = nz(sub(hd(ch.pinky[0]), hd(ch.index[0]))), along = nz(sub(hd(ch.middle[0]), hd(rep.hand)));
    check(tag + "a bent thumb's tip goes across toward the little finger", dot(d, across) > 3 * mm, (dot(d, across) * 1000).toFixed(1) + " mm across");
    check(tag + "a bent thumb's tip does not swing back toward the wrist", dot(d, along) > -0.6 * len(d), "back " + (-dot(d, along) * 1000).toFixed(1) + " of " + (len(d) * 1000).toFixed(1) + " mm");
    // 4. the base: flexion in the same plane brings the thumb across the palm toward the little finger's knuckle;
    //    abduction lifts it out of the palm
    const p0 = hd(ch.pinky[0]), tipF = moved({ thumb: [25, 0, 0, 0] }, ch.thumb[2], T.tip), tipA = moved({ thumb: [0, 30, 0, 0] }, ch.thumb[2], T.tip);
    check(tag + "the thumb's base bends toward the little finger's knuckle", len(sub(tipF, p0)) < len(sub(T.tip, p0)) - 3 * mm, ((len(sub(T.tip, p0)) - len(sub(tipF, p0))) * 1000).toFixed(1) + " mm nearer");
    check(tag + "the thumb's base opens out of the palm", dot(sub(tipA, T.tip), n) > 5 * mm, (dot(sub(tipA, T.tip), n) * 1000).toFixed(1) + " mm out");
    check(tag + "the base's two hinges are square to each other and to the bone", Math.abs(dot(T.flex[0], T.abduct)) < 1e-6 && Math.abs(dot(T.abduct, nz(sub(tb[1], tb[0])))) < 1e-6);
    // 5. the fingers: one plane each, bending toward the palm; the little finger's tip closes toward the thumb's side
    for (const f of ["index", "middle", "ring", "pinky"]) {
      const Fi = fr.fingers[f], tip = rep.tips[f] ? rep.tips[f].at : hd(ch[f][2]), t1 = moved({ [f]: [60, 70, 45, 0] }, ch[f][2], tip), dd = sub(t1, tip);
      check(tag + f + " bends in one plane", deg(Fi.flex[0], Fi.flex[1]) < 1e-3 && deg(Fi.flex[1], Fi.flex[2]) < 1e-3);
      check(tag + f + " bends toward the palm", dot(dd, n) > 10 * mm, (dot(dd, n) * 1000).toFixed(1) + " mm");
      if (f === "pinky") { const toThumb = nz(perp(perp(sub(hd(ch.index[0]), hd(ch[f][0])), nz(sub(hd(ch[f][2]), hd(ch[f][0])))), n));
        check(tag + "the bent little finger closes toward the thumb's side", dot(dd, toThumb) > 4 * mm, (dot(dd, toThumb) * 1000).toFixed(1) + " mm"); }
    }
    // 6. nothing asked, nothing moved
    check(tag + "no bends, no turns", HF.turnsFor(body, fr, { thumb: [0, 0, 0, 0], index: [0, 0, 0, 0] }).size === 0);
  }
}
done();
