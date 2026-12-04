// Closing the fingers on a prop (node): each finger closes, bone by bone from the knuckle out, until its skin touches the
// prop, the palm or the finger beside it; the thumb goes last. Measured on the skinned skin (all eight weights) against
// the prop's own faces. Test handles of five thicknesses, a thin plate, a cup, both test bodies.
//   node test/tighten_checks.js
"use strict";
const H = require("../hand_core.js"), P = require("../pose_core.js"), C = require("../prop_core.js"), T = require("../grip_table.js"), F = require("./fixtures.js"), { check, done } = require("./check.js");
const rules = require("../skeleton_rules.json");
const BREAKS = {
  nofreeze: "the fingers do not stop on the prop", bigstep: "10 degree steps with no halving", nosweep: "a point's path between two steps is not tested against the prop's faces",
  thumbasfinger: "the thumb closes like a finger (its base does not fold it across)", ratioflat: "the curl is shared by range, not as measured hands hold that kind of thing", slowgrid: "the prop's bucket grid ten times coarser",
};
module.exports = { BREAKS };
if (require.main !== module) return;

// a round handle along x from 0 to L, wound outward, capped, as a flat list of face corners and its points
function cylinder(r, L, nA, nL) {
  const pts = [], tri = [];
  for (let i = 0; i <= nL; i++) for (let k = 0; k < nA; k++) { const a = k / nA * 2 * Math.PI; pts.push([i / nL * L, r * Math.cos(a), r * Math.sin(a)]); }
  for (let i = 0; i < nL; i++) for (let k = 0; k < nA; k++) { const a = i * nA + k, b = i * nA + (k + 1) % nA, c = a + nA, d = b + nA; tri.push(a, b, c, b, d, c); }
  pts.push([0, 0, 0], [L, 0, 0]); const c0 = pts.length - 2, c1 = pts.length - 1;
  for (let k = 0; k < nA; k++) { tri.push(c0, (k + 1) % nA, k, c1, nL * nA + k, nL * nA + (k + 1) % nA); }
  return { pts, tri };
}
const bodies = {}, bodyOf = f => bodies[f] || (bodies[f] = H.readBody(F.read(F[f]), rules));
function handOf(body, side) {
  const rep = body.hands[side], W = body.skel.world, at = j => [W[j][12], W[j][13], W[j][14]], sh = P.handShape(body, side);
  const skin = C.palmSkinOf(body.meshes, rep.hand, m => (m.lead || (m.lead = H.leadBones(m))).lead);
  return { wrist: at(rep.hand), index: at(rep.chains.index[0]), middle: at(rep.chains.middle[0]), pinky: at(rep.chains.pinky[0]), normal: sh.normal, palmSkin: skin, side };
}
// seat a prop by the recipe (stage 5) and close the hand on it
function hold(file, side, recipeId, mesh, handleOf) {
  const body = bodyOf(file), rec = T.recipes.find(r => r.id === recipeId), flat = new Float32Array(mesh.pts.flat());
  const idx = mesh.pts.map((_, i) => i).filter(handleOf || (() => true));
  const hand = handOf(body, side), ts = Date.now(), s = C.seat(hand, flat, idx, rec), seatMs = Date.now() - ts, M = s.M;
  const ap = p => [M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12], M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13], M[2] * p[0] + M[6] * p[1] + M[10] * p[2] + M[14]];
  const tris = []; for (const i of mesh.tri) tris.push(...ap(mesh.pts[i]));
  const t0 = Date.now(), p = P.poseHand(body, side, recipeId, T, null, { prop: { tris } });
  return Object.assign(p, { ms: seatMs + Date.now() - t0, faces: mesh.tri.length / 3 });
}
const WRAP = ["index", "middle", "ring", "pinky"];
const t0 = Date.now();

// 1. five handle thicknesses (16 to 50 mm, inside the measured range of held handles), the man's right and the
//    child's left hand: every wrapping finger touches, none sinks in more than 0.3 mm, and a thin handle closes further
{ let worst = 0, miss = [], curl = {}, deep = [];
  for (const [file, side] of [["TOBB", "r"], ["BOY", "l"]]) for (const d of [16, 22, 30, 40, 50]) {
    const p = hold(file, side, "sword", cylinder(d / 2000, 0.3, 24, 60), i => true);
    for (const f of WRAP) if (!p.fit.touch[f]) miss.push(file + side + d + ":" + f + " " + (p.fit.gap[f] * 1000).toFixed(1) + "mm");
    if (p.fit.deepest > worst) { worst = p.fit.deepest; deep = [file + side + d, JSON.stringify(p.fit.deepAt)]; }
    curl[file + d] = WRAP.reduce((a, f) => a + p.bends[f].reduce((x, y) => x + y, 0), 0);
  }
  check("touch: on handles 16 to 50 mm thick, on both bodies, every one of the four fingers touches the handle (break nofreeze)", !miss.length, miss.slice(0, 6).join(", ") || "all touch");
  check("depth: no finger skin sits more than 0.3 mm inside a handle (break bigstep)", worst <= 0.0003, (worst * 1000).toFixed(2) + " mm at worst " + deep.join(" "));
  check("thickness: a thinner handle closes the fingers further, on both bodies", curl.TOBB16 > curl.TOBB30 && curl.TOBB30 > curl.TOBB50 && curl.BOY16 > curl.BOY30 && curl.BOY30 > curl.BOY50,
    Object.entries(curl).map(([k, v]) => k + " " + v.toFixed(0)).join(", ")); }

