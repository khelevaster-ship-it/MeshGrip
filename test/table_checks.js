// Grip table checks (node): every number has a source, no recipe passes a joint's limit, the left hand is the right's
// mirror, and a recipe's bends are what the figure's fingers really take (measured back from the posed joints).
//   node test/table_checks.js
"use strict";
const H = require("../hand_core.js"), P = require("../pose_core.js"), T = require("../grip_table.js"), F = require("./fixtures.js"), { check, done } = require("./check.js");
const rules = require("../skeleton_rules.json"), CP = require("../grips/reference/contactpose.json"), PUB = require("../grips/reference/published.json");
const BREAKS = { nosource: "a recipe without a source is let through", overlimit: "a recipe may pass a joint's limit", nomirror: "the left hand is not mirrored (it bends backwards)" };
module.exports = { BREAKS };
if (require.main !== module) return;

// the table and its sources
check("the grip table has no number without a source", P.tableProblems(T).length === 0, P.tableProblems(T).join("; "));
const bad = JSON.parse(JSON.stringify(T)); bad.recipes.find(r => r.id === "relaxed").source = "";
check("a recipe with its source taken away is refused", P.tableProblems(bad).some(p => /relaxed has no source/.test(p)));
check("the reference data is the measured grasps: 50 groups from 2,258 grasp files; every group a grip uses has 40 or more hands", Object.keys(CP.grasps).length === 50 && CP.files_read === 2258 && T.recipes.every(r => (r.referenceFrom || []).every(k => CP.grasps[k].hands >= 40)));
check("Relaxed is the resting study's numbers (Lee and Jung 2014, arm hanging)", JSON.stringify(T.recipes.find(r => r.id === "relaxed").bend.index) === JSON.stringify(PUB.resting.index.map(Number)) && /Lee/.test(T.sources.lee_jung_2014));
check("each limit is the larger of the clinical range and the measured grasps' 95th percentile", ["index", "middle", "ring", "pinky"].every(f => T.limits[f].every((l, k) => l >= PUB.active_range.fingers[k] && l >= Math.max(...Object.values(CP.grasps).map(g => g[f].p95[k])) - 0.05)));
check("pistol and shield ship ready (stage 7), each with its measured reference, not greyed", ["pistol", "shield"].every(id => { const r = T.recipes.find(x => x.id === id); return r && !r.missing && r.reference && r.referenceFrom && r.seat; }));

