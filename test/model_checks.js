// Hand model checks (node), stage 2 of the hands plan: the controls give angles inside the measured limits, the joints
// move together as measured, and the same controls always give the same angles.   node test/model_checks.js
"use strict";
const M = require("../hand_model.js"), { check, done } = require("./check.js");
const BREAKS = { noroll: "the thumb's base never turns on its own length", nodrag: "the ring finger's neighbours do not follow it", nodipshare: "the tip joint bends as far as the middle joint", notaper: "a fist's fingers spread as far as straight ones" };
module.exports = { BREAKS };
if (require.main !== module) return;
const L = M.LIMITS, F4 = ["index", "middle", "ring", "pinky"];
// a seeded random stream (mulberry32): the same 10,000 hands every run
let seed = 20261216; const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const randomControls = () => { const c = { thumb: { bend: rnd(), out: rnd(), across: rnd(), wide: rnd() }, cup: rnd() }; for (const f of F4) c[f] = { curl: rnd(), spread: rnd() * 2 - 1 }; return c; };
// 1. 10,000 random hands: every joint inside its limits, spread inside its taper, no joint bent backward past its limit
let bad = 0, worst = "";
for (let i = 0; i < 10000; i++) { const a = M.anglesFor(randomControls()), T = a.thumb, t = L.thumb;
  const inT = T[0] >= t.baseFlex[0] && T[0] <= t.baseFlex[1] && T[1] >= t.baseOut[0] && T[1] <= t.baseOut[1] && T[2] >= t.knuckle[0] && T[2] <= t.knuckle[1] && T[3] >= t.end[0] && T[3] <= t.end[1] && T[4] >= t.roll[0] && T[4] <= t.roll[1];
  let inF = true; for (const f of F4) { const [m, p, d, s] = a[f]; inF = inF && m >= L.finger.mcp[0] && m <= L.finger.mcp[1] && p >= L.finger.pip[0] && p <= L.finger.pip[1] && d >= L.finger.dip[0] && d <= L.finger.dip[1] && Math.abs(s) <= L.finger.spread + 1e-9; }
  if (!inT || !inF) { bad++; worst = JSON.stringify(a); } }
check("10,000 random hands stay inside every limit", bad === 0, bad ? bad + " outside, e.g. " + worst : "");
// 2. the tip joint follows the middle joint at its finger's measured share
const half = M.anglesFor({ index: { curl: 0.5 }, middle: { curl: 0.5 }, ring: { curl: 0.5 }, pinky: { curl: 0.5 } });
for (const f of F4) check(f + "'s tip joint bends its share of the middle joint", Math.abs(half[f][2] / half[f][1] - M.DIP_SHARE[f]) < 1e-9, (half[f][2] / half[f][1]).toFixed(2) + " of it");
// 3. spread narrows as the fingers close: full when straight, a few degrees in a fist
const open = M.anglesFor({ index: { spread: 1 } }), fist = M.anglesFor({ index: { curl: 1, spread: 1 }, middle: { curl: 1 }, ring: { curl: 1 }, pinky: { curl: 1 } });
check("a straight finger spreads its full 15 degrees", Math.abs(open.index[3] - L.finger.spread) < 1e-9, open.index[3].toFixed(1));
check("a closed finger spreads only a few degrees", fist.index[3] <= L.finger.spreadFist + 0.5, fist.index[3].toFixed(1) + " degrees");
check("the middle finger never spreads (the line the others spread from)", M.anglesFor({ middle: { spread: 1 } }).middle[3] === 0);
// 4. the ring finger drags its neighbours, and is held back by them
const ring = M.anglesFor({ ring: { curl: 1 } });
check("a ring finger closed alone pulls the little finger with it", ring.pinky[0] > 15, "little finger's knuckle " + ring.pinky[0].toFixed(0) + " degrees");
check("a ring finger closed alone does not close all the way", ring.ring[0] < 0.9 * M.CURL.mcp, "ring knuckle " + ring.ring[0].toFixed(0) + " degrees");
// 5. the thumb reaching across bends its base, knuckle and end joint together, about 51 : 42 : 44 (Li & Tang 2007)
const opp = M.anglesFor({ thumb: { across: 1 } }).thumb;
check("reaching across bends the knuckle and end joint as measured", Math.abs(opp[2] - 42) < 1 && Math.abs(opp[3] - 44) < 1, opp.map(x => x.toFixed(0)).join(" / "));
check("reaching across turns the base on its own length, about 20 degrees, never on its own", Math.abs(opp[4] - M.PRON) < 1e-9 && M.anglesFor({ thumb: { bend: 1 } }).thumb[4] === 0, opp[4].toFixed(0) + " degrees");
check("reaching across also opens the base out of the palm", opp[1] >= 40, opp[1].toFixed(0) + " degrees");
// 6. the thumb's curl: the end joint about 7/5 of the knuckle until its limit
const tb = M.anglesFor({ thumb: { bend: 0.5 } }).thumb;
check("the thumb's end joint bends about 7/5 of its knuckle", Math.abs(tb[3] / tb[2] - 1.4) < 1e-9, (tb[3] / tb[2]).toFixed(2));
// 7. nothing asked, nothing bent; the same controls always give the same angles
check("spreading the thumb wide runs its base back to its limit, with no turn on its length", M.anglesFor({ thumb: { wide: M.WIDE_MAX } }).thumb[0] === M.LIMITS.thumb.baseFlex[0] && M.anglesFor({ thumb: { wide: 1 } }).thumb[0] === -25 && M.anglesFor({ thumb: { wide: M.WIDE_MAX } }).thumb[4] === 0);
const zero = M.anglesFor({}); check("no controls, a flat hand", [].concat(zero.thumb, ...F4.map(f => zero[f])).every(x => x === 0));
seed = 7; const c1 = randomControls(); check("the same controls give the same angles, to the last digit", JSON.stringify(M.anglesFor(c1)) === JSON.stringify(M.anglesFor(JSON.parse(JSON.stringify(c1)))));
done();
