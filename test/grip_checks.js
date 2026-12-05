// Holding checks for stage 7 (node): the automatic repairs, the pistol and the shield, the thick-handle thumb, and the
// plain message for each miss. Seat, close, repair and judge together (grip_core.js), on the test props made by
// tools/make_test_prop.js (measuring shapes at real sizes) and on round handles made here.   node test/grip_checks.js
"use strict";
const G = require("../glb_core.js"), H = require("../hand_core.js"), P = require("../pose_core.js"), C = require("../prop_core.js"), GC = require("../grip_core.js"), T = require("../grip_table.js"), F = require("./fixtures.js"), { check, done } = require("./check.js");
const rules = require("../skeleton_rules.json"), path = require("path");
const BREAKS = {
  indexwraps: "the pistol's index finger wraps the grip instead of lying straight along the frame", pistolroll: "the pistol's frame is not turned to point where the index finger points",
  shieldcurl: "the shield is not turned onto the forearm (its back stands across the arm)", norepair: "no automatic repair is tried (a guard keeps the index finger straight)",
  thumbinside: "a thick handle's thumb starts inside the handle and stays there", missquiet: "a finger that missed is not named", facefill: "a low-poly handle's long faces are not filled in (it never meets the palm)",
  bigfaces: "a face far bigger than the grid's cells is kept whole (the grid cannot hold a shield's flat back)",
  loosefist: "a handle is seated at the median slant with a pommel or guard holding it out of the palm (it rests on the fingertips)",
  thumbblocked: "the thumb is stopped by the handle on its way across and lies along it, not over the fingers",
  edgeroll: "a blade is not turned about its handle: its edges do not run along the forearm",
  jointline: "a fist's handle stays square to the middle finger, not along the line of the closed fingers' middle joints",
  thumbpast: "the fist's thumb may reach past the index finger toward the guard (round the handle on the wrong side)",
  thumbroll: "the thumb's first bone is not turned on its own length (it cannot curl over the index finger on the man)",
};
module.exports = { BREAKS };
if (require.main !== module) return;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.sqrt(dot(a, a)), nz = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// a prop file's points, faces and Handle piece, in its own frame
function readProp(file) {
  const g = G.parse(F.read(file)), W = G.nodeWorlds(g.json).world, pts = [], tri = [], handle = [];
  g.json.nodes.forEach((n, ni) => { if (n.mesh === undefined) return; const isH = /handle/i.test(n.name || "");
    for (const p of g.json.meshes[n.mesh].primitives) { const A = g.accessor(p.attributes.POSITION), base = pts.length, M = W[ni];
      for (let i = 0; i < A.length; i += 3) { const x = A[i], y = A[i + 1], z = A[i + 2]; if (isH) handle.push(pts.length); pts.push([M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]]); }
      for (const i of g.raw(p.indices)) tri.push(base + i); } });
  return { pts, tri, handle };
}
// a round handle along x (a Handle piece, rings every 5 mm), and optionally a cross at its top and a blade
function bar(d, L, guard) { const pts = [], tri = [], handle = [];
  const nA = 20, nL = Math.ceil(L / 0.005); for (let i = 0; i <= nL; i++) for (let k = 0; k < nA; k++) { const a = k / nA * 2 * Math.PI; handle.push(pts.length); pts.push([i / nL * L, d / 2 * Math.cos(a), d / 2 * Math.sin(a)]); }
  for (let i = 0; i < nL; i++) for (let k = 0; k < nA; k++) { const a = i * nA + k, c = i * nA + (k + 1) % nA; tri.push(a, c, a + nA, c, c + nA, a + nA); }
  const box = (x0, x1, y0, y1, z0, z1) => { const b = pts.length; for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) pts.push([x, y, z]); const q = (a, c, e, f) => tri.push(b + a, b + c, b + e, b + a, b + e, b + f); q(0, 1, 3, 2); q(4, 6, 7, 5); q(0, 4, 5, 1); q(2, 3, 7, 6); q(0, 2, 6, 4); q(1, 5, 7, 3); };
  if (guard) { box(L, L + 0.015, -0.04, 0.04, -0.008, 0.008); box(L + 0.015, L + 0.2, -0.015, 0.015, -0.002, 0.002); }
  return { pts, tri, handle };
}
const bodies = {}, bodyOf = f => bodies[f] || (bodies[f] = H.readBody(F.read(F[f]), rules));
function handOf(body, side) {
  const rep = body.hands[side], W = body.skel.world, at = j => [W[j][12], W[j][13], W[j][14]], sh = P.handShape(body, side), el = body.skel.names.indexOf(side === "r" ? "lowerarm_r" : "lowerarm_l");
  const skin = C.palmSkinOf(body.meshes, rep.hand, m => (m.lead || (m.lead = H.leadBones(m))).lead);
  return { wrist: at(rep.hand), elbow: el >= 0 ? at(el) : null, indexTip: rep.tips.index ? rep.tips.index.at : null, middleTip: rep.tips.middle ? rep.tips.middle.at : null, index: at(rep.chains.index[0]), middle: at(rep.chains.middle[0]), pinky: at(rep.chains.pinky[0]), normal: sh.normal, palmSkin: skin, side };
}
// (a hold asked for again, the same figure, hand, recipe and prop, is the one already made: checks 1, 7, 8, 9 and 10 all
// look at the test sword's hold)
const held = new WeakMap(); let sword = null; const SWORD = () => sword || (sword = readProp(path.join(DATA, "test_sword.glb")));
function hold(who, side, recipeId, m) {
  const k = who + side + recipeId, mine = held.get(m) || (held.set(m, {}), held.get(m)); if (mine[k]) return mine[k];
  return (mine[k] = holdNew(who, side, recipeId, m));
}
function holdNew(who, side, recipeId, m) {
  const body = bodyOf(who), hand = handOf(body, side), rec = T.recipes.find(r => r.id === recipeId), t0 = Date.now();
  const h = GC.hold(body, side, hand, { P: new Float32Array(m.pts.flat()), tris: m.tri.flatMap(i => m.pts[i]), handle: m.handle, faces: m.tri }, rec, T, {});
  const M = h.seat.M, ap = p => [M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12], M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13], M[2] * p[0] + M[6] * p[1] + M[10] * p[2] + M[14]];
  return Object.assign(h, { body, hand, rec, Q: m.pts.map(ap), m, ms: Date.now() - t0 });
}
const gain = (p, f, k) => p.bends[f][k] - p.rest[f][k], DATA = path.join(__dirname, "data"), t0 = Date.now();

