// The pistol on the new hands (node; fist_core.js, opts.pistol): the web of the hand high behind the grip, the middle,
// ring and little fingers round it, the thumb along its far side, the index finger at the trigger or straight along the
// frame, both hands. A hand too small for the pistol (the child's) says so in its numbers, so the page can keep the older
// grip.   node test/pistol_checks.js
"use strict";
const path = require("path"), G = require("../glb_core.js"), H = require("../hand_core.js"), FC = require("../fist_core.js"), F = require("./fixtures.js"), { check, done } = require("./check.js");
const rules = require("../skeleton_rules.json");
const BREAKS = { pistolseat: "the grip sits lower in the hand, off the palm (try 1)", nopistolindex: "the index finger is not placed", nothumbfit: "the thumb is not laid on the grip" };
module.exports = { BREAKS };
if (require.main !== module) return;
const g = G.parse(F.read(path.join(F.DATA, "test_pistol.glb"))), W = G.nodeWorlds(g.json).world, Pt = [], tri = [], handle = [];
g.json.nodes.forEach((n, ni) => { if (n.mesh === undefined) return; for (const p of g.json.meshes[n.mesh].primitives) { const A = g.accessor(p.attributes.POSITION), b = Pt.length, m = W[ni]; for (let i = 0; i < A.length; i += 3) { if (/handle|grip/i.test(n.name || "")) handle.push(Pt.length); Pt.push([0, 1, 2].map(r => m[r] * A[i] + m[4 + r] * A[i + 1] + m[8 + r] * A[i + 2] + m[12 + r])); } for (const i of g.raw(p.indices)) tri.push(b + i); } });
const prop = { P: Pt, tris: tri.flatMap(i => Pt[i]), handle }, mm = x => (x * 1000).toFixed(1), man = H.readBody(F.read(path.join(F.DATA, "tobb_palm.glb")), rules), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
for (const side of ["r", "l"]) for (const how of ["trigger", "frame"]) {
  const h = FC.hold(man, side, prop, { pistol: { index: how } }), m = FC.measure(man, side, h.turns, h.tris), tag = (side === "r" ? "right" : "left") + " hand, " + how + ": ";
  const worst = Math.max(...["middle", "ring", "pinky"].flatMap(f => h.gaps[f] || [1]));
  check(tag + "the middle, ring and little fingers lie on the grip along their whole length (within 1.5 mm; break pistolseat)", worst <= 0.0015, mm(worst) + " mm");
  check(tag + "the thumb's two outer bones lie on the grip (within 1.5 mm; breaks pistolseat, nothumbfit)", Math.max(...h.thumbGaps) <= 0.0015, h.thumbGaps.map(mm).join(" / ") + " mm");
  check(tag + "no skin deeper than 2.5 mm, stretched under 3 times", m.deepest <= 0.0025 && m.stretch < 3 && m.turned <= 6, mm(m.deepest) + " mm, " + m.stretch.toFixed(2) + ", " + m.turned + " turned");
  if (how === "trigger") check(tag + "the index finger's pad is within 8 mm of its place in front of the trigger (break nopistolindex)", !!h.index && h.index.trigger && h.index.off <= 0.008, h.index ? mm(h.index.off) + " mm" : "not placed");
  else { const a = h.angles.index; check(tag + "the index finger lies along the frame, nearly straight (break nopistolindex)", !!h.index && h.index.frame && h.index.off < 0.004 && a[1] <= 30, h.index ? "bends " + a.slice(0, 3).join(" ") + ", " + mm(h.index.off) + " mm off" : "not placed"); }
  const p = h.pistol; check(tag + "the grip is held high: the thumb's end 5 to 40 mm under the slide, the muzzle along the forearm (within 40 degrees)", p.thumbTip < -0.005 && p.thumbTip > -0.04 && Math.acos(dot(p.fwd, h.seat.forearm)) * 180 / Math.PI < 40, mm(p.thumbTip) + " mm, " + (Math.acos(dot(p.fwd, h.seat.forearm)) * 180 / Math.PI).toFixed(0) + " degrees");
}
{ const boy = H.readBody(F.read(path.join(F.DATA, "boy_palm.glb")), rules), h = FC.hold(boy, "r", prop, { pistol: { index: "trigger" } }); check("a child's hand cannot hold a man's pistol this way, and the hold says so", h.thumbOff === null || h.gaps.pinky === null, "thumb " + h.thumbOff + ", little finger " + h.gaps.pinky); }
done();
