// Test bodies for the checks. Two real ones are kept in test/data (made by MeshTailor on MakeHuman bodies); the broken
// ones are made here by code from them: bones renamed to Mixamo's, finger bones removed, a finger chain broken, fingers
// welded into a mitten, the file scaled by 100, a bone scaled unevenly, the body's skin left out, no skin at all.
"use strict";
const fs = require("fs"), path = require("path");
const G = require("../glb_core.js");
const DATA = path.join(__dirname, "data");
const BOY = path.join(DATA, "boy_dressed.glb"), TOBB = path.join(DATA, "tobb_dressed.glb");

function read(file) { return new Uint8Array(fs.readFileSync(file)); }
// a .glb back from its description and data (data added at the end; nothing already there moves)
function write(json, bin) {
  const enc = new TextEncoder(); let js = enc.encode(JSON.stringify(json)); const jp = (4 - (js.length % 4)) % 4;
  const bp = (4 - (bin.length % 4)) % 4, total = 12 + 8 + js.length + jp + 8 + bin.length + bp, out = new Uint8Array(total), dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
  dv.setUint32(12, js.length + jp, true); dv.setUint32(16, 0x4e4f534a, true); out.set(js, 20); for (let i = 0; i < jp; i++) out[20 + js.length + i] = 0x20;
  let o = 20 + js.length + jp; dv.setUint32(o, bin.length + bp, true); dv.setUint32(o + 4, 0x004e4942, true); out.set(bin, o + 8);
  return out;
}
function edit(file, fn) {
  const g = G.parse(read(file)), json = JSON.parse(JSON.stringify(g.json)); let bin = Uint8Array.from(g.bin);
  const add = (u8) => { const pad = (4 - (bin.length % 4)) % 4, off = bin.length + pad, nb = new Uint8Array(off + u8.length); nb.set(bin); nb.set(u8, off); bin = nb; json.buffers[0].byteLength = bin.length; return off; };
  fn(json, { g, add });
  return write(json, bin);
}
const jointNode = (json, name) => json.nodes.findIndex(n => n.name === name);

const broken = {
  mixamo: f => edit(f, json => { const M = { hand_l: "LeftHand", hand_r: "RightHand", pelvis: "Hips", spine_01: "Spine", head: "Head" }; json.skins[0].joints.forEach(j => { const n = json.nodes[j]; n.name = "mixamorig:" + (M[n.name] || n.name); }); }),
  nothumb: f => edit(f, json => { for (const k of [1, 2, 3]) json.nodes[jointNode(json, "thumb_0" + k + "_l")].name = "bone_extra_" + k; }),
  // index_02_r moved under the hand: the names are all there, but the finger is not one chain
  chain: f => edit(f, json => {
    const a = jointNode(json, "index_02_r"), p = json.nodes.findIndex(n => (n.children || []).includes(a)), h = jointNode(json, "hand_r");
    json.nodes[p].children = json.nodes[p].children.filter(c => c !== a); json.nodes[h].children = (json.nodes[h].children || []).concat([a]);
  }),
  // the right hand's index and middle fingers welded: triangles laid between their middle bones' skin, as a fused AI
  // hand has them
  mitten: f => edit(f, (json, { g, add }) => {
    const ms = G.skinnedMeshes(g), body = ms.find(m => m.k === 8) || ms[0], H = require("../hand_core.js"), sk = H.skeletonOf(g);
    const lead = H.leadBones(body).lead, a = sk.byName.get("index_02_r"), b = sk.byName.get("middle_02_r");
    const A = [], B = []; for (let v = 0; v < body.n; v++) { if (lead[v] === a) A.push(v); else if (lead[v] === b) B.push(v); }
    const near = (v, L) => { let best = L[0], bd = Infinity; for (const u of L) { const d = (body.P[u * 3] - body.P[v * 3]) ** 2 + (body.P[u * 3 + 1] - body.P[v * 3 + 1]) ** 2 + (body.P[u * 3 + 2] - body.P[v * 3 + 2]) ** 2; if (d < bd) { bd = d; best = u; } } return best; };
    const tris = []; for (let i = 0; i + 1 < A.length && tris.length < 60 * 3; i += 2) { const u = near(A[i], B); tris.push(A[i], A[i + 1], u); }
    const prim = json.meshes[body.mesh].primitives[body.primitive], old = g.raw(prim.indices), idx = new Uint32Array(old.length + tris.length); idx.set(old); idx.set(tris, old.length);
    const off = add(new Uint8Array(idx.buffer)); json.bufferViews.push({ buffer: 0, byteOffset: off, byteLength: idx.byteLength, target: 34963 });
    json.accessors.push({ bufferView: json.bufferViews.length - 1, componentType: 5125, count: idx.length, type: "SCALAR" }); prim.indices = json.accessors.length - 1;
  }),
  // the whole figure under a node scaled by 100 (a file in centimetres)
  scaled: f => edit(f, json => { const sc = json.scenes[json.scene || 0]; json.nodes.push({ name: "cm", scale: [100, 100, 100], children: sc.nodes.slice() }); sc.nodes = [json.nodes.length - 1]; }),
  uneven: f => edit(f, json => { const n = json.nodes[jointNode(json, "hand_r")]; if (n.matrix) { for (const k of [8, 9, 10]) n.matrix[k] *= 2; } else n.scale = [1, 1, 2]; }),
  // the body's skin left out: the body node has no mesh, so only clothes are skinned
  noskinhands: f => edit(f, json => { for (const n of json.nodes) if (n.mesh !== undefined && /body/i.test(n.name || "")) { delete n.mesh; delete n.skin; } }),
  noskin: f => edit(f, json => { delete json.skins; for (const n of json.nodes) delete n.skin; }),
  draco: f => edit(f, json => { json.extensionsUsed = (json.extensionsUsed || []).concat(["KHR_draco_mesh_compression"]); json.extensionsRequired = ["KHR_draco_mesh_compression"]; }),
  notglb: () => new TextEncoder().encode("solid cube\nendsolid cube\n"),
};
module.exports = { BOY, TOBB, DATA, read, write, edit, broken, jointNode };