// 1. the short sword grip (docs/findings.md 15): the test sword's cross is in the index finger's way; the repair turns the
//    sword about its round grip, and the index finger then bends round it. Both bodies
{ const sw = SWORD(), out = [];
  for (const [who, side] of [["TOBB", "r"], ["BOY", "l"]]) { const h = hold(who, side, "sword", sw); out.push({ who, ok: gain(h.pose, "index", 0) >= 5 && gain(h.pose, "index", 1) >= 10 && !h.judge.blocked.length && h.judge.deep <= 0.0005, text: who + side + " index knuckle +" + gain(h.pose, "index", 0).toFixed(0) + ", middle joint +" + gain(h.pose, "index", 1).toFixed(0) + ", deepest " + (h.judge.deep * 1000).toFixed(1) + " mm (" + (h.repairs.join("; ") || "no repair") + ")" }); }
  check("short grip: on the test sword the index finger bends round the grip below the cross, no skin inside the prop, on both bodies (break norepair)", out.every(o => o.ok), out.map(o => o.text).join("; ")); }

// 2. the thick handle (docs/findings.md 15): on the owner's mallet (58 mm) the resting thumb's tip was 3.5 mm inside the
//    handle when the handle met the palm. Made here the same way: a 58 mm handle seated, then moved across its line until
//    the resting thumb's tip is 3.5 mm inside it. The thumb stands out of the way first and ends on the handle, or on the
//    fingers round it (a fist's thumb is placed over them, stage 7), not in it
{ const body = bodyOf("TOBB"), hand = handOf(body, "r"), rec = T.recipes.find(r => r.id === "sword"), m = bar(0.058, 0.3);
  const s = C.seat(hand, new Float32Array(m.pts.flat()), m.handle, rec, { faces: m.tri }), r = s.report, D = r.target, c = r.handleCentre;
  const tip = P.tipAt(body, "r", "thumb", new Map()), rel = sub(tip, c), across = sub(rel, D.map(x => x * dot(rel, D))), dist = len(across), move = dist - (0.029 - 0.0035), u = nz(across);
  const M = s.M.slice(); for (let k = 0; k < 3; k++) M[12 + k] += u[k] * move;
  const tris = []; for (const i of m.tri) { const p = m.pts[i]; tris.push(M[0] * p[0] + M[4] * p[1] + M[8] * p[2] + M[12], M[1] * p[0] + M[5] * p[1] + M[9] * p[2] + M[13], M[2] * p[0] + M[6] * p[1] + M[10] * p[2] + M[14]); }
  const p = P.poseHand(body, "r", "sword", T, null, { prop: { tris } }), ob = P.propObstacle(tris, hand.wrist, 0.3, 0.002), th = new Set(body.hands.r.chains.thumb);
  let worst = 0; for (const q of P.fingerSkin(body, "r", p.turns)) if (th.has(q.lead)) { const d = P.signedDist(q.at, ob) * (ob.outward || 1); if (isFinite(d) && -d > worst) worst = -d; }
  const st = p.thumbBase && p.thumbBase.stoodOut;
  check("thick handle: a 58 mm handle with the resting thumb's tip " + (st && isFinite(st.inside) ? (st.inside * 1000).toFixed(1) : "3.5") + " mm inside it: the thumb stands out of the way and ends on it or on the fingers round it, not in it (break thumbinside)", !!st && worst <= 0.0005 && (p.fit.touch.thumb || p.stops.thumb.every(x => x === "touch")),
    "thumb skin at most " + (worst * 1000).toFixed(2) + " mm inside; thumb gap " + (p.fit.gap.thumb * 1000).toFixed(1) + " mm; stops " + p.stops.thumb.join("/") + "; bends " + p.bends.thumb.map(x => x.toFixed(0)).join("/")); }

