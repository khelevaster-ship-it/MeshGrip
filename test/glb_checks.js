// GLB checks (node): the file's own bytes are read as written: all eight weights, as stored (not rescaled), the
// joints, the bind matrices, the node tree.   node test/glb_checks.js
"use strict";
const G = require("../glb_core.js"), F = require("./fixtures.js"), { check, done } = require("./check.js");
const BREAKS = { weights4: "JOINTS_1/WEIGHTS_1 not read" };
module.exports = { BREAKS };
if (require.main !== module) return;

for (const [who, file] of [["child", F.BOY], ["man (Tobb)", F.TOBB]]) {
  const g = G.parse(F.read(file)), ms = G.skinnedMeshes(g), body = ms.find(m => m.n === 13380);
  check(who + ": the body (13,380 points) is read with eight weights a point", body && body.k === 8, body ? body.k + " weights" : "no body");
  let sumBad = 0, five = 0; for (let v = 0; v < body.n; v++) { let s = 0; for (let c = 0; c < 8; c++) s += body.W[v * 8 + c]; if (Math.abs(s - 1) > 2e-3) sumBad++; if (body.W[v * 8 + 4] > 0) five++; }
  // (Tobb's export of 2 Dec has 3,980 points whose eight weights add up to more than 1, up to 1.3: docs/findings.md, 5;
  // 3,963 since the knuckle fix of 4 Dec rewrote the hand's weights, which add up to 1.
  // They are read as stored; the skinning divides by the sum, as engines do.)
  if (who === "child") check(who + ": the eight weights add up to 1 as stored, for every point", sumBad === 0, sumBad + " points off");
  else check(who + ": the weights are read as stored, not rescaled (3,963 points add up to more than 1 in this file)", sumBad === 3963, sumBad + " points off");
  check(who + ": points with a fifth weight exist and are kept", five > 100, five + " points");
  check(who + ": every skinned mesh points at the one skeleton of 121 joints", ms.every(m => g.json.skins[m.skin].joints.length === 121), ms.length + " meshes");
}
const g = G.parse(F.read(F.BOY)), again = F.write(g.json, g.bin), g2 = G.parse(again), m1 = G.skinnedMeshes(g), m2 = G.skinnedMeshes(g2);
check("a file written back with nothing added reads the same (points, weights, triangles)", m1.length === m2.length && m1.every((m, i) => m.P.every((x, k) => x === m2[i].P[k]) && m.W.every((x, k) => x === m2[i].W[k]) && m.T.every((x, k) => x === m2[i].T[k])));
done();
