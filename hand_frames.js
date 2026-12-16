// Hand frames: the hinge each finger and thumb joint really bends about, found from the figure's own skin.
// Stage 1 of the hands plan (docs/hands_plan.md). A real thumb does not bend like a finger: its last two bones bend
// about an axis square to the thumbnail (the rule AccuRig's manual gives; a thumb bent another way twists), and its base
// bends in the same plane (flexion, across the palm) or square to it (abduction, out of the palm), with no free turn on
// its own length (Hollister 1992; Cooney 1981: the resting thumb's nail faces sideways, about 80 degrees from the palm).
// The thumbnail's side is found from the shape of the thumb's last bone: a thumb tip is flat, wider across the nail than
// from nail to pad (break nailround: the old way, toward the index fingertip). The four fingers each bend in one flat
// plane (MetaHuman's rule), and the planes lean a little more from the index to the little finger so that a fist closes
// toward the ball of the thumb, not in four parallel rows (break notilt). Plain JavaScript; runs in the page and in node.
(function handFramesSource(root) {
  "use strict";
  const BRK = (typeof process !== "undefined" && process.env && process.env.MESHGRIP_BREAK) || (root && root.MESHGRIP_BREAK) || "";
  const isNode = typeof module !== "undefined" && module.exports;
  const H = isNode ? require("./hand_core.js") : root.HandCore;
  const DEG = Math.PI / 180;
  // how far each finger's bending plane leans toward the thumb's side, degrees: a starting value to tune against the
  // owner's photos (fingers converge toward the scaphoid when flexed; no measured per-finger angle was found, so these
  // are first guesses, docs/hands_plan.md)
  const TILT = { index: 0, middle: 3, ring: 6, pinky: 10 };

  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mulv = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => Math.hypot(a[0], a[1], a[2]);
  const nz = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const head = m => [m[12], m[13], m[14]];
  const perp = (v, u) => sub(v, mulv(u, dot(v, u)));
  // v turned about the unit axis a by deg degrees (Rodrigues)
  const turn = (v, a, deg) => { const c = Math.cos(deg * DEG), s = Math.sin(deg * DEG); return add(add(mulv(v, c), mulv(cross(a, v), s)), mulv(a, dot(a, v) * (1 - c))); };

  // the skin points each bone leads, at rest
  function skinByBone(body) {
    const pts = new Map();
    for (const m of body.meshes) {
      const { lead } = m.lead || (m.lead = H.leadBones(m));
      for (let v = 0; v < m.n; v++) { const j = lead[v]; if (!pts.has(j)) pts.set(j, []); pts.get(j).push([m.P[v * 3], m.P[v * 3 + 1], m.P[v * 3 + 2]]); }
    }
    return pts;
  }
  // The flat side of a bone's skin: the skin between a quarter and three quarters along a -> e, within `reach` of the
  // line, flattened onto the plane across the line; the direction it is thinnest in (the smallest spread of the 2 x 2
  // in-plane covariance). Returns { dir, ratio } (ratio = widest / thinnest), or null with too few points.
  function flatSide(pts, a, e, reach) {
    const u = nz(sub(e, a)), L = len(sub(e, a));
    let e1 = perp([1, 0, 0], u); if (len(e1) < 0.3) e1 = perp([0, 1, 0], u); e1 = nz(e1); const e2 = cross(u, e1);
    const q = [];
    for (const p of pts) { const w = sub(p, a), t = dot(w, u), r = perp(w, u); if (t > 0.25 * L && t < 0.75 * L && len(r) < reach) q.push([dot(r, e1), dot(r, e2)]); }
    if (q.length < 12) return null;
    const mx = q.reduce((s, x) => s + x[0], 0) / q.length, my = q.reduce((s, x) => s + x[1], 0) / q.length;
    let sxx = 0, syy = 0, sxy = 0; for (const [x, y] of q) { sxx += (x - mx) ** 2; syy += (y - my) ** 2; sxy += (x - mx) * (y - my); }
    // eigenvalues of [[sxx, sxy], [sxy, syy]]; the thin direction belongs to the smaller one
    const tr = sxx + syy, det = sxx * syy - sxy * sxy, disc = Math.sqrt(Math.max(0, tr * tr / 4 - det)), lo = tr / 2 - disc, hi = tr / 2 + disc;
    const v = Math.abs(sxy) > 1e-15 ? [lo - syy, sxy] : (sxx < syy ? [1, 0] : [0, 1]), n = Math.hypot(v[0], v[1]);
    return { dir: nz(add(mulv(e1, v[0] / n), mulv(e2, v[1] / n))), ratio: Math.sqrt(hi / Math.max(lo, 1e-15)), count: q.length };
  }

  // body: what HandCore.readBody returned; side "l" or "r". Every axis is in the figure's rest world frame; a turn by a
  // positive angle about it bends the joint (flexion) or opens the thumb out of the palm (abduction).
  function handFrames(body, side) {
    const skel = body.skel, rep = body.hands[side], ch = rep.chains, W = skel.world, hd = j => head(W[j]), pts = skinByBone(body);
    const wrist = hd(rep.hand), scale = len(sub(hd(ch.middle[0]), wrist)) || 0.08;
    const itip = rep.tips.index ? rep.tips.index.at : hd(ch.index[2]);
    // the palm's normal, toward the palm's side (where the fingers curl): across the knuckles, turned toward the thumb's
    // tip and the fingertips' curl at rest, as pose_core does
    let n = nz(cross(sub(hd(ch.index[0]), wrist), sub(hd(ch.pinky[0]), wrist)));
    let cue = 0; for (const f of ["index", "middle", "ring", "pinky"]) { const b0 = hd(ch[f][0]), md = nz(sub(b0, wrist)), tip = rep.tips[f] ? rep.tips[f].at : hd(ch[f][2]); cue += dot(perp(sub(tip, b0), md), n); }
    if (rep.tips.thumb) cue += dot(sub(rep.tips.thumb.at, wrist), n);
    if (cue < 0) n = mulv(n, -1);
    const out = { side, normal: n, scale, fingers: {} };

    // ---- the thumb
    const tb = ch.thumb.map(hd), ttip = rep.tips.thumb ? rep.tips.thumb.at : add(tb[2], sub(tb[2], tb[1]));
    const thumbPts = [].concat(pts.get(ch.thumb[1]) || [], pts.get(ch.thumb[2]) || []);
    const flat = flatSide(thumbPts, tb[2], ttip, 0.25 * scale);
    // the pad's side: from the nail through to the pad; of the two ways the thin direction points, the one toward the
    // index fingertip (a bent thumb's pad meets the fingers; the owner's photos of 16 Dec: it curls toward the fingertips)
    const uD = nz(sub(ttip, tb[2]));
    let pad = flat && BRK !== "nailround" ? flat.dir : nz(perp(sub(itip, tb[2]), uD));
    if (dot(pad, sub(itip, tb[2])) < 0) pad = mulv(pad, -1);
    // one bending axis for the whole thumb (its bones bend in one plane, as the fingers' do), square to the nail: for each
    // bone, the axis across the bone and the pad direction, taken square to that bone
    // (the end joint's axis, square to the nail; the knuckle and the base take the same axis made square to their own
    // bones, so the whole thumb curls in one plane even where the model's thumb rests a little bent or turned)
    const ipAxis = nz(cross(uD, nz(perp(pad, uD))));
    const flexAxes = [0, 1].map(k => nz(perp(ipAxis, nz(sub(tb[k + 1], tb[k]))))).concat([ipAxis]);
    // the base's abduction: square to its flexion axis and to the bone, signed so that a positive turn lifts the thumb
    // out of the palm's plane toward the palm's side
    const u0 = nz(sub(tb[1], tb[0]));
    let abd = nz(cross(flexAxes[0], u0)); if ((dot(cross(abd, u0), n) < 0) !== (BRK === "abdback")) abd = mulv(abd, -1);
    // the base's turn on its own length (pronation): never set on its own, only coupled to the other two (hand_model);
    // signed so that a positive turn rolls the pad toward the fingertips (the middle finger's tip)
    let roll = u0; { const mtip = rep.tips.middle ? rep.tips.middle.at : hd(ch.middle[2]), toM = perp(sub(mtip, tb[2]), u0), p0 = perp(pad, u0);
      if (dot(turn(p0, u0, 10), toM) < dot(p0, toM)) roll = mulv(u0, -1); }
    out.fingers.thumb = { bones: ch.thumb.slice(), joints: ch.thumb.slice(), flex: flexAxes, abduct: abd, roll, pad, nailFlatness: flat ? flat.ratio : null, tip: ttip };

    // ---- the four fingers: one flat plane each, leaning toward the thumb's side
    for (const f of ["index", "middle", "ring", "pinky"]) {
      const b = ch[f].map(hd), u = nz(sub(b[2], b[0]));
      let ax = nz(cross(u, n));
      // (sign: a positive turn moves the finger's end toward the palm's side)
      const probe = turn(sub(b[2], b[0]), ax, 10); if (dot(sub(probe, sub(b[2], b[0])), n) < 0) ax = mulv(ax, -1);
      // lean the plane: turn the axis about the finger's own line, so that bending also carries the tip toward the thumb
      const tilt = BRK === "notilt" ? 0 : TILT[f], toThumb = perp(sub(tb[0], b[0]), u);
      let lean = turn(ax, u, tilt); const p2 = turn(sub(b[2], b[0]), lean, 30);
      if (tilt && dot(sub(p2, turn(sub(b[2], b[0]), ax, 30)), toThumb) < 0) lean = turn(ax, u, -tilt);
      const spread = nz(cross(n, u)), sp = dot(spread, toThumb) >= 0 ? n : mulv(n, -1);
      out.fingers[f] = { bones: ch[f].slice(), joints: ch[f].slice(), flex: [lean, lean, lean], spread: sp, tilt };
    }
    // ---- the palm's two bones (a skeleton that has them: MeshTailor's ring_metacarpal and pinky_metacarpal, the parents
    //      of the ring and little fingers' first bones). Each folds toward the palm's side about its own axis across the
    //      palm; the little finger's also turns on its own length, its palm side toward the thumb (the cup: the palm's
    //      edge comes round to meet the thumb). Measured in the prototype: little 25 + 12, ring 12 degrees bring the
    //      thumb's pad from 23 to 7 mm of the little fingertip.
    out.palm = {};
    for (const f of ["ring", "pinky"]) {
      const m = skel.parent[ch[f][0]]; if (m < 0 || m === rep.hand || BRK === "nocup") continue;
      const piv = hd(m), u = nz(sub(hd(ch[f][0]), piv));
      let ax = nz(cross(u, n)); if (dot(sub(turn(u, ax, 10), u), n) < 0) ax = mulv(ax, -1);
      let roll = u; const toThumb = perp(sub(tb[0], piv), u); if (dot(sub(turn(n, u, 10), n), toThumb) < 0) roll = mulv(u, -1);
      out.palm[f] = { bone: m, flex: ax, roll };
    }
    return out;
  }

  // Local turns (4 x 4, column-major, relative to rest) that bend a hand by angles in degrees:
  //   { thumb: [baseFlex, baseAbduct, mcp, ip, roll], index: [mcp, pip, dip, spread], ... } (roll: the base's turn on its
  // own length, which only hand_model sets, coupled to the other two)
  // The axes are fixed in each bone (they move with the bones above them), so the turns are given in each joint's own frame.
  function turnsFor(body, frames, bends, into) {
    const out = into || new Map(), W = body.skel.world;
    const axes = m => [0, 1, 2].map(c => nz([m[c * 4], m[c * 4 + 1], m[c * 4 + 2]]));
    const toLocal = (m, a) => { const c = axes(m); return [dot(c[0], a), dot(c[1], a), dot(c[2], a)]; };
    const mat = (a, deg) => { const c = Math.cos(deg * DEG), s = Math.sin(deg * DEG), t = 1 - c, [x, y, z] = nz(a);
      return [t * x * x + c, t * x * y + s * z, t * x * z - s * y, 0, t * x * y - s * z, t * y * y + c, t * y * z + s * x, 0, t * x * z + s * y, t * y * z - s * x, t * z * z + c, 0, 0, 0, 0, 1]; };
    const mm = (A, B) => { const o = new Array(16).fill(0); for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { let v = 0; for (let q = 0; q < 4; q++) v += A[q * 4 + i] * B[k * 4 + q]; o[k * 4 + i] = v; } return o; };
    // the palm's cup (0 to 1): the little finger's palm bone folds CUP.pinky and turns CUP.pinkyRoll, the ring finger's
    // folds CUP.ring, each in degrees at a full cup
    for (const f of ["ring", "pinky"]) { const Pb = frames.palm && frames.palm[f]; if (!Pb) continue; const c = +bends.cup || 0;
      let m = c ? mat(toLocal(W[Pb.bone], Pb.flex), CUP[f] * c) : null;
      if (c && f === "pinky") m = mm(m, mat(toLocal(W[Pb.bone], Pb.roll), CUP.pinkyRoll * c));
      if (m) out.set(Pb.bone, m); else out.delete(Pb.bone); }
    for (const f in bends) {
      const F = frames.fingers[f], b = bends[f]; if (!F) continue;
      if (f === "thumb") {
        const j0 = F.joints[0]; let m = null;
        if (b[0]) m = mat(toLocal(W[j0], F.flex[0]), b[0]);
        if (b[1]) { const A = mat(toLocal(W[j0], F.abduct), b[1]); m = m ? mm(m, A) : A; }
        if (b[4]) { const Rl = mat(toLocal(W[j0], F.roll), b[4]); m = m ? mm(m, Rl) : Rl; }
        if (m) out.set(j0, m); else out.delete(j0);
        for (const k of [1, 2]) { const j = F.joints[k]; if (b[k + 1]) out.set(j, mat(toLocal(W[j], F.flex[k]), b[k + 1])); else out.delete(j); }
      } else {
        F.joints.forEach((j, k) => { let m = b[k] ? mat(toLocal(W[j], F.flex[k]), b[k]) : null;
          if (k === 0 && b[3]) { const S = mat(toLocal(W[j], F.spread), b[3]); m = m ? mm(S, m) : S; }
          if (m) out.set(j, m); else out.delete(j); });
      }
    }
    return out;
  }

  const CUP = { ring: 12, pinky: 25, pinkyRoll: 12 };
  const api = { handFrames, turnsFor, flatSide, TILT, CUP };
  if (isNode) module.exports = api;
  if (root) root.HandFrames = api;
})(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : this);
