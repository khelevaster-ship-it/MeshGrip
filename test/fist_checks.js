// A fist on a handle (fist_core.js, the owner's approved sword try 4): the handle along the palm's knuckle creases,
// nested in the web of the thumb and pressed into the palm (the owner, 22 Dec), every finger bone on the handle, the
// thumb closed on it at the index finger's tip, the blade's edges along the forearm,
// and the hard checks (no skin deep in the prop, no torn or turned skin). On the man and the boy with the palm bones
// (test/data/tobb_palm.glb, test/data/boy_palm.glb: MeshTailor's tools/fix_knuckles.js) and the test sword.
//   node test/fist_checks.js
"use strict";
const G = require("../glb_core.js"), H = require("../hand_core.js"), P = require("../pose_core.js"), FC = require("../fist_core.js"), F = require("./fixtures.js"), { check, done } = require("./check.js");
const rules = require("../skeleton_rules.json"), path = require("path");
const BREAKS = {
  squareseat: "the handle sits across the middle of the palm, not in the knuckle creases",
  noclear: "the handle is not moved out of the open hand's palm before the fingers close",
  nofit: "the fingers are not fitted to the handle (they stay in the opened fist)",
  nothumbfit: "the thumb is not searched onto the fingers (it stays where the fist put it)",
  hollow: "the handle stays out in the crook of the fingers: a hollow at the palm and a hole at the web of the thumb",
  indexhover: "a thick handle sits as deep as a thin one: it holds the index finger off, touching with its side while its pad hovers",
  cracks: "three rays decide what is inside a prop: a ray slipping through a crack in a scanned prop calls skin well outside it deep inside",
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
// how hollow the hand is round a handle: rays out from the handle's middle line at seven places along it
function hollowOf(body, side, r) {
  const m = body.meshes.find(x => /body/i.test(x.name)) || body.meshes[0], skel = body.skel, Q = H.skinPoints(m, skel, H.poseWorlds(skel, P.turnsArray(skel, r.turns))), k = r.seat.handLength / 0.0904, rad = r.thick / 2, c = r.seat.centre, d = r.seat.dir;
  const add = (a, b, t) => a.map((x, i) => x + b[i] * t), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], e1 = nz(perp(r.seat.palm, d)); let e2 = nz(cross(d, e1)); if (dot(e2, r.seat.f0) < 0) e2 = e2.map(x => -x);
  const at = v => [Q[v * 3], Q[v * 3 + 1], Q[v * 3 + 2]], tr = []; for (let t = 0; t < m.T.length; t += 3) { const v = [at(m.T[t]), at(m.T[t + 1]), at(m.T[t + 2])]; if (len(sub(v[0], c)) < 0.14 * k) tr.push(v); }
  const off = (along, deg) => { const o = add(c, d, along * k / 1000), w = deg * Math.PI / 180, u = add(e1.map(x => x * Math.cos(w)), e2, Math.sin(w)); let b = 9; for (const [p, q, s] of tr) { const a1 = sub(q, p), a2 = sub(s, p), pv = cross(u, a2), det = dot(a1, pv); if (Math.abs(det) < 1e-14) continue; const tv = sub(o, p), x = dot(tv, pv) / det; if (x < 0 || x > 1) continue; const qv = cross(tv, a1), y = dot(u, qv) / det; if (y < 0 || x + y > 1) continue; const t = dot(a2, qv) / det; if (t > rad * 0.3 && t < b) b = t; } return Math.min(0.03, b - rad); };
  const mean = (ts, as) => { let s = 0; for (const t of ts) for (const a of as) s += off(t, a); return s / ts.length / as.length; }; return { palm: mean([-30, -20, -10, 0, 10, 20, 30], [150, 180, 210, 240]), web: mean([10, 20, 30, 40], [180, 210, 240, 270]) };
}
// how far a finger's pad (the skin on the palm's side of one bone) is off the handle, on average and at its nearest
function padOf(body, side, r, f, s) {
  const m = body.meshes.find(x => /body/i.test(x.name)) || body.meshes[0], skel = body.skel, Q = H.skinPoints(m, skel, H.poseWorlds(skel, P.turnsArray(skel, r.turns))), S = FC.solid(r.tris, null), ch = body.hands[side].chains[f], hd = j => Array.from(skel.world[j].slice(12, 15));
  const o = hd(ch[s]), u = nz(s < 2 ? sub(hd(ch[s + 1]), o) : sub(o, hd(ch[1]))), out = nz(perp(r.seat.palm, u)), g = [];
  for (let v = 0; v < m.n; v++) { let bw = 0, b = -1; for (let k = 0; k < m.k; k++) if (m.W[v * m.k + k] > bw) { bw = m.W[v * m.k + k]; b = m.J[v * m.k + k]; } if (b !== ch[s]) continue; const q = perp(sub([m.P[v * 3], m.P[v * 3 + 1], m.P[v * 3 + 2]], o), u); if (dot(q, out) < 0.8 * len(q)) continue; const p = [Q[v * 3], Q[v * 3 + 1], Q[v * 3 + 2]]; g.push(S.inside(p) ? 0 : S.dist(p)); }
  return { mean: g.reduce((a, b) => a + b, 0) / g.length, least: Math.min(...g), n: g.length };
}
function indexOn(name, body, r) { const a = padOf(body, "r", r, "index", 1), b = padOf(body, "r", r, "index", 2);
  check(name + ": the index finger's pad lies on the handle, not beside it (its middle and end bones within 0.5 mm, 4 mm on average over the pad; break indexhover)", a.n > 2 && b.n > 2 && a.least <= 0.0005 && b.least <= 0.0005 && a.mean <= 0.004 && b.mean <= 0.004, "nearest " + mm(a.least) + " / " + mm(b.least) + ", average " + mm(a.mean) + " / " + mm(b.mean) + " mm");
  check(name + ": the index finger's first joint is within 24 degrees of the middle finger's", r.angles.middle[0] - r.angles.index[0] <= 24, r.angles.index[0] + " and " + r.angles.middle[0]); }