// 3. the pistol: the grip in the palm, the middle, ring and little fingers round it, the index finger straight along the
//    frame (its outer joints at 0) and on it, the frame pointing where the index finger points
{ const pi = readProp(path.join(DATA, "test_pistol.glb")), res = [];
  for (const [who, side] of [["TOBB", "r"], ["BOY", "l"]]) { const h = hold(who, side, "pistol", pi), p = h.pose;
    const straight = Math.abs(p.bends.index[1]) < 1 && Math.abs(p.bends.index[2]) < 1, wrap = ["middle", "ring", "pinky"].every(f => p.fit.touch[f]);
    // the frame's line (the slide: the points beyond the grip's top) against the index finger's line (knuckle to tip)
    const ch = h.body.hands[side].chains, W = h.body.skel.world, idxTip = P.tipAt(h.body, side, "index", p.turns), kn = [W[ch.index[0]][12], W[ch.index[0]][13], W[ch.index[0]][14]];
    const front = nz(sub(h.Q[1], h.Q[0])); // (the slide's first edge, along its length)
    const ang = Math.acos(Math.min(1, Math.abs(dot(front, nz(sub(idxTip, kn)))))) * 180 / Math.PI;
    res.push({ ok: straight && wrap && p.fit.touch.index && ang < 35, text: who + side + ": index " + p.bends.index.map(x => x.toFixed(0)).join("/") + (p.fit.touch.index ? " on the frame" : " off it") + ", frame " + ang.toFixed(0) + " degrees off the index finger's line, " + ["middle", "ring", "pinky"].filter(f => p.fit.touch[f]).length + " of 3 round the grip" }); }
  check("pistol: the index finger lies straight along the frame and touches it, the other three fingers round the grip, the frame within 35 degrees of the index finger's line, on both bodies (breaks indexwraps, pistolroll)", res.every(r => r.ok), res.map(r => r.text).join("; ")); }

