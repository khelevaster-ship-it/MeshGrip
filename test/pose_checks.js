// Hand shape checks (node): Open, Relaxed and Fist on the two test bodies. A finger closes until its skin meets the
// palm, another finger or its own first bone, and never passes through: each pose is replayed in small steps and no
// skin point may cross a face. Nothing passes a joint's limit; it is fast enough. Then the clip in the exported file:
// only main finger bones keyed, rotation only, the rest and bind untouched, and the clip played back gives the same
// skin as the page (eight weights).   node test/pose_checks.js
"use strict";
const G = require("../glb_core.js"), H = require("../hand_core.js"), P = require("../pose_core.js"), T = require("../grip_table.js"), F = require("./fixtures.js"), { check, done } = require("./check.js");
const rules = require("../skeleton_rules.json");
const BREAKS = {
  nopalmstop: "a finger does not stop at the palm", noneighbour: "a finger does not stop at another finger", noselfstop: "a fingertip does not stop at its own finger",
  bigstep: "10-degree steps with no halving (the skin is passed through)", nolimit: "the joints have no limits",
  keytwist: "a twist bone keyed", keyhelper: "a helper bone keyed", keymove: "a translation key", bakepose: "the pose baked into the rest",
  clipframe: "the clip's turns applied in the wrong frame", jsonstale: "grip.json does not match the clip", skin4: "only four weights used for contact",
  nothumbbase: "the fist's thumb base is not folded",
};
module.exports = { BREAKS };
if (require.main !== module) return;

// test recipes beside the table's: a straight finger bent at the knuckle into the palm, the thumb closed onto the
// fingers, everything closed as far as it goes (limits opened wide so only the skin stops them)
const W = JSON.parse(JSON.stringify(T));
const zero = { index: [0, 0, 0], middle: [0, 0, 0], ring: [0, 0, 0], pinky: [0, 0, 0], thumb: [0, 0] };
for (const f in W.limits) W.limits[f] = W.limits[f].map(() => 175);
W.recipes.push({ id: "knuckle", toward: Object.assign({}, zero, { index: [170, 0, 0] }), source: "limits" });
W.recipes.push({ id: "thumbin", toward: Object.assign({}, zero, { thumb: [175, 175] }), source: "limits" });

// the replay: each finger moved from rest to its result in 60 small steps (in the order they close), every skin point of
// its outer bones watched against the rest of the hand (and the fingertip against its own first bone): a point that
// changes side of a face it is within 3 mm of has gone through
function crossings(body, side, res) {
  const skel = body.skel, sh = P.handShape(body, side), ch = body.hands[side].chains, order = ["index", "middle", "ring", "pinky", "thumb"];
  const scale = sh.width / 0.08, band = 0.003 * scale, cell = 0.006 * scale, bends = {}, out = [];
  for (const f of order) bends[f] = sh.fingers[f].rest.slice();
  const mats = () => H.poseWorlds(skel, P.turnsArray(skel, P.turnsFor(skel, sh, bends))).map((w, i) => G.mul(w, skel.ibm[i]));
  for (const f of order) {
    const Fi = sh.fingers[f], moving = Fi.bones.slice(1), all = [].concat(...Object.values(ch)).concat([sh.hand]);
    const fixed = all.filter(j => moving.indexOf(j) < 0 && !(f !== "thumb" && j === Fi.bones[0]));
    const pts = []; for (const m of body.meshes) { const lead = m.lead.lead; for (let v = 0; v < m.n; v++) if (moving.indexOf(lead[v]) >= 0) pts.push({ m, v, lead: lead[v] }); }
    const skinAt = (p, M) => P.skinOne(p, M);
    const M0 = mats(), still = P.obstacle(body, fixed, Fi.bones, M0, cell);
    let prev = null; const from = bends[f].slice(), to = res.bends[f];
    for (let s = 0; s <= 60; s++) {
      bends[f] = from.map((a, k) => a + (to[k] - a) * s / 60);
      const M = mats(), self = f === "thumb" ? null : P.obstacle(body, [Fi.bones[0]], [], M, cell);
      const now = pts.map(p => { const q = skinAt(p, M); return [P.signedDist(q, still), self && p.lead === Fi.bones[2] ? P.signedDist(q, self) : Infinity]; });
      if (prev) now.forEach((d, i) => d.forEach((x, o) => { const y = prev[i][o]; if (isFinite(x) && isFinite(y) && Math.abs(x) < band && Math.abs(y) < band && (x > 0) !== (y > 0)) out.push({ f, o: o ? "own finger" : "hand", step: s }); }));
      prev = now;
    }
    bends[f] = to.slice();
  }
  return out;
}

