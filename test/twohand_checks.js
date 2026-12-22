// Two hands on one shaft (node; reach_core.js, docs/plan.md section 8): on the man and the boy with the new hands, a
// straight test spear and a bent, thinning one. Read back from the posed bones and skin, not from the search: the second
// hand's palm line on the shaft, both fists closed on it with no skin deep inside, the wrists within their limit, the
// shaft clear of the body, the Elbow control moving the elbow alone, and a point out of reach sliding in or falling back
// to one hand with its message.   node test/twohand_checks.js
"use strict";
const path = require("path"), G = require("../glb_core.js"), H = require("../hand_core.js"), FC = require("../fist_core.js"), RC = require("../reach_core.js"), P = require("../pose_core.js"), F = require("./fixtures.js"), { check, done } = require("./check.js");
const rules = require("../skeleton_rules.json");
const BREAKS = { reachshort: "the second hand stops 1 cm short of its place", elbowwrist: "the Elbow control turns the hand too", noreachlimit: "an arm too short is not noticed", wristfree: "the wrists may bend any way", throughbody: "the shaft may pass through the body", sameplace: "the second hand is closed for the shaft at the first hand, not where it is", nohug: "the thumbs are not laid onto the shaft" };
module.exports = { BREAKS };
if (require.main !== module) return;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(a[0], a[1], a[2]), RAD = 180 / Math.PI;
const at = (m, p) => [0, 1, 2].map(r => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]);
function readProp(file, warp) {
  const g = G.parse(F.read(path.join(F.DATA, file))), W = G.nodeWorlds(g.json).world, Pt = [], tri = [], handle = [];
  g.json.nodes.forEach((n, ni) => { if (n.mesh === undefined) return; for (const p of g.json.meshes[n.mesh].primitives) { const A = g.accessor(p.attributes.POSITION), base = Pt.length; for (let i = 0; i < A.length; i += 3) { if (/handle/i.test(n.name || "")) handle.push(Pt.length); Pt.push(at(W[ni], [A[i], A[i + 1], A[i + 2]])); } for (const i of g.raw(p.indices)) tri.push(base + i); } });
  return { P: Pt, tris: tri.flatMap(i => Pt[i]), handle };
}
// a shaft like a real branch: 3 cm bent over its length and a fifth thinner at the point (made of 60 rings)
function branch() {
  const Pt = [], tri = [], N = 60, R = 20, L = 1.8; for (let i = 0; i <= N; i++) { const t = i / N, r = 0.018 * (1 - 0.2 * t), b = 0.03 * Math.sin(Math.PI * t); for (let j = 0; j < R; j++) { const a = 2 * Math.PI * j / R; Pt.push([b + r * Math.cos(a), L * (t - 0.5), r * Math.sin(a)]); } }
  for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const a = i * R + j, b = i * R + (j + 1) % R, c = a + R, d = b + R; tri.push(a, c, b, b, c, d); }
  for (const [e, s] of [[0, 1], [N * R, -1]]) for (let j = 1; j < R - 1; j++) tri.push(e, e + (s > 0 ? j : j + 1), e + (s > 0 ? j + 1 : j));
  const handle = []; Pt.forEach((p, i) => { if (Math.abs(p[1]) < 0.12) handle.push(i); });
  return { P: Pt, tris: tri.flatMap(i => Pt[i]), handle };
}
const placed = (r, prop) => { const T = []; for (let i = 0; i < prop.tris.length; i += 3) T.push(...at(r.prop, [prop.tris[i], prop.tris[i + 1], prop.tris[i + 2]])); return T; };
// the hand's turn in its forearm with the forearm's own turn (about its length) taken out: how far the wrist bends
function wristOf(body, turns, s) {
  const skel = body.skel, J = n => skel.byName.get(n + s), Wp = H.poseWorlds(skel, P.turnsArray(skel, turns)), la = J("lowerarm_"), ha = J("hand_"), pos = m => [m[12], m[13], m[14]], ax = sub(pos(Wp[ha]), pos(Wp[la]));
  const rest = G.mul(Wp[la], G.mul(G.invert(skel.world[la]), skel.world[ha])), D = G.mul(Wp[ha], G.invert(rest)), l = len(ax), u = ax.map(x => x / l), v = [0, 1, 2].map(r => D[r] * u[0] + D[4 + r] * u[1] + D[8 + r] * u[2]);
  return Math.acos(Math.max(-1, Math.min(1, dot(u, v)))) * RAD;  // how far the hand's line leaves the forearm's
}
// the body's skin (hands left out) inside the placed prop
function bodyInside(body, turns, T) {
  const skel = body.skel, m = body.meshes.find(x => /body/i.test(x.name)) || body.meshes[0], Q = H.skinPoints(m, skel, H.poseWorlds(skel, P.turnsArray(skel, turns))), S = FC.solid(T), lead = H.leadBones(m).lead, tops = [skel.byName.get("hand_l"), skel.byName.get("hand_r")]; let n = 0;
  for (let v = 0; v < m.n; v++) { let h = false; for (let j = lead[v]; j >= 0; j = skel.parent[j]) if (tops.includes(j)) { h = true; break; } if (!h && S.inside([Q[v * 3], Q[v * 3 + 1], Q[v * 3 + 2]])) n++; } return n;
}
const spear = readProp("test_spear.glb"), keep = {};
for (const [name, file, main, prop, pn] of [["man", "tobb_palm.glb", "r", spear, "spear"], ["man, left-handed", "tobb_palm.glb", "l", branch(), "bent shaft"], ["boy", "boy_palm.glb", "r", spear, "spear"]]) {
  const body = H.readBody(F.read(path.join(F.DATA, file)), rules), tag = name + ", " + pn + ": ", t0 = Date.now(), r = RC.twoHand(body, main, prop, {}), secs = (Date.now() - t0) / 1000;
  check(tag + "held in two hands", r.ok && RC.ready(body), r.message || "hands " + Math.round(r.gap * 1000) + " mm apart, " + secs.toFixed(0) + " s"); if (!r.ok) continue;
  if (name === "man") Object.assign(keep, { body, r, prop });
  const L = RC.offLine(body, r), T = placed(r, prop), off = main === "r" ? "l" : "r", mm = r.k;
  check(tag + "the second hand's palm line lies on the shaft within 3 mm and 3 degrees (break reachshort)", L.mm <= 3 && L.degrees <= 3, L.mm.toFixed(2) + " mm, " + L.degrees.toFixed(2) + " degrees");
  for (const s of [main, off]) {
    const q = FC.measure(body, s, r.turns, T), tg = r.hold[s].thumbGaps.map(x => x * 1000), w = wristOf(body, r.turns, s), wn = s === "r" ? "right" : "left";
    check(tag + "the " + wn + " hand's skin is no deeper than 3 mm in the shaft, stretched under 3 times, few small faces turned over at the finger roots (break sameplace)", q.deepest <= 0.003 && q.stretch < 3 && q.turned <= 18, (q.deepest * 1000).toFixed(1) + " mm, " + q.stretch.toFixed(2) + ", " + q.turned);
    check(tag + "the " + wn + " thumb lies on the shaft: its end within 1 mm, its middle arched no more than 8 mm off (break nohug)", tg[1] <= 1 && tg[0] <= 8 * mm, tg.map(x => x.toFixed(1)).join(" / ") + " mm");
    check(tag + "the " + wn + " wrist bends no more than 45 degrees (break wristfree)", w <= 45.5, w.toFixed(0) + " degrees");
  }
  const n = bodyInside(body, r.turns, T); check(tag + "no body skin inside the shaft", n === 0, n + " points");
  const moved = [...r.turns.keys()].map(j => body.skel.names[j]).filter(x => !/^(upperarm|lowerarm|lowerarm_twist_0[12]|hand|thumb_|index_|middle_|ring_|pinky_|h_)/.test(x)); check(tag + "only the arms and hands are turned", moved.length === 0, moved.join(" "));
}
if (keep.r) {
  const { body, r, prop } = keep, skel = body.skel, Wat = t => H.poseWorlds(skel, P.turnsArray(skel, t)), W0 = Wat(r.turns), d = (W, n) => len(sub(W[skel.byName.get(n)].slice(12, 15), W0[skel.byName.get(n)].slice(12, 15))) * 1000;
  // the elbow swings; the hand, its fingers, the first arm and the shaft stay
  for (const deg of [30, -30]) { const e = RC.elbowTo(r, deg), W = Wat(e.turns); let worst = 0; skel.names.forEach((n, j) => { if (/^(upperarm|lowerarm|h_)/.test(n) && n.endsWith("_l")) return; for (let q = 0; q < 16; q++) worst = Math.max(worst, Math.abs(W[j][q] - W0[j][q])); });
    check("Elbow " + deg + ": the elbow moves, and nothing else does (break elbowwrist)", d(W, "lowerarm_l") > 15 && worst < 1e-6, "elbow " + d(W, "lowerarm_l").toFixed(0) + " mm, anything else " + worst.toExponential(1)); }
  { const e = RC.elbowTo(r, 170), w = wristOf(body, e.turns, "l"); check("Elbow far round stops where the wrist would bend too far (break wristfree)", w <= 45.5, "stopped at " + e.elbow + ", wrist " + w.toFixed(0)); }
  // the same input gives the same answer
  const again = RC.twoHand(body, "r", prop, { holds: r.hold }); check("the same input gives the same answer", JSON.stringify([...again.turns]) === JSON.stringify([...r.turns]) && JSON.stringify(again.prop) === JSON.stringify(r.prop));
  // too far: the second point slides in; out of reach altogether: one hand, and it says so (break noreachlimit)
  const far = RC.twoHand(body, "r", prop, { gap: 0.62, holds: r.hold }), lf = far.ok && RC.offLine(body, far);
  check("a second point too far slides toward the first hand and is then reached (break noreachlimit)", far.ok && far.slid > 0.01 && lf.mm <= 3, far.ok ? "slid " + Math.round(far.slid * 1000) + " mm, " + lf.mm.toFixed(1) + " mm off" : far.message);
  const inw = RC.K.inward, side = RC.K.side; RC.K.inward = -70; RC.K.side = 0.42; const none = RC.twoHand(body, "r", prop, { holds: r.hold }); RC.K.inward = inw; RC.K.side = side;
  check("out of reach: held in one hand, the message says how short, and the second point is kept (break noreachlimit)", !none.ok && /^The left hand cannot reach the shaft from here \(\d+ cm short\)\. Held in one hand\./.test(none.message) && none.grip2.length === 3, none.message || "held anyway");
  // a shaft that would run through the body is never held there (break throughbody)
  const fr = RC.K.front; RC.K.front = 0.06; const thru = RC.twoHand(body, "r", prop, { holds: r.hold }), n = thru.ok ? bodyInside(body, thru.turns, placed(thru, prop)) : 0; RC.K.front = fr;
  check("a shaft that would go through the body is not held in two hands there (break throughbody)", n === 0 && (thru.ok || /through the body/.test(thru.message)), thru.ok ? n + " body points inside" : thru.message);
}
done();