// 4. the shield: the handle in the fist (all four fingers on it), the shield's back along the forearm (the forearm within
//    15 degrees of its plane) with a gap of under 6 cm, the forearm on its back, not through it
{ const sh = readProp(path.join(DATA, "test_shield.glb")), h = hold("TOBB", "r", "shield", sh), body = h.body, sk = body.skel;
  const at = n => { const j = sk.names.indexOf(n), W = sk.world[j]; return [W[12], W[13], W[14]]; }, wrist = at("hand_r"), elbow = at("lowerarm_r"), arm = nz(sub(elbow, wrist));
  const plate = h.Q.filter((_, i) => !sh.handle.includes(i)).slice(0, 8), n0 = nz(cross(sub(plate[4], plate[0]), sub(plate[2], plate[0])));
  const hc = h.seat.report.handleCentre, side = dot(sub(hc, plate[0]), n0) >= 0 ? 1 : -1, back = plate.filter(q => dot(sub(q, plate[0]), n0) * side >= -1e-6)[0] || plate[0];
  const gaps = [0, 0.25, 0.5].map(t => side * dot(sub(wrist.map((x, i) => x + (elbow[i] - x) * t), back), n0)), off = Math.asin(Math.min(1, Math.abs(dot(arm, n0)))) * 180 / Math.PI;
  const fingers = ["index", "middle", "ring", "pinky"].filter(f => h.pose.fit.touch[f]).length;
  check("shield: the handle in the fist (4 fingers on it), the shield's back along the forearm (within 15 degrees), the forearm on its back side within 6 cm (break shieldcurl)", fingers === 4 && off < 15 && gaps.every(g => g > 0 && g < 0.06),
    fingers + " fingers; forearm " + off.toFixed(1) + " degrees off the plate; wrist to mid-forearm " + gaps.map(g => (g * 100).toFixed(1)).join(", ") + " cm from its back");
  { const s0 = C.seat(h.hand, new Float32Array(sh.pts.flat()), sh.handle, h.rec, { faces: sh.tri }), g = s0.report.gap;
    check("low-poly handle: the shield's handle (points only at its two ends, 17 cm apart) still comes to rest on the palm's skin, before any repair (break facefill)", g <= 0.0015, "gap " + (isFinite(g) ? (g * 1000).toFixed(2) + " mm" : "never met")); }
  check("big faces: a shield's flat back (two triangles 60 cm long) is closed on in under 10 s (break bigfaces)", h.ms < 10000, (h.ms / 1000).toFixed(1) + " s"); }

// 5. a miss, named plainly: a dagger whose handle (6 cm) is shorter than the hand, held in a tight fist (the handle square
//    across the palm, about three fingers wide): the fingers past its end miss, the little finger among them, each with
//    the same plain message, and nothing else is named; a good grip names none
{ const h = hold("TOBB", "r", "dagger", bar(0.022, 0.06, true)), m = h.misses;
  check("miss: on a 6 cm dagger handle only the fingers past its end miss (the little finger among them), each with \"The handle is shorter than the hand. The ... closed beside it.\" (break missquiet)",
    m.length >= 1 && m.length <= 2 && m.some(x => x.finger === "pinky") && m.every(x => x.kind === "short" && x.text === "The handle is shorter than the hand. The " + ({ pinky: "little finger", ring: "ring finger" })[x.finger] + " closed beside it."), JSON.stringify(m.map(x => x.text)));
  const g = hold("TOBB", "r", "sword", bar(0.03, 0.3)); check("held: a plain 30 mm handle has no miss and no note", !g.misses.length && !g.notes.length, JSON.stringify(g.misses.concat(g.notes).map(x => x.text))); }
// 6. the thin and thick handles say so
{ const thin = hold("TOBB", "r", "sword", bar(0.01, 0.3)), thick = hold("TOBB", "r", "wrap", bar(0.11, 0.2));
  check("thin and thick: a 10 mm handle and a 110 mm one each get their one plain note", thin.notes.some(n => n.kind === "thin") && thick.notes.some(n => n.kind === "thick"), JSON.stringify(thin.notes.concat(thick.notes).map(n => n.text))); }
// 7. a tight fist (the owner's review of stage 7, with photos: a handle is held with all four fingers stacked round it, deep
//    in the palm, the thumb over the fingers): on the test sword (Tobb) each finger's middle joint bends at least half as
//    far as measured hands holding a handle bend it; on a plain 32 mm handle the thumb lifts over the handle and its tip
//    ends within half the hand's length (its own figure's) of the closed index finger's middle bone, on both bodies
//    (half, not a third, since the thumb is kept on the outside of the index finger, check 10).
//    (On the test sword the man's thumb does not yet get over the index finger beside the cross: docs/findings.md 20.)
{ const h = hold("TOBB", "r", "sword", SWORD()), p = h.pose, ref = h.rec.reference;
  const low = ["index", "middle", "ring", "pinky"].filter(f => gain(p, f, 1) < 0.5 * ref[f][1]), th = [];
  for (const [who, side] of [["TOBB", "r"], ["BOY", "l"]]) { const g = hold(who, side, "sword", bar(0.032, 0.3)), tb = g.pose.thumbBase || {}, L = g.seat.report.frame.L;
    th.push({ ok: tb.over && tb.stop === "placed" && tb.dist < L / 2, text: who + side + " thumb tip " + (isFinite(tb.dist) ? (tb.dist * 1000).toFixed(0) + " mm" : "not placed") + " from the index finger (allowed " + (L / 2 * 1000).toFixed(0) + ")" }); }
  check("tight fist: on the test sword all four fingers close round the handle (each middle joint at least half the measured bend), and on a plain handle the thumb comes over to the index finger (breaks loosefist, thumbblocked, thumbroll)",
    !low.length && th.every(t => t.ok), "middle joints " + ["index", "middle", "ring", "pinky"].map(f => f + " " + gain(p, f, 1).toFixed(0) + "/" + ref[f][1]).join(", ") + "; " + th.map(t => t.text).join("; ")); }
