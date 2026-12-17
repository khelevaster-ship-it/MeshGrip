// A fist on a handle (fist_core.js, the owner's approved sword try 4): the handle along the palm's knuckle creases,
// every finger bone on the handle, the thumb over the middle finger's middle bone, the blade's edges along the forearm,
// and the hard checks (no skin deep in the prop, no torn or turned skin). On the man and the boy with the palm bones
// (test/data/tobb_palm.glb, test/data/boy_palm.glb: MeshTailor's tools/fix_knuckles.js) and the test sword.
//   node test/fist_checks.js
"use strict";
const G = require("../glb_core.js"), H = require("../hand_core.js"), P = require("../pose_core.js"), HF = require("../hand_frames.js"), FC = require("../fist_core.js"), F = require("./fixtures.js"), { check, done } = require("./check.js");
const rules = require("../skeleton_rules.json"), path = require("path");
const BREAKS = {
  squareseat: "the handle sits across the middle of the palm, not in the knuckle creases",
  noclear: "the handle is not moved out of the open hand's palm before the fingers close",
  nofit: "the fingers are not fitted to the handle (they stay in the opened fist)",
  nothumbfit: "the thumb is not searched onto the fingers (it stays where the fist put it)",
  thumbindex: "the thumb aims at the index finger, not the middle finger's middle bone",
  edgeroll: "the blade is turned a quarter round its handle: its edges do not run along the forearm",
  nogrid: "every ray tests every face of the prop (no grid of faces by where they lie): a big prop takes minutes",
  noblend: "the thumb aims over the middle finger on every handle, however thick (it cannot reach that far round a thick one)",
  noslant: "a thick handle lies square along the knuckles, not slanted across the palm",
  nohug: "the thumb's outer bones are not eased onto the handle (the ring of thumb and index finger round the top stays open)",
  nostretch: "the thumb may open so far that the web at its base stretches past the limit",
};
module.exports = { BREAKS };
if (require.main !== module) return;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(a[0], a[1], a[2]);
const nz = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, perp = (v, d) => sub(v, d.map(x => x * dot(v, d)));
function readProp(file) {
  const g = G.parse(F.read(file)), W = G.nodeWorlds(g.json).world, pts = [], tri = [], handle = [];
  g.json.nodes.forEach((n, ni) => { if (n.mesh === undefined) return; const isH = /handle/i.test(n.name || "");
    for (const p of g.json.meshes[n.mesh].primitives) { const A = g.accessor(p.attributes.POSITION), base = pts.length, M = W[ni];
      for (let i = 0; i < A.length; i += 3) { const x = A[i], y = A[i + 1], z = A[i + 2]; if (isH) handle.push(pts.length); pts.push([M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]]); }
      for (const i of g.raw(p.indices)) tri.push(base + i); } });
  const tris = []; for (const i of tri) tris.push(...pts[i]); return { P: pts, tris, handle };
}
const sword = readProp(path.join(F.DATA, "test_sword.glb")), mm = x => (x * 1000).toFixed(1);
for (const [who, file] of [["man", "tobb_palm.glb"], ["boy", "boy_palm.glb"]]) {
  const body = H.readBody(F.read(path.join(F.DATA, file)), rules), side = "r", t0 = Date.now(), r = FC.hold(body, side, sword), s = (Date.now() - t0) / 1000, L = r.seat.handLength, k = L / 0.0904;
  check(who + ": one hold takes under 20 s", s < 20, s.toFixed(1) + " s");
  // the seat: along the knuckles' line, in the creases (12 mm toward the wrist on the man, scaled by hand length)
  const [ik, pk] = r.seat.knuckles, kl = nz(sub(ik, pk)), ang = Math.acos(Math.min(1, Math.abs(dot(nz(r.seat.dir), kl)))) * 180 / Math.PI;
  const back = -dot(sub(r.seat.centre, ik.map((x, i) => (x + pk[i]) / 2)), r.seat.f0);
  check(who + ": the handle lies along the knuckles' line", ang < 3, ang.toFixed(1) + " deg");
  check(who + ": the handle lies in the palm's creases, 8 to 16 mm (man's size) toward the wrist from the knuckles", back > 0.008 * k && back < 0.016 * k, mm(back) + " mm");
  // the hard checks
  const ms = FC.measure(body, side, r.turns, r.tris);
  check(who + ": no hand skin deeper than 2.5 mm (man's size) in the prop", ms.deepest <= 0.0025 * k, ms.inside + " points in, deepest " + mm(ms.deepest) + " mm");
  check(who + ": no hand skin stretched past 3 times", ms.stretch < 3, ms.stretch.toFixed(2) + " x");
  check(who + ": at most 8 hand triangles turned over", ms.turned <= 8, ms.turned + "");
  // the blade's edges along the forearm
  const M = r.M, e = nz([0, 1, 2].map(i => M[i] * r.seat.edge[0] + M[4 + i] * r.seat.edge[1] + M[8 + i] * r.seat.edge[2])), fa = nz(perp(r.seat.forearm, nz(r.seat.dir)));
  check(who + ": the blade's edges run along the forearm", Math.abs(dot(e, fa)) > 0.95, Math.abs(dot(e, fa)).toFixed(2));
  // the fingers on the handle: the man (an adult's handle) every bone; the boy (the same sword, thick for his hand: it
  // opens his fist) every middle and end bone, the first bones within 7 mm of his size
  const gaps = Object.entries(r.gaps).map(([f, g]) => f + " " + (g ? g.map(mm).join("/") : "none")).join(", ");
  const ok = who === "man" ? Object.values(r.gaps).every(g => g && g.every(x => x <= 0.0015)) : Object.values(r.gaps).every(g => g && g[1] <= 0.0015 && g[2] <= 0.0015 && g[0] <= 0.007);
  check(who + (who === "man" ? ": every finger bone touches the handle (within 1.5 mm)" : ": the middle and end bones touch the handle, the first bones within 7 mm"), ok, gaps);
  // the thumb: its tip nearer the middle finger's middle bone than the index finger's, over the fingers (man)
  if (who === "man") {
    const W = body.skel.world, inv = W.map(x => G.invert(x)), Wp = H.poseWorlds(body.skel, P.turnsArray(body.skel, r.turns)), ch = body.hands[side].chains, fr = HF.handFrames(body, side);
    const j = ch.thumb[2], St = G.mul(Wp[j], inv[j]), T3 = fr.fingers.thumb.tip, tip = [0, 1, 2].map(i => St[i] * T3[0] + St[4 + i] * T3[1] + St[8 + i] * T3[2] + St[12 + i]);
    const midOf = f => [0, 1, 2].map(i => (Wp[ch[f][1]][12 + i] + Wp[ch[f][2]][12 + i]) / 2), dM = len(sub(tip, midOf("middle"))), dI = len(sub(tip, midOf("index")));
    check("man: the thumb's tip rests over the middle finger's middle bone (nearer it than the index finger's, within 25 mm)", dM < dI && dM < 0.025, "middle " + mm(dM) + " mm, index " + mm(dI) + " mm");
  }
}
// a big prop (a scanned or generated one has tens of thousands of faces): the sword's faces split until it has over
// 8,000, held as fast as a small one and in the same place
{ const big = { P: sword.P, handle: sword.handle, tris: sword.tris.slice() };
  const split = tr => { const o = []; for (let i = 0; i < tr.length; i += 9) { const a = tr.slice(i, i + 3), b = tr.slice(i + 3, i + 6), c = tr.slice(i + 6, i + 9), m = (p, q) => p.map((x, k) => (x + q[k]) / 2), ab = m(a, b), bc = m(b, c), ca = m(c, a); for (const t of [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]]) o.push(...t[0], ...t[1], ...t[2]); } return o; };
  while (big.tris.length / 9 < 8000) big.tris = split(big.tris);
  const body = H.readBody(F.read(path.join(F.DATA, "tobb_palm.glb")), rules), t0 = Date.now(), r = FC.hold(body, "r", big), s = (Date.now() - t0) / 1000;
  const r0 = FC.hold(body, "r", sword), dc = len(sub(r.seat.centre, r0.seat.centre));
  check("a sword split into " + big.tris.length / 9 + " faces is held in under 15 s, in the same place (within 1 mm)", s < 15 && dc < 0.001, s.toFixed(1) + " s, " + mm(dc) + " mm apart"); }
