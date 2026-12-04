// Seating checks (node): a prop clicked into a hand turns so its handle lies on the measured line across the palm
// (grips/reference/contactpose_seat.json), working end out past the index side, the hand at the handle, resting on the
// palm's skin and not inside it; with no Handle piece the handle is guessed and an even bar says it is unsure; a prop
// 40 times too big is sized. Both test bodies, both hands.   node test/seat_checks.js
"use strict";
const H = require("../hand_core.js"), P = require("../pose_core.js"), C = require("../prop_core.js"), T = require("../grip_table.js"), F = require("./fixtures.js"), { check, done } = require("./check.js");
const rules = require("../skeleton_rules.json");
const BREAKS = {
  seataxis: "the handle is not turned onto the palm's line", seatflip: "the working end goes to the wrong side", seatdepth: "the prop is not pushed to the palm (it sits inside the hand)",
  guessend: "the guess takes the fat end for the handle", guardclear: "the hand is not slid clear of a sword's guard", alwayssure: "an even bar is never unsure", nosize: "a prop 40 times too big is not sized",
};
module.exports = { BREAKS };
if (require.main !== module) return;
const sword = T.recipes.find(r => r.id === "sword"), staff = T.recipes.find(r => r.id === "staff");
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.sqrt(dot(a, a));
const apply = (M, p) => [M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12], M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13], M[2] * p[0] + M[6] * p[1] + M[10] * p[2] + M[14]];

// a hammer: a round handle 30 mm thick and 30 cm long along x from 0, a head 10 x 4 x 4 cm on its far end; somewhere
// off in space, turned any old way (the seat must not depend on how it came)
function hammer(scale) {
  const pts = [], handle = []; const s = scale || 1;
  for (let x = 0; x <= 0.3; x += 0.004) for (let k = 0; k < 16; k++) { const a = k / 16 * 2 * Math.PI; handle.push(pts.length / 3); pts.push(x, 0.015 * Math.cos(a), 0.015 * Math.sin(a)); }
  const head = []; for (let x = 0.28; x <= 0.32; x += 0.005) for (let y = -0.05; y <= 0.05; y += 0.005) for (const z of [-0.02, 0.02]) { head.push(pts.length / 3); pts.push(x, y, z); }
  const Pp = new Float32Array(pts.length), c = Math.cos(1.1), sn = Math.sin(1.1);
  for (let i = 0; i < pts.length; i += 3) { const x = pts[i] * s, y = pts[i + 1] * s, z = pts[i + 2] * s; Pp[i] = c * x - sn * z + 0.4; Pp[i + 1] = y + 1.2; Pp[i + 2] = sn * x + c * z - 0.3; }
  return { P: Pp, handle, head };
}
// an even bar: 40 cm, 30 mm thick all along
function bar() { const pts = []; for (let x = 0; x <= 0.4; x += 0.004) for (let k = 0; k < 16; k++) { const a = k / 16 * 2 * Math.PI; pts.push(x, 0.015 * Math.cos(a), 0.015 * Math.sin(a)); } return new Float32Array(pts); }
const centre = (P, idx) => { const c = [0, 0, 0]; for (const i of idx) { c[0] += P[i * 3]; c[1] += P[i * 3 + 1]; c[2] += P[i * 3 + 2]; } return c.map(v => v / idx.length); };

// the hand as the page gives it: knuckles from the rest pose, the palm's skin (points led by the hand bone)
function handOf(body, side) {
  const rep = body.hands[side], W = body.skel.world, at = j => [W[j][12], W[j][13], W[j][14]], sh = P.handShape(body, side);
  const skin = C.palmSkinOf(body.meshes, rep.hand, m => (m.lead || (m.lead = H.leadBones(m))).lead);
  return { wrist: at(rep.hand), index: at(rep.chains.index[0]), middle: at(rep.chains.middle[0]), pinky: at(rep.chains.pinky[0]), normal: sh.normal, palmSkin: skin, side };
}
// how far the prop's points near the palm sink below the palm's skin (along the palm's normal), and the nearest gap
function sink(hand, F, Q) {
  const S = hand.palmSkin; let deepest = 0, gap = Infinity, n = 0;
  for (let i = 0; i < Q.length / 3; i++) { const q = [Q[i * 3], Q[i * 3 + 1], Q[i * 3 + 2]];
    if (len(sub(q, F.centre)) > 0.9 * F.L) continue;
    let top = -Infinity; for (let k = 0; k < S.length / 3; k++) { const s = [S[k * 3], S[k * 3 + 1], S[k * 3 + 2]], d = sub(q, s), along = dot(d, F.n), sideways = len(sub(d, [F.n[0] * along, F.n[1] * along, F.n[2] * along]));
      if (sideways < 0.004) top = Math.max(top, dot(sub(s, F.centre), F.n)); const g = len(d); if (g < gap) gap = g; }
    if (top > -Infinity) { n++; const below = top - dot(sub(q, F.centre), F.n); if (below > deepest) deepest = below; } }
  return { deepest, gap, n };
}

