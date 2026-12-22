// Makes the test props: measuring shapes built from boxes, cylinders and discs (not art), each with a separate Handle
// piece, as MeshShears exports a prop with its handle painted. A sword (also test_model/test_sword.js, base64, for Load
// the test model from disk), and for stage 7 a pistol, a strap shield and a buckler, at real sizes (sources beside each).
// Writes test/data/test_<name>.glb.   node tools/make_test_prop.js
"use strict";
const fs = require("fs"), path = require("path"), G = require("../glb_core.js");
const DIR = path.join(__dirname, "..");
function box(x0, x1, y0, y1, z0, z1) {
  const P = [], N = [], I = [], f = (o, a, b, n) => { const k = P.length / 3; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { P.push(o[0] + a[0] * u + b[0] * v, o[1] + a[1] * u + b[1] * v, o[2] + a[2] * u + b[2] * v); N.push(...n); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
  f([x0, y0, z1], [dx, 0, 0], [0, dy, 0], [0, 0, 1]); f([x1, y0, z0], [-dx, 0, 0], [0, dy, 0], [0, 0, -1]);
  f([x1, y0, z1], [0, 0, -dz], [0, dy, 0], [1, 0, 0]); f([x0, y0, z0], [0, 0, dz], [0, dy, 0], [-1, 0, 0]);
  f([x0, y1, z1], [dx, 0, 0], [0, 0, -dz], [0, 1, 0]); f([x0, y0, z0], [dx, 0, 0], [0, 0, dz], [0, -1, 0]);
  return { P, N, I };
}
function cylinder(r, y0, y1, seg) {
  const P = [], N = [], I = [];
  for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); P.push(r * c, y0, r * s, r * c, y1, r * s); N.push(c, 0, s, c, 0, s); }
  for (let i = 0; i < seg; i++) { const k = i * 2; I.push(k, k + 1, k + 3, k, k + 3, k + 2); }
  for (const [y, ny] of [[y0, -1], [y1, 1]]) { const c0 = P.length / 3; P.push(0, y, 0); N.push(0, ny, 0); for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2; P.push(r * Math.cos(a), y, r * Math.sin(a)); N.push(0, ny, 0); } for (let i = 0; i < seg; i++) ny > 0 ? I.push(c0, c0 + i + 2, c0 + i + 1) : I.push(c0, c0 + i + 1, c0 + i + 2); }
  return { P, N, I };
}
function join(parts) { const out = { P: [], N: [], I: [] }; for (const p of parts) { const k = out.P.length / 3; out.P.push(...p.P); out.N.push(...p.N); out.I.push(...p.I.map(i => i + k)); } return out; }
// the sword: handle 10 cm long and 3.2 cm thick along +Y from 0, guard above it, blade 70 cm, pommel below
const pieces = [
  ["Sword", [0.62, 0.64, 0.68, 1], join([box(-0.08, 0.08, 0.10, 0.12, -0.015, 0.015), box(-0.0225, 0.0225, 0.12, 0.82, -0.004, 0.004), box(-0.006, 0.006, 0.82, 0.86, -0.003, 0.003), box(-0.02, 0.02, -0.03, 0, -0.02, 0.02)])],
  ["Handle", [0.36, 0.22, 0.12, 1], cylinder(0.016, 0, 0.10, 20)],
];
// a shape moved: each point through f (normals turned the same way, by a small step)
function moved(g, f) { const P = [], N = []; for (let i = 0; i < g.P.length; i += 3) { const p = [g.P[i], g.P[i + 1], g.P[i + 2]], q = f(p), e = f([p[0] + g.N[i] * 1e-3, p[1] + g.N[i + 1] * 1e-3, p[2] + g.N[i + 2] * 1e-3]), d = [e[0] - q[0], e[1] - q[1], e[2] - q[2]], l = Math.hypot(...d) || 1; P.push(...q); N.push(d[0] / l, d[1] / l, d[2] / l); } return { P, N, I: g.I.slice() }; }
const rotZ = a => p => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a), p[2]];
const shift = (x, y, z) => p => [p[0] + x, p[1] + y, p[2] + z];
// a cylinder along y turned to lie along x (for a buckler's bar)
const alongX = p => [p[1], -p[0], p[2]], alongZ = p => [p[0], p[2], -p[1]];
// a flat ring in the xy plane from radius r0 to r1, z from 0 to t (r0 0: a disc)
function ring(r0, r1, t, seg) {
  const P = [], N = [], I = [];
  for (const [z, nz] of [[0, -1], [t, 1]]) { const b = P.length / 3; for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2; P.push(r0 * Math.cos(a), r0 * Math.sin(a), z, r1 * Math.cos(a), r1 * Math.sin(a), z); N.push(0, 0, nz, 0, 0, nz); }
    for (let i = 0; i < seg; i++) { const k = b + i * 2; nz > 0 ? I.push(k, k + 1, k + 3, k, k + 3, k + 2) : I.push(k, k + 3, k + 1, k, k + 2, k + 3); } }
  for (const [r, sg] of [[r1, 1], [r0, -1]]) { if (!r) continue; const b = P.length / 3; for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); P.push(r * c, r * s, 0, r * c, r * s, t); N.push(sg * c, sg * s, 0, sg * c, sg * s, 0); }
    for (let i = 0; i < seg; i++) { const k = b + i * 2; sg > 0 ? I.push(k, k + 2, k + 3, k, k + 3, k + 1) : I.push(k, k + 3, k + 2, k, k + 1, k + 3); } }
  return { P, N, I };
}
// half a sphere of radius r over the xy plane, on +z
function dome(r, seg) {
  const P = [], N = [], I = [], rows = seg / 2;
  for (let j = 0; j <= rows; j++) { const el = j / rows * Math.PI / 2; for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2, n = [Math.cos(el) * Math.cos(a), Math.cos(el) * Math.sin(a), Math.sin(el)]; P.push(r * n[0], r * n[1], r * n[2]); N.push(...n); } }
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) { const k = j * (seg + 1) + i, u = k + seg + 1; I.push(k, k + 1, u + 1, k, u + 1, u); }
  return { P, N, I };
}

