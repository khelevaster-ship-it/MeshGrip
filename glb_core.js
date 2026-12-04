// GLB core: reads a .glb's own bytes. three.js r128 keeps only the first four bone weights of a point and rescales them
// to add up to 1 when it opens a file (docs/findings.md, 2), so MeshGrip reads the skin from the file itself: all eight
// weights (JOINTS_0/WEIGHTS_0 and JOINTS_1/WEIGHTS_1), the joints, the bind matrices and the node tree, untouched.
// Stage 1 only reads; writing additions (stage 2) will copy every existing byte through.
// Plain JavaScript, no libraries: the same file runs in the page and in the checks (node).
(function glbCoreSource(root) {
  "use strict";
  const BRK = (typeof process !== "undefined" && process.env && process.env.MESHGRIP_BREAK) || (root && root.MESHGRIP_BREAK) || "";
  const COMP = { 5120: [Int8Array, 1], 5121: [Uint8Array, 1], 5122: [Int16Array, 2], 5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5126: [Float32Array, 4] };
  const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
  const NORM = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };

  class GlbError extends Error {}

  // parse(bytes) -> { json, bin, accessor(i) -> Float64Array (normalized ints scaled to 0..1), raw(i) -> typed array, count, size }
  function parse(input) {
    const u8 = input instanceof Uint8Array ? input : new Uint8Array(input);
    if (u8.length < 20) throw new GlbError("This is not a .glb file (too short).");
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    if (dv.getUint32(0, true) !== 0x46546c67) throw new GlbError("This is not a .glb file. Export it from MeshTailor as dressed.glb.");
    if (dv.getUint32(4, true) !== 2) throw new GlbError("This .glb is not glTF 2.0.");
    let off = 12, json = null, bin = null;
    while (off + 8 <= u8.length) {
      const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true), start = off + 8;
      if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(u8.subarray(start, start + len)));
      else if (type === 0x004e4942 && !bin) bin = u8.subarray(start, start + len);
      off = start + len + ((4 - (len % 4)) % 4);
    }
    if (!json) throw new GlbError("This .glb has no description inside it.");
    const used = json.extensionsRequired || [];
    if (used.includes("KHR_draco_mesh_compression") || used.includes("EXT_meshopt_compression"))
      throw new GlbError("This .glb is packed (Draco or meshopt), so its points cannot be read as they are. In MeshTailor, export it again as dressed.glb (it is never packed).");
    const cache = new Map();
    function raw(i) {
      const a = json.accessors[i]; if (!a) throw new GlbError("The file points at a missing accessor " + i + ".");
      const [T, bytes] = COMP[a.componentType], n = SIZE[a.type], count = a.count;
      if (a.bufferView === undefined) return new T(count * n);
      const bv = json.bufferViews[a.bufferView];
      if ((bv.buffer || 0) !== 0 || !bin) throw new GlbError("This .glb keeps its data in a separate file. Export a single .glb.");
      const base = (bv.byteOffset || 0) + (a.byteOffset || 0), stride = bv.byteStride || n * bytes;
      const out = new T(count * n), d = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
      const get = { 1: T === Int8Array ? (o) => d.getInt8(o) : (o) => d.getUint8(o), 2: T === Int16Array ? (o) => d.getInt16(o, true) : (o) => d.getUint16(o, true),
        4: T === Float32Array ? (o) => d.getFloat32(o, true) : (o) => d.getUint32(o, true) }[bytes];
      for (let k = 0; k < count; k++) for (let c = 0; c < n; c++) out[k * n + c] = get(base + k * stride + c * bytes);
      return out;
    }
    function accessor(i) {
      if (cache.has(i)) return cache.get(i);
      const a = json.accessors[i], r = raw(i), out = new Float64Array(r.length), s = a.normalized && NORM[a.componentType];
      for (let k = 0; k < r.length; k++) out[k] = s ? Math.max(r[k] / s, -1) : r[k];
      cache.set(i, out); return out;
    }
    return { json, bin, bytes: u8, raw, accessor, size: i => SIZE[json.accessors[i].type], count: i => json.accessors[i].count };
  }

  // 4x4 matrices as column-major arrays of 16 (glTF's order)
  function mul(a, b) {
    const o = new Float64Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; }
    return o;
  }
  // the inverse of a 4x4 (Gauss-Jordan with partial pivoting, column-major in and out); null if it has none
  function invert(m) {
    const A = [];
    for (let r = 0; r < 4; r++) { const row = []; for (let c = 0; c < 4; c++) row.push(m[c * 4 + r]); for (let c = 0; c < 4; c++) row.push(r === c ? 1 : 0); A.push(row); }
    for (let c = 0; c < 4; c++) {
      let p = c; for (let r = c + 1; r < 4; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      if (Math.abs(A[p][c]) < 1e-300) return null; [A[c], A[p]] = [A[p], A[c]];
      const d = A[c][c]; for (let k = 0; k < 8; k++) A[c][k] /= d;
      for (let r = 0; r < 4; r++) if (r !== c && A[r][c]) { const f = A[r][c]; for (let k = 0; k < 8; k++) A[r][k] -= f * A[c][k]; }
    }
    const o = new Float64Array(16); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[c * 4 + r] = A[r][4 + c];
    return o;
  }
  function identity() { const o = new Float64Array(16); o[0] = o[5] = o[10] = o[15] = 1; return o; }
  function nodeLocal(n) {
    if (n.matrix) return Float64Array.from(n.matrix);
    const t = n.translation || [0, 0, 0], q = n.rotation || [0, 0, 0, 1], s = n.scale || [1, 1, 1];
    const [x, y, z, w] = q, o = new Float64Array(16);
    o[0] = (1 - 2 * (y * y + z * z)) * s[0]; o[1] = 2 * (x * y + z * w) * s[0]; o[2] = 2 * (x * z - y * w) * s[0];
    o[4] = 2 * (x * y - z * w) * s[1]; o[5] = (1 - 2 * (x * x + z * z)) * s[1]; o[6] = 2 * (y * z + x * w) * s[1];
    o[8] = 2 * (x * z + y * w) * s[2]; o[9] = 2 * (y * z - x * w) * s[2]; o[10] = (1 - 2 * (x * x + y * y)) * s[2];
    o[12] = t[0]; o[13] = t[1]; o[14] = t[2]; o[15] = 1; return o;
  }
  // every node's parent and world matrix (the pose stored in the file)
  function nodeWorlds(json) {
    const nodes = json.nodes || [], parent = new Int32Array(nodes.length).fill(-1), world = new Array(nodes.length);
    nodes.forEach((n, i) => (n.children || []).forEach(c => { parent[c] = i; }));
    const visit = i => { if (world[i]) return world[i]; const L = nodeLocal(nodes[i]); world[i] = parent[i] < 0 ? L : mul(visit(parent[i]), L); return world[i]; };
    for (let i = 0; i < nodes.length; i++) visit(i);
    return { parent, world };
  }

  // the skinned meshes: for each mesh node with a skin, each triangle primitive's points, triangles and all eight weights.
  // Weights are read exactly as stored (WEIGHTS_1 included); the break weights4 drops JOINTS_1/WEIGHTS_1, as three.js does.
  function skinnedMeshes(g) {
    const json = g.json, out = [];
    (json.nodes || []).forEach((n, ni) => {
      if (n.mesh === undefined || n.skin === undefined) return;
      const mesh = json.meshes[n.mesh];
      mesh.primitives.forEach((p, pi) => {
        if (p.mode !== undefined && p.mode !== 4) return;
        const A = p.attributes; if (A.POSITION === undefined || A.JOINTS_0 === undefined || A.WEIGHTS_0 === undefined) return;
        const P = g.accessor(A.POSITION), nv = P.length / 3;
        const sets = [[A.JOINTS_0, A.WEIGHTS_0]];
        if (A.JOINTS_1 !== undefined && A.WEIGHTS_1 !== undefined && BRK !== "weights4") sets.push([A.JOINTS_1, A.WEIGHTS_1]);
        const k = sets.length * 4, J = new Uint16Array(nv * k), W = new Float64Array(nv * k);
        sets.forEach(([ja, wa], s) => { const jj = g.raw(ja), ww = g.accessor(wa); for (let v = 0; v < nv; v++) for (let c = 0; c < 4; c++) { J[v * k + s * 4 + c] = jj[v * 4 + c]; W[v * k + s * 4 + c] = ww[v * 4 + c]; } });
        let T; if (p.indices !== undefined) T = Uint32Array.from(g.raw(p.indices)); else { T = new Uint32Array(nv); for (let i = 0; i < nv; i++) T[i] = i; }
        out.push({ node: ni, name: n.name || mesh.name || "mesh " + n.mesh, mesh: n.mesh, primitive: pi, skin: n.skin, P, T, J, W, k, n: nv });
      });
    });
    return out;
  }

  const api = { parse, skinnedMeshes, nodeWorlds, nodeLocal, mul, invert, identity, GlbError };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.GlbCore = api;
})(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : this);