const t0 = Date.now(); let worst = { ang: 0, off: 0, flip: 1, deep: 0, gapHi: 0, gapLo: 1 };
for (const file of [F.TOBB, F.BOY]) {
  const body = H.readBody(F.read(file), rules);
  for (const side of ["r", "l"]) {
    const hand = handOf(body, side), hm = hammer(1), r = C.seat(hand, hm.P, hm.handle, sword), Fm = r.report.frame;
    const Q = new Float32Array(hm.P.length); for (let i = 0; i < hm.P.length / 3; i++) Q.set(apply(r.M, [hm.P[i * 3], hm.P[i * 3 + 1], hm.P[i * 3 + 2]]), i * 3);
    const hc = centre(Q, hm.handle), hd = centre(Q, hm.head), ax = C.readProp(Q, hm.handle);
    const ang = Math.acos(Math.min(1, Math.abs(dot(ax.d, r.report.target)))) * 180 / Math.PI;
    // the handle's centre lies on the recipe's place in the palm (across and up), whatever depth the skin gave
    const want = [0, 1, 2].map(k => Fm.centre[k] + Fm.L * (sword.seat.where[0] * Fm.a[k] + sword.seat.where[1] * Fm.f[k])), d = sub(hc, want), off = len(sub(d, [Fm.n[0] * dot(d, Fm.n), Fm.n[1] * dot(d, Fm.n), Fm.n[2] * dot(d, Fm.n)]));
    const flip = dot(sub(hd, hc), Fm.a), sk = sink(hand, Fm, Q);
    worst = { ang: Math.max(worst.ang, ang), off: Math.max(worst.off, off), flip: Math.min(worst.flip, flip), deep: Math.max(worst.deep, sk.deepest), gapHi: Math.max(worst.gapHi, sk.gap), gapLo: Math.min(worst.gapLo, sk.gap) };
  }
}
check("axis: on both bodies and both hands the handle lies on the measured line across the palm within 3 degrees, its centre within 2 mm of the measured place (break seataxis)",
  worst.ang <= 3 && worst.off <= 0.002, worst.ang.toFixed(2) + " degrees, " + (worst.off * 1000).toFixed(2) + " mm at worst");
check("end: the head goes out past the index side of the fist on every hand (break seatflip)", worst.flip > 0.02, "head " + (worst.flip * 100).toFixed(1) + " cm toward the index side at least");
check("depth: the handle rests on the palm's skin (nearest point within 1.5 mm) and sinks under it by no more than 1 mm (break seatdepth)",
  worst.gapHi <= 0.0015 && worst.deep <= 0.001, "nearest " + (worst.gapLo * 1000).toFixed(2) + " to " + (worst.gapHi * 1000).toFixed(2) + " mm, deepest " + (worst.deep * 1000).toFixed(2) + " mm under");