function write(name, pieces, about) {
const json = { asset: { version: "2.0", generator: "MeshGrip tools/make_test_prop.js" }, scene: 0, scenes: [{ name: "test_" + name, nodes: [] }], nodes: [], meshes: [], materials: [], accessors: [], bufferViews: [], buffers: [] };
const chunks = []; let len = 0;
const put = (arr, T, target) => { const b = new Uint8Array(new T(arr).buffer); const pad = (4 - (len % 4)) % 4; if (pad) { chunks.push(new Uint8Array(pad)); len += pad; } json.bufferViews.push({ buffer: 0, byteOffset: len, byteLength: b.length, target }); chunks.push(b); len += b.length; return json.bufferViews.length - 1; };
for (const [name, col, g] of pieces) {
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < g.P.length; i++) { mn[i % 3] = Math.min(mn[i % 3], g.P[i]); mx[i % 3] = Math.max(mx[i % 3], g.P[i]); }
  json.accessors.push({ bufferView: put(g.P, Float32Array, 34962), componentType: 5126, count: g.P.length / 3, type: "VEC3", min: mn, max: mx });
  json.accessors.push({ bufferView: put(g.N, Float32Array, 34962), componentType: 5126, count: g.N.length / 3, type: "VEC3" });
  json.accessors.push({ bufferView: put(g.I, Uint32Array, 34963), componentType: 5125, count: g.I.length, type: "SCALAR" });
  json.materials.push({ name, pbrMetallicRoughness: { baseColorFactor: col, metallicFactor: name === "Handle" ? 0 : 0.6, roughnessFactor: 0.5 } });
  const a = json.accessors.length - 3;
  json.meshes.push({ name, primitives: [{ attributes: { POSITION: a, NORMAL: a + 1 }, indices: a + 2, material: json.materials.length - 1 }] });
  json.nodes.push({ name, mesh: json.meshes.length - 1 }); json.scenes[0].nodes.push(json.nodes.length - 1);
}
const bin = new Uint8Array(len); let o = 0; for (const c of chunks) { bin.set(c, o); o += c.length; }
json.buffers.push({ byteLength: bin.length });
const glb = G.build(json, bin);
fs.writeFileSync(path.join(DIR, "test", "data", "test_" + name + ".glb"), glb);
if (name === "sword") fs.writeFileSync(path.join(DIR, "test_model", "test_sword.js"), "// The test prop (Load the test model): a plain sword with its Handle as a separate piece, base64, made by tools/make_test_prop.js.\n(window.MeshGripTestModel = window.MeshGripTestModel || {})['test_sword.glb'] = \"" + Buffer.from(glb).toString("base64") + "\";\n");
console.log("test_" + name + ".glb " + glb.length + " bytes: " + about);
}
write("sword", pieces, "handle 10 cm, 3.2 cm thick, a cross 16 cm wide");
// A pistol at a common service pistol's size (Glock 17, the maker's published figures: 186 mm long, 32 mm wide, 139 mm
// high with its magazine): a slide and frame 186 x 32 x 25 mm along +x, a grip 30 x 50 mm across and 100 mm long under its
// back half, raked back 20 degrees (that pistol's grip angle is about 22), and a trigger guard in front of the grip.
// Its trigger: a blade 5 mm deep and 6 mm wide inside the guard, 10 mm ahead of the grip (that pistol's trigger sits about
// as far ahead of its grip), for the finger-on-the-trigger hold.
const rake = -20 * Math.PI / 180;
write("pistol", [
  ["Pistol", [0.18, 0.18, 0.2, 1], join([box(-0.04, 0.146, 0, 0.032, -0.0125, 0.0125), box(0.012, 0.062, -0.03, -0.024, -0.008, 0.008), box(0.056, 0.062, -0.03, 0, -0.008, 0.008), box(0.034, 0.039, -0.02, -0.003, -0.003, 0.003)])],
  ["Handle", [0.3, 0.3, 0.32, 1], moved(box(-0.025, 0.025, -0.1, 0, -0.015, 0.015), p => rotZ(rake)(p))],
], "grip 30 x 50 mm, 100 mm long, raked 20 degrees; slide 186 mm along +x");
// A strap shield (a heater: about 50 x 60 cm, as surviving 13th-century heaters are, e.g. the Seedorf shields, 1 cm
// thick): a plate in the xy plane with its face toward +z, and on its back a round handle 3 cm thick and 17 cm long,
// up and down, 15 cm off the middle, standing 5.5 cm off the back on two posts (the hand goes between, its back to the plate)
write("shield", [
  ["Shield", [0.45, 0.32, 0.2, 1], join([box(-0.25, 0.25, -0.3, 0.3, 0, 0.01), box(0.14, 0.16, 0.085, 0.095, -0.07, 0), box(0.14, 0.16, -0.095, -0.085, -0.07, 0)])],
  ["Handle", [0.36, 0.22, 0.12, 1], moved(cylinder(0.015, -0.085, 0.085, 20), shift(0.15, 0, -0.055))],
], "plate 50 x 60 cm, handle 3 cm thick and 17 cm long, 15 cm off the middle, 5.5 cm off the back");
// A buckler (a small round shield held by a bar behind its boss: about 30 cm across, as the Royal Armouries' and the Met's
// 16th-century bucklers are): a plate with a hole 13 cm across, a dome over the hole on the face (+z), a bar across the hole
write("buckler", [
  ["Buckler", [0.5, 0.5, 0.52, 1], join([ring(0.065, 0.15, 0.006, 48), dome(0.065, 32)])],
  ["Handle", [0.36, 0.22, 0.12, 1], moved(cylinder(0.014, -0.065, 0.065, 20), p => shift(0, 0, -0.016)(alongX(p)))],
], "30 cm across, a 13 cm hole under its boss, a bar 2.8 cm thick across the hole");
// A spear (a plain hunting spear: a shaft 1.8 m long and 3.6 cm thick, as reconstructed ash-shafted spears run 2.5 to
// 4 cm, with a flat leaf head 25 cm long and 4 cm wide on top): along +y, the Handle piece the 40 cm of shaft where one
// hand carries it, round its balance point 70 cm up
write("spear", [
  ["Spear", [0.55, 0.42, 0.28, 1], join([cylinder(0.018, 0, 0.5, 24), cylinder(0.018, 0.9, 1.8, 24), box(-0.02, 0.02, 1.8, 2.05, -0.003, 0.003)])],
  ["Handle", [0.36, 0.22, 0.12, 1], cylinder(0.018, 0.5, 0.9, 24)],
], "shaft 1.8 m, 3.6 cm thick, a flat head 25 cm long; handle 40 cm round the balance point");
// A long sword for two hands (about 1.2 m long with a 28 cm grip, as late medieval hand-and-a-half swords at the larger end
// are): along +y, a grip 3 cm thick, a pommel 4.4 cm across, a cross 22 cm wide, a blade 90 cm long
write("longsword", [
  ["Sword", [0.62, 0.64, 0.68, 1], join([box(-0.11, 0.11, 0.28, 0.3, -0.01, 0.01), box(-0.024, 0.024, 0.3, 1.2, -0.003, 0.003), box(-0.022, 0.022, -0.045, 0, -0.022, 0.022)])],
  ["Handle", [0.36, 0.22, 0.12, 1], cylinder(0.015, 0, 0.28, 24)],
], "grip 28 cm, 3 cm thick; blade 90 cm");
// A felling axe for two hands (a 75 cm haft, a common length for one): a round haft 3.4 cm thick along +y, a head at its top
write("axe", [
  ["Axe", [0.45, 0.46, 0.5, 1], join([box(-0.04, 0.14, 0.75, 0.85, -0.016, 0.016)])],
  ["Handle", [0.5, 0.36, 0.22, 1], cylinder(0.017, 0, 0.75, 24)],
], "haft 75 cm, 3.4 cm thick; head 18 cm across");
