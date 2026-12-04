// Export checks (node): the figure's own file comes back with the prop added on the hand bone, and nothing already in
// it rewritten: every old accessor's bytes, the points and their order, all eight weights, the joints and their bind
// matrices, the pictures. The prop is its own mesh, not skinned, under the hand.   node test/export_checks.js
"use strict";
const path = require("path"), G = require("../glb_core.js"), H = require("../hand_core.js"), F = require("./fixtures.js"), { check, done } = require("./check.js");
const BREAKS = { glbtouch: "an old accessor rewritten", reorder: "two points of the body swapped", ibmmove: "a bind matrix changed",
  propskin: "the prop keeps skin attributes", propmerge: "the prop merged into the body mesh", proproot: "the prop at the scene root, not on the hand" };
module.exports = { BREAKS };
if (require.main !== module) return;

const prop = G.parse(F.read(path.join(F.DATA, "test_sword.glb")));
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const same = (x, y) => { if (x.length !== y.length) return false; for (let i = 0; i < x.length; i++) if (x[i] !== y[i] && !(Number.isNaN(x[i]) && Number.isNaN(y[i]))) return false; return true; };
for (const [who, file] of [["child", F.BOY], ["man (Tobb)", F.TOBB]]) {
  const body = G.parse(F.read(file)), hand = body.json.nodes.findIndex(n => n.name === "hand_r");
  // a seat: 3 cm into the palm side, turned 30 degrees about the bone's own z
  const a = Math.PI / 6, M = Float64Array.from([Math.cos(a), Math.sin(a), 0, 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1, 0, 0.01, 0.03, 0.005, 1]);
  const out = G.graft(body, prop, { parent: hand, matrix: M, name: "grip_r" }), g = G.parse(out.bytes), j = g.json, j0 = body.json;
  let badAcc = 0; for (let i = 0; i < j0.accessors.length; i++) if (!eq(j0.accessors[i], j.accessors[i]) || !same(body.raw(i), g.raw(i))) badAcc++;
  check(who + ": every one of the body's " + j0.accessors.length + " accessors has the same description and bytes", badAcc === 0, badAcc + " changed");
  const ms0 = G.skinnedMeshes(body), ms1 = G.skinnedMeshes(g), b0 = ms0.find(m => m.n === 13380), b1 = ms1.find(m => m.n === 13380);
  check(who + ": the body's points, their order and its triangles are unchanged", b1 && same(b0.P, b1.P) && same(b0.T, b1.T));
  check(who + ": all eight weights a point are unchanged (no re-skin)", b1 && b1.k === 8 && same(b0.W, b1.W) && same(b0.J, b1.J));
  const sk0 = H.skeletonOf(body), sk1 = H.skeletonOf(g); let ibm = 0, rest = 0;
  for (let i = 0; i < sk0.count; i++) { if (!same(sk0.ibm[i], sk1.ibm[i])) ibm++; const n0 = Object.assign({}, j0.nodes[sk0.nodes[i]]), n1 = Object.assign({}, j.nodes[sk1.nodes[i]]); delete n0.children; delete n1.children; if (!eq(n0, n1)) rest++; }
  check(who + ": the 121 joints keep their order, bind matrices and rest places", sk1.count === 121 && eq(sk0.nodes, sk1.nodes) && ibm === 0 && rest === 0, ibm + " bind, " + rest + " rest changed");
  check(who + ": the skins, meshes and materials already there are unchanged", eq(j0.skins, j.skins) && eq(j0.meshes, j.meshes.slice(0, j0.meshes.length)) && eq(j0.materials || [], (j.materials || []).slice(0, (j0.materials || []).length)));
  check(who + ": the pictures already there are unchanged", eq(j0.images || [], (j.images || []).slice(0, (j0.images || []).length)));
  let nodesOther = 0; for (let i = 0; i < j0.nodes.length; i++) { const n0 = Object.assign({}, j0.nodes[i]), n1 = Object.assign({}, j.nodes[i]); if (i === hand) { delete n0.children; delete n1.children; } if (!eq(n0, n1)) nodesOther++; }
  check(who + ": no other node changed; the hand bone only gains one child", nodesOther === 0 && eq((j0.nodes[hand].children || []).concat([out.gripNode]), j.nodes[hand].children), nodesOther + " changed");
  // the prop
  const grip = j.nodes[out.gripNode], kids = (grip.children || []).map(i => j.nodes[i]);
  const parentOf = i => j.nodes.findIndex(n => (n.children || []).includes(i));
  check(who + ": the prop hangs on hand_r (its node's parent is the hand bone)", parentOf(out.gripNode) === hand && !j.scenes[j.scene || 0].nodes.includes(out.gripNode));
  const propMeshes = kids.filter(n => n.mesh !== undefined).map(n => n.mesh);
  check(who + ": the prop is its own meshes (2: Sword and Handle), new ones, not merged into the body", propMeshes.length === 2 && propMeshes.every(m => m >= j0.meshes.length) && j.meshes.slice(0, j0.meshes.length).every((m, i) => m.primitives.length === j0.meshes[i].primitives.length));
  check(who + ": the prop is not skinned (no skin, no bone weights)", kids.every(n => n.skin === undefined) && propMeshes.every(m => j.meshes[m].primitives.every(p => !p.attributes.JOINTS_0 && !p.attributes.WEIGHTS_0)));
  const W = G.nodeWorlds(j).world, hw = W[hand], expect = G.mul(hw, M), got = W[out.gripNode];
  let d = 0; for (let k = 0; k < 16; k++) d = Math.max(d, Math.abs(expect[k] - got[k]));
  check(who + ": the prop sits where the seat put it (within 0.1 mm)", d < 1e-4, (d * 1000).toFixed(4) + " mm");
  const hp = j.meshes[propMeshes[1]].primitives[0];
  check(who + ": the prop's own points read back as written", same(g.accessor(hp.attributes.POSITION), prop.accessor(prop.json.meshes[1].primitives[0].attributes.POSITION)));
  check(who + ": the file reads again as the game skeleton", H.readBody(out.bytes, JSON.parse(require("fs").readFileSync(path.join(__dirname, "..", "skeleton_rules.json"), "utf8"))).level === "game");
}
// a prop that came rigged (a piece exported from MeshTailor carries bone weights and a skin): added unskinned
{ const rigged = JSON.parse(JSON.stringify(prop.json)); rigged.meshes.forEach(m => m.primitives.forEach(p => { p.attributes.JOINTS_0 = p.attributes.NORMAL; p.attributes.WEIGHTS_0 = p.attributes.NORMAL; }));
  rigged.skins = [{ joints: [0] }]; rigged.nodes[0].skin = 0;
  const body = G.parse(F.read(F.BOY)), hand = body.json.nodes.findIndex(n => n.name === "hand_r");
  const out = G.graft(body, { json: rigged, bin: prop.bin }, { parent: hand, matrix: G.identity(), name: "grip_r" }), j = G.parse(out.bytes).json;
  const kids = j.nodes[out.gripNode].children.map(i => j.nodes[i]);
  check("a prop that came rigged is added unskinned: no skin, no bone weights", kids.every(n => n.skin === undefined) && kids.every(n => j.meshes[n.mesh].primitives.every(p => !p.attributes.JOINTS_0 && !p.attributes.WEIGHTS_0)) && (j.skins || []).length === (body.json.skins || []).length); }
done();