// 8. a blade's edges along the forearm (the owner's review of stage 7, with a drawing): the test sword's cross and blade are
//    wide one way across the handle (along x in its own frame); held, that way lies along the forearm (within 20 degrees,
//    seen down the handle), on both bodies
{ const sw = SWORD(), out = [];
  for (const [who, side] of [["TOBB", "r"], ["BOY", "l"]]) { const h = hold(who, side, "sword", sw), M = h.seat.M, D = h.seat.report.target;
    const flatD = v => nz(sub(v, D.map(x => x * dot(v, D)))), wide = flatD([M[0], M[1], M[2]]), arm = flatD(sub(h.hand.elbow, h.hand.wrist));
    const deg = Math.acos(Math.min(1, Math.abs(dot(wide, arm)))) * 180 / Math.PI; out.push({ ok: deg <= 20, text: who + side + " " + deg.toFixed(0) + " degrees" }); }
  check("edges along the arm: the test sword's edges run along the forearm, within 20 degrees, on both bodies (break edgeroll)", out.every(o => o.ok), out.map(o => o.text).join("; ")); }
// 9. the grip along the fingers' middle joints (the owner's pins on sword try 2: the handle lies parallel to the line
//    joining the little finger's and the index finger's middle joints, the fingers closed tight on it): on the test
//    sword, within 10 degrees, on both bodies
{ const sw = SWORD(), out = [];
  for (const [who, side] of [["TOBB", "r"], ["BOY", "l"]]) { const h = hold(who, side, "sword", sw), W = H.poseWorlds(h.body.skel, P.turnsArray(h.body.skel, h.pose.turns)), ch = h.body.hands[side].chains;
    const at = j => [W[j][12], W[j][13], W[j][14]], l = nz(sub(at(ch.pinky[1]), at(ch.index[1]))), D = nz(h.seat.report.axis), deg = Math.acos(Math.min(1, Math.abs(dot(l, D)))) * 180 / Math.PI;
    out.push({ ok: deg <= 10 && !h.judge.blocked.length && h.judge.deep <= 0.0005, text: who + side + " " + deg.toFixed(0) + " degrees" + (h.repairs.length ? " (" + h.repairs.join("; ") + ")" : "") }); }
  check("joint line: on the test sword the grip lies along the line of the closed fingers' middle joints, index to little finger, within 10 degrees, on both bodies (break jointline)", out.every(o => o.ok), out.map(o => o.text).join("; ")); }
// 10. the thumb on the right side (the owner's pin on sword try 3: the thumb went round the handle between the index
//     finger and the cross): on the test sword the thumb's tip is not more than 6 mm past the index finger's middle
//     bone toward the cross, along the handle, on both bodies
{ const sw = SWORD(), out = [];
  for (const [who, side] of [["TOBB", "r"], ["BOY", "l"]]) { const h = hold(who, side, "sword", sw), ch = h.body.hands[side].chains, D = nz(h.seat.report.axis), sc = h.pose.shape.width / 0.08;
    const tip = P.tipAt(h.body, side, "thumb", h.pose.turns), W = H.poseWorlds(h.body.skel, P.turnsArray(h.body.skel, h.pose.turns)), at = j => [W[j][12], W[j][13], W[j][14]];
    const mid = at(ch.index[1]).map((x, i) => (x + at(ch.index[2])[i]) / 2), sgn = Math.sign(dot(sub(at(ch.index[0]), at(ch.pinky[0])), D)) || 1, past = dot(sub(tip, mid), D) * sgn;
    out.push({ ok: past <= 0.006 * sc, text: who + side + " " + (past * 1000).toFixed(0) + " mm" }); }
  check("thumb side: on the test sword the thumb's tip lies over the index finger, not past it toward the cross (within 6 mm along the handle), on both bodies (break thumbpast)", out.every(o => o.ok), out.map(o => o.text).join("; ")); }
check("all: the checks ran in under a minute and a half", (Date.now() - t0) / 1000 < 90, ((Date.now() - t0) / 1000).toFixed(1) + " s");
done();