// a recipe cannot pass a limit
const wild = JSON.parse(JSON.stringify(T)); wild.recipes.push({ id: "wild", bend: { thumb: [170, 170], index: [170, 170, 170], middle: [170, 170, 170], ring: [170, 170, 170], pinky: [170, 170, 170] }, source: "limits" });
const head = m => [m[12], m[13], m[14]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
for (const [who, file] of [["child", F.BOY], ["man (Tobb)", F.TOBB]]) {
  const body = H.readBody(F.read(file), rules);
  const w = P.poseHand(body, "r", "wild", wild);
  check(who + ": a recipe asking for 170 degrees stops every joint at its limit", Object.entries(w.bends).every(([f, b]) => b.every((x, k) => x <= T.limits[f][k] + 1e-9)));
  // the bends are really taken: measured back from the posed joints (knuckle and middle joint of each finger, the thumb's base joint)
  for (const id of ["relaxed", "fist"]) {
    let worst = 0;
    for (const s of ["r", "l"]) {
      const p = P.poseHand(body, s, id, T), sh = p.shape, W = H.poseWorlds(body.skel, P.turnsArray(body.skel, p.turns)), hand = head(W[body.hands[s].hand]);
      for (const f of ["index", "middle", "ring", "pinky"]) {
        const b = sh.fingers[f].bones.map(j => head(W[j])), ax = sh.fingers[f].axis;
        // the axis turns with the hand, which does not move here; it is fixed in the finger, so it holds for every bone
        worst = Math.max(worst, Math.abs(P.hingeAngle(sub(b[0], hand), sub(b[1], b[0]), ax) - p.bends[f][0]), Math.abs(P.hingeAngle(sub(b[1], b[0]), sub(b[2], b[1]), ax) - p.bends[f][1]));
      }
    }
    check(who + ": " + id + ": the fingers take the bends asked for (both hands, within 0.5 degree)", worst < 0.5, worst.toFixed(3) + " deg");
  }
  // the mirror: the left hand's shape matches the right's, and its fingertips close toward its own palm
  const tipsOf = (s, turns) => { const pts = P.fingerSkin(body, s, turns), tip = new Set(Object.values(body.hands[s].chains).map(c => c[2])); return pts.filter(p => tip.has(p.lead)).map(p => p.at); };
  const palmOf = s => { const sh = P.handShape(body, s), W = body.skel.world, k = head(W[sh.fingers.middle.bones[0]]), h = head(W[sh.hand]); return [(k[0] + h[0]) / 2 + sh.normal[0] * 0.02, (k[1] + h[1]) / 2 + sh.normal[1] * 0.02, (k[2] + h[2]) / 2 + sh.normal[2] * 0.02]; };
  const meanDist = (pts, c) => pts.reduce((a, p) => a + Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]), 0) / pts.length;
  const res = {};
  for (const s of ["r", "l"]) { const p = P.poseHand(body, s, "fist", T); res[s] = { bends: p.bends, closer: meanDist(tipsOf(s, new Map()), palmOf(s)) - meanDist(tipsOf(s, p.turns), palmOf(s)) }; }
  let diff = 0; for (const f in res.r.bends) if (f !== "thumb") res.r.bends[f].forEach((x, k) => { diff = Math.max(diff, Math.abs(x - res.l.bends[f][k])); });
  check(who + ": the left fist's fingers are the right's mirror (bends within 1.5 degrees)", diff < 1.5, diff.toFixed(2) + " deg");
  // the thumb lands by a glancing touch on the fingers, so a hair's difference between the figure's two thumbs (half a
  // degree at rest on the child) moves its joints by several degrees: what must mirror is where its tip ends up, in
  // each hand's own palm frame
  const thumbTip = s => { const p = P.poseHand(body, s, "fist", T), sh = p.shape, W = body.skel.world, h = head(W[sh.hand]), F = sh.fingers;
    const x = (v => { const l = Math.hypot(...v); return v.map(e => e / l); })(head(W[F.index.bones[0]]).map((e, i) => e - h[i])), n = sh.normal;
    let y = [n[1] * x[2] - n[2] * x[1], n[2] * x[0] - n[0] * x[2], n[0] * x[1] - n[1] * x[0]]; const t1 = head(W[F.thumb.bones[0]]); if (y.reduce((a, e, i) => a + e * (t1[i] - h[i]), 0) < 0) y = y.map(e => -e);
    const pts = P.fingerSkin(body, s, p.turns).filter(q => q.lead === F.thumb.bones[2]).map(q => q.at), c = [0, 1, 2].map(i => pts.reduce((a, q) => a + q[i], 0) / pts.length - h[i]);
    const d = (u) => u.reduce((a, e, i) => a + e * c[i], 0); return { at: [d(x), d(y), d(n)], scale: sh.width / 0.08 }; };
  const tr = thumbTip("r"), tl = thumbTip("l"), td = Math.hypot(tr.at[0] - tl.at[0], tr.at[1] - tl.at[1], tr.at[2] - tl.at[2]);
  check(who + ": the left fist's thumb tip ends where the right's does, in its own palm (within 4 mm on a grown hand)", td < 0.004 * tr.scale, (td * 1000).toFixed(1) + " mm");
  check(who + ": in a fist both hands' fingertips come toward their own palm (by 2 cm or more)", res.r.closer > 0.02 && res.l.closer > 0.02, "right " + (res.r.closer * 100).toFixed(1) + " cm, left " + (res.l.closer * 100).toFixed(1) + " cm");
}
done();