// 2. a thin plate (a blade, a cup's rim): a sheet with no thickness laid over the hand, 25 mm out of the palm and
//    wider and longer than the hand (nothing can go round it), stops the curling fingers; no fingertip passes through it
{ const body = bodyOf("TOBB"), side = "r", h = handOf(body, side), n = h.normal, rep = body.hands[side];
  const unit = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, ax = unit([0, 1, 2].map(k => h.index[k] - h.pinky[k])), f0 = [0, 1, 2].map(k => h.middle[k] - h.wrist[k]);
  const fx = unit(f0.map((v, k) => v - n[k] * (f0[0] * n[0] + f0[1] * n[1] + f0[2] * n[2]))), up = 0.025;
  const o = [0, 1, 2].map(k => h.middle[k] + up * n[k]), corner = (u, v) => [0, 1, 2].map(k => o[k] + u * ax[k] + v * fx[k]);
  const A = corner(-0.12, -0.08), B = corner(0.12, -0.08), Cc = corner(0.12, 0.16), D = corner(-0.12, 0.16), tris = [...A, ...B, ...Cc, ...A, ...Cc, ...D];
  const p = P.poseHand(body, side, "sword", T, null, { prop: { tris } }), along = (q, v) => (q[0] - o[0]) * v[0] + (q[1] - o[1]) * v[1] + (q[2] - o[2]) * v[2];
  const end = P.fingerSkin(body, side, p.turns), through = [];
  for (const f of WRAP) { const t = rep.tips[f], q = end.find(e => e.mesh === t.mesh && e.v === t.v).at; if (along(t.at, n) < 0 && along(q, n) > 0) through.push(f + " " + (along(q, n) * 1000).toFixed(0) + " mm"); }
  const stopped = WRAP.filter(f => p.fit.touch[f]).length;
  check("plate: a sheet with no thickness over the curling fingers stops them, and no fingertip passes through it", !through.length && stopped >= 3,
    (through.length ? "through it: " + through.join(", ") : "no fingertip through it") + "; " + stopped + " fingers stopped on it"); }

// the line test itself: a point that steps 3 mm, from 1.5 mm before a sheet to 1.5 mm past it, never comes within a
// millimetre of it at either end, so only the test of the path between catches it (a fingertip far out on a tight fist
// moves that far in one step)
{ const ob = P.propObstacle([-0.05, -0.05, 0, 0.05, -0.05, 0, 0, 0.05, 0], [0, 0, 1], 10, 0.002), a = [0.001, 0.002, -0.0015], b = [0.0012, 0.0021, 0.0015];
  const nearEnds = Math.min(Math.abs(P.signedDist(a, ob)), Math.abs(P.signedDist(b, ob)));
  check("sweep: a 3 mm step through a sheet with no thickness is caught, though neither end is within a millimetre of it (break nosweep)", P.segHits(a, b, ob) && nearEnds > 0.001 && !P.segHits(a, [0.001, 0.002, -0.0005], ob),
    "ends " + (nearEnds * 1000).toFixed(1) + " mm from the sheet; caught " + P.segHits(a, b, ob)); }

// 3. the thumb: in the sword grip on a thin handle it folds across and lands on the fingers; in the wrap grip on a cup
//    (74 mm, the measured cup) it lands on the cup
{ const s = hold("TOBB", "r", "sword", cylinder(0.008, 0.3, 24, 60)), w = hold("TOBB", "r", "wrap", cylinder(0.037, 0.12, 40, 24));
  const sOk = s.thumbBase && s.thumbBase.turned > 5 && s.stops.thumb.includes("touch"), wOk = w.fit.touch.thumb;
  check("thumb: in the sword grip on a 16 mm handle the thumb folds across and stops on what it meets; on a 74 mm cup it lands on the cup (break thumbasfinger)", sOk && wOk,
    "sword: base turned " + (s.thumbBase ? s.thumbBase.turned.toFixed(0) : "-") + " degrees, stops " + s.stops.thumb.join(",") + "; cup: thumb gap " + (w.fit.gap.thumb * 1000).toFixed(1) + " mm, " + ["index", "middle", "ring", "pinky"].filter(f => w.fit.touch[f]).length + " fingers on it"); }

// 4. the curl is shared over each finger's joints as measured hands hold a handle (ContactPose medians for the grip's
//    reference objects), not by each joint's range
{ const p = hold("TOBB", "r", "sword", cylinder(0.015, 0.3, 24, 60)), rec = T.recipes.find(r => r.id === "sword");
  let worst = 0; for (const f of WRAP) { const ref = rec.reference[f], top = Math.max(...ref); ref.forEach((r, k) => { worst = Math.max(worst, Math.abs(p.shares[f][k] - r / top)); }); }
  check("ratio: each finger's curl is shared over its joints in the measured ratio (break ratioflat)", worst < 0.01, "off by " + worst.toFixed(3) + " at worst"); }

// 5. speed: a prop of 100,000 faces is seated and held in under 2 s (the seat and the closing, from the prop's points and
//    faces; the budget is 1 s on a laptop, and a test machine may be slower)
{ const big = cylinder(0.015, 0.3, 200, 250), body = bodyOf("TOBB"); void body;
  const p = hold("TOBB", "r", "sword", big), s = p.ms / 1000;
  check("speed: a 100,000-face prop is seated and the hand closed on it in under 2 s (break slowgrid)", s < 2 && p.faces >= 100000, s.toFixed(2) + " s for " + p.faces + " faces"); }
check("all: the checks ran in under a minute", (Date.now() - t0) / 1000 < 60, ((Date.now() - t0) / 1000).toFixed(1) + " s");
done();
