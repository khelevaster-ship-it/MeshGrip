// A fist on a handle (hands stage 6, the owner's approved sword try 4, 16 Dec): the handle is laid along the palm's
// knuckle creases, each finger's three joints are searched together for the pose whose three bones all lie closest to
// the handle, and the thumb comes over the fingers to rest on the middle finger's middle bone. Taken from the owner's
// own photos of his hand round two cylinders (grips/reference/owner_cylinder_grips.md): the fingers stack with no gaps,
// each wraps fully, the handle runs in the creases where the fingers meet the palm, the thumb lies over the middle bones.
// Pure numbers: no three.js.
//   hold(body, side, prop, opts) -> { M, tris, angles, turns, pose (the page's: turns, stops, fit.touch), thick, seat, gaps, thumbOff, thumbGaps, ms }
//     opts: { pistol, shield (true), firm (how hard the thumb is laid onto the handle: 1 as the sword's; asked for, it is searched from
//             several poses), wrap (0 the thumb over the fingers, 1 round the handle above them; without it, by the
//             handle's thickness), at ({ c, d, thick }: hold the prop here, not at its handle's middle) }
//   ready(body, side) -> true for the new hands (the palm's two bones on that side)
//     prop: { P (Float32Array or [[x,y,z]], the prop's own points), tris (flat corners, 9 a face, same frame),
//             handle (point indices of its Handle piece) }
//   measure(body, side, turns, tris) -> { inside, deepest, stretch, over2, turned, byBone }   the hard checks
// MESHGRIP_BREAK names: squareseat noclear nofit nothumbfit thumbindex edgeroll pistolseat pistolflat nopistolindex shieldacross shieldtilt shieldends bosssolid axeback indexout hollow indexhover cracks flattip thumbthrough noguess fistsize silent strictouch bareglove nobody nocloth noslide
(function fistCoreSource(root) {
  "use strict";
  const BRK = (typeof process !== "undefined" && process.env && process.env.MESHGRIP_BREAK) || (root && root.MESHGRIP_BREAK) || "";
  const isNode = typeof module !== "undefined" && module.exports;
  const G = isNode ? require("./glb_core.js") : root.GlbCore, H = isNode ? require("./hand_core.js") : root.HandCore, P = isNode ? require("./pose_core.js") : root.PoseCore;
  const HF = isNode ? require("./hand_frames.js") : root.HandFrames, HM = isNode ? require("./hand_model.js") : root.HandModel, C = isNode ? require("./prop_core.js") : root.PropCore;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sc = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]), nz = a => sc(a, 1 / (len(a) || 1)), perp = (v, d) => sub(v, sc(d, dot(v, d)));
  const FING = ["index", "middle", "ring", "pinky"];
  // the numbers, in hand lengths (wrist to the middle knuckle) where they are distances; found on the man (hand length
  // 90.4 mm) in the search behind try 4 and approved by the owner (16 Dec, 20:50 UTC)
  const K = {
    crease: 12 / 90.4,   // the handle's line this far toward the wrist from the knuckles' line (the palm's creases)
    out: 0.22,           // where the handle's middle starts, off the palm's plane, before it is pushed clear of the palm
    along: 6 / 90.4,     // the handle's middle this far past the knuckles' middle toward the index finger
    press: 2 / 90.4,     // skin may press this deep into the handle (finger pads flatten on a tight grip)
    thumbOut: 9 / 90.4,  // the thumb's tip aims this far out from the middle finger's middle bone, over the fingers
    even: 24,            // the index finger's first joint closes at most this many degrees behind the middle finger's
    // the nested seat (the owner, 22 Dec: the thumb and the palm must close round handles), found by a search over 24
    // seats on the man and checked on the boy: the handle's line this far toward the wrist (less for a thicker handle),
    // its thumb end tipped into the palm (dip, degrees), then moved in until the palm is pressed by nestPress; the thumb
    // laid on it as on the approved shaft (firm, wrap); no skin deeper than nestDeep, or the next seat is tried
    firm: 2, wrap: 0.4, dip: 4, nestMax: 0.23, nestThick: 0.1, nestStep: 0.04, nestTries: 2, nestIn: 0.02, nestPress: 1.3 / 90.4, nestDeep: 2.45 / 90.4,
    // a thicker handle (the owner, 22 Dec: "index finger is off on thicker handles", "hovers off the item just a hair"):
    // sunk that deep it met the side of the index finger's root first and held the finger off. From nestThin (thickness, m)
    // over the next nestBlend it moves to nestCrease, untipped, pressed by nestPressThick, slanted
    // nestSlant; each finger is then judged by its pad, the nearest place and (padMean) the whole pad, not by its side,
    // and the index finger may lean up to lean degrees; the thumb is held to it less (nestFirm), so it still wraps over the top
    nestThin: 0.0325, nestBlend: 0.0125, nestCrease: 0.2, nestFirm: 1.2, nestPressThick: 0.3 / 90.4, nestSlant: 10, padMean: 0.3, lean: 12,
    fist: 0.9, cup: 0.3, // the closed fist the hand opens from (hand_model's curl and palm cup)
    // thicker handles (the owner's hammer try 3, approved 17 Dec 17:13 UTC): between the approved sword's handle and a
    // 60 mm one the grip moves, in step with the thickness, toward how measured hands hold a 60 mm bottle (ContactPose,
    // 90 grasps, grips/reference/contactpose_thick.md): the thumb wraps round the handle above the index finger instead
    // of reaching over the fingers, and the handle lies slanted across the palm
    thin: 0.032, thick: 0.060,  // handle thickness (m): the approved sword's; ContactPose's water bottle (median 60 mm)
    wrapTurn: -140,      // the thumb tip's place round the handle, degrees from the palm side, against the fingers' way
    wrapAlong: 25 / 84,  // ... and this far past the middle knuckle toward the index finger (ContactPose hand length 84 mm)
    wrapOut: 0.004,      // ... this far (m) off the handle's surface
    slant: 15,           // the handle's slant across the palm at 60 mm, degrees (ContactPose bottle median 14.4)
    thumbPress: 2 / 90.4, // the thumb's skin may press this deep, as the fingers' pads may
    stretch: 2.95,       // no thumb pose may stretch any edge of the hand's skin more than this
    // pistolWebAt, Yaw, In, Cup: found by a search on the man (21 Dec, 400 seats: every finger on the grip, the palm
    // closest round it, the thumb nearest its place, the index finger nearest the trigger, nothing deeper than 2.5 mm).
    // Yaw: the grip turned on its own length so its back, not its side, sits in the palm (the owner on try 2: the back of
    // the hand must close round the pistol more); In: then pressed into the palm, no deeper than pistolPalm
    // a pistol (distances in hand lengths or on the man, mm): the grip's top this far toward the little finger from the
    // index knuckle; the thumb's tip under the top, behind the grip's front and out past its far side; the index
    // finger's last bone this far in front of the trigger's face, or (along the frame) above the grip's top, ahead of its
    // front and out past the frame's near side
    thumbWideMax: 1, thumbAcrossMin: 0, pistolTop: 10 / 90.4, pistolSlant: -30, pistolBack: 0, pistolWeb: 1, pistolYaw: BRK === "pistolflat" ? 0 : 38.7, pistolIn: BRK === "pistolflat" ? 0 : 0.003, pistolCup: 0.14, pistolPalm: 2.5 / 90.4, pistolWebAt: BRK === "pistolseat" ? [0, 0.4, 0, 0.4] : [-0.09, 0.55, 0.118, 0.244], pistolThumb: [10, 5, 8], pistolPad: 7, pistolFrame: [6, 30, 8], pistolFrameSide: 9,
  };
  if (typeof process !== "undefined" && process.env && process.env.PK) Object.assign(K, JSON.parse(process.env.PK));
  // how far a handle is along from thin to thick, 0 to 1
  const thickness = t => Math.max(0, Math.min(1, ((t || 0) - K.thin) / (K.thick - K.thin)));
  const D3 = [nz([0.577, 0.577, 0.577]), nz([0.1, -0.7, 0.7]), nz([-0.8, 0.3, 0.52])];

  // which faces belong to an open shell: the pieces (faces joined at their corners) with a rim, a run of edges that only
  // one face has, at least a quarter as wide as the piece itself (a small hole in a solid piece is no rim)
  function sheets(tris) {
    const n = tris.length / 9, id = new Map(), vid = new Int32Array(n * 3), up = [], find = x => { while (up[x] !== x) x = up[x] = up[up[x]]; return x; };
    for (let i = 0; i < n * 3; i++) { const k = Math.round(tris[i * 3] * 2e5) + "," + Math.round(tris[i * 3 + 1] * 2e5) + "," + Math.round(tris[i * 3 + 2] * 2e5); let v = id.get(k); if (v === undefined) { v = up.length; up.push(v); id.set(k, v); } vid[i] = v; }
    const edge = new Map(); for (let t = 0; t < n; t++) { const v = [vid[t * 3], vid[t * 3 + 1], vid[t * 3 + 2]]; if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) continue; for (let k = 0; k < 3; k++) { const a = v[k], b = v[(k + 1) % 3], e = a < b ? a + "," + b : b + "," + a, x = edge.get(e); if (x) x.n++; else edge.set(e, { n: 1, a, b, i: t * 3 + k, j: t * 3 + (k + 1) % 3 }); up[find(a)] = find(b); } }
    const box = new Map(), rim = new Map(), grow = (m, r, i) => { let b = m.get(r); if (!b) m.set(r, b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]); for (let q = 0; q < 3; q++) { const x = tris[i * 3 + q]; if (x < b[q]) b[q] = x; if (x > b[q + 3]) b[q + 3] = x; } }, size = b => Math.max(b[3] - b[0], b[4] - b[1], b[5] - b[2]);
    for (let i = 0; i < n * 3; i++) grow(box, find(vid[i]), i);
    // (each rim on its own: two small holes far apart are two small rims)
    const ru = new Map(), rf = x => { while (ru.get(x) !== x) x = ru.get(x); return x; }, open = [...edge.values()].filter(e => e.n & 1); for (const e of open) for (const v of [e.a, e.b]) if (!ru.has(v)) ru.set(v, v); for (const e of open) ru.set(rf(e.a), rf(e.b));
    for (const e of open) { const r = rf(e.a); grow(rim, r, e.i); grow(rim, r, e.j); } const isSheet = new Set(); for (const [r, b] of rim) { const c = find(r); if (size(b) >= 0.25 * size(box.get(c))) isSheet.add(c); }
    return isSheet.size ? Array.from({ length: n }, (_, t) => isSheet.has(find(vid[t * 3]))) : null;
  }

  // the prop as faces, with an inside test (ray parity, two of three rays) and the distance to its surface
  // (box: only faces reaching into it are kept, for speed; a point outside the box is never inside)
  // (thin: the prop may have a piece that is an open shell, as a shield's hollow boss often is: it has no inside, so its
  // faces are kept for distances but not counted by the rays)
  function solid(tris, box, thin) {
    const sheet = thin && BRK !== "bosssolid" ? sheets(tris) : null;
    const T = [], TA = []; for (let i = 0; i < tris.length; i += 9) { const a = [tris[i], tris[i + 1], tris[i + 2]], b = [tris[i + 3], tris[i + 4], tris[i + 5]], c = [tris[i + 6], tris[i + 7], tris[i + 8]];
      const t = { a, b, c, e1: sub(b, a), e2: sub(c, a) }; t.x = D3.map(d => cross(d, t.e2)); t.t = t.x.map(x => dot(t.e1, x)); if (!sheet || !sheet[i / 9]) TA.push(t); if (box && [0, 1, 2].some(r => Math.max(a[r], b[r], c[r]) < box[0][r] || Math.min(a[r], b[r], c[r]) > box[1][r])) continue; T.push(t); }
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const t of TA) for (const p of [t.a, t.b, t.c]) for (let r = 0; r < 3; r++) { lo[r] = Math.min(lo[r], p[r]); hi[r] = Math.max(hi[r], p[r]); }
    // each ray direction's faces binned by where they lie across it (5 mm cells): a ray meets only its own cell's faces
    const grids = D3.map(d => { const u = nz(cross(d, Math.abs(d[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0])), v = cross(d, u), cell = 0.005, g = new Map();
      const span = w => { if (!box) return [-Infinity, Infinity]; let a = 0, b = 0; for (let r = 0; r < 3; r++) { const x = w[r] * box[0][r], y = w[r] * box[1][r]; a += Math.min(x, y); b += Math.max(x, y); } return [Math.floor(a / cell), Math.floor(b / cell)]; }, su = span(u), sv = span(v); // (only the cells the box covers)
      TA.forEach(t => { const pu = [t.a, t.b, t.c].map(p => dot(p, u)), pv = [t.a, t.b, t.c].map(p => dot(p, v)); const i1 = Math.min(su[1], Math.floor(Math.max(...pu) / cell)), j0 = Math.max(sv[0], Math.floor(Math.min(...pv) / cell)), j1 = Math.min(sv[1], Math.floor(Math.max(...pv) / cell)); for (let i = Math.max(su[0], Math.floor(Math.min(...pu) / cell)); i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = i * 65536 + j; let l = g.get(k); if (!l) g.set(k, l = []); l.push(t); } });
      return { d, u, v, cell, g }; });
    let back = 0; // (the faces the last ray met behind its start)
    const hits = (o, gi) => { back = 0; const G_ = grids[gi], d = G_.d, l = BRK === "nogrid" ? TA : G_.g.get(Math.floor(dot(o, G_.u) / G_.cell) * 65536 + Math.floor(dot(o, G_.v) / G_.cell)); if (!l) return 0; let n = 0; for (const t of l) { const pv = t.x[gi], det = t.t[gi]; if (Math.abs(det) < 1e-14) continue; const tv = sub(o, t.a), uu = dot(tv, pv) / det; if (uu < 0 || uu > 1) continue; const qv = cross(tv, t.e1), w = dot(d, qv) / det; if (w < 0 || uu + w > 1) continue; if (dot(t.e2, qv) / det > 0) n++; else back++; } return n; };
    // how far round a point the faces go, as seen from it: all the way inside a prop, not at all outside it. Slow, exact
    const around = p => { let w = 0; for (const t of TA) { const a = sub(t.a, p), b = sub(t.b, p), c = sub(t.c, p), A = len(a), B = len(b), C = len(c); w += Math.atan2(dot(a, cross(b, c)), A * B * C + dot(a, b) * C + dot(b, c) * A + dot(c, a) * B); } return Math.abs(w) > Math.PI; };
    // a scanned or generated prop has cracks between its faces that a ray slips through: each of the three lines votes
    // both ways, and the exact way settles a tie (a shield's thin plates are read as before)
    const old3 = thin || BRK === "cracks", vote = (p, gi) => (hits(p, gi) & 1) + (back & 1);
    const inside = p => { for (let r = 0; r < 3; r++) if (p[r] < lo[r] || p[r] > hi[r]) return false;
      if (old3) { const a = hits(p, 0) & 1, b = hits(p, 1) & 1; return a === b ? a === 1 : (hits(p, 2) & 1) === 1; }
      const n = vote(p, 0) + vote(p, 1); if (n === 0) return false; if (n === 4) return true; const m = n + vote(p, 2); return m === 3 ? around(p) : m > 3; };
    const triDist = (p, t) => { const ap = sub(p, t.a), d1 = dot(t.e1, ap), d2 = dot(t.e2, ap); if (d1 <= 0 && d2 <= 0) return len(ap);
      const bp = sub(p, t.b), d3 = dot(t.e1, bp), d4 = dot(t.e2, bp); if (d3 >= 0 && d4 <= d3) return len(bp);
      const cp = sub(p, t.c), d5 = dot(t.e1, cp), d6 = dot(t.e2, cp); if (d6 >= 0 && d5 <= d6) return len(cp);
      const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return len(sub(p, add(t.a, sc(t.e1, d1 / (d1 - d3)))));
      const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return len(sub(p, add(t.a, sc(t.e2, d2 / (d2 - d6)))));
      const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); return len(sub(p, add(t.b, sc(sub(t.c, t.b), w)))); }
      const den = 1 / (va + vb + vc), v = vb * den, w = vc * den; return len(sub(p, add(t.a, add(sc(t.e1, v), sc(t.e2, w))))); };
    // the nearest face: faces binned into 10 mm cubes, each with its box; the cubes whose box is nearer than the best
    // face found so far are the only ones searched (the nearest box's faces first)
    const C3 = 0.01, cubeMap = new Map(); T.forEach((t, n) => { t.n = n; const c = [0, 1, 2].map(r => Math.floor((t.a[r] + t.b[r] + t.c[r]) / 3 / C3)), key = c.join(","); let q = cubeMap.get(key); if (!q) cubeMap.set(key, q = { lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], f: [] }); q.f.push(t); for (const p of [t.a, t.b, t.c]) for (let r = 0; r < 3; r++) { q.lo[r] = Math.min(q.lo[r], p[r]); q.hi[r] = Math.max(q.hi[r], p[r]); } });
    const cubes = [...cubeMap.values()], boxD = (p, q) => { let s = 0; for (let r = 0; r < 3; r++) { const e = p[r] < q.lo[r] ? q.lo[r] - p[r] : p[r] > q.hi[r] ? p[r] - q.hi[r] : 0; s += e * e; } return Math.sqrt(s); }, bd = new Float64Array(cubes.length);
    // (cap: only a distance under it matters; anything further comes back as cap)
    const dist = (p, cap) => { if (BRK === "nogrid") { let b = 1e9; for (const t of T) { const d = triDist(p, t); if (d < b) b = d; } return b; }
      let k0 = -1, m0 = 1e9; for (let k = 0; k < cubes.length; k++) { bd[k] = boxD(p, cubes[k]); if (bd[k] < m0) { m0 = bd[k]; k0 = k; } } if (k0 < 0) return 1e9; if (cap !== undefined && m0 >= cap) return cap;
      let b = cap === undefined ? 1e9 : cap; for (const t of cubes[k0].f) { const d = triDist(p, t); if (d < b) b = d; }
      for (let k = 0; k < cubes.length; k++) { if (k === k0 || bd[k] >= b) continue; for (const t of cubes[k].f) { const d = triDist(p, t); if (d < b) b = d; } } return b; };
    return { inside, dist, surely: p => old3 || around(p) };
  }

  // the hand's skin points by part (palm, thumb, fingers) and segment, and the skin under a set of hand angles
  // the hand's skin: the body's, and with it a glove's (a mesh that follows this hand's finger bones), so the fingers stop
  // on what is outermost (break bareglove: the skin alone)
  const bodyMesh = body => body.meshes.find(x => /body/i.test(x.name)) || body.meshes[0];
  function skinOf(body, side) {
    const m = bodyMesh(body), ch = body.hands[side].chains, F = new Set(Object.values(ch).flat()); if (BRK === "bareglove") return m;
    const worn = body.meshes.filter(x => { if (x === m) return false; const { lead } = x.lead || (x.lead = H.leadBones(x)); let n = 0; for (let v = 0; v < x.n; v++) if (F.has(lead[v]) && ++n >= 60) return true; return false; });
    if (!worn.length) return m; const key = worn.map(x => x.name + x.n).join(), was = m.gloved || (m.gloved = {}); if (was[side + key]) return was[side + key];
    const all = [m, ...worn], k = Math.max(...all.map(x => x.k)), n = all.reduce((a, x) => a + x.n, 0), o = { name: m.name, n, k, P: new Float64Array(n * 3), J: new Uint16Array(n * k), W: new Float64Array(n * k), T: new Uint32Array(all.reduce((a, x) => a + x.T.length, 0)) }; let b = 0, t = 0;
    for (const x of all) { o.P.set(x.P, b * 3); for (let v = 0; v < x.n; v++) for (let c = 0; c < x.k; c++) { o.J[(b + v) * k + c] = x.J[v * x.k + c]; o.W[(b + v) * k + c] = x.W[v * x.k + c]; } for (const i of x.T) o.T[t++] = b + i; b += x.n; }
    return was[side + key] = o;
  }
  function handOf(body, side) {
    const skel = body.skel, W = skel.world, m = skinOf(body, side), inv = W.map(x => G.invert(x));
    const fr = HF.handFrames(body, side), ch = body.hands[side].chains, grp = {}, seg = {};
    for (const f of ["thumb", ...FING]) ch[f].forEach((j, k) => { grp[j] = f; seg[j] = k; }); grp[body.hands[side].hand] = "palm";
    for (const f of ["ring", "pinky"]) { const j = skel.byName.get(f + "_metacarpal_" + side); if (j !== undefined) grp[j] = "palm"; }
    const pts = []; for (let v = 0; v < m.n; v++) { let bw = 0, lb = -1, hw = 0; for (let k = 0; k < m.k; k++) { const w = m.W[v * m.k + k], j = m.J[v * m.k + k]; if (!w) continue; if (grp[j]) hw += w; if (w > bw) { bw = w; lb = j; } } if (hw > 0.5 && grp[lb]) pts.push({ v, g: grp[lb], s: seg[lb] === undefined ? -1 : seg[lb] }); }
    const byG = {}; for (const q of pts) (byG[q.g] = byG[q.g] || []).push(q);
    const skinAt = A => { const tu = HF.turnsFor(body, fr, A), Wp = H.poseWorlds(skel, P.turnsArray(skel, tu)), Sc = new Array(Wp.length), Sof = j => Sc[j] || (Sc[j] = G.mul(Wp[j], inv[j]));
      return { tu, Wp, at: v => { const o = [0, 0, 0]; for (let k = 0; k < m.k; k++) { const w = m.W[v * m.k + k]; if (!w) continue; const s = Sof(m.J[v * m.k + k]), x = m.P[v * 3], y = m.P[v * 3 + 1], z = m.P[v * 3 + 2]; for (let r = 0; r < 3; r++) o[r] += w * (s[r] * x + s[4 + r] * y + s[8 + r] * z + s[12 + r]); } return o; } }; };
    const hd = j => [W[j][12], W[j][13], W[j][14]], wr = hd(body.hands[side].hand), ik = hd(ch.index[0]), pk = hd(ch.pinky[0]), mk = hd(ch.middle[0]);
    const a = nz(sub(ik, pk)), f0 = nz(perp(sub(mk, wr), a)); let n = cross(a, f0); if (dot(n, fr.normal) < 0) n = sc(n, -1);
    const lower = skel.byName.get("lowerarm_" + side), forearm = nz(sub(wr, hd(lower)));
    // each finger's pad: the skin on the palm's side of its bones, which has to land on a handle
    for (const f of FING) for (const q of byG[f] || []) { const j = ch[f][q.s], o = hd(j), e = q.s < 2 ? hd(ch[f][q.s + 1]) : add(o, sub(o, hd(ch[f][1]))), u = nz(sub(e, o)), r = perp(sub([m.P[q.v * 3], m.P[q.v * 3 + 1], m.P[q.v * 3 + 2]], o), u), l = len(r); q.pad = l > 0 && dot(r, nz(perp(n, u))) > 0.8 * l; }
    return { skel, m, inv, fr, ch, pts, byG, skinAt, wr, ik, pk, mk, a, f0, n, L: len(sub(mk, wr)), forearm };
  }
  const curlOf = a => a[0] + a[1] + a[2];
  const fistAngles = (k, thumb, cup) => HM.anglesFor({ index: { curl: k }, middle: { curl: k }, ring: { curl: k }, pinky: { curl: k }, cup: cup === undefined ? K.cup : cup, thumb: thumb || {} });
  const tipOf = (h, Wp) => { const j = h.ch.thumb[2], St = G.mul(Wp[j], h.inv[j]), T3 = h.fr.fingers.thumb, ap = (p, t) => [0, 1, 2].map(r => St[r] * p[0] + St[4 + r] * p[1] + St[8 + r] * p[2] + (t ? St[12 + r] : 0)); return { tip: ap(T3.tip, 1), pad: nz(ap(T3.pad, 0)) }; };
  // the thumb's settings that bring its tip nearest a point, for these finger angles
  function thumbNear(h, A, target) { let best = 1e9, bc = null;
    for (let a = 0; a <= 12; a++) for (let b = 0; b <= 10; b++) for (let o = 0; o <= 5; o++) for (const w of [0, 0.5, 1]) { const c = { across: a / 10, bend: b / 10, out: o / 5, wide: w }, An = Object.assign({}, A, { thumb: HM.anglesFor({ thumb: c }).thumb }), d = len(sub(tipOf(h, h.skinAt(An).Wp).tip, target)); if (d < best) { best = d; bc = c; } }
    return bc; }

  // the prop's own frame: the handle's line (to the working end), the handle's span on it, and the working end's
  // broad direction (a blade's edges), from the points that are not the handle
  function propFrame(prop) {
    const Pt = Array.isArray(prop.P[0]) ? prop.P : Array.from({ length: prop.P.length / 3 }, (_, i) => [prop.P[i * 3], prop.P[i * 3 + 1], prop.P[i * 3 + 2]]);
    const flat = new Float64Array(Pt.length * 3); Pt.forEach((p, i) => { flat[i * 3] = p[0]; flat[i * 3 + 1] = p[1]; flat[i * 3 + 2] = p[2]; });
    const r = C.readProp(flat, prop.handle), d = nz(r.d), hIdx = prop.handle && prop.handle.length ? prop.handle : Pt.map((_, i) => i);
    let lo = 1e9, hi = -1e9; for (const i of hIdx) { const t = dot(sub(Pt[i], r.c), d); if (t < lo) lo = t; if (t > hi) hi = t; }
    const hs = new Set(hIdx); let xx = 0, xy = 0, yy = 0; const e1 = nz(perp(Math.abs(d[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], d)), e2 = cross(d, e1);
    Pt.forEach((p, i) => { if (hs.has(i)) return; const q = sub(p, r.c), x = dot(q, e1), y = dot(q, e2); xx += x * x; xy += x * y; yy += y * y; });
    const ang = 0.5 * Math.atan2(2 * xy, xx - yy); let edge = nz(add(sc(e1, Math.cos(ang)), sc(e2, Math.sin(ang))));
    // (a head that sticks out to one side, an axe's: that side leads, away from the arm)
    let ea = 0, eb = 0; Pt.forEach((p, i) => { if (hs.has(i)) return; const t = dot(sub(p, r.c), edge); if (t < ea) ea = t; if (t > eb) eb = t; }); const oneSided = Math.abs(ea + eb) > 0.35 * (eb - ea) && eb - ea > 2 * r.thick; if (oneSided && ea + eb < 0 && BRK !== "axeback") edge = sc(edge, -1);
    return { c: r.c, d, lo, hi, edge, oneSided, thick: r.thick };
  }
  // the placement: prop frame -> hand. The handle's line along the knuckles' line (index end toward the working end),
  // in the creases; the working end's edges along the forearm; then out along the palm's normal until the open hand's
  // palm is clear of it
  // a shield in its own frame (read without its handle): the line it is thinnest along, from the handle to the plate, and
  // whether the handle is at its middle (a buckler) or off it (a strap shield, whose long part runs back along the arm)
  function shieldFrame(prop, pf) {
    const at = i => Array.isArray(prop.P[0]) ? prop.P[i] : [prop.P[i * 3], prop.P[i * 3 + 1], prop.P[i * 3 + 2]], count = Array.isArray(prop.P[0]) ? prop.P.length : prop.P.length / 3, hs = new Set(prop.handle || []), q = [];
    for (let i = 0; i < count; i++) if (!hs.has(i)) q.push(sub(at(i), pf.c)); if (q.length < 4) return null;
    let n = null, thin = 1e9; const span = v => { let a = 1e9, b = -1e9; for (const p of q) { const t = dot(p, v); if (t < a) a = t; if (t > b) b = t; } return [a, b]; };
    // (square to the handle, every 2 degrees: a shield's handle runs along its plate)
    const e1 = nz(perp(Math.abs(pf.d[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], pf.d)), e2 = cross(pf.d, e1); for (let g = 0; g < 180; g += 2) { const v = add(sc(e1, Math.cos(g * Math.PI / 180)), sc(e2, Math.sin(g * Math.PI / 180))), s = span(v); if (s[1] - s[0] < thin - 1e-6) { thin = s[1] - s[0]; n = v; } }
    const across = cross(n, pf.d), sa = span(across), sd = span(pf.d), sn = span(n); if (sn[0] + sn[1] < 0) n = sc(n, -1);
    const off = [(sa[0] + sa[1]) / 2, (sd[0] + sd[1]) / 2], radius = Math.min(sa[1] - sa[0], sd[1] - sd[0]) / 2;
    // the plate's back: the first face met going out from the handle's middle, past the handle itself
    let back = 1e9; const mid = sc(pf.d, (pf.lo + pf.hi) / 2), o = add(pf.c, mid); for (let i = 0; i < prop.tris.length; i += 9) { const v = k => [prop.tris[i + k * 3], prop.tris[i + k * 3 + 1], prop.tris[i + k * 3 + 2]], a = v(0), e1b = sub(v(1), a), e2b = sub(v(2), a), pv = cross(n, e2b), det = dot(e1b, pv); if (Math.abs(det) < 1e-14) continue; const tv = sub(o, a), u = dot(tv, pv) / det; if (u < 0 || u > 1) continue; const qv = cross(tv, e1b), w = dot(n, qv) / det; if (w < 0 || u + w > 1) continue; const t = dot(e2b, qv) / det; if (t > pf.thick * 0.6 && t < back) back = t; }
    return { n, back, centred: Math.hypot(off[0], off[1]) < 0.25 * radius, long: sc(across, off[0] < 0 ? -1 : 1), flip: false };
  }
  // a pistol's grip set in the web between the thumb and the index finger (as shooters' "high grip"): the grip's back
  // at its top in the web, its line down across the palm to the heel under the little finger, the muzzle forward
  function placeWeb(h, pf, out, po) {
    const W = h.skinAt({}).Wp, jp = j => W[j].slice(12, 15), web = add(sc(add(jp(h.ch.thumb[1]), jp(h.ch.index[0])), 0.5), sc(h.f0, K.pistolWebAt[0] * h.L)), heel = add(h.wr, sc(sub(h.pk, h.wr), K.pistolWebAt[1]));
    const dir = nz(perp(sub(web, heel), h.n)), f1 = nz(perp(h.forearm, dir)), n1 = nz(perp(h.n, dir)), yaw = K.pistolYaw * Math.PI / 180, t1 = nz(add(sc(f1, Math.cos(yaw)), sc(nz(sub(n1, sc(f1, dot(n1, f1)))), Math.sin(yaw)))), t2 = cross(dir, t1);
    const b0 = po.up, b1 = po.fwd, b2 = cross(b0, b1), mid = add(pf.c, sc(pf.d, (pf.lo + pf.hi) / 2)), midUp = dot(sub(mid, po.c), po.up);
    const centre = add(sub(sub(web, sc(dir, po.top - midUp - (K.pistolWebAt[3] || 0) * h.L)), sc(t1, po.back)), sc(h.n, out + K.pistolWebAt[2] * h.L));
    const R = [0, 1, 2].map(r => [dir[r] * b0[0] + t1[r] * b1[0] + t2[r] * b2[0], dir[r] * b0[1] + t1[r] * b1[1] + t2[r] * b2[1], dir[r] * b0[2] + t1[r] * b1[2] + t2[r] * b2[2]]);
    const tr = sub(centre, [0, 1, 2].map(r => R[r][0] * mid[0] + R[r][1] * mid[1] + R[r][2] * mid[2]));
    return { M: [R[0][0], R[1][0], R[2][0], 0, R[0][1], R[1][1], R[2][1], 0, R[0][2], R[1][2], R[2][2], 0, tr[0], tr[1], tr[2], 1], centre, dir };
  }
  function placeM(h, pf, out, po) {
    if (po && K.pistolWeb) return placeWeb(h, pf, out, po);
    const sl = po ? K.pistolSlant * Math.PI / 180 : BRK === "noslant" ? 0 : (h.nest && BRK !== "indexhover" ? K.nestSlant : K.slant) * thickness(pf.thick) * Math.PI / 180, L = h.L, crease = BRK === "squareseat" ? 0.5 : h.nest ? h.nest.crease : K.crease, dip = h.nest && !po ? h.nest.dip : 0, dir = sl || dip ? nz(add(add(sc(h.a, Math.cos(sl)), sc(h.f0, Math.sin(sl))), sc(h.n, -Math.tan(dip * Math.PI / 180)))) : h.a;
    const centre = add(add(add(sc(add(h.ik, h.pk), 0.5), sc(h.f0, -crease * L + (po ? K.pistolBack * L : 0))), sc(h.n, (K.out * L) + out)), sc(dir, po ? po.along : K.along * L));
    // (a shield: its plate behind the back of the hand, along the forearm; held by its middle, square to it, before the fist)
    const sh = pf.shield, dxf = cross(dir, h.forearm), want = sh && (sh.centred ? h.forearm : dot(dxf, h.n) < 0 ? dxf : sc(dxf, -1));
    const fp0 = nz(perp(sh && BRK !== "shieldacross" ? want : h.forearm, dir)), tilt = sh ? (sh.tilt || 0) * Math.PI / 180 : 0, fperp = tilt ? add(sc(fp0, Math.cos(tilt)), sc(cross(dir, fp0), Math.sin(tilt))) : fp0, t1 = BRK === "edgeroll" ? cross(dir, fperp) : fperp, t2 = cross(dir, t1);
    // (a pistol: its grip's top, the slide's end, to the index finger; its muzzle forward along the forearm)
    const b0 = (po && po.flip) || (sh && sh.flip) ? sc(pf.d, -1) : pf.d; let b1 = nz(perp(sh ? sh.n : pf.edge, b0)); if (po && po.fwd && dot(b1, po.fwd) < 0) b1 = sc(b1, -1); const b2 = cross(b0, b1), mid = add(pf.c, sc(pf.d, (pf.lo + pf.hi) / 2));
    // column-major 4x4: x -> centre + dir*(q.b0) + t1*(q.b1) + t2*(q.b2), q = x - mid
    const R = [0, 1, 2].map(r => [dir[r] * b0[0] + t1[r] * b1[0] + t2[r] * b2[0], dir[r] * b0[1] + t1[r] * b1[1] + t2[r] * b2[1], dir[r] * b0[2] + t1[r] * b1[2] + t2[r] * b2[2]]);
    const tr = sub(centre, [0, 1, 2].map(r => R[r][0] * mid[0] + R[r][1] * mid[1] + R[r][2] * mid[2]));
    return { M: [R[0][0], R[1][0], R[2][0], 0, R[0][1], R[1][1], R[2][1], 0, R[0][2], R[1][2], R[2][2], 0, tr[0], tr[1], tr[2], 1], centre, dir };
  }
  const moveTris = (M, tris) => { const o = new Float64Array(tris.length); for (let i = 0; i < tris.length; i += 3) { const x = tris[i], y = tris[i + 1], z = tris[i + 2]; o[i] = M[0] * x + M[4] * y + M[8] * z + M[12]; o[i + 1] = M[1] * x + M[5] * y + M[9] * z + M[13]; o[i + 2] = M[2] * x + M[6] * y + M[10] * z + M[14]; } return o; };

  // each finger's three joints searched together: the pose whose three bones lie closest to the handle (the first
  // bone counted twice, as the owner's fingers press along their whole length), no skin deeper than the press
  function fitFinger(h, S, A, f, press, least) {
    const list = h.byG[f] || [], L = HM.LIMITS.finger, sh = HM.DIP_SHARE[f], tk = h.nest ? h.nest.tk : 0; let best = null; const seen = new Set();
    const sp0 = A[f][3]; let most = 1.8; const tryPose = (a, b, dd, sp = 0) => { if (a < (least || 0) || b < 0 || a > L.mcp[1] || b > L.pip[1] || (a >= 20 && (b < 0.8 * a || b > most * a))) return; const key = a + "," + b + "," + dd + "," + sp; if (seen.has(key)) return; seen.add(key);
      const c = Math.max(0, Math.min(L.dip[1], sh * b + dd)), Af = Object.assign({}, A); Af[f] = [a, b, c, sp0 + sp];
      const { at } = h.skinAt(Af), g = [1e9, 1e9, 1e9], su = [0, 0, 0], nn = [0, 0, 0];
      for (const q of list) { const p = at(q.v), ins = S.inside(p); if (!ins && tk && !q.pad) continue; const d = tk || ins ? S.dist(p) : S.dist(p, g[q.s]); if (ins && d > press) return; if (tk && !q.pad) continue; const gap = ins ? 0 : d; su[q.s] += gap; nn[q.s]++; if (gap < g[q.s]) g[q.s] = gap; }
      const cost = g.reduce((x, y, i) => x + (i === 0 ? 2 : 1) * Math.max(0, y - 0.0005), 0) - 1e-5 * (a + b) + K.padMean * tk * (su[0] / (nn[0] || 1) + su[1] / (nn[1] || 1) + su[2] / (nn[2] || 1)) + 2e-5 * Math.abs(sp);
      if (!best || cost < best.cost) best = { cost, ang: Af[f], g, sp }; };
    // every 8 degrees, then every 4 degrees round the best few (the same grid as a full 4-degree search, fewer tries)
    const coarse = []; for (let a = 0; a <= L.mcp[1]; a += 8) for (let b = 0; b <= L.pip[1]; b += 8) for (const dd of [-12, 0, 12]) { const n0 = seen.size, b0 = best; tryPose(a, b, dd); if (seen.size > n0 && best !== b0) coarse.push(best); }
    const tops = coarse.slice(-6).map(x => x.ang); for (const t of tops) { const a0 = t[0], b0 = t[1]; for (let a = a0 - 8; a <= a0 + 8; a += 4) for (let b = b0 - 8; b <= b0 + 8; b += 4) for (const dd of [-12, -6, 0, 6, 12]) tryPose(a, b, dd); }
    // (the index finger may lean sideways a little to lie along a thick handle)
    if (best && f === "index" && tk) { for (let it = 0; it < 12; it++) { const b0 = best, t = b0.ang, dd0 = [-12, -6, 0, 6, 12]; for (const ds of [-4, 0, 4]) if (Math.abs(b0.sp + ds) <= K.lean) for (let a = t[0] - 4; a <= t[0] + 8; a += 4) for (let b = t[1] - 8; b <= t[1] + 4; b += 4) for (const dd of dd0) tryPose(a, b, dd, b0.sp + ds); if (best === b0) break; } }
    // (a flat handle: a fingertip still off it curls further round its edge)
    if (best && best.g[2] > 0.002 * h.L / 0.0904 && BRK !== "flattip") { most = 2.4; seen.clear(); for (let it = 0; it < 8; it++) { const b0 = best, t = b0.ang; for (let a = t[0] - 8; a <= t[0] + 8; a += 4) for (let b = t[1] - 8; b <= t[1] + 12; b += 4) for (const dd of [-12, 0, 6, 12, 18, 24, 30]) tryPose(a, b, dd); if (best === b0) break; } }
    // (no place on the handle at all, and no further seat to try: the finger stands where it is least deep in the prop)
    if (!best && !h.nest && !least && BRK !== "thumbthrough") { let bd = 1, ang = null; for (let a = 0; a <= L.mcp[1]; a += 10) for (let b = 0; b <= L.pip[1]; b += 10) { const c = Math.min(L.dip[1], sh * b), An = Object.assign({}, A, { [f]: [a, b, c, sp0] }), { at } = h.skinAt(An); let d = 0; for (const q of list) { const p = at(q.v); if (S.inside(p)) { d = Math.max(d, S.dist(p)); if (d >= bd) break; } } if (d < bd) { bd = d; ang = An[f]; } } if (ang) A[f] = ang; }
    if (best) A[f] = best.ang; return best ? best.g : null;
  }
  // the thumb over the fingers: its tip aimed past the middle finger's middle bone, out from the handle's line; the
  // nearest pose with no thumb skin in the handle and none pressed into the fingers
  function thumbOver(body, h, S, A, line) {
    const base = h.skinAt(A), hp = j => [base.Wp[j][12], base.Wp[j][13], base.Wp[j][14]], F = BRK === "thumbindex" ? "index" : "middle";
    const mid = sc(add(hp(h.ch[F][1]), hp(h.ch[F][2])), 0.5), rel = sub(mid, line.o), over = add(mid, sc(nz(perp(rel, line.d)), K.thumbOut * h.L));
    // a thicker handle: the target moves toward the wrap round it (the palm side found from the middle knuckle; the
    // fingers' way round from the index finger's middle bone; "along" toward the index finger)
    const w = BRK === "noblend" || line.target ? 0 : line.blend !== undefined ? line.blend : thickness(line.thick); let target = line.target || over, wrap = false;
    if (w > 0) { const o = line.o, d = line.d, m9 = sub(hp(h.ch.middle[0]), o), t9 = dot(m9, d), ref = nz(sub(m9, sc(d, t9))); let side = cross(d, ref); if (dot(sub(mid, o), side) < 0) side = sc(side, -1);
      const sg = dot(sub(hp(h.ch.index[0]), o), d) - t9 > 0 ? 1 : -1, a = K.wrapTurn * Math.PI / 180, round = add(sc(ref, Math.cos(a)), sc(side, Math.sin(a)));
      const wt = add(add(o, sc(d, t9 + sg * K.wrapAlong * h.L)), sc(round, line.thick / 2 + K.wrapOut)); target = add(sc(over, 1 - w), sc(wt, w)); wrap = true; }
    const fingerPts = []; for (const f of FING) for (const q of h.byG[f] || []) fingerPts.push({ p: base.at(q.v) });
    // the fingers' skin's outward normals (from the hand's faces)
    { const idx = new Map(); let k = 0; for (const f of FING) for (const q of h.byG[f] || []) idx.set(q.v, k++); const NN = fingerPts.map(() => [0, 0, 0]), T = h.m.T;
      for (let t = 0; t < T.length; t += 3) { const a = T[t], b = T[t + 1], c = T[t + 2]; if (!idx.has(a) && !idx.has(b) && !idx.has(c)) continue; const fn = cross(sub(base.at(b), base.at(a)), sub(base.at(c), base.at(a))); for (const x of [a, b, c]) if (idx.has(x)) { const q = NN[idx.get(x)]; q[0] += fn[0]; q[1] += fn[1]; q[2] += fn[2]; } }
      fingerPts.forEach((q, i) => q.n = nz(NN[i])); }
    const into = at => { let worst = 0; for (const q of h.byG.thumb || []) { const p = at(q.v); let bq = null, bd = 1e9; for (const f of fingerPts) { const dx = p[0] - f.p[0], dy = p[1] - f.p[1], dz = p[2] - f.p[2], dd = dx * dx + dy * dy + dz * dz; if (dd < bd) { bd = dd; bq = f; } } if (bq && bd < 0.0001) { const s2 = dot(sub(p, bq.p), bq.n); if (s2 < 0 && -s2 > worst) worst = -s2; } } return worst; };
    // (the thumb's own bones only, on the rest of the hand as posed: the same worlds as a whole pose, far fewer products)
    const RL = h.skel._restLocal, chainWp = An => { const ta = P.turnsArray(h.skel, HF.turnsFor(body, h.fr, An)), Wq = base.Wp.slice(); for (const j of h.ch.thumb) { const L = ta[j] ? G.mul(RL[j], ta[j]) : RL[j]; Wq[j] = G.mul(Wq[h.skel.parent[j]], L); } return Wq; };
    const costOf = c => { const An = Object.assign({}, A, { thumb: HM.anglesFor({ thumb: c }).thumb }), t = tipOf(h, chainWp(An)); let cost = len(sub(t.tip, target)); if (line.padTo) { if (dot(t.pad, line.padTo) < 0.3) cost += 0.01; } else if (wrap) { const r = sub(t.tip, line.o), ax = sub(r, sc(line.d, dot(r, line.d))); if (dot(t.pad, nz(sc(ax, -1))) < 0.3) cost += 0.01; } else if (dot(t.pad, nz(sub(mid, t.tip))) < 0.3) cost += 0.01; return { cost, c, A: An }; };
    // no edge of the hand's skin stretched past K.stretch (a thumb opened far out tears the web at its base)
    let edges = null; if (BRK !== "nostretch") { const on = new Set(h.pts.map(q => q.v)), T = h.m.T, P0 = h.m.P, seen = new Set(); edges = [];
      for (let t = 0; t < T.length; t += 3) { const tri = [T[t], T[t + 1], T[t + 2]]; if (!tri.every(v => on.has(v))) continue; for (let k = 0; k < 3; k++) { const a = tri[k], b = tri[(k + 1) % 3], key = a < b ? a + "," + b : b + "," + a; if (seen.has(key)) continue; seen.add(key); edges.push([a, b, Math.hypot(P0[a * 3] - P0[b * 3], P0[a * 3 + 1] - P0[b * 3 + 1], P0[a * 3 + 2] - P0[b * 3 + 2]) || 1e-9]); } } }
    // (only the thumb moves here: skin that no thumb bone carries stays as the rest of the hand has it, checked once)
    const thumbB = new Set(h.ch.thumb); for (let j = 0; j < h.skel.count; j++) if (thumbB.has(h.skel.parent[j])) thumbB.add(j);
    const carried = v => { for (let k = 0; k < h.m.k; k++) if (h.m.W[v * h.m.k + k] && thumbB.has(h.m.J[v * h.m.k + k])) return true; return false; };
    const torn = (at, list) => { for (const [a, b, l0] of list) if (len(sub(at(a), at(b))) / l0 > K.stretch) return true; return false; };
    let stillOver = false; if (edges) { const moves = edges.map(e => carried(e[0]) || carried(e[1])); stillOver = torn(base.at, edges.filter((e, i) => !moves[i])); edges = edges.filter((e, i) => moves[i]); }
    const stretchOK = at => { if (!edges) return true; if (stillOver) return false; const seen = new Map(), once = v => { let p = seen.get(v); if (!p) seen.set(v, p = at(v)); return p; }; return !torn(once, edges); };
    const TP = K.thumbPress * h.L, ND = K.nestDeep * h.L, near = h.nest ? (h.byG.palm || []).map(q => q.v).filter(carried) : []; // (a nested handle: the palm's skin that the thumb pulls along, too)
    const clean = q => { const { at } = h.skinAt(q.A); if (!stretchOK(at)) return false; for (const p of h.byG.thumb || []) { const pp = at(p.v); if (S.inside(pp) && S.dist(pp) > TP) return false; } for (const v of near) { const pp = at(v); if (S.inside(pp) && S.dist(pp) > ND) return false; } return into(at) <= 0.001; };
    const cand = []; for (let a = 0; a <= 12; a++) for (let b = 0; b <= 10; b++) for (let o = 0; o <= 10; o++) for (const w of [0, 0.25, 0.5, 0.75, 1]) if (w <= K.thumbWideMax && a / 10 >= K.thumbAcrossMin) cand.push(costOf({ across: a / 10, bend: b / 10, out: o / 10, wide: w }));
    cand.sort((x, y) => x.cost - y.cost); let found = null, n = 0;
    if (typeof process !== "undefined" && process.env.PDBG) { const why = { stretch: 0, deep: 0, into: 0, ok: 0 }; for (const q of cand.slice(0, 3000)) { const { at } = h.skinAt(q.A); if (!stretchOK(at)) { why.stretch++; continue; } let dp = false; for (const p of h.byG.thumb || []) { const pp = at(p.v); if (S.inside(pp) && S.dist(pp) > TP) { dp = true; break; } } if (dp) { why.deep++; continue; } if (into(at) > 0.001) { why.into++; continue; } why.ok++; } console.log("PDBG thumb best", cand[0].cost, JSON.stringify(cand[0].c), JSON.stringify(why)); } for (const q of cand) { if (++n > 3000) break; if (clean(q)) { found = q; break; } }
    if (!found && (h.nest || BRK === "thumbthrough")) return null;
    // (the last seat, and no clean place near the fingers, as when the prop's head comes right at the hand: the nearest
    // place anywhere that is out of the prop and tears nothing, or failing that the one least deep in it; one that tears the skin only when all do)
    if (!found) { const few = cand.filter((q, i) => i > 3000 || i % 4 === 0), deep = (q, cap) => { const { at } = h.skinAt(q.A); let d = stretchOK(at) ? 0 : 0.05; for (const p of h.byG.thumb || []) { const pp = at(p.v); if (S.inside(pp)) { d = Math.max(d, S.dist(pp) + (d >= 0.05 ? 0.05 : 0)); if (d > cap) break; } } return d; };
      let bd = 1; for (const q of few) { const d = deep(q, bd); if (d < bd) { bd = d; found = q; if (d <= TP) break; } } return found; }
    const HI = { across: HM.ACROSS_MAX, bend: 1, out: 1, wide: K.thumbWideMax };
    // then the nearest clean pose is eased along, keeping the thumb's two outer bones on the handle (the ring of thumb
    // and index finger round the top of the hand closed: the owner's note on hammer try 2)
    const hugOf = q => { if (BRK === "nohug") return 0; const { at } = h.skinAt(q.A), g = [1e9, 1e9, 1e9]; for (const p of h.byG.thumb || []) { if (p.s < 1) continue; if (!g[p.s]) continue; const pp = at(p.v), d = S.inside(pp) ? 0 : S.dist(pp, g[p.s]); if (d < g[p.s]) g[p.s] = d; } return g[1] + g[2]; };
    const total = q => q.cost + (line.hug || 1) * (q.hug === undefined ? (q.hug = hugOf(q)) : q.hug);
    const ease = found => {for (let it = 0; it < 120; it++) { let better = null; for (const k of Object.keys(HI)) for (const dl of [-0.05, 0.05]) { const c2 = Object.assign({}, found.c); c2[k] = Math.max(k === "across" ? K.thumbAcrossMin : 0, Math.min(HI[k], +(c2[k] + dl).toFixed(3))); if (c2[k] === found.c[k]) continue; const q = costOf(c2); if (total(q) < total(better || found) && clean(q)) better = q; } if (!better) break; found = better; } return found; };
    // (line.hug: a firmer grip asked for, as on a shaft held to thrust: eased from several clean poses well apart, the best kept)
    if (!line.hug) return ease(found);
    const starts = [found], far = (a, b) => Math.max(...Object.keys(HI).map(k => Math.abs(a.c[k] - b.c[k]))) >= 0.3; n = 0;
    for (const q of cand) { if (++n > 6000 || starts.length >= 8) break; if (starts.every(x => far(x, q)) && clean(q)) starts.push(q); }
    return starts.map(ease).sort((a, b) => total(a) - total(b))[0];
  }

  // ---- a pistol (the owner's pins, 4 Dec: the middle, ring and little fingers wrap the grip, the middle finger just
  // under the trigger guard; the thumb round the grip's far side, below the slide, pointing forward; the index finger
  // either on the trigger or straight along the frame). The grip lies in the fist's creases as a handle does, its top
  // (the slide's end) at the index finger, the muzzle forward along the forearm.
  // the grip in the prop's own frame: which end is its top (toward the rest of the pistol), which way the muzzle
  // points (the slide reaches further forward of the grip than back), the grip's half-width across the slide's line
  function pistolSeat(h, pf, prop) {
    const Pt = Array.isArray(prop.P[0]) ? prop.P : Array.from({ length: prop.P.length / 3 }, (_, i) => [prop.P[i * 3], prop.P[i * 3 + 1], prop.P[i * 3 + 2]]);
    const inH = new Set(prop.handle || []), rest = Pt.filter((_, i) => !inH.has(i)), hp = Pt.filter((_, i) => inH.has(i));
    const g = rest.reduce((a, p) => add(a, p), [0, 0, 0]).map(x => x / (rest.length || 1)), flip = dot(sub(g, pf.c), pf.d) < 0, up = flip ? sc(pf.d, -1) : pf.d;
    const e = nz(perp(pf.edge, pf.d)); let lo = 1e9, hi = -1e9; for (const p of rest) { const t = dot(sub(p, pf.c), e); if (t < lo) lo = t; if (t > hi) hi = t; }
    const fwd = hi >= -lo ? e : sc(e, -1), side = cross(pf.d, e); let half = 0; for (const p of hp) half = Math.max(half, Math.abs(dot(sub(p, pf.c), side)));
    const span = pf.hi - pf.lo, top = flip ? -pf.lo : pf.hi;  // the grip's length; its top's distance up from c
    // the grip's top this far toward the little finger from the index knuckle (the index finger above it, on the frame)
    const along = len(sub(h.ik, h.pk)) / 2 - K.pistolTop * h.L - span / 2;
    let front = -1e9; for (const p of hp) { const q = sub(p, pf.c); if (dot(q, up) > top - 0.03) front = Math.max(front, dot(q, fwd)); }
    let back = 1e9; for (const p of hp) { const q = sub(p, pf.c); if (dot(q, up) > top - 0.03) back = Math.min(back, dot(q, fwd)); }
    return { flip, fwd, up, along, half, span, top, front, back, c: pf.c, side, rest };
  }
  // the placed grip's frame in the world: up the grip (to the slide), forward (the muzzle), out (the grip's far side)
  const pistolWorld = (h, pl, po) => { const M = pl.M, v = x => nz([0, 1, 2].map(r => M[r] * x[0] + M[4 + r] * x[1] + M[8 + r] * x[2])), p = x => [0, 1, 2].map(r => M[r] * x[0] + M[4 + r] * x[1] + M[8 + r] * x[2] + M[12 + r]);
    const s0 = v(po.side), out = dot(s0, h.n) < 0 ? sc(s0, -1) : s0; return { up: v(po.up), fwd: v(po.fwd), out, at: (u, f, o) => add(add(add(p(po.c), sc(v(po.up), u)), sc(v(po.fwd), f)), sc(out, o)), p }; };
  // the thumb: its tip on the grip's far side just under the slide, toward the front, its pad facing the grip
  function pistolThumb(h, pf, pl, po) { const w = pistolWorld(h, pl, po), k = h.L / 0.0904;
    const o = dot(sub(pl.centre, w.at(0, 0, 0)), w.out);  // the grip's middle line, out from the palm
    return { target: w.at(po.top - K.pistolThumb[0] * k / 1000, po.front - K.pistolThumb[1] * k / 1000, o + po.half + K.pistolThumb[2] * k / 1000), padTo: sc(w.out, -1) }; }
  // the index finger: on the trigger (its last bone's pad on the trigger's front face) or straight along the frame above
  // the guard. The trigger: the parts in front of the grip, under its top, within 6 mm of its middle plane, nearest it
  function pistolIndex(h, S, A, pl, po, how, press) {
    const w = pistolWorld(h, pl, po), k = h.L / 0.0904, o = dot(sub(pl.centre, w.at(0, 0, 0)), w.out);
    let target = null, trigger = null;
    if (how !== "frame") { const cand = []; for (const p of po.rest) { const q = sub(p, po.c), f = dot(q, po.fwd) - po.front, t = dot(q, po.up) - po.top, sd = dot(q, po.side);
        if (f > 0.002 && f < 0.03 && t < 0.005 && t > -0.035 && Math.abs(sd) < 0.006) cand.push({ f, t }); }
      if (typeof process !== "undefined" && process.env.PDBG) console.log("PDBG", po.top, po.front, po.half, po.fwd, po.up, cand.length);
      if (cand.length) { const f0 = Math.min(...cand.map(c => c.f)), tr = cand.filter(c => c.f < f0 + 0.012), ts = tr.map(c => c.t), fm = Math.max(...tr.map(c => c.f));
        trigger = w.at(po.top + (Math.min(...ts) + Math.max(...ts)) / 2, po.front + (f0 + fm) / 2, o); target = w.at(po.top + (Math.min(...ts) + Math.max(...ts)) / 2, po.front + fm + K.pistolPad * k / 1000, o); } }
    if (!target) target = w.at(po.top + K.pistolFrame[0] * k / 1000, po.front + K.pistolFrame[1] * k / 1000, o - po.half - K.pistolFrame[2] * k / 1000);
    const list = h.byG.index || [], end = list.filter(q => q.s === 2), L = HM.LIMITS.finger;
    const padOf = Af => { const { at } = h.skinAt(Af); return { at, pad: end.reduce((a, q) => add(a, at(q.v)), [0, 0, 0]).map(x => x / (end.length || 1)) }; };
    const clean = at => { for (const q of list) { const p = at(q.v); if (S.inside(p) && S.dist(p) > press) return false; } return true; };
    const tryA = ang => { const Af = Object.assign({}, A, { index: ang }), r = padOf(Af); return { ang, d: len(sub(r.pad, target)), at: r.at }; };
    if (!trigger) {  // along the frame: the finger nearly straight, its two outer bones lying on the side of the frame
      const gapOf = at => { const g = [1e9, 1e9]; for (const q of list) { if (q.s < 1) continue; const p = at(q.v), d = S.inside(p) ? 0 : S.dist(p); if (d < g[q.s - 1]) g[q.s - 1] = d; } return g[0] + g[1]; };
      let bestF = null; for (let a = 0; a <= 40; a += 4) for (let b = 0; b <= 30; b += 5) for (let sp = -L.spread; sp <= L.spread; sp += 3) { const Af = Object.assign({}, A, { index: [a, b, b * 0.5, sp] }), { at } = h.skinAt(Af); if (!clean(at)) continue; const mid0 = w.at(0, 0, o); if (list.some(q => q.s >= 1 && dot(sub(at(q.v), mid0), w.out) > -K.pistolFrameSide * k / 1000)) continue; const c = gapOf(at) + 0.0002 * (a + b) / 10; if (!bestF || c < bestF.c) bestF = { c, ang: Af.index }; }
      if (bestF) A.index = bestF.ang; return { target: null, trigger: null, off: bestF ? bestF.c : null, frame: true };
    }
    const cand = []; for (let a = 0; a <= L.mcp[1]; a += 10) for (let b = 0; b <= L.pip[1]; b += 10) for (const s2 of [0.3, 0.6, 0.9]) for (const sp of [-10, 0, 10]) cand.push(tryA([a, b, Math.min(L.dip[1], b * s2), sp]));
    cand.sort((x, y) => x.d - y.d); let best = null; for (const c of cand.slice(0, 400)) if (clean(c.at)) { best = c; break; }
    if (!best) return { target, trigger, off: null };
    for (let step = 3, moved = true; moved;) { moved = false; for (let j = 0; j < 4; j++) for (const sg of [1, -1]) { const ang = best.ang.slice(), lim = [L.mcp[1], L.pip[1], L.dip[1], L.spread][j]; ang[j] = Math.max(j === 3 ? -lim : 0, Math.min(lim, ang[j] + sg * step)); const c = tryA(ang); if (c.d < best.d - 1e-5 && clean(c.at)) { best = c; moved = true; } } }
    A.index = best.ang; return { target, trigger, off: best.d };
  }

  // the seat in the palm: the handle nested in the web of the thumb and pressed into the palm (the owner, 22 Dec: "the
  // thumb, the palm, it just doesn't close quite right around handles"), a thinner handle deeper; when the thumb finds
  // no clean way round it there, the next seat further out; last the older seat
  function hold(body, side, prop, opts) {
    if ((opts && (opts.pistol || opts.shield)) || BRK === "hollow" || BRK === "squareseat") return holdAt(body, side, prop, opts, null);
    const skel = body.skel, w = n => skel.world[skel.byName.get(n + side)].slice(12, 15), L = len(sub(w("middle_01_"), w("hand_"))), thick = opts && opts.at ? opts.at.thick : propFrame(prop).thick, c0 = Math.max(K.crease, Math.min(K.nestMax, K.nestMax - K.nestThick * (thick / L - 0.33))), t0 = Date.now();
    const tk = BRK === "indexhover" ? 0 : Math.max(0, Math.min(1, (thick - K.nestThin) / K.nestBlend)); for (let i = 0; i < K.nestTries; i++) { const c = c0 * (1 - tk) + tk * Math.min(c0, K.nestCrease) - i * K.nestStep * (1 - tk / 2); if (c < K.crease) break; const r = holdAt(body, side, prop, opts, { crease: c, dip: K.dip * (1 - tk), tk, press: K.nestPress * (1 - tk) + K.nestPressThick * tk }); r.ms = Date.now() - t0; if (r.nested) return r; }
    return Object.assign(holdAt(body, side, prop, opts, null), { ms: Date.now() - t0 });
  }
  function holdAt(body, side, prop, opts, nest) {
    opts = opts || {}; const h = Object.assign(handOf(body, side), { nest }), pf = Object.assign(propFrame(prop), opts.at ? { c: opts.at.c, d: nz(opts.at.d), lo: 0, hi: 0, thick: opts.at.thick } : {}), press = K.press * h.L, t0 = Date.now(); if (opts.slide) pf.c = add(pf.c, sc(pf.d, opts.slide));
    if (opts.shield) { const sh = pf.shield = shieldFrame(prop, pf); // (the way round that sends the long part back along the arm)
      if (sh && !sh.centred) { const M = placeM(h, pf, 0, null).M, l = sh.long, w = [0, 1, 2].map(r => M[r] * l[0] + M[4 + r] * l[1] + M[8 + r] * l[2]); if (BRK !== "shieldends" ? dot(w, h.forearm) > 0 : dot(w, h.forearm) < 0) sh.flip = true; } }
    const cup = opts.pistol ? K.pistolCup : K.cup, fist0 = fistAngles(K.fist, null, cup), W0 = h.skinAt(fist0).Wp, tc = thumbNear(h, fist0, sc(add(W0[h.ch.index[1]].slice(12, 15), W0[h.ch.index[2]].slice(12, 15)), 0.5));
    const shape = fv => fistAngles(K.fist * fv, Object.fromEntries(Object.entries(tc).map(([q, v]) => [q, v * fv])), cup);
    const palmPts = (h.byG.palm || []).concat((h.byG.thumb || []).filter(q => q.s === 0)), open = h.skinAt(shape(0));
    // out until the open hand's palm is clear (1 mm steps)
    const box = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]], fistS = h.skinAt(shape(1)); for (const sk of [open, fistS]) for (const q of h.pts) { const p = sk.at(q.v); for (let r = 0; r < 3; r++) { box[0][r] = Math.min(box[0][r], p[r] - 0.03); box[1][r] = Math.max(box[1][r], p[r] + 0.03); } }
    const po = opts.pistol ? pistolSeat(h, pf, prop) : null, gripPts = po ? h.pts.filter(q => q.g !== "index") : h.pts;
    let out = 0, pl = placeM(h, pf, 0, po), tris = moveTris(pl.M, prop.tris), S = solid(tris, box, !!opts.shield);
    // (a shield: the palm is cleared of the handle alone, as a strap shield's plate stands behind the hand and moves with
    // the turn, and a buckler's fist reaches into the hollow behind its boss)
    const only = pf.shield ? prop.tris.filter((_, i) => { const t = i - i % 9; return [0, 3, 6].every(k => { const q = sub([prop.tris[t + k], prop.tris[t + k + 1], prop.tris[t + k + 2]], pf.c), a = dot(q, pf.d); return a > pf.lo - 1e-3 && a < pf.hi + 1e-3 && len(sub(q, sc(pf.d, a))) < pf.thick * 0.75; }); }) : prop.tris; if (only !== prop.tris) S = solid(moveTris(pl.M, only), box, true);
    if (BRK !== "noclear") for (let i = 0; i < 40 && palmPts.some(q => S.inside(open.at(q.v))); i++) { out += 0.001; pl = placeM(h, pf, out, po); tris = moveTris(pl.M, only); S = solid(tris, box, !!opts.shield); }
    // a strap shield: the least turn about its handle, up to 16 degrees either way, that keeps its flat back off the fist
    // and the forearm (shield.past: how far they still reach past it; measured to its back's plane, as a plate is thin)
    if (pf.shield && !pf.shield.centred && BRK !== "shieldtilt") {
      const sh = pf.shield, cl = h.skinAt(shape(0.9)), arm = h.skel.byName.get("lowerarm_" + side), near = h.pts.filter(q => q.g === "palm" || (q.g !== "thumb" && q.s === 0)).map(q => q.v);
      for (let v = 0; v < h.m.n; v++) { let w = 0; for (let k = 0; k < h.m.k; k++) { const j = h.m.J[v * h.m.k + k]; if (j === arm || (h.skel.parent[j] === arm && j !== body.hands[side].hand)) w += h.m.W[v * h.m.k + k]; } if (w > 0.5) near.push(v); }
      // (a file whose weights do not add up to one: each point brought back to its own share)
      const pts = near.map(v => { let w = 0; for (let k = 0; k < h.m.k; k++) w += h.m.W[v * h.m.k + k]; return sc(cl.at(v), 1 / (w || 1)); }); let best = null;
      for (let t = 0; t <= 16; t += 2) for (const sg of t ? [1, -1] : [1]) { sh.tilt = t * sg; const pl2 = placeM(h, pf, out, po), M = pl2.M, w = nz([0, 1, 2].map(r => M[r] * sh.n[0] + M[4 + r] * sh.n[1] + M[8 + r] * sh.n[2])); let past = 0; for (const p of pts) past = Math.max(past, dot(sub(p, pl2.centre), w) - sh.back); if (!best || past < best.past - 2e-4) best = { t: t * sg, past, pl: pl2 }; }
      sh.tilt = best.t; sh.past = best.past; pl = best.pl; tris = moveTris(pl.M, prop.tris); S = solid(tris, box, true); }
    // the handle brought back in until the palm presses it, as a hand squeezes a handle into its palm
    // (moving the handle in by s2 is the same as moving the skin out by s2, so the prop is read only once)
    const seatIn = po ? K.pistolIn * h.L / 0.0904 : nest ? K.nestIn : 0; if (seatIn) { const cl = h.skinAt(shape(1)), at0 = palmPts.map(q => cl.at(q.v)), most = po ? K.pistolPalm * h.L : h.nest.press * h.L; let in_ = 0;
      const deep = s2 => { let d = 0; for (const p0 of at0) { const p = add(p0, sc(h.n, s2)); if (S.inside(p)) { d = Math.max(d, S.dist(p)); if (d > most) break; } } return d; };
      for (let i = 1; i <= Math.round(seatIn * 1000); i++) { const s2 = po ? (2 * i - 1) / 1000 : i / 1000; if (deep(s2) > most) break; in_ = s2; } // (a pistol goes in 1, 3, 5 mm, as in the approved hold)
      if (in_) { out -= in_; pl = placeM(h, pf, out, po); tris = moveTris(pl.M, prop.tris); S = solid(tris, box, !!opts.shield); } }
    const palmSet = new Set(palmPts.map(q => q.v)), openPts = seatIn ? gripPts.filter(q => !palmSet.has(q.v)) : gripPts;
    // the fist opened until nothing is in the handle
    let fv = 1; for (; fv > 0.2; fv -= 0.02) { const { at } = h.skinAt(shape(fv)); if (!openPts.some(q => S.inside(at(q.v)))) break; }
    const A = shape(fv), gaps = {};
    if (po) A.index = [0, 0, 0, A.index[3]];
    if (BRK !== "nofit") for (const f of FING) if (!po || f !== "index") gaps[f] = fitFinger(h, S, A, f, press);
    // (even: a finger that lies across the handle but points away from it touches as well as one that wraps; the index
    // finger then closes with its neighbour, its first joint at most K.even degrees behind the middle finger's)
    if ((opts.even || nest) && !po && BRK !== "indexout" && A.middle[0] - A.index[0] > K.even) { const g = fitFinger(h, S, A, "index", press, 4 * Math.ceil((A.middle[0] - K.even) / 4)); if (g) gaps.index = g; else if (nest && curlOf(A.index) < 0.5 * curlOf(A.middle)) return { nested: false, }; }
    // the thumb closes along its own fist shape while clean, then is searched onto the fingers
    let tf = 1; for (let i = 0; i < 60; i++) { const t2 = tf * 1.01, An = Object.assign({}, A, { thumb: HM.anglesFor({ thumb: Object.fromEntries(Object.entries(tc).map(([q, v]) => [q, Math.min(q === "across" ? HM.ACROSS_MAX : 1, v * fv * t2)])) }).thumb }), { at } = h.skinAt(An); if ((h.byG.thumb || []).some(q => S.inside(at(q.v)))) break; tf = t2; A.thumb = An.thumb; if (tf * fv > 1) break; }
    if (pf.shield && pf.shield.centred) { tris = moveTris(pl.M, prop.tris); S = solid(tris, box, true); }
    let thumbOff = null; const line = { o: pl.centre, d: pl.dir, thick: pf.thick, hug: nest && nest.tk ? K.nestFirm * nest.tk + (opts.firm || K.firm) * (1 - nest.tk) : opts.firm || (nest ? K.firm : undefined), blend: opts.wrap !== undefined ? opts.wrap : nest ? Math.max(K.wrap, thickness(pf.thick)) : undefined };
    if (po) Object.assign(line, pistolThumb(h, pf, pl, po));
    if (BRK !== "nothumbfit") { const th = thumbOver(body, h, S, A, line); if (th) { A.thumb = th.A.thumb; thumbOff = th.cost; } else if (nest) return { nested: false }; }
    const index = po && BRK !== "nopistolindex" ? pistolIndex(h, S, A, pl, po, opts.pistol.index, press) : null;
    // how far the thumb's two outer bones lie off the handle
    const thumbGaps = (() => { const { at } = h.skinAt(A), g = [1e9, 1e9]; for (const p of h.byG.thumb || []) { if (p.s < 1) continue; const pp = at(p.v), d = S.inside(pp) ? 0 : S.dist(pp); if (d < g[p.s - 1]) g[p.s - 1] = d; } return g; })();
    if (BRK === "nofit") for (const f of FING) { const { at } = h.skinAt(A), g = [1e9, 1e9, 1e9]; for (const q of h.byG[f] || []) { const p = at(q.v), d = S.inside(p) ? 0 : S.dist(p); if (d < g[q.s]) g[q.s] = d; } gaps[f] = g; }
    const done_ = h.skinAt(A), turns = done_.tu;
    // the page's pose: which fingers touch the handle (its end bone within 1.5 mm, man's size, and its first within 5 mm, 10 mm on a thick handle, or its middle within 1.5 mm: a finger bridges a flat or thick handle between them; a pistol and a shield: every bone), and how deep the skin goes
const near = (x, m) => x <= m * h.L / 0.0904, onIt = g => po || opts.shield || BRK === "strictouch" ? g.every((x, i) => near(x, nest && i === 0 ? 0.005 : 0.0015)) : near(g[2], 0.0015) && (near(g[0], nest && nest.tk ? 0.01 : 0.005) || near(g[1], 0.0015));
    const touch = {}, stops = {}; for (const f of FING) { const g = gaps[f]; touch[f] = !!g && onIt(g); stops[f] = touch[f] ? "touch" : "open"; }
    touch.thumb = false; stops.thumb = "over the fingers";
    // (a pistol: the thumb lies on the grip, and the index finger is where it was asked to be; fits: the whole hand is where
    // a pistol wants it. A hand too small, or a pistol with no handle marked, does not fit: the page keeps the older grip)
    const k0 = h.L / 0.0904, fits = !!po && !!index && index.off <= (index.trigger ? 0.008 : 0.004) * k0 && FING.every(f => f === "index" || touch[f]) && thumbGaps.every(x => x <= 0.0015 * k0);
    if (po) { touch.index = !!index && !index.trigger && index.off <= 0.0015 * k0; touch.thumb = thumbGaps.every(x => x <= 0.0015 * k0); stops.index = index && index.trigger ? "at the trigger" : "along the frame"; stops.thumb = touch.thumb ? "touch" : "open"; }
    const pose = { turns, bends: {}, stops, fit: { touch }, by: "fist" };
    const nested = !!nest && !h.pts.some(q => { const p = done_.at(q.v); return S.inside(p) && S.dist(p) > K.nestDeep * h.L; });
    return { nested, M: pl.M, tris, angles: A, turns, pose, fits, shield: pf.shield || null, thick: pf.thick, seat: { out, open: fv, centre: pl.centre, dir: pl.dir, crease: (BRK === "squareseat" ? 0.5 : nest ? nest.crease : K.crease) * h.L, handLength: h.L, knuckles: [h.ik, h.pk], f0: h.f0, forearm: h.forearm, palm: h.n, edge: pf.edge }, gaps, thumbOff, thumbGaps, index, pistol: po ? (w => { const Wf = h.skinAt(A).Wp, topP = w.at(po.top, 0, 0), ht = q => dot(sub(q, topP), w.up); return { up: w.up, fwd: w.fwd, out: w.out, centre: pl.centre, thumbTip: ht(tipOf(h, Wf).tip), middleKnuckle: ht(Wf[h.ch.middle[0]].slice(12, 15)), indexKnuckle: ht(Wf[h.ch.index[0]].slice(12, 15)) }; })(pistolWorld(h, pl, po)) : null, ms: Date.now() - t0 };
  }

  // what else the held prop meets, said and left alone (the grip never moves the body or the clothes for it): the figure's
  // own body, past the hand and forearm that hold it, and clothes caught in it near the hand
  const PART = [[/^head|^neck/, "head"], [/^spine|^clavicle/, "chest"], [/^pelvis/, "hips"], [/^upperarm/, "upper arm"], [/^lowerarm/, "forearm"], [/^hand|^thumb|^index|^middle|^ring|^pinky/, "hand"], [/^thigh/, "thigh"], [/^calf/, "shin"], [/^foot|^ball/, "foot"]];
  function meets(body, side, tris) {
    const out = [], skel = body.skel, m = bodyMesh(body), P0 = m.P, plain = j => { while (j >= 0 && /^h_|twist|^hair/.test(skel.names[j])) j = skel.parent[j]; return j < 0 ? "" : skel.names[j]; }, { lead } = m.lead || (m.lead = H.leadBones(m));
    const mine = n => new RegExp("^(hand|lowerarm|thumb|index|middle|ring|pinky).*_" + side + "$").test(n), box = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]]; for (let i = 0; i < tris.length; i++) { const r = i % 3; box[0][r] = Math.min(box[0][r], tris[i] - 0.01); box[1][r] = Math.max(box[1][r], tris[i] + 0.01); }
    // the prop's own points, one each 1 cm along its faces, looked up in the body
    const seen = new Map(), put = p => { const k = p.map(x => Math.round(x * 100)).join(); if (!seen.has(k)) seen.set(k, p); };
    for (let i = 0; i < tris.length; i += 9) { const a = [tris[i], tris[i + 1], tris[i + 2]], b = [tris[i + 3], tris[i + 4], tris[i + 5]], c = [tris[i + 6], tris[i + 7], tris[i + 8]], n = Math.min(40, Math.max(1, Math.ceil(Math.max(len(sub(a, b)), len(sub(b, c)), len(sub(c, a))) / 0.01))); for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) put([0, 1, 2].map(r => a[r] + (b[r] - a[r]) * u / n + (c[r] - a[r]) * v / n)); if (seen.size > 20000) break; }
    const bt = []; for (const i of m.T) bt.push(P0[i * 3], P0[i * 3 + 1], P0[i * 3 + 2]); const B = solid(bt, box), hits = {};
    for (const p of seen.values()) { if (!B.inside(p) || B.dist(p, 0.004) < 0.004) continue; let bd = 1e9, bv = -1; for (let v = 0; v < m.n; v++) { const d = (P0[v * 3] - p[0]) ** 2 + (P0[v * 3 + 1] - p[1]) ** 2 + (P0[v * 3 + 2] - p[2]) ** 2; if (d < bd) { bd = d; bv = v; } } const n = plain(lead[bv]); if (mine(n)) continue; const q = PART.find(x => x[0].test(n)); if (!q) continue; const name = (/_l$/.test(n) && !/chest|head|hips/.test(q[1]) ? "left " : /_r$/.test(n) && !/chest|head|hips/.test(q[1]) ? "right " : "") + q[1]; hits[name] = (hits[name] || 0) + 1; }
    const top = Object.entries(hits).sort((a, b) => b[1] - a[1])[0]; if (top && BRK !== "nobody") out.push({ kind: "body", text: "The prop passes through the " + top[0] + " in this standing pose. In a game the arm's animation decides this. The grip is unchanged." });
    // clothes: their points well inside the prop, within a hand and a half of the wrist
    const w = skel.world[body.hands[side].hand], S = solid(tris, null), fing = new Set(Object.values(body.hands[side].chains).flat());
    for (const c of body.meshes) { if (c === m) continue; const cl = (c.lead || (c.lead = H.leadBones(c))).lead; let n = 0, glove = 0; for (let v = 0; v < c.n; v++) if (fing.has(cl[v])) glove++; if (glove >= 60) continue;
      for (let v = 0; v < c.n; v++) { const p = [c.P[v * 3], c.P[v * 3 + 1], c.P[v * 3 + 2]]; if (Math.hypot(p[0] - w[12], p[1] - w[13], p[2] - w[14]) > 0.2) continue; if (S.inside(p) && S.dist(p) > 0.002) n++; }
      if (n >= 3 && BRK !== "nocloth") out.push({ kind: "cloth", text: "The " + c.name.replace(/_\d+$/, "").replace(/_/g, " ").toLowerCase() + " goes into the prop near the hand. Shorten or pin it in MeshTailor." }); }
    return out;
  }

  // a prop as it comes, made ready and held (what the page calls for a sword, a hammer or a carried spear): with no Handle
  // piece the handle is guessed (a carried shaft: its middle), a prop in the wrong size is sized to the measured handles,
  // and what the hand cannot do is said. recipe: from the grip table; opts.clicked: the handle is where the user clicked
  // a prop in the wrong units, for the grips that call hold themselves (pistol, shield): sized as grip sizes it
  function sized(prop, recipe) {
    const P1 = Array.isArray(prop.P[0]) ? Float64Array.from(prop.P.flat()) : prop.P, thick = C.readProp(P1, prop.handle).thick, ref = recipe.seat.thick / 1000, s = BRK !== "fistsize" && (thick > 3 * ref || thick < ref / 3) ? ref / thick : 1;
    return s === 1 ? { scale: 1, prop, thick } : { scale: s, thick, prop: { P: P1.map(x => x * s), handle: prop.handle, tris: Array.from(prop.tris, x => x * s) } };
  }
  function grip(body, side, prop, recipe, opts) {
    opts = opts || {}; const sr = recipe.seat, W = body.skel.world, at = n => W[body.skel.byName.get(n + side)].slice(12, 15), Lh = len(sub(at("middle_01_"), at("hand_"))), k = Lh / 0.0904;
    let P1 = prop.P; if (Array.isArray(P1[0])) { P1 = new Float64Array(prop.P.length * 3); prop.P.forEach((p, i) => { P1[i * 3] = p[0]; P1[i * 3 + 1] = p[1]; P1[i * 3 + 2] = p[2]; }); }
    if (!(prop.handle && prop.handle.length) && !prop.full && !sr.carry && recipe.id !== "staff") { const f = C.filled(prop.tris, C.fill(prop.tris)), P2 = new Float64Array(P1.length + f.length); P2.set(P1); P2.set(f, P1.length); P1 = P2; }
    let idx = prop.handle && prop.handle.length ? prop.handle : null; const report = { from: opts.clicked ? "click" : idx ? "piece" : "guess", sure: true, why: "", scale: 1, fist: true };
    if (!idx && BRK !== "noguess") { const g = C.guessHandle(P1, recipe, Lh); report.sure = g.sure; report.why = g.why; if (!sr.carry) idx = C.wholeHandle(P1, g, Lh); }
    const thick = C.readProp(P1, idx).thick, ref = sr.thick / 1000; report.thick = thick;
    if (BRK !== "fistsize" && (thick > 3 * ref || thick < ref / 3)) report.scale = ref / thick;
    const s = report.scale, sized = { P: s === 1 ? P1 : P1.map(x => x * s), handle: idx, tris: s === 1 ? prop.tris : Array.from(prop.tris, x => x * s) };
    // (a handle shorter than the hand is wide, with a head on it: the hand slides back till its index side is clear of the
    // head, and the little finger hangs off the end, as a hand holds a short tool; break noslide)
    const kn = len(sub(at("index_01_"), at("pinky_01_"))) + 0.018 * k, pf = propFrame(sized), room = pf.hi - pf.lo, back = idx && report.from !== "guess" && idx.length < P1.length / 3 && BRK !== "noslide" ? Math.min(0, room / 2 - kn / 2) : 0;
    let h = null; if (back < -0.002) { let bd = 1; for (const more of [0.002, 0.005, 0.008]) { const t = hold(body, side, sized, { slide: back - more * k }), d = measure(body, side, t.turns, t.tris).deepest + (t.nested ? 0 : 0.001); if (d < bd) { bd = d; h = t; } if (d <= 0.0026 * k) break; } } else h = hold(body, side, sized);
    const M = s === 1 ? h.M : G.mul(h.M, [s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1]), notes = [], mm = Math.round(thick * s * 1000), off = FING.filter(f => !h.gaps[f] || h.gaps[f][2] > 0.004 * k), names = off.map(f => f === "pinky" ? "little" : f);
    const list = names.length > 1 ? names.slice(0, -1).join(", ") + " and " + names[names.length - 1] + " fingers do" : names[0] + " finger does";
    if (BRK !== "silent") {
      if (mm < 12 * k && C.broadness(P1, idx || Array.from({ length: P1.length / 3 }, (_, i) => i), C.readProp(P1, idx).d) * s < 0.016 * k) notes.push({ kind: "thin", text: "The handle (" + mm + " mm) is thinner than this hand can close on. It may look loose." });
      if (idx && report.from !== "guess" && room < 0.85 * kn) notes.push({ kind: "short", text: "The handle (" + Math.round(room * 1000) + " mm long) is shorter than this hand is wide (" + Math.round(kn * 1000) + " mm), so not every finger has a place on it." });
      if (off.length && mm > 60 * k) notes.push({ kind: "thick", text: "The handle (" + mm + " mm) is thicker than this hand can wrap. The " + list + " not reach round it. Make the prop smaller." });
      else if (off.length && !notes.some(n => n.kind === "short")) notes.push({ kind: "air", text: "The " + list + " not reach the handle." });
    }
    const deep = measure(body, side, h.turns, h.tris).deepest; if (deep > 0.004 * k && BRK !== "silent") notes.push({ kind: "deep", text: "The hand goes " + Math.round(deep * 1000) + " mm into the prop. Another place on the handle may fit better: click it there." });
    if (BRK !== "silent") notes.push(...meets(body, side, h.tris));
    return { hold: h, M, report, deep, notes, handle: idx, missed: off };
  }

  // the hard checks on a hold: hand skin inside the prop (and how deep), skin edges stretched, triangles turned over
  // (against the lead bone's turn of the rest normal)
  function measure(body, side, turns, tris, thin) {
    const skel = body.skel, W = skel.world, m = skinOf(body, side), inv = W.map(x => G.invert(x));
    const Wp = H.poseWorlds(skel, P.turnsArray(skel, turns)), S = Wp.map((x, j) => G.mul(x, inv[j])), ch = body.hands[side].chains, handB = new Set([body.hands[side].hand, ...Object.values(ch).flat()]);
    for (const nm of ["ring_metacarpal_", "pinky_metacarpal_"]) { const j = skel.byName.get(nm + side); if (j !== undefined) handB.add(j); }
    const n = m.n, Q = new Float64Array(n * 3), on = new Uint8Array(n), lead = new Int32Array(n);
    for (let v = 0; v < n; v++) { let hw = 0, bw = 0; for (let k = 0; k < m.k; k++) { const w = m.W[v * m.k + k]; if (!w) continue; const j = m.J[v * m.k + k]; if (handB.has(j)) hw += w; if (w > bw) { bw = w; lead[v] = j; } const s = S[j], x = m.P[v * 3], y = m.P[v * 3 + 1], z = m.P[v * 3 + 2]; for (let r = 0; r < 3; r++) Q[v * 3 + r] += w * (s[r] * x + s[4 + r] * y + s[8 + r] * z + s[12 + r]); } on[v] = hw > 0.5 ? 1 : 0; }
    const Sd = solid(tris, null, thin), q = v => [Q[v * 3], Q[v * 3 + 1], Q[v * 3 + 2]], p0 = v => [m.P[v * 3], m.P[v * 3 + 1], m.P[v * 3 + 2]];
    let inside = 0, deepest = 0; const byBone = {};
    for (let v = 0; v < n; v++) { if (!on[v]) continue; const p = q(v); if (!Sd.inside(p) || !Sd.surely(p)) continue; inside++; const d = Sd.dist(p), nm = skel.names[lead[v]]; byBone[nm] = Math.max(byBone[nm] || 0, d); if (d > deepest) deepest = d; }
    let stretch = 0, over2 = 0, turned = 0; const T = m.T;
    for (let t = 0; t < T.length; t += 3) { const a = T[t], b = T[t + 1], c = T[t + 2]; if (!on[a] || !on[b] || !on[c]) continue;
      for (const [x, y] of [[a, b], [b, c], [c, a]]) { const r = len(sub(q(x), q(y))) / (len(sub(p0(x), p0(y))) || 1e-9); if (r > stretch) stretch = r; if (r > 2) over2++; }
      const n0 = cross(sub(p0(b), p0(a)), sub(p0(c), p0(a))), n1 = cross(sub(q(b), q(a)), sub(q(c), q(a))), Sl = S[lead[a]], rn = [0, 1, 2].map(r => Sl[r] * n0[0] + Sl[4 + r] * n0[1] + Sl[8 + r] * n0[2]); if (dot(rn, n1) < 0) turned++; }
    return { inside, deepest, stretch, over2, turned, byBone };
  }

  // the fist is for the new hands: a body with the palm's two bones (MeshTailor's tools/fix_knuckles.js or a current export)
  const ready = (body, side) => !!body && !!body.skel && body.skel.byName.has("ring_metacarpal_" + side) && body.skel.byName.has("pinky_metacarpal_" + side);
  const api = { hold, grip, sized, meets, measure, ready, K, solid, propFrame };
  if (isNode) module.exports = api; else root.FistCore = api;
})(typeof self !== "undefined" ? self : this);
