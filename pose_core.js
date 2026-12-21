// Pose core: bends a figure's fingers. Each finger is a hinge measured from the figure's own hand: its palm, the line
// of each finger, and how far each joint already bends at rest. A recipe from the grip table gives the bends to reach
// (Open, Relaxed) or says to close toward the joint limits until the skin meets the palm or the finger beside it
// (Fist). Contact is measured on the skinned skin with all eight weights, never on bones.
// The result is a turn for each moved finger bone, relative to its rest, so the file's rest and bind matrices never
// change: the pose goes into the file as a clip (glb_core.addClip). Plain JavaScript; runs in the page and in node.
(function poseCoreSource(root) {
  "use strict";
  const BRK = (typeof process !== "undefined" && process.env && process.env.MESHGRIP_BREAK) || (root && root.MESHGRIP_BREAK) || "";
  const isNode = typeof module !== "undefined" && module.exports;
  const G = isNode ? require("./glb_core.js") : root.GlbCore;
  const H = isNode ? require("./hand_core.js") : root.HandCore;
  const FINGERS = ["index", "middle", "ring", "pinky", "thumb"]; // the order they close in: the thumb goes last
  const DEG = Math.PI / 180;
  // the fist's last pose: the four fingers' curl shares, knuckle first; the little finger's turn in toward the ring finger
  // (degrees); the thumb's goal moved toward the index finger's side along the handle and out from it, and the thumb's
  // base let 20 degrees further out of the palm (metres for an 8 cm hand; the owner's pins on sword tries 6 to 8)
  const ENV_SHARE = [1, 0.6, 0.3], PINKY_IN = 8, ENV_ALONG = 0.03, ENV_OUT = 0.01, ENV_PALMAR = 20;

  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mulv = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => Math.hypot(a[0], a[1], a[2]);
  const nz = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const head = m => [m[12], m[13], m[14]];
  // a matrix's three axes, made unit length (column-major: column c is m[4c..4c+2])
  const axes = m => [0, 1, 2].map(c => nz([m[c * 4], m[c * 4 + 1], m[c * 4 + 2]]));
  const toLocal = (m, a) => { const c = axes(m); return [dot(c[0], a), dot(c[1], a), dot(c[2], a)]; };
  // the signed angle from u to v about axis a, measured in the plane across a (the bend of a hinge)
  function hingeAngle(u, v, a) {
    const pu = nz(sub(u, mulv(a, dot(u, a)))), pv = nz(sub(v, mulv(a, dot(v, a))));
    return Math.atan2(dot(cross(pu, pv), a), dot(pu, pv)) / DEG;
  }
  // a turn about a unit axis, as a 4x4 (column-major, as glTF stores matrices)
  function turnMatrix(a, deg) {
    const t = deg * DEG, c = Math.cos(t), s = Math.sin(t), k = 1 - c, [x, y, z] = a, m = G.identity();
    m[0] = c + x * x * k; m[1] = y * x * k + z * s; m[2] = z * x * k - y * s;
    m[4] = x * y * k - z * s; m[5] = c + y * y * k; m[6] = z * y * k + x * s;
    m[8] = x * z * k + y * s; m[9] = y * z * k - x * s; m[10] = c + z * z * k;
    return m;
  }
  // the main line of a set of points (the direction they spread most along)
  function mainLine(P) {
    const c = [0, 0, 0]; for (const p of P) { c[0] += p[0] / P.length; c[1] += p[1] / P.length; c[2] += p[2] / P.length; }
    const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (const p of P) { const d = sub(p, c); for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) C[i][k] += d[i] * d[k]; }
    let x = [1, 0.7, 0.3]; for (let it = 0; it < 60; it++) x = nz([dot(C[0], x), dot(C[1], x), dot(C[2], x)]);
    return x;
  }

  // ---- the hand's own shape --------------------------------------------------------------------------------------
  // body: what HandCore.readBody returned. For each finger: its bones, its hinge axis (fixed in the finger), and its
  // rest bends. Fingers: MCP against the wrist-to-knuckle line, then PIP and DIP; the thumb: MCP and IP (its first
  // bone, at the base of the thumb, is not turned in these grips).
  function handShape(body, side) {
    const skel = body.skel, rep = body.hands[side], ch = rep.chains, W = skel.world, hand = head(W[rep.hand]);
    // skin per bone, for the last bone's line (a bone-3 joint has no child to give its direction)
    const pts = new Map();
    for (const m of body.meshes) {
      const { lead } = m.lead || (m.lead = H.leadBones(m));
      for (let v = 0; v < m.n; v++) { const j = lead[v]; if (!pts.has(j)) pts.set(j, []); pts.get(j).push([m.P[v * 3], m.P[v * 3 + 1], m.P[v * 3 + 2]]); }
    }
    // the palm's normal: across the knuckles, turned to the side the fingers already curl toward (and the thumb sits)
    const i1 = head(W[ch.index[0]]), p1 = head(W[ch.pinky[0]]);
    let n = nz(cross(sub(i1, hand), sub(p1, hand)));
    let cue = 0;
    for (const f of ["index", "middle", "ring", "pinky"]) {
      const b0 = head(W[ch[f][0]]), md = nz(sub(b0, hand)), tip = rep.tips[f] ? rep.tips[f].at : head(W[ch[f][2]]), dev = sub(tip, b0);
      cue += dot(sub(dev, mulv(md, dot(dev, md))), n);
    }
    if (rep.tips.thumb) cue += dot(sub(rep.tips.thumb.at, hand), n);
    if (cue < 0 && !(BRK === "nomirror" && side === "l")) n = mulv(n, -1);
    const fingers = {};
    for (const f of ["thumb", "index", "middle", "ring", "pinky"]) {
      const b = ch[f].map(j => head(W[j]));
      let line3 = mainLine(pts.get(ch[f][2]) || [b[2], add(b[2], sub(b[2], b[1]))]); if (dot(line3, sub(b[2], b[1])) < 0) line3 = mulv(line3, -1);
      let axis, segs, joints;
      if (f === "thumb") {
        const s1 = sub(b[1], b[0]), s2 = sub(b[2], b[1]);
        axis = len(cross(nz(s1), nz(s2))) > 0.05 ? nz(cross(s1, s2)) : nz(cross(s1, n));
        // bending forward brings the tip toward the middle finger's knuckle, across the palm (the palm's normal alone
        // cannot say which way: the thumb lies beside the palm, not over it)
        const goal = add(head(W[ch.middle[0]]), mulv(n, 0.01)), tip0 = add(b[2], mulv(nz(line3), len(s2)));
        const turned = (ax, deg) => { const T = turnMatrix(ax, deg), v = sub(tip0, b[1]); return add(b[1], [T[0] * v[0] + T[4] * v[1] + T[8] * v[2], T[1] * v[0] + T[5] * v[1] + T[9] * v[2], T[2] * v[0] + T[6] * v[1] + T[10] * v[2]]); };
        if (len(sub(turned(axis, 15), goal)) > len(sub(turned(axis, -15), goal))) axis = mulv(axis, -1);
        segs = [s1, s2, line3]; joints = [ch[f][1], ch[f][2]];
      } else {
        axis = nz(cross(nz(sub(b[2], b[0])), n));
        segs = [sub(b[0], hand), sub(b[1], b[0]), sub(b[2], b[1]), line3]; joints = ch[f].slice();
      }
      const rest = []; for (let k = 0; k + 1 < segs.length; k++) rest.push(hingeAngle(segs[k], segs[k + 1], axis));
      // the sideways turn at the knuckle (Spread): about the palm's normal, signed so a positive spread moves the finger
      // toward the thumb's side on either hand
      const u = sub(b[2], b[0]), toThumb = sub(head(W[ch.thumb[0]]), b[0]);
      const spreadAxis = f === "thumb" ? null : dot(cross(n, u), toThumb) >= 0 ? n : mulv(n, -1);
      fingers[f] = { bones: ch[f], joints, axis, rest, spreadAxis };
    }
    return { side, hand: rep.hand, normal: n, fingers, width: rep.width || 0.08 };
  }

  // the local turns that give a finger these bends (each joint turned by its bend less its rest bend)
  // `spreads`: a sideways turn at a finger's knuckle, degrees toward the thumb's side (a finger set by hand)
  function turnsFor(skel, shape, bends, into, spreads) {
    const out = into || new Map();
    for (const f in bends) {
      const F = shape.fingers[f]; if (!F) continue; const sp = spreads && spreads[f] && F.spreadAxis ? spreads[f] : 0;
      F.joints.forEach((j, k) => {
        const d = bends[f][k] - F.rest[k]; let m = Math.abs(d) > 1e-9 ? turnMatrix(nz(toLocal(skel.world[j], F.axis)), d) : null;
        if (k === 0 && Math.abs(sp) > 1e-9) { const S = turnMatrix(nz(toLocal(skel.world[j], F.spreadAxis)), sp); m = m ? G.mul(S, m) : S; }
        if (m) out.set(j, m); else out.delete(j);
      });
    }
    return out;
  }
  const turnsArray = (skel, map) => { const a = new Array(skel.count); for (const [j, m] of map) a[j] = m; return a; };

  // ---- contact on the skin --------------------------------------------------------------------------------------
  // the points that follow a set of joints, with what each needs to be skinned
  function pointsOf(body, joints, keepLead) {
    const set = new Set(joints), out = [];
    for (const m of body.meshes) {
      const { lead } = m.lead || (m.lead = H.leadBones(m));
      for (let v = 0; v < m.n; v++) if (set.has(lead[v]) && (!keepLead || keepLead(lead[v]))) out.push({ m, v, lead: lead[v] });
    }
    return out;
  }
  function skinOne(p, M) {
    const m = p.m, v = p.v, k = BRK === "skin4" ? 4 : m.k, x = m.P[v * 3], y = m.P[v * 3 + 1], z = m.P[v * 3 + 2];
    let sw = 0, ox = 0, oy = 0, oz = 0;
    for (let c = 0; c < k; c++) {
      const w = m.W[v * m.k + c]; if (!w) continue; const a = M[m.J[v * m.k + c]]; if (!a) continue; sw += w;
      ox += w * (a[0] * x + a[4] * y + a[8] * z + a[12]); oy += w * (a[1] * x + a[5] * y + a[9] * z + a[13]); oz += w * (a[2] * x + a[6] * y + a[10] * z + a[14]);
    }
    return sw > 0 ? [ox / sw, oy / sw, oz / sw] : [x, y, z];
  }
  const skinMats = (skel, worlds) => worlds.map((w, i) => G.mul(w, skel.ibm[i]));
  // does a point carry any weight on these joints?
  function weightedOn(m, v, set) { for (let c = 0; c < m.k; c++) if (m.W[v * m.k + c] && set.has(m.J[v * m.k + c])) return true; return false; }

  // the triangles that lead on some joints (all three corners), skipping any corner the moving finger also drives;
  // placed in the pose given, in a bucket grid for nearest-face questions
  // the triangles of each mesh whose three corners lead on one of the hands' bones, found once per body
  function handTris(body) {
    if (body.__handTris) return body.__handTris;
    const hj = new Set(); for (const s of ["l", "r"]) { const h = body.hands[s]; if (!h || h.hand < 0) continue; hj.add(h.hand); for (const c of Object.values(h.chains)) c.forEach(j => hj.add(j)); }
    body.__handTris = body.meshes.map(m => { const { lead } = m.lead || (m.lead = H.leadBones(m)), out = []; for (let t = 0; t < m.T.length; t += 3) if (hj.has(lead[m.T[t]]) && hj.has(lead[m.T[t + 1]]) && hj.has(lead[m.T[t + 2]])) out.push(t); return out; });
    return body.__handTris;
  }
  function obstacle(body, joints, avoid, M, cell) {
    const set = new Set(joints), av = new Set(avoid), tris = [], ht = handTris(body);
    for (let mi = 0; mi < body.meshes.length; mi++) {
      const m = body.meshes[mi], { lead } = m.lead || (m.lead = H.leadBones(m)); const cache = new Map();
      const at = v => { if (!cache.has(v)) cache.set(v, skinOne({ m, v }, M)); return cache.get(v); };
      for (const t of ht[mi]) {
        const a = m.T[t], b = m.T[t + 1], c = m.T[t + 2];
        if (!set.has(lead[a]) || !set.has(lead[b]) || !set.has(lead[c])) continue;
        if (weightedOn(m, a, av) || weightedOn(m, b, av) || weightedOn(m, c, av)) continue;
        tris.push([at(a), at(b), at(c)]);
      }
    }
    return gridOf(tris, cell, undefined, true);
  }
  // triangles in a bucket grid: each cell lists the faces within one cell of it, so near(p) holds every face closer
  // to p than a cell (and some further)
  // (lazy: each cell's list is found the first time a point asks for it, the same faces in the same order; for the
  // small skin obstacles rebuilt at every step of a closing finger, where most cells are never asked for)
  function gridOf(tris, cell, reach, lazy) {
    const grid = new Map(), key = (i, j, k) => ((i + 65536) * 131072 + (j + 65536)) * 131072 + (k + 65536), band = reach || cell;
    if (lazy) {
      const n = tris.length, lo = new Int32Array(3 * n), hi = new Int32Array(3 * n);
      tris.forEach((T, ti) => { for (let d = 0; d < 3; d++) { lo[3 * ti + d] = Math.floor((Math.min(T[0][d], T[1][d], T[2][d]) - band) / cell); hi[3 * ti + d] = Math.floor((Math.max(T[0][d], T[1][d], T[2][d]) + band) / cell); } });
      return { tris, grid, cell, near(p) { const i = Math.floor(p[0] / cell), j = Math.floor(p[1] / cell), k = Math.floor(p[2] / cell), kk = key(i, j, k); let l = grid.get(kk);
        if (l === undefined) { l = []; for (let t = 0; t < n; t++) if (i >= lo[3 * t] && i <= hi[3 * t] && j >= lo[3 * t + 1] && j <= hi[3 * t + 1] && k >= lo[3 * t + 2] && k <= hi[3 * t + 2]) l.push(t); grid.set(kk, l); }
        return l; } };
    }
    tris.forEach((T, ti) => {
      const lo = [0, 1, 2].map(d => Math.floor((Math.min(T[0][d], T[1][d], T[2][d]) - band) / cell)), hi = [0, 1, 2].map(d => Math.floor((Math.max(T[0][d], T[1][d], T[2][d]) + band) / cell));
      for (let i = lo[0]; i <= hi[0]; i++) for (let j = lo[1]; j <= hi[1]; j++) for (let k = lo[2]; k <= hi[2]; k++) { const kk = key(i, j, k); if (!grid.has(kk)) grid.set(kk, []); grid.get(kk).push(ti); }
    });
    return { tris, grid, cell, near(p) { const l = grid.get(key(Math.floor(p[0] / cell), Math.floor(p[1] / cell), Math.floor(p[2] / cell))); return l || []; } };
  }
  // the prop as something the fingers stop on: its faces near the hand (within reach of the palm), in a bucket grid.
  // `tris` is a flat list of corners in the body's world frame (9 numbers a face), as the prop is seated.
  function propObstacle(tris, palm, reach, cell) {
    const out = [];
    // a face far bigger than a cell (a shield's flat back is two triangles) is cut into quarters until it is a few cells
    // across, keeping only the pieces in reach, so the grid lists each piece in a few cells, not in every cell of its box
    // (break bigfaces: kept whole)
    const keep = (T, depth) => {
      const c = mulv(add(add(T[0], T[1]), T[2]), 1 / 3), r = Math.max(len(sub(T[0], c)), len(sub(T[1], c)), len(sub(T[2], c)));
      if (len(sub(c, palm)) - r >= reach) return;
      if (r > 3 * cell && depth < 12 && BRK !== "bigfaces") { const m01 = mulv(add(T[0], T[1]), 0.5), m12 = mulv(add(T[1], T[2]), 0.5), m20 = mulv(add(T[2], T[0]), 0.5);
        keep([T[0], m01, m20], depth + 1); keep([m01, T[1], m12], depth + 1); keep([m20, m12, T[2]], depth + 1); keep([m01, m12, m20], depth + 1); return; }
      out.push(T);
    };
    for (let t = 0; t + 8 < tris.length; t += 9) keep([[tris[t], tris[t + 1], tris[t + 2]], [tris[t + 3], tris[t + 4], tris[t + 5]], [tris[t + 6], tris[t + 7], tris[t + 8]]], 0);
    // a prop with more than 50,000 faces near the hand is measured on a thinned copy (corners closer than a small cell
    // merged, from half a millimetre up until it fits); the full prop is still what is shown and exported
    let near = out, thin = 0;
    let q0 = 0.0005; if (out.length > 50000) { let e = 0; for (let i = 0; i < out.length; i += 97) e += len(sub(out[i][1], out[i][0])); q0 = Math.max(q0, e / Math.ceil(out.length / 97)); }
    for (let q = q0; near.length > 50000; q *= 1.5) {
      const at = new Map(), sum = [], key = c => ((Math.floor(c[0] / q) + 65536) * 131072 + (Math.floor(c[1] / q) + 65536)) * 131072 + (Math.floor(c[2] / q) + 65536), id = c => { const k = key(c); let i = at.get(k); if (i === undefined) { i = sum.length; at.set(k, i); sum.push([0, 0, 0, 0]); } const s4 = sum[i]; s4[0] += c[0]; s4[1] += c[1]; s4[2] += c[2]; s4[3]++; return i; };
      const ids = out.map(T => T.map(id)), seen = new Set(), kept = [];
      const mean = sum.map(s4 => [s4[0] / s4[3], s4[1] / s4[3], s4[2] / s4[3]]);
      for (const [a, b, c] of ids) { if (a === b || b === c || a === c) continue; const k = [a, b, c].sort((x, y) => x - y).join(","); if (seen.has(k)) continue; seen.add(k); kept.push([mean[a], mean[b], mean[c]]); }
      near = kept; thin = q;
    }
    // (the line test samples a path every cell, so a face more than 0.6 of a cell from every sample cannot be on it)
    const ob = BRK === "slowgrid" ? gridOf(near, 10 * cell) : gridOf(near, cell, 0.6 * cell); ob.prop = true; ob.faces = out.length; ob.thinned = thin;
    // which side is outside: the hand bone's head is never inside the prop, so a prop whose faces are wound inward
    // (some files are) is read the other way round
    let best = Infinity, sign = 1; for (const T of near) { const q = closest(palm, T), d = sub(palm, q), dd = len(d); if (dd < best) { best = dd; sign = dot(cross(sub(T[1], T[0]), sub(T[2], T[0])), d) >= 0 ? 1 : -1; } }
    ob.outward = sign; return ob;
  }
  // does the short path a to b pass through any face near it? (a thin wall, a blade or a cup's rim, cannot be stepped over)
  function segHits(a, b, ob) {
    if (BRK === "nosweep") return false;
    const d = sub(b, a), L = len(d); if (L < 1e-9) return false;
    const seen = new Set(), n = Math.max(1, Math.ceil(L / ob.cell));
    for (let s = 0; s <= n; s++) for (const ti of ob.near(add(a, mulv(d, s / n)))) {
      if (seen.has(ti)) continue; seen.add(ti);
      const [p0, p1, p2] = ob.tris[ti], e1 = sub(p1, p0), e2 = sub(p2, p0), h = cross(d, e2), det = dot(e1, h);
      if (Math.abs(det) < 1e-14) continue;
      const f = 1 / det, sv = sub(a, p0), u = f * dot(sv, h); if (u < 0 || u > 1) continue;
      const q = cross(sv, e1), v = f * dot(d, q); if (v < 0 || u + v > 1) continue;
      const t = f * dot(e2, q); if (t >= 0 && t <= 1) return true;
    }
    return false;
  }
  // nearest point on a triangle (Ericson), and the side the point is on (by the face's winding)
  function closest(p, T) {
    const [a, b, c] = T, ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), d1 = dot(ab, ap), d2 = dot(ac, ap);
    if (d1 <= 0 && d2 <= 0) return a;
    const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return b;
    const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return add(a, mulv(ab, d1 / (d1 - d3)));
    const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return c;
    const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return add(a, mulv(ac, d2 / (d2 - d6)));
    const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return add(b, mulv(sub(c, b), (d4 - d3) / ((d4 - d3) + (d5 - d6))));
    const den = 1 / (va + vb + vc); return add(a, add(mulv(ab, vb * den), mulv(ac, vc * den)));
  }
  // signed distance to the nearest face in reach (Infinity when none is near)
  function signedDist(p, ob) {
    let best = Infinity, sign = 1;
    for (const ti of ob.near(p)) {
      const T = ob.tris[ti], q = closest(p, T), d = sub(p, q), dd = len(d);
      if (dd < best) { best = dd; const nrm = cross(sub(T[1], T[0]), sub(T[2], T[0])); sign = dot(nrm, d) >= 0 ? 1 : -1; }
    }
    return best * sign;
  }

  // ---- posing -----------------------------------------------------------------------------------------------------
  function recipeOf(table, id) { const r = table.recipes.find(x => x.id === id); if (!r) throw new Error("no grip " + id); return r; }

  // Pose one hand. Returns { recipe, side, bends: {finger: [deg]}, rest, stops: {finger: [why each joint stopped]},
  // turns: Map(joint -> local 4x4) }. `keep`: turns already set on other bones (the other hand), left as they are.
  // `opts.prop`: { tris } the seated prop's faces (world frame, 9 numbers a face); the fingers then stop on it too.
  function poseHand(body, side, recipeId, table, keep, opts) {
    const skel = body.skel, shape = handShape(body, side), recipe = recipeOf(table, recipeId);
    if (recipe.missing) throw new Error(recipe.missing);
    const turns = new Map(keep || []), bends = {}, stops = {}, rest = {};
    for (const f in shape.fingers) rest[f] = shape.fingers[f].rest.slice();
    // every turn of this hand's fingers starts from rest
    for (const f in shape.fingers) for (const j of shape.fingers[f].joints) turns.delete(j);
    if (recipe.bend) {
      for (const f of FINGERS) { bends[f] = recipe.bend[f].map((b, k) => clampLimit(table, f, k, b)); stops[f] = bends[f].map(() => "recipe"); }
      turnsFor(skel, shape, bends, turns);
      return { recipe: recipeId, side, bends, rest, stops, turns, shape };
    }
    // Fist: close toward the limits, finger by finger, stopping each bone where its skin meets the palm or the finger
    // already closed beside it (or its limit). The thumb goes last and lands on the fingers.
    const scale = shape.width / 0.08, eps = 0.001 * scale, cell = 0.006 * scale, ch = body.hands[side].chains;
    const done = [], shares = {}, spreads = {}; let thumbBase = null;
    // (only the prop's faces the hand can reach are kept: within the farthest resting fingertip's distance of the palm's
    // centre, and 2 cm more; a sword's blade beyond it is not cut up and gridded for every try)
    const palmC = mulv(add(head(skel.world[shape.hand]), head(skel.world[shape.fingers.middle.bones[0]])), 0.5);
    let reach = 0; for (const g of FINGERS) { const t = body.hands[side].tips[g] && body.hands[side].tips[g].at; if (t) reach = Math.max(reach, len(sub(t, palmC))); }
    reach = reach ? reach + 0.02 * scale : 0.25 * scale;
    const propOb = opts && opts.prop && opts.prop.tris && opts.prop.tris.length ? propObstacle(opts.prop.tris, palmC, reach, 0.002 * scale) : null; // (a fine grid: only faces within 2 mm are ever asked for)
    // the fist's last pose (grip_core: the hand where the fist put it, the handle's centre given): the thumb wraps the other
    // way round, the four fingers close knuckle first, and the little finger tucks in beside the ring finger
    const env = !!(propOb && recipe.seat && recipe.seat.fist && opts.prop.centre);
    for (const f of FINGERS) {
      // it closes toward the clinical active range; nothing ever passes the joint limits
      // (a recipe may name its own targets, as the checks' test recipes do; the limits still hold)
      const aim = recipe.toward && typeof recipe.toward === "object" ? recipe.toward : table.activeRange;
      let placed = false;
      // (a fist's thumb is placed clear of the prop; break thumbblocked or thumbinside: it is not, and goes as below)
      if (f === "thumb" && propOb && recipe.seat && recipe.seat.fist && recipe.thumbBase && BRK !== "thumbblocked" && BRK !== "thumbinside") {
        const w = wrapThumb(body, side, shape, turns, propOb, recipe, eps, cell, table, opts.prop.axis, env ? opts.prop.centre : null);
        if (w) { placed = true; turns.set(shape.fingers.thumb.bones[0], w.m); thumbBase = { over: true, stop: "placed", envelop: env, roll: w.roll, turned: w.palmar, palmar: w.palmar, side: w.side, dist: w.dist, stoodOut: { bends: w.open } }; }
        else { turns.delete(shape.fingers.thumb.bones[0]); turnsFor(skel, shape, { thumb: shape.fingers.thumb.rest }, turns); }
      }
      if (f === "thumb" && !placed && recipe.thumbBase && BRK !== "nothumbbase" && !(BRK === "thumbasfinger" && propOb)) {
        // the measured palmar angle first; if the thumb meets the fingers before it gets across, stand it further out of
        // the palm, 5 degrees at a time, up to the thumb base's clinical limit
        const j0 = shape.fingers.thumb.bones[0], top = recipe.thumbBaseMax || recipe.thumbBase[0]; let best = null;
        // a thick handle can sit over the resting thumb: the thumb stands back toward the palm's plane out of it first
        // (break thumbinside: it starts inside the handle)
        const start = propOb && recipe.thumbOpen !== undefined && BRK !== "thumbinside" ? standThumbOut(body, shape, turns, propOb, recipe.thumbOpen, eps) : null;
        for (let pal = recipe.thumbBase[0]; pal <= top + 1e-9; pal = pal + 5 > top && pal < top ? top : pal + 5) {
          turns.delete(j0); const r = foldThumbBase(body, shape, pal, turns, eps, cell, propOb, start, recipe.out && recipe.out.index ? ["middle", "ring"] : null); r.palmarAim = pal; if (start) r.stoodOut = start;
          if (!best || r.stop === "there" || r.turned > best.r.turned) best = { r, m: turns.get(j0) };
          if (r.stop === "there") break;
        }
        turns.delete(j0); if (best.m) turns.set(j0, best.m); thumbBase = best.r;
      }
      // a thumb that is not folded across (the pistol's, high on the frame) also stands out of a thick grip first, and
      // keeps its base where that leaves it
      if (f === "thumb" && !placed && !recipe.thumbBase && propOb && recipe.thumbOpen !== undefined && BRK !== "thumbinside") { const st = standThumbOut(body, shape, turns, propOb, recipe.thumbOpen, eps, true); if (st) thumbBase = { stoodOut: st, turned: 0, stop: "stood out" }; }
      const F = shape.fingers[f], lim = F.joints.map((_, k) => BRK === "nolimit" ? 175 : Math.min(table.limits[f][k], aim[f] && aim[f][k] !== undefined ? aim[f][k] : table.limits[f][k]));
      let cur = f === "thumb" && thumbBase && thumbBase.stoodOut ? thumbBase.stoodOut.bends.slice() : F.rest.slice(); const frozen = cur.map(() => false), why = cur.map(() => "");
      const range = lim.map((l, k) => Math.max(0, l - F.rest[k])), top = Math.max(...range) || 1;
      // a held grip shares the curl over the joints as the measured hands holding that kind of thing bend them (their
      // medians, ContactPose); a fist shares it as each joint's range allows
      const ref = recipe.reference && recipe.reference[f] && BRK !== "ratioflat" ? recipe.reference[f].map((r, k) => Math.max(0, Math.min(r, range[k]))) : null;
      const refTop = ref ? Math.max(...ref) : 0; let share = ref && refTop > 0 ? ref.map(r => r / refTop) : range.map(r => r / top);
      // (in the fist's last pose the four fingers close from the knuckle first, so the whole finger comes down on the
      // handle before its tip hooks round: a hair tighter, the owner's pins on sword tries 6 and 7; break loosewrap: not)
      if (env && f !== "thumb" && BRK !== "loosewrap" && !(opts.set && opts.set[f])) share = ENV_SHARE.slice(); // (not a finger set by hand)
      // a finger set by hand (its Curl and Spread sliders): placed there, and the closing leaves it alone. Curl is the
      // share of the way from rest to the joint limits, along the grip's own curl shares
      const set = opts && opts.set && opts.set[f];
      if (set) {
        cur = setBends(F, lim, share, set.curl);
        shares[f] = share; bends[f] = cur; stops[f] = cur.map(() => "set"); spreads[f] = set.spread || 0;
        turnsFor(skel, shape, { [f]: cur }, turns, spreads); done.push(f); continue;
      }
      // a finger the recipe keeps out (the pistol's index, laid straight along the frame): its outer joints stay straight
      // (0, the AAOS extension) and only its knuckle closes, until its skin meets the prop (break indexwraps: it wraps)
      if (recipe.out && recipe.out[f] && BRK !== "indexwraps") {
        cur = [F.rest[0]].concat(F.rest.slice(1).map(() => 0)); share = cur.map((_, k) => k ? 0 : 1);
        for (let k = 1; k < cur.length; k++) { frozen[k] = true; why[k] = "out"; lim[k] = 0; }
      }
      // What this finger may meet, all measured on the skin as it is now: the palm and the thumb's base, the other
      // fingers (those already closed, the rest still at rest), and its own first bone, which a fingertip curling
      // round meets on a thick hand. Only its outer two bones are tested (the first bone's skin is joined to the palm).
      // The first bone moves with the finger, so that part is placed again in every pose tried.
      const moving = f === "thumb" ? F.bones.slice(1) : F.bones.slice(1), first = f === "thumb" ? [] : [F.bones[0]];
      const others = [].concat(...Object.keys(shape.fingers).filter(g => g !== f).map(g => shape.fingers[g].bones));
      const fixed = (BRK === "nopalmstop" ? [] : [shape.hand].concat(f === "thumb" ? [] : [ch.thumb[0]])).concat(BRK === "noneighbour" ? [] : others.filter(j => !(f !== "thumb" && j === ch.thumb[0])));
      if (f === "thumb" && BRK !== "nopalmstop") fixed.push(F.bones[0]);
      let M = skinMats(skel, H.poseWorlds(skel, turnsArray(skel, turns)));
      const obs = [];
      if (fixed.length) obs.push({ ob: obstacle(body, fixed, F.bones, M, cell) });
      // (its own first bone: every face that leads on it, met only by the last bone's skin, the fingertip)
      const selfObs = (MM) => ({ ob: obstacle(body, first, [], MM, cell), self: true });
      const tipBone = F.bones[2];
      // (and the little finger turns 8 degrees in toward the ring finger, and only the handle stops it: on a hand wide for
      // its handle, the little finger reaches the end where a pommel stands, and would rest on the pommel's edge, open,
      // instead of closing on the handle; the owner's pin on sword try 8, "close the pinky to the hilt". Its side may then
      // press a little into the pommel, as flesh does, and grip_core keeps it only to 2 mm; break pinkyopen: not)
      const pastEnd = env && f === "pinky" && BRK !== "pinkyopen" && isFinite(opts.prop.end) ? opts.prop.end : null;
      if (env && f === "pinky" && BRK !== "pinkyopen" && F.spreadAxis) spreads[f] = PINKY_IN;
      const Dc = pastEnd !== null ? nz(opts.prop.axis) : null, Cc = pastEnd !== null ? opts.prop.centre : null, sEnd = pastEnd !== null ? Math.sign(pastEnd) : 0;
      if (first.length && BRK !== "noselfstop") obs.push(selfObs(M));
      if (propOb) obs.push({ ob: propOb, prop: true });
      const test = pointsOf(body, propOb && f !== "thumb" ? F.bones : moving), movingSet = new Set(moving);
      const skip = (o, p) => (o.self && p.lead !== tipBone) || (!o.prop && !movingSet.has(p.lead));
      const restD = test.map(p => obs.map(o => skip(o, p) ? Infinity : signedDist(skinOne(p, M), o.ob)));
      // a point counts as crossing a face when its side changed while it was near: within 3 mm, or within how far it
      // moved since the last pose taken (a fingertip at the end of a tight fist moves more than that in one step)
      let prevD = restD, lastD = null, prevQ = test.map(p => skinOne(p, M)), lastQ = null; const band = 0.003 * scale;
      const boneIndex = j => F.joints.indexOf(j) >= 0 ? F.joints.indexOf(j) : (f === "thumb" ? -1 : 0);
      // the first bone (from the knuckle out) whose skin is in contact in this pose, or -1
      const touching = (b) => {
        turnsFor(skel, shape, { [f]: b }, turns, spreads); M = skinMats(skel, H.poseWorlds(skel, turnsArray(skel, turns)));
        const si = obs.findIndex(o => o.self); if (si >= 0) obs[si] = selfObs(M);
        let first = -1; lastD = test.map(() => obs.map(() => Infinity)); lastQ = [];
        test.forEach((p, i) => {
          const q = skinOne(p, M), pq = prevQ[i], mv = Math.hypot(q[0] - pq[0], q[1] - pq[1], q[2] - pq[2]), bd = Math.max(band, mv + eps); lastQ[i] = q;
          obs.forEach((o, oi) => {
            if (skip(o, p)) return;
            const r0 = restD[i][oi], d0 = prevD[i][oi], d = signedDist(q, o.ob); lastD[i][oi] = d;
            if (!isFinite(d) && !o.prop) return;
            // contact: within half a millimetre (closer than it was at rest, for skin that already touched), or the
            // point went through a face since the last pose taken (the side changed while both were near it)
            const near = Math.abs(d) < Math.min(eps, Math.abs(r0) * 0.5), crossed = o.prop ? segHits(pq, q, o.ob) : isFinite(d0) && Math.abs(d0) < bd && Math.abs(d) < bd && (d0 > 0) !== (d > 0);
            if ((near || crossed) && o.prop && pastEnd !== null && dot(sub(q, Cc), Dc) * sEnd > Math.abs(pastEnd)) return;
            if (near || crossed) { const k = Math.max(0, boneIndex(p.lead)); if (first < 0 || k < first) first = k; }
          });
        });
        return first;
      };
      const step = BRK === "bigstep" ? 10 : 2;
      if (BRK === "nofreeze" && propOb) obs.splice(obs.findIndex(o => o.prop), 1);
      for (let guard = 0; guard < 400 && frozen.some(x => !x); guard++) {
        const next = cur.map((b, k) => frozen[k] ? b : Math.min(lim[k], b + step * share[k]));
        for (let k = 0; k < next.length; k++) if (!frozen[k] && share[k] <= 0) { frozen[k] = true; why[k] = "limit"; }
        const hit = obs.length ? touching(next) : -1;
        if (hit < 0) {
          if (lastD) { prevD = lastD; prevQ = lastQ; }
          for (let k = 0; k < next.length; k++) { cur[k] = next[k]; if (!frozen[k] && cur[k] >= lim[k] - 1e-9) { frozen[k] = true; why[k] = "limit"; } }
          continue;
        }
        // back off and halve the step six times: the last free place, to a few hundredths of a degree
        let lo = 0, hi = 1, hitAt = hit;
        if (BRK !== "bigstep") for (let h = 0; h < 6; h++) {
          const mid = (lo + hi) / 2, b = cur.map((c, k) => c + (next[k] - c) * mid), t = touching(b);
          if (t < 0) { lo = mid; prevD = lastD; prevQ = lastQ; } else { hi = mid; hitAt = t; }
        } else lo = 1; // the break: takes the whole step, into the skin
        for (let k = 0; k < cur.length; k++) cur[k] = cur[k] + (next[k] - cur[k]) * lo;
        for (let k = 0; k <= Math.min(hitAt, cur.length - 1); k++) if (!frozen[k]) { frozen[k] = true; why[k] = "touch"; }
      }
      shares[f] = share; bends[f] = cur; stops[f] = why; turnsFor(skel, shape, { [f]: cur }, turns, spreads); done.push(f);
    }
    const out = { recipe: recipeId, side, bends, rest, stops, turns, shape, thumbBase, shares, spreads };
    if (propOb) out.fit = fitScore(body, shape, turns, propOb, eps);
    return out;
  }
  // where the thumb's first bone points in the palm's frame: [palmar, side] in degrees (as tools/measure_contactpose.py
  // measures real hands: palmar = out of the palm toward the side the fingers curl to, side = away from the index
  // knuckle line toward the thumb)
  function thumbBaseAngles(skel, shape, W) {
    const hd = j => head(W[j]), F = shape.fingers, x = nz(sub(hd(F.index.bones[0]), hd(shape.hand))), n = shape.normal;
    let y = nz(cross(n, x)); if (dot(sub(hd(F.thumb.bones[0]), hd(shape.hand)), y) < 0) y = mulv(y, -1);
    const m = nz(sub(hd(F.thumb.bones[1]), hd(F.thumb.bones[0])));
    return { x, y, n, m, palmar: Math.asin(Math.max(-1, Math.min(1, dot(m, n)))) / DEG, side: Math.atan2(dot(m, y), dot(m, x)) / DEG };
  }
  // The fist's thumb base. Its first bone keeps the palmar angle measured hands reach (their 95th percentile), and turns
  // across the palm until the thumb's own bending plane passes over the middle bones of the closed index and middle
  // fingers (where a fist's thumb lies: the owner, 4 Dec; well inside the thumb's normal reach, the Kapandji opposition test).
  // It turns there in 2 degree steps and stops early where the thumb's skin meets the fingers or the palm. The thumb's
  // own two joints then bend down until they touch. Returns what it did.
  // On a thick handle the resting thumb can already be inside it when the handle meets the palm (the owner's 58 mm
  // mallet: 3.5 mm in, docs/findings.md 15), and closing cannot take it out. A real thumb stands out of the way first:
  // its first bone turns back toward the palm's plane, 2 degrees at a time, keeping its side angle, until none of the
  // thumb's skin is inside the prop (a millimetre clear), at most down to `least` degrees out of the palm (the least
  // measured hands hold, their 5th percentile). Returns { dir, palmar, clear } or null when the thumb is clear at rest.
  function standThumbOut(body, shape, turns, propOb, least, eps, keep) {
    const skel = body.skel, F = shape.fingers, j = F.thumb.bones[0]; turns.delete(j);
    const W0 = H.poseWorlds(skel, turnsArray(skel, turns)), a0 = thumbBaseAngles(skel, shape, W0), test = pointsOf(body, F.thumb.bones);
    const inside = () => { const M = skinMats(skel, H.poseWorlds(skel, turnsArray(skel, turns))); let worst = Infinity; for (const q of test) { const d = signedDist(skinOne(q, M), propOb) * (propOb.outward || 1); if (isFinite(d) && d < worst) worst = d; } return worst; };
    const d0 = inside(); if (!(d0 < eps)) return null;
    // first the thumb's own two joints straighten (the Open hand's 0, the AAOS extension), then its base turns
    const open = F.thumb.rest.map(r => Math.min(r, 0)); turnsFor(skel, shape, { thumb: open }, turns);
    const s = a0.side * DEG, dirOf = pal => nz(add(add(mulv(a0.x, Math.cos(pal * DEG) * Math.cos(s)), mulv(a0.y, Math.cos(pal * DEG) * Math.sin(s))), mulv(a0.n, Math.sin(pal * DEG))));
    let out = null;
    for (let pal = a0.palmar - 2; ; pal = Math.max(least, pal - 2)) {
      const dir = dirOf(pal), c = cross(a0.m, dir), t = Math.acos(Math.max(-1, Math.min(1, dot(a0.m, dir)))) / DEG;
      if (len(c) > 1e-9) turns.set(j, turnMatrix(nz(toLocal(skel.world[j], nz(c))), t));
      const d = inside(); out = { dir, palmar: pal, from: a0.palmar, inside: -Math.min(0, d0), clear: d, bends: open };
      if (d >= eps || pal <= least) break;
    }
    if (!keep) turns.delete(j); return out;
  }
  // A fist's thumb round a handle (the owner's review of stage 7: "the thumb wraps tight by going above the index finger").
  // The fingers are closed on the handle first. The thumb's first bone is then set, not swept: of the directions it can
  // take (out of the palm from the least measured hands hold to its clinical limit, and across), turned on its own length
  // (up to 60 degrees either way: the thumb's column turns as it opposes, Kapandji's opposition; each figure's rig sets
  // its own resting twist, so both ways are tried), with its two joints part bent, the poses that leave none of its skin
  // in the prop, the palm or the fingers, and of them the one that puts its tip nearest the middle bone of the closed index
  // finger (a real thumb lifts over the handle to get there). It is found by a coarse grid (not turned), then each of the best four
  // slid toward the goal one setting at a time while it stays clear (break thumbroll: no turn on its length; the man's
  // thumb then stops about 3 cm short on a plain 32 mm handle). Its two joints then close as before, down onto the finger
  // or the handle, stopping where they touch. (Clear: within a fifth of a
  // millimetre of the prop's faces, and within 2 mm of the fingers' skin, soft against soft as a pressed thumb is.) Returns { m, open, palmar,
  // side, roll, dist } or null when no direction is clear.
  function wrapThumb(body, side, shape, turns, propOb, recipe, eps, cell, table, axis, centre, goalAt, onto) {
    const skel = body.skel, F = shape.fingers, j = F.thumb.bones[0], worlds = () => H.poseWorlds(skel, turnsArray(skel, turns));
    const open = F.thumb.rest.map(r => Math.min(r, 0)); turns.delete(j); turnsFor(skel, shape, { thumb: open }, turns);
    const W0 = worlds(), a0 = thumbBaseAngles(skel, shape, W0), M0 = skinMats(skel, W0);
    // (wrapping the other way, with the handle's centre given, the fist's last pose: the thumb's end goes over the handle
    // just past the index finger's last bone, toward its side and out by the handle's skin, as in the owner's photos and
    // pins on sword tries 6 to 8; break thumbsameway: the thumb goes to the index finger's middle bone, the old way)
    const wrap = !!(centre && axis && BRK !== "thumbsameway"), sc = shape.width / 0.08;
    const goalPts = pointsOf(body, [F.index.bones[wrap ? 2 : 1]]).map(q => skinOne(q, M0)); if (!goalPts.length) return null;
    let goal = goalPts.reduce((c, q) => add(c, mulv(q, 1 / goalPts.length)), [0, 0, 0]);
    if (wrap && BRK !== "thumbshort") { const Da = nz(axis), ti = Math.sign(dot(sub(head(W0[F.index.bones[0]]), head(W0[F.pinky.bones[0]])), Da)) || 1, w = sub(goal, centre), r = sub(w, mulv(Da, dot(w, Da)));
      goal = add(add(goal, mulv(Da, ti * ENV_ALONG * sc)), mulv(nz(r), ENV_OUT * sc)); }
    // (or a goal given, with `onto`, a cost for where the thumb lies: grip_core's fist opened on a thick handle)
    if (goalAt) goal = goalAt;
    const Dn = axis ? nz(axis) : null;
    // (the other way round: seen down the handle, the fingers wrap from the index knuckle over to the index finger's
    // middle joint; the thumb's last bone must lie outside that arc, the side the fingers leave open, between the thumb's
    // base and the index finger's middle joint going the other way)
    const ang0 = (() => { if (!wrap) return null;
      const rad = p => { const w = sub(p, centre); return sub(w, mulv(Dn, dot(w, Dn))); }, e1 = nz(rad(head(W0[F.index.bones[0]]))), e2 = cross(Dn, e1);
      const raw = p => { const r = rad(p); return Math.atan2(dot(r, e2), dot(r, e1)) / DEG; }, sg = Math.sign(raw(head(W0[F.index.bones[1]]))) || 1;
      const at = p => raw(p) * sg, it = body.hands[side].tips.index, im = it && body.meshes.find(x => x.name === it.mesh);
      return { at, base: at(head(W0[F.thumb.bones[0]])), pip: at(head(W0[F.index.bones[1]])), itip: im ? at(skinOne({ m: im, v: it.v }, M0)) : at(head(W0[F.index.bones[2]])) }; })();
    const openSide = p => { const t = ang0.at(p); return !(t > ang0.base && t < ang0.pip); };
    const others = [].concat(...["index", "middle", "ring", "pinky"].map(g => F[g].bones));
    const obs = obstacle(body, [shape.hand].concat(others), F.thumb.bones, M0, cell);
    const all = pointsOf(body, F.thumb.bones), outer = new Set(F.thumb.bones.slice(1)), tipT = body.hands[side].tips.thumb;
    const tipM = tipT && body.meshes.find(x => x.name === tipT.mesh); if (!tipM) return null;
    const ROLL = BRK === "thumbroll" ? 0 : 60, lo = recipe.thumbOpen !== undefined ? recipe.thumbOpen : 0, top = (recipe.thumbBaseMax || 70) + (wrap && BRK !== "thumbshort" ? ENV_PALMAR : 0);
    const dirOf = (pal, sd) => nz(add(add(mulv(a0.x, Math.cos(pal * DEG) * Math.cos(sd * DEG)), mulv(a0.y, Math.cos(pal * DEG) * Math.sin(sd * DEG))), mulv(a0.n, Math.sin(pal * DEG))));
    const mm = (A, B) => { const o = new Array(16).fill(0); for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { let v = 0; for (let q = 0; q < 4; q++) v += A[q * 4 + i] * B[k * 4 + q]; o[k * 4 + i] = v; } return o; };
    const place = (pal, sd, rl) => { const dir = dirOf(pal, sd), c = cross(a0.m, dir), t = Math.acos(Math.max(-1, Math.min(1, dot(a0.m, dir)))) / DEG;
      let A = len(c) > 1e-9 ? turnMatrix(nz(toLocal(skel.world[j], nz(c))), t) : null; if (rl) { const R = turnMatrix(nz(toLocal(skel.world[j], a0.m)), rl); A = A ? mm(A, R) : R; }
      if (A) turns.set(j, A); else turns.delete(j); };
    // (the thumb held open, or partly bent as a thumb reaching round a handle is: then its joints go on from there)
    const lim = recipe.thumbBase && table ? table.limits.thumb : [50, 80], bendsSet = [open, [Math.max(open[0], 0.4 * lim[0]), 0.3 * lim[1]], [Math.max(open[0], 0.7 * lim[0]), 0.6 * lim[1]]];
    let best = null;
    // a pose: [palmar, side, roll, the thumb's two joint bends]; its tip's distance to the goal, or Infinity where the
    // thumb is inside the prop or deep in the fingers (every skin point of the thumb is tried; a pose no nearer than
    // `bound` is not tried at all)
    const evalAt = (v, bound) => { turnsFor(skel, shape, { thumb: [v[3], v[4]] }, turns); place(v[0], v[1], v[2]); const Wv = worlds(), M = skinMats(skel, Wv);
      if (ang0 && !openSide(head(Wv[F.thumb.bones[2]]))) return Infinity;
      // (on a thick handle, seen down it, the thumb's tip stays on the side where the fingertips are, nearer round the
      // handle to the index fingertip than to the index knuckle, and its last joint not far over toward the knuckle: it
      // comes toward the fingers' tips as on a thin handle, never over the knuckles' side, the owner's review of mallet
      // tries 1 and 2, 5 Dec; break thumbknuckles: not held)
      // (a hand too small to reach that far round, the boy's on a 60 mm handle: then the tip and the last joint only stay
      // on the arc from the thumb's base the other way round to the index fingertip, the tip further along it than the
      // joint: it goes as far toward the fingertips as it reaches, the gap wider)
      if (ang0 && onto && BRK !== "thumbknuckles") { const dA = (x, y) => Math.abs(((x - y) % 360 + 540) % 360 - 180), at = ang0.at(skinOne({ m: tipM, v: tipT.v }, M)), ai = ang0.at(head(Wv[F.thumb.bones[2]]));
        if (wide) { const g = x => ((ang0.base - x) % 360 + 360) % 360, gi = g(ang0.itip); if (!(g(at) < gi && g(ai) < gi && g(at) > g(ai))) return Infinity; }
        else if (!(dA(at, ang0.itip) < dA(at, 0) && dA(ai, ang0.itip) < dA(ai, 0) + 30)) return Infinity; }
      const tp = skinOne({ m: tipM, v: tipT.v }, M), d = len(sub(tp, goal)) + (onto ? onto(head(Wv[F.thumb.bones[2]]), tp) : 0); if (bound !== undefined && d >= bound) return Infinity;
      for (const q of all) { const p = skinOne(q, M), a = signedDist(p, propOb) * (propOb.outward || 1), b = outer.has(q.lead) ? signedDist(p, obs) : Infinity; if ((isFinite(a) && a < -0.0002) || (isFinite(b) && b < -0.002)) return Infinity; }
      return d; };
    // (round a thick handle the thumb may turn further: 15 degrees more out of the palm, 60 more to the side, 30 more on
    // its own length)
    const loV = [lo, -80, -ROLL - (onto ? 30 : 0), open[0], open[1]], hiV = [top + (onto ? 15 : 0), a0.side + (ang0 ? (onto ? 60 : 30) : 0), ROLL + (onto ? 30 : 0), lim[0], lim[1]];
    // starts: a coarse grid with no roll; then each of the best four (eight) slides toward the goal, one setting at a time, as
    // far as the thumb stays clear (the roll: the thumb turns on its own length as it crosses the palm)
    let starts = [], wide = false;
    // (the other way round, few directions are clear of the handle and on the open side: a finer grid, turned on the
    // thumb's own length too, with three more bends, and twice the starts)
    const gs = ang0 ? 6 : 12, nS = ang0 ? 8 : 4, rolls = ang0 && ROLL ? [-60, -40, -20, 0, 20, 40, 60] : [0];
    const bendsAll = ang0 ? bendsSet.concat([[open[0], 0.6 * lim[1]], [Math.max(open[0], 0.4 * lim[0]), 0.9 * lim[1]], [Math.max(open[0], 0.8 * lim[0]), 0.9 * lim[1]]]) : bendsSet;
    const grid = () => { for (const rl0 of rolls) for (const bb of bendsAll) for (let pal = lo; pal <= top + 1e-9; pal += gs) for (let sd = hiV[1]; sd >= -80; sd -= gs) { const v = [pal, sd, rl0, bb[0], bb[1]], d = evalAt(v, starts.length >= nS ? starts[nS - 1].d : undefined); if (isFinite(d)) { starts.push({ v, d }); starts.sort((x, y) => x.d - y.d); } } };
    grid(); if (!starts.length && onto && ang0) { wide = true; grid(); }
    for (const st of starts.slice(0, nS)) { let v = st.v.slice(), d = st.d, step = [8, 8, 16, 12, 12];
      while (step[0] >= 2) { let moved = false;
        for (let k = 0; k < 5; k++) for (const sg of [1, -1]) { const w = v.slice(); w[k] = Math.max(loV[k], Math.min(hiV[k], w[k] + sg * step[k])); if (w[k] === v[k]) continue; const e = evalAt(w, d); if (e < d) { v = w; d = e; moved = true; } }
        if (!moved) step = step.map(x => x / 2); }
      if (!best || d < best.dist) best = { pal: v[0], sd: v[1], rl: v[2], dist: d, bends: [v[3], v[4]] }; }
    if (!best) { turns.delete(j); turnsFor(skel, shape, { thumb: F.thumb.rest }, turns); return null; }
    turnsFor(skel, shape, { thumb: best.bends }, turns); place(best.pal, best.sd, best.rl); const dist = len(sub(skinOne({ m: tipM, v: tipT.v }, skinMats(skel, worlds())), goal)); return { m: turns.get(j), open: best.bends, palmar: best.pal, side: best.sd, roll: best.rl, dist, wide };
  }
  function foldThumbBase(body, shape, palmar, turns, eps, cell, propOb, start, onto) {
    const skel = body.skel, F = shape.fingers, j = F.thumb.bones[0], j2 = F.thumb.bones[1];
    const worlds = () => H.poseWorlds(skel, turnsArray(skel, turns)), W0 = worlds(), a0 = thumbBaseAngles(skel, shape, W0);
    // the place the thumb lies on: the middle bone of the closed index finger (its skin's centre: a fist's thumb wraps
    // tight over the index finger, the owner's review of stage 7); with the index kept out (the pistol's, along the frame),
    // the middle and ring fingers', round the far side of the grip
    const M0 = skinMats(skel, W0), mid = pointsOf(body, (onto || ["index"]).map(g => F[g].bones[1])).map(q => skinOne(q, M0));
    const goal = mid.reduce((c, q) => add(c, mulv(q, 1 / mid.length)), [0, 0, 0]);
    const p = palmar * DEG, dirOf = sd => nz(add(add(mulv(a0.x, Math.cos(p) * Math.cos(sd * DEG)), mulv(a0.y, Math.cos(p) * Math.sin(sd * DEG))), mulv(a0.n, Math.sin(p))));
    // the first bone's direction a fraction of the way from where it starts (at rest, or stood out of a thick handle) to
    // `want`, and the turn from rest that gives it
    const from = start ? start.dir : a0.m;
    const slerp = (u, w, frac) => { if (frac >= 1 - 1e-12) return w; const c = cross(u, w), t = Math.acos(Math.max(-1, Math.min(1, dot(u, w)))); if (len(c) < 1e-9 || t < 1e-9) return u; const T = turnMatrix(nz(c), t * frac / DEG); return nz([T[0] * u[0] + T[4] * u[1] + T[8] * u[2], T[1] * u[0] + T[5] * u[1] + T[9] * u[2], T[2] * u[0] + T[6] * u[1] + T[10] * u[2]]); };
    const ang = (u, w) => Math.acos(Math.max(-1, Math.min(1, dot(u, w)))) / DEG;
    // (the way there: straight, or by way of `via`, a direction lifted out of the palm, when the straight way is barred)
    let via = null;
    const between = (want, frac) => { if (!via) return slerp(from, want, frac); const a1 = ang(from, via), a2 = ang(via, want), k = a1 / Math.max(1e-9, a1 + a2); return frac < k ? slerp(from, via, frac / k) : slerp(via, want, (frac - k) / Math.max(1e-9, 1 - k)); };
    const turnTo = (want, frac) => { const to = between(want, frac), c = cross(a0.m, to); if (len(c) < 1e-9) { turns.delete(j); return 0; } const t = Math.acos(Math.max(-1, Math.min(1, dot(a0.m, to)))) / DEG; turns.set(j, turnMatrix(nz(toLocal(skel.world[j], nz(c))), t)); return t; };
    const hingeLocal = nz(toLocal(skel.world[j2], F.thumb.axis));
    // how far the goal sits off the thumb's bending plane, with the base turned to this side angle
    const off = sd => { turnTo(dirOf(sd), 1); const W = worlds(), c = axes(W[j2]), ax = nz(add(add(mulv(c[0], hingeLocal[0]), mulv(c[1], hingeLocal[1])), mulv(c[2], hingeLocal[2]))); return dot(sub(goal, head(W[j2])), ax); };
    let lo = -80, hi = a0.side, flo = off(lo), fhi = off(hi), sd = hi;
    if ((flo > 0) !== (fhi > 0)) { for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2, fm = off(m); if ((fm > 0) === (flo > 0)) { lo = m; flo = fm; } else { hi = m; fhi = fm; } } sd = (lo + hi) / 2; }
    else sd = Math.abs(flo) < Math.abs(fhi) ? lo : hi;
    const want = dirOf(sd);
    // turn there in steps, stopping where the thumb's skin meets the fingers or the palm
    const others = [].concat(...["index", "middle", "ring", "pinky"].map(g => F[g].bones));
    const test = pointsOf(body, F.thumb.bones.slice(1)), band = 0.003 * shape.width / 0.08;
    turns.delete(j); const obs = obstacle(body, [shape.hand].concat(others), F.thumb.bones, M0, cell);
    // (the baselines are taken where the thumb starts: at rest, or stood out of the handle)
    if (start) turnTo(want, 0); const Ms = start ? skinMats(skel, worlds()) : M0;
    const pr0 = propOb ? test.map(q => signedDist(skinOne(q, Ms), propOb)) : null; let pq0 = propOb ? test.map(q => skinOne(q, Ms)) : null, pqLast = null;
    const onProp = M => { if (!propOb) return false; pqLast = test.map(q => skinOne(q, M)); return pqLast.some((q, i) => { const d = signedDist(q, propOb); return (isFinite(d) && Math.abs(d) < Math.min(eps, Math.abs(pr0[i]) * 0.5)) || segHits(pq0[i], q, propOb); }); };
    const r0 = test.map(q => signedDist(skinOne(q, Ms), obs)); let total = Math.acos(Math.max(-1, Math.min(1, dot(from, want)))) / DEG;
    let over = !!propOb && BRK !== "thumbblocked";
    let prev = r0, last = null;
    const hits = t => { turnTo(want, total > 1e-9 ? t / total : 0); const M = skinMats(skel, worlds()); last = test.map(q => signedDist(skinOne(q, M), obs)); if (!over && onProp(M)) return true; return last.some((d, i) => isFinite(d) && (Math.abs(d) < Math.min(eps, Math.abs(r0[i]) * 0.5) || (isFinite(prev[i]) && Math.abs(prev[i]) < band && Math.abs(d) < band && (prev[i] > 0) !== (d > 0)))); };
    const pqStart = pq0;
    const sweep = () => { let t = 0, stop = "there"; prev = r0; pq0 = pqStart;
      while (t < total - 1e-9) {
        const nx = Math.min(total, t + 2);
        if (!hits(nx)) { t = nx; prev = last; if (pqLast) pq0 = pqLast; continue; }
        let lo2 = t, hi2 = nx; for (let h = 0; h < 6; h++) { const m = (lo2 + hi2) / 2; if (hits(m)) hi2 = m; else { lo2 = m; prev = last; if (pqLast) pq0 = pqLast; } }
        t = lo2; stop = "touch"; break;
      }
      return { t, stop }; };
    // the thumb goes over a handle in the fist, as a real one lifts over it (the owner's fist photos, stage 7 review): its
    // path is not stopped by the prop, only where it ends must be clear of it: it backs off 2 degrees at a time until it is.
    // If that leaves it under 10 degrees across, it goes as before: the prop stops it on the way (break thumbblocked: always so, and it lies along the handle)
    let { t, stop } = sweep();
    // barred at once by the closed fingers (a fist's index finger lies just where the thumb would cross): it lifts out of
    // the palm first (35 degrees more palmar), then comes down over them (break thumbblocked: it does not)
    if (over && stop === "touch" && t < 10) { const np = nz(sub(a0.n, mulv(from, dot(from, a0.n)))); via = nz(add(mulv(from, Math.cos(35 * DEG)), mulv(np, Math.sin(35 * DEG))));
      total = ang(from, via) + ang(via, want); const r = sweep(); if (r.t > t + 5) { t = r.t; stop = r.stop; } else { via = null; total = ang(from, want); } }
    if (over) { const all = pointsOf(body, F.thumb.bones), inProp = tt => { turnTo(want, total > 1e-9 ? tt / total : 0); const M = skinMats(skel, worlds()); return all.some(q => { const d = signedDist(skinOne(q, M), propOb) * (propOb.outward || 1); return isFinite(d) && d < eps; }); };
      if (t > 0 && inProp(t)) { let b = t; while (b > 0 && inProp(b)) b = Math.max(0, b - 2);
        if (b >= 10) { t = b; stop = "clear of the prop"; } else { over = false; ({ t, stop } = sweep()); } } }
    turnTo(want, total > 1e-9 ? t / total : 0); const a1 = thumbBaseAngles(skel, shape, worlds());
    return { from: [a0.palmar, a0.side], to: [a1.palmar, a1.side], aimSide: sd, turned: t, stop, over };
  }
  // a finger set by hand: Curl (0 straight as it rests, 1 at the joint limits) shared over its joints as the grip shares it
  function setBends(F, lim, share, curl) { return F.rest.map((r, k) => r + Math.max(0, lim[k] - r) * share[k] * Math.max(0, Math.min(1, curl))); }
  // the same, on its own, for the page's sliders and the fingertip drag: only this finger's bones change
  function planOf(body, side, recipeId, table, f) {
    const shape = body.__shapes && body.__shapes[side] || ((body.__shapes = body.__shapes || {})[side] = handShape(body, side)), recipe = recipeOf(table, recipeId), F = shape.fingers[f];
    const aim = recipe.toward && typeof recipe.toward === "object" ? recipe.toward : table.activeRange;
    const lim = F.joints.map((_, k) => Math.min(table.limits[f][k], aim[f] && aim[f][k] !== undefined ? aim[f][k] : table.limits[f][k]));
    const range = lim.map((l, k) => Math.max(0, l - F.rest[k])), top = Math.max(...range) || 1;
    const ref = recipe.reference && recipe.reference[f] ? recipe.reference[f].map((r, k) => Math.max(0, Math.min(r, range[k]))) : null, refTop = ref ? Math.max(...ref) : 0;
    const share = ref && refTop > 0 ? ref.map(r => r / refTop) : range.map(r => r / top);
    return { shape, F, lim, share };
  }
  function setFinger(body, side, recipeId, table, f, curl, spread, turns) {
    const { shape, F, lim, share } = planOf(body, side, recipeId, table, f), bends = setBends(F, lim, share, curl);
    turnsFor(body.skel, shape, { [f]: bends }, turns, { [f]: spread || 0 }); return bends;
  }
  // the Curl a finger's bends come to (the slider's starting place): along its most-bent share
  function curlOf(body, side, recipeId, table, f, bends) {
    const { F, lim, share } = planOf(body, side, recipeId, table, f); let k = share.indexOf(Math.max(...share)); const span = Math.max(1e-9, (lim[k] - F.rest[k]) * share[k]);
    return Math.max(0, Math.min(1, (bends[k] - F.rest[k]) / span));
  }
  // where a fingertip's skin is in a pose (the page's drag)
  function tipAt(body, side, f, turns) {
    const t = body.hands[side].tips[f]; if (!t) return null; const m = body.meshes.find(x => x.name === t.mesh); if (!m) return null;
    return skinOne({ m, v: t.v }, skinMats(body.skel, H.poseWorlds(body.skel, turnsArray(body.skel, turns))));
  }
  function clampLimit(table, f, k, b) { return BRK === "overlimit" ? b : Math.min(b, table.limits[f][k]); }

  // The fit score once the fingers have closed on a prop: which fingers touch it (any skin within 1 mm), how deep any
  // finger skin sits inside it (a point within 4 mm of a face, on its inner side), the gap of each finger, and the
  // palm's gap.
  function fitScore(body, shape, turns, propOb, eps) {
    const skel = body.skel, M0 = skinMats(skel, H.poseWorlds(skel, new Array(skel.count))), M = skinMats(skel, H.poseWorlds(skel, turnsArray(skel, turns)));
    const out = { touch: {}, gap: {}, deepest: 0 };
    for (const f of FINGERS) {
      const F = shape.fingers[f]; let gap = Infinity;
      for (const p of pointsOf(body, F.bones)) {
        const q = skinOne(p, M), sd = signedDist(q, propOb) * (propOb.outward || 1), d = Math.abs(sd); if (d < gap) gap = d;
        if (sd < 0 && d < 0.004 && d > out.deepest) { out.deepest = d; out.deepAt = { finger: f, bone: F.bones.indexOf(p.lead), mesh: p.m.name, v: p.v }; }
      }
      out.gap[f] = gap; out.touch[f] = gap <= 1.5 * eps; // the closing stops on the last free place, within a millimetre
    }
    let palm = Infinity; for (const p of pointsOf(body, [shape.hand])) { const d = Math.abs(signedDist(skinOne(p, M0), propOb)); if (d < palm) palm = d; }
    out.palmGap = palm; return out;
  }
  // the skin of one hand's fingers in a pose (for the checks and the page's lit points)
  function fingerSkin(body, side, turns) {
    const skel = body.skel, ch = body.hands[side].chains, joints = [].concat(...Object.values(ch));
    const M = skinMats(skel, H.poseWorlds(skel, turnsArray(skel, turns || new Map())));
    return pointsOf(body, joints).map(p => ({ lead: p.lead, mesh: p.m.name, v: p.v, at: skinOne(p, M) }));
  }
  // how deep any of a hand's finger skin sits inside its palm or another finger (the fit check): the deepest
  // crossing compared with rest, in the file's units
  function deepest(body, side, turns) {
    const skel = body.skel, shape = handShape(body, side), ch = body.hands[side].chains, scale = shape.width / 0.08, cell = 0.006 * scale;
    const M0 = skinMats(skel, H.poseWorlds(skel, new Array(skel.count))), M = skinMats(skel, H.poseWorlds(skel, turnsArray(skel, turns)));
    let worst = 0, where = null;
    for (const f of ["index", "middle", "ring", "pinky"]) {
      const F = shape.fingers[f], palm = obstacle(body, [shape.hand, ch.thumb[0]], F.bones, M, cell), palm0 = obstacle(body, [shape.hand, ch.thumb[0]], F.bones, M0, cell);
      for (const p of pointsOf(body, F.bones.slice(1))) {
        const r = signedDist(skinOne(p, M0), palm0), d = signedDist(skinOne(p, M), palm);
        if (isFinite(r) && isFinite(d) && r > 0 && d < 0 && -d > worst) { worst = -d; where = f; }
      }
    }
    return { depth: worst, finger: where };
  }

  // a 3x3 turn as a quaternion [x, y, z, w]
  function quatOf(m) {
    const c = axes(m), m00 = c[0][0], m10 = c[0][1], m20 = c[0][2], m01 = c[1][0], m11 = c[1][1], m21 = c[1][2], m02 = c[2][0], m12 = c[2][1], m22 = c[2][2];
    const tr = m00 + m11 + m22; let x, y, z, w;
    if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; w = s / 4; x = (m21 - m12) / s; y = (m02 - m20) / s; z = (m10 - m01) / s; }
    else if (m00 > m11 && m00 > m22) { const s = Math.sqrt(1 + m00 - m11 - m22) * 2; w = (m21 - m12) / s; x = s / 4; y = (m01 + m10) / s; z = (m02 + m20) / s; }
    else if (m11 > m22) { const s = Math.sqrt(1 + m11 - m00 - m22) * 2; w = (m02 - m20) / s; x = (m01 + m10) / s; y = s / 4; z = (m12 + m21) / s; }
    else { const s = Math.sqrt(1 + m22 - m00 - m11) * 2; w = (m10 - m01) / s; x = (m02 + m20) / s; y = (m12 + m21) / s; z = s / 4; }
    const l = Math.hypot(x, y, z, w); return [x / l, y / l, z / l, w / l];
  }
  // the clip's keys: for each turned bone, its node and the local rotation it takes (its rest rotation, then the turn)
  function clipKeys(body, turns) {
    const skel = body.skel, json = body.g.json, out = [];
    for (const [j, T] of turns) {
      if (/_twist_|^h_/.test(skel.names[j])) continue; // (turned for the page's own look; the game works these out)
      const node = skel.nodes[j], L = G.nodeLocal(json.nodes[node]);
      out.push({ node, bone: skel.names[j], rotation: quatOf(BRK === "clipframe" ? G.mul(T, L) : G.mul(L, T)) });
    }
    // the breaks: a twist or a helper bone keyed too (only main bones may be)
    for (const [brk, re] of [["keytwist", /^upperarm_twist_01_r$/], ["keyhelper", /^h_/]]) if (BRK === brk) {
      const j = skel.names.findIndex(n => re.test(n)); if (j >= 0) out.push({ node: skel.nodes[j], bone: skel.names[j], rotation: quatOf(G.nodeLocal(json.nodes[skel.nodes[j]])) });
    }
    return out.sort((a, b) => a.node - b.node);
  }

  // the grip as data, for the file's extras and grip.json: each posed hand's grip, bends and the turns the clip holds
  function describe(body, poses) {
    const out = { tool: "MeshGrip", version: 1, hands: {} };
    for (const s of ["r", "l"]) {
      const p = poses && poses[s]; if (!p) continue;
      const keys = clipKeys(body, BRK === "jsonstale" ? new Map() : p.turns);
      out.hands[s] = { grip: p.recipe, bends: p.bends, units: "degrees from straight, measured against the hand's own shape; fingers [MCP, PIP, DIP], thumb [MCP, IP]",
        turns: keys.map(k => ({ bone: k.bone, rotation: k.rotation.map(x => Math.round(x * 1e7) / 1e7) })) };
    }
    return out;
  }
  // a table's problems: a recipe without a source, a limit without one
  function tableProblems(table) {
    const out = [], known = new Set(Object.keys(table.sources).concat(["limits", "contactpose"]));
    for (const r of table.recipes) {
      if (r.missing) continue;
      const src = (r.source || "").split(/[ (]/)[0];
      if (BRK !== "nosource" && !known.has(src)) out.push(r.id + " has no source");
    }
    for (const f in table.limits) table.limits[f].forEach((l, k) => { const s = table.limitSources[f] && table.limitSources[f][k]; if (!(l > 0) || !known.has(s === "contactpose_p95" ? "contactpose_p95" : s)) out.push(f + " limit " + k + " has no source"); });
    return out;
  }

  const api = { wrapThumb, setFinger, curlOf, tipAt, propObstacle, segHits, fitScore, skinOne, describe, tableProblems, handShape, turnsFor, turnsArray, poseHand, fingerSkin, deepest, clipKeys, quatOf, turnMatrix, hingeAngle, signedDist, obstacle, FINGERS };
  if (isNode) module.exports = api;
  if (root) root.PoseCore = api;
})(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : this);
