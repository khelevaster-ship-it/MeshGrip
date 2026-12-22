// Shields on the new hands (node; fist_core.js, opts.shield): the strap shield's handle in the fist with its flat back
// along the forearm, behind the back of the hand, its long part back toward the elbow; the buckler, held by the bar at
// its middle, square to the forearm in front of the fist, the knuckles in the hollow of its boss.
//   node test/shield_checks.js
"use strict";
const path = require("path"), G = require("../glb_core.js"), H = require("../hand_core.js"), FC = require("../fist_core.js"), HF = require("../hand_frames.js"), P0 = require("../pose_core.js"), F = require("./fixtures.js"), { check, done } = require("./check.js");
const BREAKS = { shieldacross: "the plate stands across the arm", shieldtilt: "the plate is not turned to clear the fist and forearm", shieldends: "the shield's long part runs out past the fingers", bosssolid: "the hollow under an open boss counts as solid", nothumbfit: "the thumb is not laid over the fingers", thumbindex: "the thumb aims at the index finger, not the middle finger's middle bone" };
module.exports = { BREAKS };
if (require.main !== module) return;
const rules = require("../skeleton_rules.json"), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], mm = x => (x * 1000).toFixed(1);
function read(name) {
  const g = G.parse(F.read(path.join(F.DATA, name))), W = G.nodeWorlds(g.json).world, P = [], tri = [], handle = [];
  g.json.nodes.forEach((n, ni) => { if (n.mesh === undefined) return; for (const p of g.json.meshes[n.mesh].primitives) { const A = g.accessor(p.attributes.POSITION), b = P.length, m = W[ni]; for (let i = 0; i < A.length; i += 3) { if (/handle/i.test(n.name || "")) handle.push(P.length); P.push([0, 1, 2].map(r => m[r] * A[i] + m[4 + r] * A[i + 1] + m[8 + r] * A[i + 2] + m[12 + r])); } for (const i of g.raw(p.indices)) tri.push(b + i); } });
  return { P, handle, tris: tri.flatMap(i => P[i]) };
}
const turn = (M, v) => [0, 1, 2].map(r => M[r] * v[0] + M[4 + r] * v[1] + M[8 + r] * v[2]), body = n => H.readBody(F.read(path.join(F.DATA, n)), rules), who = { man: body("tobb_palm.glb"), boy: body("boy_palm.glb") }, props = { shield: read("test_shield.glb"), buckler: read("test_buckler.glb") };
for (const [name, side] of [["man", "l"], ["man", "r"], ["boy", "l"]]) for (const kind of ["shield", "buckler"]) {
  const h = FC.hold(who[name], side, props[kind], { shield: true }), m = FC.measure(who[name], side, h.turns, h.tris, true), tag = "the " + name + "'s " + (side === "r" ? "right" : "left") + " hand, " + kind + ": ", k = h.seat.handLength / 0.0904;
  const n = turn(h.M, h.shield.n), arm = h.seat.forearm, off = Math.asin(Math.min(1, Math.abs(dot(n, arm)))) * 180 / Math.PI;
  // (each finger's two outer bones; its first bone too on a man's hand: a boy's first bones are too short for a 3 cm handle)
  const g = ["index", "middle", "ring", "pinky"].map(f => Math.max(...(h.gaps[f] || [1]).slice(name === "boy" ? 1 : 0)));
  check(tag + "the four fingers lie on the handle (within 2.5 mm)", Math.max(...g) <= 0.0025, g.map(mm).join(" / ") + " mm");
  check(tag + "no skin deeper than 2.5 mm in it, none stretched past 3 times (break bosssolid)", m.deepest <= 0.0025 && m.stretch < 3 && m.turned <= 8, mm(m.deepest) + " mm, " + m.stretch.toFixed(2) + ", " + m.turned + " turned");
  if (name === "man" && kind === "shield") {
    const b = who[name], W = b.skel.world, Wp = H.poseWorlds(b.skel, P0.turnsArray(b.skel, h.turns)), ch = b.hands[side].chains, j = ch.thumb[2], St = G.mul(Wp[j], G.invert(W[j])), T = HF.handFrames(b, side).fingers.thumb.tip, tip = turn(St, T).map((x, i) => x + St[12 + i]), far = f => Math.hypot(...[0, 1, 2].map(i => (Wp[ch[f][1]][12 + i] + Wp[ch[f][2]][12 + i]) / 2 - tip[i]));
    check(tag + "the thumb's tip rests over the middle finger's middle bone, nearer it than the index finger's (break thumbindex)", far("middle") < far("index") && far("middle") < 0.03, "middle " + mm(far("middle")) + " mm, index " + mm(far("index")) + " mm");
  }
  if (name === "man") check(tag + "the thumb folds over the fingers, its end within 12 mm of its place (break nothumbfit)", h.thumbOff !== null && h.thumbOff < 0.012 * k, h.thumbOff === null ? "none" : mm(h.thumbOff) + " mm");
  if (kind === "shield") {
    check(tag + "read as a strap shield; its flat back along the forearm (within 20 degrees), behind the back of the hand (break shieldacross)", !h.shield.centred && off < 20 && dot(n, h.seat.palm) < -0.8, off.toFixed(0) + " degrees off the forearm");
    check(tag + "the fist and the forearm stay on its back's side (2 mm at most past it; break shieldtilt)", h.shield.past !== undefined && h.shield.past <= 0.002, h.shield.past === undefined ? "not turned" : mm(h.shield.past) + " mm");
    check(tag + "its long part runs back along the arm (break shieldends)", dot(turn(h.M, h.shield.long), arm) < -0.7, dot(turn(h.M, h.shield.long), arm).toFixed(2));
  } else check(tag + "read as held by its middle; its face square to the forearm, ahead of the fist (within 25 degrees; break shieldacross)", h.shield.centred && dot(n, arm) > Math.cos(25 * Math.PI / 180), (Math.acos(Math.min(1, dot(n, arm))) * 180 / Math.PI).toFixed(0) + " degrees");
}
done();