// a guard: a sword whose grip is 13 cm, a cross 18 cm wide at its top and a blade above. The hand slides down the grip so
// the cross is past the index finger's side, as far as that finger reaches round the grip
{ const body = H.readBody(F.read(F.TOBB), rules), hand = handOf(body, "r"), pts = [], grip = [];
  for (let x = 0; x <= 0.13; x += 0.004) for (let k = 0; k < 16; k++) { const a = k / 16 * 2 * Math.PI; grip.push(pts.length / 3); pts.push(x, 0.015 * Math.cos(a), 0.015 * Math.sin(a)); }
  for (let x = 0.13; x <= 0.15; x += 0.005) for (let y = -0.09; y <= 0.09; y += 0.005) for (const z of [-0.012, 0.012]) pts.push(x, y, z);
  for (let x = 0.15; x <= 0.8; x += 0.01) for (let y = -0.022; y <= 0.022; y += 0.011) for (const z of [-0.003, 0.003]) pts.push(x, y, z);
  const Pp = new Float32Array(pts), r = C.seat(hand, Pp, grip, sword), Fm = r.report.frame, D = r.report.target;
  const Q = []; for (let i = 0; i < Pp.length / 3; i++) Q.push(apply(r.M, [Pp[i * 3], Pp[i * 3 + 1], Pp[i * 3 + 2]]));
  const hc = r.report.handleCentre, tIdx = dot(sub(hand.index, hc), D) + 0.12 * Fm.L, tGuard = Math.min(...Q.slice(grip.length, grip.length + 37 * 5 * 2).map(q => dot(sub(q, hc), D)));
  check("guard: the hand slides down the grip so a sword's cross sits past the index finger's side (break guardclear)", r.report.slid > 0.005 && tGuard > tIdx + 0.01,
    "slid " + (r.report.slid * 1000).toFixed(0) + " mm; the cross " + ((tGuard - tIdx) * 1000).toFixed(0) + " mm past the index finger's side"); }

// the guess: the same hammer with no Handle piece takes the narrow end, and is sure; an even bar is unsure
{ const hm = hammer(1), g = C.guessHandle(hm.P, sword, 0.09), truth = centre(hm.P, hm.handle.filter(i => hm.P[i * 3] !== undefined)), gc = centre(hm.P, g.idx);
  const headC = centre(hm.P, hm.head), towardHead = len(sub(gc, headC)) > 0.12;
  check("guess: with the Handle name hidden, the handle is guessed at the narrow end, away from the head, and it is sure (break guessend)", towardHead && g.sure, "guessed centre " + (len(sub(gc, headC)) * 100).toFixed(1) + " cm from the head; " + g.why + "; sure " + g.sure);
  void truth; }
{ const g = C.guessHandle(bar(), sword, 0.09);
  check("unsure: an even bar (both ends alike) says it is unsure, so the page asks for one click (break alwayssure)", g.sure === false, g.why); }
// the repair: the handle set where a click lands
{ const hm = hammer(1), click = [hm.P[hm.handle[16 * 40] * 3], hm.P[hm.handle[16 * 40] * 3 + 1], hm.P[hm.handle[16 * 40] * 3 + 2]], idx = C.handleAt(hm.P, click, 0.09), c = centre(hm.P, idx);
  check("click: the handle is set one hand wide around the clicked point", len(sub(c, click)) < 0.02 && idx.length > 50, (len(sub(c, click)) * 1000).toFixed(1) + " mm from the click, " + idx.length + " points"); }
// size: a hammer 40 times too big is sized so its handle is the measured thickness
{ const body = H.readBody(F.read(F.TOBB), rules), hm = hammer(40), r = C.seat(handOf(body, "r"), hm.P, hm.handle, sword);
  const after = r.report.thick * r.report.scale * 1000;
  check("size: a prop 40 times too big is sized so its handle is " + sword.seat.thick.toFixed(0) + " mm thick, and says so (break nosize)", Math.abs(r.report.scale - 1 / 40) < 0.002 && Math.abs(after - sword.seat.thick) < 1,
    "scale " + r.report.scale.toFixed(4) + ", handle " + after.toFixed(1) + " mm"); }
// a spear carried: the shaft's middle, sure (the staff recipe's one-hand carry)
{ const pts = []; for (let x = 0; x <= 1.84; x += 0.01) for (let k = 0; k < 12; k++) { const a = k / 12 * 2 * Math.PI; pts.push(x, 0.019 * Math.cos(a), 0.019 * Math.sin(a)); }
  const g = C.guessHandle(new Float32Array(pts), staff, 0.09), c = centre(new Float32Array(pts), g.idx);
  check("staff: a spear with no Handle is carried at the middle of its shaft", Math.abs(c[0] - 0.92) < 0.03 && g.sure, "at " + c[0].toFixed(2) + " m of 1.84"); }
check("speed: seating takes under a second a hand", (Date.now() - t0) / 1000 < 8, ((Date.now() - t0) / 1000).toFixed(1) + " s for all");
done();