// a big prop (a scanned or generated one has tens of thousands of faces): the sword's faces split until it has over
// 8,000, held as fast as a small one and in the same place
// (in a process of its own, stopped after a minute: break nogrid would take many)
if (process.argv[2] === "big") { const big = { P: sword.P, handle: sword.handle, tris: sword.tris.slice() };
  const split = tr => { const o = []; for (let i = 0; i < tr.length; i += 9) { const a = tr.slice(i, i + 3), b = tr.slice(i + 3, i + 6), c = tr.slice(i + 6, i + 9), m = (p, q) => p.map((x, k) => (x + q[k]) / 2), ab = m(a, b), bc = m(b, c), ca = m(c, a); for (const t of [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]]) o.push(...t[0], ...t[1], ...t[2]); } return o; };
  while (big.tris.length / 9 < 8000) big.tris = split(big.tris);
  const body = H.readBody(F.read(path.join(F.DATA, "tobb_palm.glb")), rules), t0 = Date.now(), r = FC.hold(body, "r", big), s = (Date.now() - t0) / 1000;
  const r0 = FC.hold(body, "r", sword), dc = len(sub(r.seat.centre, r0.seat.centre));
  check("a sword split into " + big.tris.length / 9 + " faces is held in under 15 s, in the same place (within 1 mm)", s < 15 && dc < 0.001, s.toFixed(1) + " s, " + mm(dc) + " mm apart");
  done(); }