for (const [who, file] of [["child", F.BOY], ["man (Tobb)", F.TOBB]]) {
  const body = H.readBody(F.read(file), rules);
  // the fist
  const t0 = Date.now(), fist = P.poseHand(body, "r", "fist", T), ms = Date.now() - t0;
  check(who + ": the fist stays inside every joint's limit", Object.entries(fist.bends).every(([f, b]) => b.every((x, k) => x <= T.limits[f][k] + 1e-9)));
  check(who + ": the fist closes every finger at least two-thirds of its range", ["index", "middle", "ring", "pinky"].every(f => fist.bends[f][0] > 50 && fist.bends[f][1] > 55), JSON.stringify(fist.bends).slice(0, 120));
  const xf = crossings(body, "r", fist);
  check(who + ": in the fist no skin passes through the palm, a finger or its own finger (replayed in small steps)", xf.length === 0, xf.length + " crossings " + JSON.stringify(xf.slice(0, 2)));
  // the fist's thumb folds over the fingers (the owner, 4 Dec): its first bone turned across the palm, no further out to the
  // side than measured hands go, and the thumb's tip lies on the middle bones of the index and middle fingers
  { const sh = fist.shape, sk = P.fingerSkin(body, "r", fist.turns), Fi = sh.fingers, at = b => sk.filter(x => x.lead === b).map(x => x.at);
    const mid = at(Fi.index.bones[1]).concat(at(Fi.middle.bones[1])), tip = at(Fi.thumb.bones[2]); let gap = Infinity;
    for (const a of tip) for (const b of mid) gap = Math.min(gap, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]));
    const tb = fist.thumbBase, cp = require("../grips/reference/contactpose.json").thumb_base;
    const fr = T.recipes.find(r => r.id === "fist"), pmax = fr.thumbBaseMax || cp.p95[0];
    check(who + ": the fist's thumb base folds it across the palm, within the measured hands' side angle (" + cp.p95[1] + " degrees) and the thumb base's limit (" + pmax + " out of the palm)", tb && tb.to[1] <= cp.p95[1] + 0.01 && tb.to[0] <= pmax + 0.01, tb ? JSON.stringify(tb.to.map(x => +x.toFixed(1))) : "not folded");
    check(who + ": the fist's thumb tip lies on the index and middle fingers' middle bones (within 6 mm on a grown hand)", gap < 0.006 * sh.width / 0.08, (gap * 1000).toFixed(1) + " mm"); }
  check(who + ": the fist takes under 2 seconds", ms < 2000, ms + " ms");
  // the skin used for contact is skinned with all eight weights: checked against a plain sum written here
  { const M = H.poseWorlds(body.skel, P.turnsArray(body.skel, fist.turns)).map((w, i) => G.mul(w, body.skel.ibm[i])); let worst = 0;
    for (const p of P.fingerSkin(body, "r", fist.turns)) { const m = body.meshes.find(x => x.name === p.mesh), o = [0, 0, 0]; let sw = 0;
      for (let c = 0; c < m.k; c++) { const w = m.W[p.v * m.k + c]; if (!w) continue; const a = M[m.J[p.v * m.k + c]], x = m.P[p.v * 3], y = m.P[p.v * 3 + 1], z = m.P[p.v * 3 + 2]; sw += w;
        o[0] += w * (a[0] * x + a[4] * y + a[8] * z + a[12]); o[1] += w * (a[1] * x + a[5] * y + a[9] * z + a[13]); o[2] += w * (a[2] * x + a[6] * y + a[10] * z + a[14]); }
      worst = Math.max(worst, Math.hypot(o[0] / sw - p.at[0], o[1] / sw - p.at[1], o[2] / sw - p.at[2])); }
    check(who + ": the finger skin the stops measure uses all eight weights (matches a plain eight-weight sum)", worst < 1e-7, (worst * 1000).toFixed(5) + " mm"); }
  // a straight finger bent at the knuckle stops at the palm
  const kn = P.poseHand(body, "r", "knuckle", W);
  check(who + ": a straight index bent at the knuckle stops where it meets the palm (before 160 degrees)", kn.stops.index[0] === "touch" && kn.bends.index[0] < 160, kn.bends.index[0].toFixed(1) + " deg, " + kn.stops.index[0]);
  const xk = crossings(body, "r", kn);
  check(who + ": ...and does not pass into it", xk.length === 0, xk.length + " crossings");
  // the thumb closed onto the fingers stops on them
  const th = P.poseHand(body, "r", "thumbin", W), xt = crossings(body, "r", th);
  check(who + ": the thumb closing onto the fingers stops on their skin, not through it", th.stops.thumb.includes("touch") && xt.length === 0, th.bends.thumb.map(x => x.toFixed(0)).join("/") + ", " + xt.length + " crossings");
  // Open and Relaxed take the table's bends exactly; nothing moves but the 14 finger bones of that hand
  for (const id of ["open", "relaxed"]) { const p = P.poseHand(body, "r", id, T); check(who + ": " + id + " turns only the right hand's 14 finger bones", p.turns.size <= 14 && [...p.turns.keys()].every(j => /^(thumb|index|middle|ring|pinky)_0[123]_r$/.test(body.skel.names[j]))); }

  // the clip in the file
  const relaxedL = P.poseHand(body, "l", "relaxed", T), turns = new Map([...fist.turns, ...relaxedL.turns]);
  const keys = P.clipKeys(body, turns), desc = P.describe(body, { r: fist, l: relaxedL });
  const bytes = G.addClip(body.g, { name: "grip", keys: keys.map(k => ({ node: k.node, rotation: k.rotation })), extras: desc }), g = G.parse(bytes), j = g.json, j0 = body.g.json;
  const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]) , eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  let badAcc = 0; for (let i = 0; i < j0.accessors.length; i++) if (!eq(j0.accessors[i], j.accessors[i]) || !same(body.g.raw(i), g.raw(i))) badAcc++;
  check(who + ": the clip adds to the file; every accessor already there is unchanged", badAcc === 0, badAcc + " changed");
  // a keyed bone is written as translation, rotation and scale (glTF animates only those): the same place, to a millionth
  let moved = 0, other = 0; const keyedNodes = new Set(keys.map(k => k.node));
  j0.nodes.forEach((n, i) => { const a = G.nodeLocal(n), b = G.nodeLocal(j.nodes[i]); if (a.some((x, k) => Math.abs(x - b[k]) > 1e-6)) moved++; if (!keyedNodes.has(i) && !eq(n, j.nodes[i])) other++; });
  check(who + ": every node keeps its rest place (the pose is only in the clip); only the keyed bones are spelled as TRS", j0.nodes.length === j.nodes.length && moved === 0 && other === 0 && [...keyedNodes].every(i => !j.nodes[i].matrix && j.nodes[i].rotation), moved + " moved, " + other + " other nodes changed");
  const anim = (j.animations || []).find(a => a.name === "grip"), kind = new Map(rules.bones.map(b => [b.name, b.kind]));
  const keyed = anim ? anim.channels.map(c => j.nodes[c.target.node].name) : [];
  check(who + ": one clip, grip, keying " + keys.length + " bones, every one a main finger bone", anim && keyed.length === keys.length && keyed.every(n => kind.get(n) === "main" && /^(thumb|index|middle|ring|pinky)_0/.test(n)), keyed.filter(n => kind.get(n) !== "main").join(","));
  check(who + ": rotation keys only, two of them, at 0 and 1/30 s", anim && anim.channels.every(c => c.target.path === "rotation") && anim.samplers.every(s => eq(Array.from(g.accessor(s.input)).map(x => +x.toFixed(6)), [0, +(1 / 30).toFixed(6)])));
  // play the clip: its rotations put on the nodes, the joints' worlds from those, the skin with all eight weights
  const jp = JSON.parse(JSON.stringify(j));
  if (anim) for (const c of anim.channels) { const q = g.accessor(anim.samplers[c.sampler].output); const n = jp.nodes[c.target.node]; if (c.target.path === "rotation") { n.rotation = [q[0], q[1], q[2], q[3]]; } }
  const wp = G.nodeWorlds(jp).world, played = body.skel.nodes.map(n => wp[n]);
  let worst = 0;
  for (const s of ["r", "l"]) {
    const want = P.fingerSkin(body, s, turns), ch = body.hands[s].chains, joints = new Set([].concat(...Object.values(ch)));
    for (const m of body.meshes) {
      const P2 = H.skinPoints(m, body.skel, played), lead = m.lead.lead;
      for (const w of want.filter(x => x.mesh === m.name)) worst = Math.max(worst, Math.hypot(P2[w.v * 3] - w.at[0], P2[w.v * 3 + 1] - w.at[1], P2[w.v * 3 + 2] - w.at[2]));
      void lead; void joints;
    }
  }
  check(who + ": the clip played back puts the finger skin where the page shows it (within 0.1 mm)", worst < 1e-4, (worst * 1000).toFixed(4) + " mm");
  const ex = j.extras && j.extras.meshgrip, dr = ex && ex.hands.r;
  check(who + ": grip.json in the file says Fist on the right, Relaxed on the left, and matches the clip", ex && dr.grip === "fist" && ex.hands.l.grip === "relaxed" && dr.turns.length + ex.hands.l.turns.length === keys.length && dr.turns.every(t => { const k = keys.find(x => x.bone === t.bone); return k && k.rotation.every((v, i) => Math.abs(v - t.rotation[i]) < 1e-6); }));
}
done();
