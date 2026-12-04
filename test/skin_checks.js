// Skin checks (node): the page's own skinning, with every weight a point has, gives the numbers an independent
// reference gives (tools/skin_ref.py, numpy) for a pose; the rest pose moves nothing.   node test/skin_checks.js
"use strict";
const fs = require("fs"), path = require("path");
const G = require("../glb_core.js"), H = require("../hand_core.js"), F = require("./fixtures.js"), { check, done } = require("./check.js");
const BREAKS = { skin4: "only the first four weights (as three.js r128)", skinrest: "the bind matrices ignored", weights4: "JOINTS_1/WEIGHTS_1 not read" };
module.exports = { BREAKS };
if (require.main !== module) return;

const pins = JSON.parse(fs.readFileSync(path.join(__dirname, "skin_pins.json"), "utf8"));
const g = G.parse(F.read(path.join(F.DATA, pins.file))), sk = H.skeletonOf(g), ms = G.skinnedMeshes(g), body = ms.find(m => m.n === 13380) || ms[0];
const rot = (ax, deg) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), M = G.identity(); const [i, k] = { x: [1, 2], y: [2, 0], z: [0, 1] }[ax]; M[i * 4 + i] = c; M[k * 4 + i] = -s; M[i * 4 + k] = s; M[k * 4 + k] = c; return M; };
const turns = {}; for (const [b, [ax, dg]] of Object.entries(pins.pose)) turns[sk.byName.get(b)] = rot(ax, dg);
const posed = H.skinPoints(body, sk, H.poseWorlds(sk, turns));
let worst = 0, worst8 = 0;
for (const p of pins.points) { const d = Math.hypot(posed[p.v * 3] - p.at[0], posed[p.v * 3 + 1] - p.at[1], posed[p.v * 3 + 2] - p.at[2]); worst = Math.max(worst, d); if (p.w5to8 > 0.05) worst8 = Math.max(worst8, d); }
check("posed (shoulder, wrist, index, thumb turned): 16 points match the reference within 0.001 mm", worst < 1e-6, "worst " + (worst * 1000).toFixed(5) + " mm");
check("the 8 points that have weight in slots 5 to 8 match (the eight-weight rule)", worst8 < 1e-6, "worst " + (worst8 * 1000).toFixed(5) + " mm");
const rest = H.skinPoints(body, sk, sk.world); let rmax = 0;
for (let i = 0; i < body.P.length; i++) rmax = Math.max(rmax, Math.abs(rest[i] - body.P[i]));
check("the rest pose moves no point (all " + body.n + ")", rmax < 1e-5, "largest move " + (rmax * 1000).toFixed(4) + " mm");
done();