for (const [who, file] of [["man", "tobb_palm.glb"], ["boy", "boy_palm.glb"]]) {
  const body = H.readBody(F.read(path.join(F.DATA, file)), rules), side = "r", t0 = Date.now(), r = FC.hold(body, side, sword), s = (Date.now() - t0) / 1000, L = r.seat.handLength, k = L / 0.0904;
  check(who + ": one hold takes under 20 s", s < 20, s.toFixed(1) + " s");
  // the seat: along the knuckles' line, in the creases (12 mm toward the wrist on the man, scaled by hand length)
  const [ik, pk] = r.seat.knuckles, kl = nz(sub(ik, pk)), ang = Math.acos(Math.min(1, Math.abs(dot(nz(r.seat.dir), kl)))) * 180 / Math.PI;
  const back = -dot(sub(r.seat.centre, ik.map((x, i) => (x + pk[i]) / 2)), r.seat.f0);
  check(who + ": the handle lies along the knuckles' line, within 5 degrees (4 of them into the palm at the thumb's side)", ang < 5, ang.toFixed(1) + " deg");
  check(who + ": the handle lies in the palm's creases, 16 to 24 mm (man's size) toward the wrist from the knuckles", back > 0.016 * k && back < 0.024 * k, mm(back) + " mm");
  // the hard checks
  const ms = FC.measure(body, side, r.turns, r.tris);
  check(who + ": no hand skin deeper than 2.5 mm (man's size) in the prop", ms.deepest <= 0.0025 * k, ms.inside + " points in, deepest " + mm(ms.deepest) + " mm");
  check(who + ": no hand skin stretched past 3 times", ms.stretch < 3, ms.stretch.toFixed(2) + " x");
  check(who + ": at most 18 hand triangles turned over (tiny ones, in the creases at the finger roots)", ms.turned <= 18, ms.turned + "");
  // the blade's edges along the forearm
  const M = r.M, e = nz([0, 1, 2].map(i => M[i] * r.seat.edge[0] + M[4 + i] * r.seat.edge[1] + M[8 + i] * r.seat.edge[2])), fa = nz(perp(r.seat.forearm, nz(r.seat.dir)));
  check(who + ": the blade's edges run along the forearm", Math.abs(dot(e, fa)) > 0.95, Math.abs(dot(e, fa)).toFixed(2));
  // the fingers on the handle: the man (an adult's handle) every bone; the boy (the same sword, thick for his hand: it
  // opens his fist) every middle and end bone, the first bones within 7 mm of his size
  const gaps = Object.entries(r.gaps).map(([f, g]) => f + " " + (g ? g.map(mm).join("/") : "none")).join(", ");
  const ok = who === "man" ? Object.values(r.gaps).every(g => g && g[1] <= 0.0015 && g[2] <= 0.0015 && g[0] <= 0.005) : Object.values(r.gaps).every(g => g && g[1] <= 0.0015 && g[2] <= 0.0015 && g[0] <= 0.007);
  check(who + (who === "man" ? ": every finger's middle and end bones touch the handle (within 1.5 mm), the first bones within 5 mm" : ": the middle and end bones touch the handle, the first bones within 7 mm"), ok, gaps);
  // the thumb closed on the handle, and the palm round it: from the handle's middle line, how far past its surface the
  // skin is, on the palm's side (150 to 240 degrees) and at the web of the thumb
  check(who + ": the thumb's two outer bones lie on the handle (within 3 mm)", r.thumbGaps.every(x => x <= 0.003 * k), r.thumbGaps.map(mm).join(" / ") + " mm");
  const h = hollowOf(body, side, r); check(who + ": the palm closes round the handle, 6.5 mm off it on average at most, and 9 mm at the web of the thumb (break hollow)", h.palm <= 0.0065 && h.web <= 0.009, mm(h.palm) + " / " + mm(h.web) + " mm");
  const sum = f => r.angles[f][0] + r.angles[f][1] + r.angles[f][2]; check(who + ": the index finger closes with the middle one (at least half its bend)", sum("index") >= 0.5 * sum("middle"), sum("index").toFixed(0) + " and " + sum("middle").toFixed(0) + " degrees");
}
{ const o = require("child_process").spawnSync(process.execPath, [__filename, "big"], { timeout: 60000, encoding: "utf8" }), l = (o.stdout || "").split("\n").find(x => /^(PASS|FAIL) /.test(x)); check(l ? l.slice(5) : "a sword split into over 8,000 faces is held within a minute (break nogrid)", !!l && l.startsWith("PASS")); }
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
  check("58 mm handle: it slants 7 to 18 degrees across the palm from the knuckles' line", ang > 7 && ang < 18, ang.toFixed(1) + " deg");
  check("58 mm handle: the thumb reaches toward its wrap round the handle (within 26 mm), its end bone on it and its middle bone within 6 mm", r.thumbOff !== null && r.thumbOff < 0.026 && r.thumbGaps[1] <= 0.0015 && r.thumbGaps[0] <= 0.006, r.thumbOff === null ? "no thumb pose" : mm(r.thumbOff) + " mm, bones " + r.thumbGaps.map(mm).join(" / "));
  const ms = FC.measure(body, "r", r.turns, r.tris);
  check("58 mm handle: no hand skin deeper than 2.5 mm in the prop", ms.deepest <= 0.0025, ms.inside + " points in, deepest " + mm(ms.deepest) + " mm");
  check("58 mm handle: no hand skin stretched past 2.95 times", ms.stretch <= 2.95, ms.stretch.toFixed(2) + " x");
  check("58 mm handle: at most 8 hand triangles turned over", ms.turned <= 8, ms.turned + "");
  const gaps = Object.entries(r.gaps).map(([f, g]) => f + " " + (g ? g.map(mm).join("/") : "none")).join(", ");
  check("58 mm handle: every finger's middle and end bones touch it (within 1.5 mm), the first bones within 6 mm", Object.values(r.gaps).every(g => g && g[1] <= 0.0015 && g[2] <= 0.0015 && g[0] <= 0.006), gaps);
  indexOn("58 mm handle", body, r); }
{ const body = H.readBody(F.read(path.join(F.DATA, "tobb_palm.glb")), rules), r = FC.hold(body, "r", mallet(0.0225));
  check("45 mm handle: the thumb's two outer bones lie on the handle (within 4 mm), closing the ring round the top", r.thumbGaps[0] <= 0.004 && r.thumbGaps[1] <= 0.004, r.thumbGaps.map(mm).join(" / ") + " mm"); indexOn("45 mm handle", body, r); }
