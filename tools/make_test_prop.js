// Makes the test prop: a plain sword built from boxes and a cylinder (a measuring shape, not art), with a separate
// Handle piece, as MeshShears will export a sword with its handle painted. Writes test/data/test_sword.glb and
// test_model/test_sword.js (base64, for Load the test model from disk).   node tools/make_test_prop.js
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
const json = { asset: { version: "2.0", generator: "MeshGrip tools/make_test_prop.js" }, scene: 0, scenes: [{ name: "test_sword", nodes: [] }], nodes: [], meshes: [], materials: [], accessors: [], bufferViews: [], buffers: [] };
const chunks = []; let len = 0;
const put = (arr, T, target) => { const b = new Uint8Array(new T(arr).buffer); const pad = (4 - (len % 4)) % 4; if (pad) { chunks.push(new Uint8Array(pad)); len += pad; } json.bufferViews.push({ buffer: 0, byteOffset: len, byteLength: b.length, target }); chunks.push(b); len += b.length; return json.bufferViews.length - 1; };
for (const [name, col, g] of pieces) {
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < g.P.length; i++) { mn[i % 3] = Math.min(mn[i % 3], g.P[i]); mx[i % 3] = Math.max(mx[i % 3], g.P[i]); }
  json.accessors.push({ bufferView: put(g.P, Float32Array, 34962), componentType: 5126, count: g.P.length / 3, type: "VEC3", min: mn, max: mx });
  json.accessors.push({ bufferView: put(g.N, Float32Array, 34962), componentType: 5126, count: g.N.length / 3, type: "VEC3" });
  json.accessors.push({ bufferView: put(g.I, Uint32Array, 34963), componentType: 5125, count: g.I.length, type: "SCALAR" });
  json.materials.push({ name, pbrMetallicRoughness: { baseColorFactor: col, metallicFactor: name === "Sword" ? 0.6 : 0, roughnessFactor: 0.5 } });
  const a = json.accessors.length - 3;
  json.meshes.push({ name, primitives: [{ attributes: { POSITION: a, NORMAL: a + 1 }, indices: a + 2, material: json.materials.length - 1 }] });
  json.nodes.push({ name, mesh: json.meshes.length - 1 }); json.scenes[0].nodes.push(json.nodes.length - 1);
}
const bin = new Uint8Array(len); let o = 0; for (const c of chunks) { bin.set(c, o); o += c.length; }
json.buffers.push({ byteLength: bin.length });
const glb = G.build(json, bin);
fs.writeFileSync(path.join(DIR, "test", "data", "test_sword.glb"), glb);
fs.writeFileSync(path.join(DIR, "test_model", "test_sword.js"), "// The test prop (Load the test model): a plain sword with its Handle as a separate piece, base64, made by tools/make_test_prop.js.\n(window.MeshGripTestModel = window.MeshGripTestModel || {})['test_sword.glb'] = \"" + Buffer.from(glb).toString("base64") + "\";\n");
console.log(glb.length + " bytes");
