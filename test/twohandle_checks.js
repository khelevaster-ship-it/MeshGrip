// Two hands on the prop's own handle, a long sword's or an axe's (node; reach_core.js, opts.handle): the man (either
// hand first) and the boy. Read back from the posed bones and skin: both fists on the handle and clear of each other, no
// skin deep inside, wrists within their limit, the edge in the upright plane of the swing, every finger closed, the prop
// clear of the body; and a handle too short is refused with its message.   node test/twohandle_checks.js
"use strict";
const path = require("path"), G = require("../glb_core.js"), H = require("../hand_core.js"), FC = require("../fist_core.js"), RC = require("../reach_core.js"), P = require("../pose_core.js"), F = require("./fixtures.js"), { check, done } = require("./check.js");
const rules = require("../skeleton_rules.json");
const BREAKS = { edgelean: "the edge may lean any way", axeback: "an axe's head may point back at the body", indexout: "an index finger may point along the handle", noroom: "a handle too short is taken anyway", buttin: "the butt is not kept off the belly" };
module.exports = { BREAKS };
if (require.main !== module) return;
const B = process.env.MESHGRIP_BREAK || "";
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(a[0], a[1], a[2]), RAD = 180 / Math.PI, pos = m => [m[12], m[13], m[14]];
const at = (m, p) => [0, 1, 2].map(r => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]), dir = (m, p) => [0, 1, 2].map(r => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2]);
function readProp(file, flip) {   // (flip -1: turned half round its own length)
  const g = G.parse(F.read(path.join(F.DATA, file))), W = G.nodeWorlds(g.json).world, Pt = [], tri = [], handle = [];
  g.json.nodes.forEach((n, ni) => { if (n.mesh === undefined) return; for (const p of g.json.meshes[n.mesh].primitives) { const A = g.accessor(p.attributes.POSITION), base = Pt.length; for (let i = 0; i < A.length; i += 3) { if (/handle/i.test(n.name || "")) handle.push(Pt.length); const p = at(W[ni], [A[i], A[i + 1], A[i + 2]]); Pt.push(flip ? [-p[0], p[1], -p[2]] : p); } for (const i of g.raw(p.indices)) tri.push(base + i); } });
  return { P: Pt, tris: tri.flatMap(i => Pt[i]), handle };
}
function wristOf(body, W, s) {
  const J = n => body.skel.byName.get(n + s), la = J("lowerarm_"), ha = J("hand_"), ax = sub(pos(W[ha]), pos(W[la])), rest = G.mul(W[la], G.mul(G.invert(body.skel.world[la]), body.skel.world[ha])), D = G.mul(W[ha], G.invert(rest)), u = ax.map(x => x / len(ax));
  return Math.acos(Math.max(-1, Math.min(1, dot(u, dir(D, u))))) * RAD;
}
function bodyInside(body, W, T) {
  const skel = body.skel, m = body.meshes.find(x => /body/i.test(x.name)) || body.meshes[0], Q = H.skinPoints(m, skel, W), S = FC.solid(T), lead = H.leadBones(m).lead, tops = [skel.byName.get("hand_l"), skel.byName.get("hand_r")]; let n = 0;
  for (let v = 0; v < m.n; v++) { let h = false; for (let j = lead[v]; j >= 0; j = skel.parent[j]) if (tops.includes(j)) { h = true; break; } if (!h && S.inside([Q[v * 3], Q[v * 3 + 1], Q[v * 3 + 2]])) n++; } return n;
}
// one figure and prop per process, so that they run side by side:  the first call starts the others
const CASES = [["man, long sword", "tobb_palm.glb", "r", "test_longsword.glb"], ["man, axe", "tobb_palm.glb", "r", "test_axe.glb"], ["man, left-handed, long sword", "tobb_palm.glb", "l", "test_longsword.glb"], ["man, axe with its head on the other side", "tobb_palm.glb", "r", "test_axe.glb", -1], ["boy, long sword", "boy_palm.glb", "r", "test_longsword.glb"]];
function one([name, file, main, propFile, flip]) {
  const prop = readProp(propFile, flip), body = H.readBody(F.read(path.join(F.DATA, file)), rules), tag = name + ": ", r = RC.twoHand(body, main, prop, { handle: true }), off = main === "r" ? "l" : "r";
  check(tag + "held in two hands (break buttin)", r.ok, r.message || "hands " + Math.round(r.gap * 1000) + " mm apart"); if (!r.ok) return;
  const T = []; for (let i = 0; i < prop.tris.length; i += 3) T.push(...at(r.prop, [prop.tris[i], prop.tris[i + 1], prop.tris[i + 2]]));
  const W = H.poseWorlds(body.skel, P.turnsArray(body.skel, r.turns)), L = RC.offLine(body, r); check(tag + "the second palm's line lies on the handle within 3 mm and 3 degrees", L.mm <= 3 && L.degrees <= 3, L.mm.toFixed(2) + " mm, " + L.degrees.toFixed(2) + " degrees");
  // where each fist is along the handle (its own y): the first nearer the working end, both on the handle, not overlapping
  const inv = G.invert(r.prop), ys = prop.handle.map(i => prop.P[i][1]), lo = Math.min(...ys), hi = Math.max(...ys), working = prop.P.reduce((a, p) => Math.max(a, p[1]), -9) - hi > lo - prop.P.reduce((a, p) => Math.min(a, p[1]), 9) ? 1 : -1, kn = s => ["index", "pinky"].map(f => at(inv, pos(W[body.skel.byName.get(f + "_01_" + s)]))[1] * working).sort((a, b) => a - b), a = kn(main), b = kn(off), end = working > 0 ? [lo, hi] : [-hi, -lo];
  check(tag + "both fists are on the handle, the first nearer the working end, their knuckles clear of each other", b[1] < a[0] && b[0] > end[0] && a[1] < end[1], [end[0], b[0], b[1], a[0], a[1], end[1]].map(x => Math.round(x * 1000)).join(" "));
  for (const s of [main, off]) {
    const q = FC.measure(body, s, r.turns, T), w = wristOf(body, W, s), wn = s === "r" ? "right" : "left", A = r.hold[s].angles;
    check(tag + "the " + wn + " hand's skin is no deeper than 3 mm in it, stretched under 3 times, few small faces turned over at the finger roots", q.deepest <= 0.003 && q.stretch < 3 && q.turned <= 18, (q.deepest * 1000).toFixed(1) + " mm, " + q.stretch.toFixed(2) + ", " + q.turned);
    check(tag + "the " + wn + " wrist bends no more than 45 degrees", w <= 45.5, w.toFixed(0) + " degrees");
    check(tag + "the " + wn + " index finger closes with the middle one (break indexout)", A.middle[0] - A.index[0] <= 28, "first joints " + A.index[0] + " and " + A.middle[0]);
  }
  // the edge: the prop's own x (a blade's width, the side an axe's head is on), against the way the figure faces
  const up = [0, 1, 0], wr = n => pos(body.skel.world[body.skel.byName.get(n)]), across = sub(wr("upperarm_l"), wr("upperarm_r")), left = across.map(x => x / len(across)), fwd = [left[1] * up[2] - left[2] * up[1], left[2] * up[0] - left[0] * up[2], left[0] * up[1] - left[1] * up[0]], edge = dir(r.prop, [flip || 1, 0, 0]);
  check(tag + "its edge lies in the upright plane it is swung in, within 10 degrees (break edgelean)", Math.asin(Math.min(1, Math.abs(dot(edge, left)))) * RAD <= 10, (Math.asin(Math.min(1, Math.abs(dot(edge, left)))) * RAD).toFixed(1) + " degrees");
  if (/axe/.test(propFile)) check(tag + "its head points forward (break axeback)", dot(edge, fwd) > 0.5, dot(edge, fwd).toFixed(2));
  const n = bodyInside(body, W, T); check(tag + "no body skin inside it (break buttin)", n === 0, n + " points");
}
if (process.argv[2] !== undefined) { one(CASES[+process.argv[2]]); done(); }
else {
  const body = H.readBody(F.read(path.join(F.DATA, "tobb_palm.glb")), rules), short = readProp("test_sword.glb"), t = RC.twoHand(body, "r", short, { handle: true });
  check("a 10 cm handle has no room for two hands, and the message says so (break noroom)", !RC.roomFor(body, "r", short) && !t.ok && /too short for two hands\. Held in one hand\./.test(t.message), t.message || "held anyway");
  check("the long sword and the axe have room", RC.roomFor(body, "r", readProp("test_longsword.glb")) && RC.roomFor(body, "r", readProp("test_axe.glb")));
  const { spawn } = require("child_process"); let left = CASES.length; CASES.forEach((c, i) => { const p = spawn(process.execPath, [__filename, String(i)], { stdio: ["ignore", "pipe", "inherit"] }); let s = ""; p.stdout.on("data", d => { s += d; }); p.on("close", code => { for (const l of s.split("\n")) { const m = /^(PASS|FAIL) (.*)$/.exec(l); if (m) check(m[2], m[1] === "PASS"); } if (code > 1 || !/ pass, /.test(s)) check(c[0] + ": its checks ran to the end", false); if (!--left) done(); }); });
}