// a scanned or generated prop: every face cut loose and shrunk a little, so there are cracks all over. Points round and
// in the 45 mm handle, whose true place is known, are told apart all the same, at any turn
{ const whole = mallet(0.0225), T = [], turn = (p, a) => { const [c, s] = [Math.cos(a), Math.sin(a)], q = [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]]; return [q[0], q[1] * c - q[2] * s, q[1] * s + q[2] * c]; };
  for (let i = 0; i < whole.tris.length; i += 9) { const v = [0, 3, 6].map(k => whole.tris.slice(i + k, i + k + 3)), m = [0, 1, 2].map(r => (v[0][r] + v[1][r] + v[2][r]) / 3); for (const p of v) T.push(...p.map((x, r) => m[r] + (x - m[r]) * 0.93)); }
  let wrong = 0, n = 0, seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const a of [0, 0.4, 1.1]) { const tr = []; for (let i = 0; i < T.length; i += 3) tr.push(...turn(T.slice(i, i + 3), a)); const S = FC.solid(tr, null);
    for (let i = 0; i < 1500; i++) { const x = -0.14 + 0.2 * rnd(), g = 6.2832 * rnd(), out = rnd() < 0.7, d = out ? 0.0245 + 0.03 * rnd() : 0.02 * rnd(), p = turn([x, d * Math.cos(g), d * Math.sin(g)], a); n++; if (S.inside(p) === out) wrong++; } }
  check("a prop full of cracks: at most 1 point in 200 round its handle is taken for the wrong side (break cracks)", wrong <= n / 200, wrong + " of " + n); }
done();