// thick handles (the owner's hammer try 3, approved 17 Dec 2026; grips/reference/contactpose_thick.md): a round handle
// with a head, 58 mm thick (the owner's mallet) and 45 mm (between that and the sword's 32 mm). The thicker the handle,
// the more it slants across the palm and the further the thumb wraps round it instead of over the middle finger.
function mallet(rad) {
  const P = [], tris = [], handle = [], N = 32, rings = [], T = (a, b, c) => tris.push(...P[a], ...P[b], ...P[c]);
  for (let i = 0; i <= 50; i++) { const x = -0.15 + 0.005 * i, ring = []; for (let k = 0; k < N; k++) { const a = 2 * Math.PI * k / N; if (Math.abs(x) <= 0.06 + 1e-9) handle.push(P.length); ring.push(P.length); P.push([x, rad * Math.cos(a), rad * Math.sin(a)]); } rings.push(ring); }
  for (let r = 0; r + 1 < rings.length; r++) for (let k = 0; k < N; k++) { const a = rings[r][k], b = rings[r][(k + 1) % N], c = rings[r + 1][(k + 1) % N], d = rings[r + 1][k]; T(a, b, c); T(a, c, d); }
  const c0 = P.length; P.push([-0.15, 0, 0]); for (let k = 0; k < N; k++) T(c0, rings[0][(k + 1) % N], rings[0][k]);
  const b = P.length; for (const x of [0.1, 0.18]) for (const y of [-0.09, 0.09]) for (const z of [-0.04, 0.04]) P.push([x, y, z]);  // the head, long across the handle
  const q = (i, j, k, l) => { T(b + i, b + j, b + k); T(b + i, b + k, b + l); }; q(0, 1, 3, 2); q(4, 6, 7, 5); q(0, 4, 5, 1); q(2, 3, 7, 6); q(0, 2, 6, 4); q(1, 5, 7, 3);
  return { P, tris, handle };
}
{ const body = H.readBody(F.read(path.join(F.DATA, "tobb_palm.glb")), rules), t0 = Date.now(), r = FC.hold(body, "r", mallet(0.029)), s = (Date.now() - t0) / 1000;
  check("58 mm handle: one hold takes under 20 s", s < 20, s.toFixed(1) + " s");
  const [ik, pk] = r.seat.knuckles, kl = nz(sub(ik, pk)), ang = Math.acos(Math.min(1, Math.abs(dot(nz(r.seat.dir), kl)))) * 180 / Math.PI;
  check("58 mm handle: it slants 10 to 18 degrees across the palm from the knuckles' line", ang > 10 && ang < 18, ang.toFixed(1) + " deg");
  check("58 mm handle: the thumb reaches its wrap round the handle (within 20 mm)", r.thumbOff !== null && r.thumbOff < 0.02, r.thumbOff === null ? "no thumb pose" : mm(r.thumbOff) + " mm");
  const ms = FC.measure(body, "r", r.turns, r.tris);
  check("58 mm handle: no hand skin deeper than 2.5 mm in the prop", ms.deepest <= 0.0025, ms.inside + " points in, deepest " + mm(ms.deepest) + " mm");
  check("58 mm handle: no hand skin stretched past 2.95 times", ms.stretch <= 2.95, ms.stretch.toFixed(2) + " x");
  check("58 mm handle: at most 8 hand triangles turned over", ms.turned <= 8, ms.turned + "");
  const gaps = Object.entries(r.gaps).map(([f, g]) => f + " " + (g ? g.map(mm).join("/") : "none")).join(", ");
  check("58 mm handle: every finger's middle and end bones touch it (within 1.5 mm), the first bones within 6 mm", Object.values(r.gaps).every(g => g && g[1] <= 0.0015 && g[2] <= 0.0015 && g[0] <= 0.006), gaps); }
{ const body = H.readBody(F.read(path.join(F.DATA, "tobb_palm.glb")), rules), r = FC.hold(body, "r", mallet(0.0225));
  check("45 mm handle: the thumb's two outer bones lie on the handle (within 4 mm), closing the ring round the top", r.thumbGaps[0] <= 0.004 && r.thumbGaps[1] <= 0.004, r.thumbGaps.map(mm).join(" / ") + " mm"); }
done();
