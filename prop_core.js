// Seating a prop in a hand (stage 5): read the prop (its handle's line, thickness and working end), guess the handle
// when there is no Handle piece, size a prop that came in far too big or small, then turn it so the handle lies on the
// recipe's line across the palm (measured from real grasps: tools/measure_seat.py), working end out past the thumb,
// the hand at the handle, and push it in until it rests on the palm's skin. Pure numbers: no three.js.
//   readProp(P, handleIdx)            the handle's line, centre, thickness, working end
//   guessHandle(P, recipe, handLen)   { idx, sure, why } for a prop with no Handle piece
//   handleAt(P, point, handLen)       the handle around a clicked point (the one-click repair)
//   seat(hand, P, handleIdx, recipe, opts)  { M (4x4, column-major, moves the prop's world points), report }
//     opts: { faces (index triples, to fill long faces in), roll and slide (the automatic repairs), clicked, press (a fist's
//     handle squeezed this much further into the palm) }
// MESHGRIP_BREAK names: seataxis seatflip seatdepth guessend alwayssure nosize guardclear shieldcurl pistolroll facefill loosefist edgeroll corners
(function propCoreSource(root) {
  "use strict";
  const BRK = (typeof process !== "undefined" && process.env && process.env.MESHGRIP_BREAK) || (root && root.MESHGRIP_BREAK) || "";
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => Math.sqrt(dot(a, a)), nz = a => { const l = len(a) || 1; return mul(a, 1 / l); };
  const pt = (P, i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
  const DEG = Math.PI / 180;

  // the long axis of some points (power iteration on their spread) and their centre
  function axisOf(P, idx) {
    const n = idx ? idx.length : P.length / 3, at = k => pt(P, idx ? idx[k] : k); let c = [0, 0, 0];
    for (let k = 0; k < n; k++) c = add(c, at(k)); c = mul(c, 1 / Math.max(1, n));
    const C = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (let k = 0; k < n; k++) { const d = sub(at(k), c); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[i * 3 + j] += d[i] * d[j]; }
    let v = [0.577, 0.577, 0.577], best = null;
    // (three starts: a start square to the axis would stall)
    for (const s of [[1, 0.2, 0.1], [0.1, 1, 0.2], [0.2, 0.1, 1]]) { v = s; for (let it = 0; it < 60; it++) v = nz([C[0] * v[0] + C[1] * v[1] + C[2] * v[2], C[3] * v[0] + C[4] * v[1] + C[5] * v[2], C[6] * v[0] + C[7] * v[1] + C[8] * v[2]]);
      const r = dot(v, [C[0] * v[0] + C[1] * v[1] + C[2] * v[2], C[3] * v[0] + C[4] * v[1] + C[5] * v[2], C[6] * v[0] + C[7] * v[1] + C[8] * v[2]]); if (!best || r > best.r) best = { v, r }; }
    return { d: best.v, c };
  }
  // the axis some points are thinnest along (a plate's normal): square to the longest axis and to the longest across it
  function thinAxis(P) {
    const a = axisOf(P, null), n = P.length / 3, [e1, e2] = across(a.d); let sxx = 0, sxy = 0, syy = 0;
    for (let i = 0; i < n; i++) { const q = sub(pt(P, i), a.c), x = dot(q, e1), y = dot(q, e2); sxx += x * x; sxy += x * y; syy += y * y; }
    const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), wide = add(mul(e1, Math.cos(th)), mul(e2, Math.sin(th)));
    return nz(cross(a.d, wide));
  }
  // two directions square to d
  function across(d) { const e1 = nz(cross(d, Math.abs(d[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0])); return [e1, cross(d, e1)]; }
  // the thickness of the points idx across d: the smaller of their two widths
  function thickness(P, idx, d) {
    const [e1, e2] = across(d); let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const i of idx) { const p = pt(P, i), x = dot(p, e1), y = dot(p, e2); if (x < a0) a0 = x; if (x > a1) a1 = x; if (y < b0) b0 = y; if (y > b1) b1 = y; }
    return Math.min(a1 - a0, b1 - b0);
  }

  // the handle's line through its own points, pointing to the working end (the end of the whole prop farther from the hand)
  function readProp(P, handleIdx) {
    const all = P.length / 3, idx = handleIdx && handleIdx.length >= 8 ? handleIdx : Array.from({ length: all }, (_, i) => i);
    let { d, c } = axisOf(P, idx);
    // a short or round handle (a cup's body) says little about its line: the whole prop's line is used then
    const hl = span(P, idx, d); if (hl < 1.5 * thickness(P, idx, d)) d = axisOf(P, null).d;
    let lo = Infinity, hi = -Infinity; for (let i = 0; i < all; i++) { const t = dot(sub(pt(P, i), c), d); if (t < lo) lo = t; if (t > hi) hi = t; }
    if ((-lo > hi) !== (BRK === "seatflip")) d = mul(d, -1);   // (break seatflip: the wrong end)
    return { d, c, thick: thickness(P, idx, d), length: hi - lo, handleLength: span(P, idx, d) };
  }
  // the larger of the two widths (a hammer's head is thin one way and broad the other)
  function broadness(P, idx, d) {
    const [e1, e2] = across(d); let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const i of idx) { const p = pt(P, i), x = dot(p, e1), y = dot(p, e2); if (x < a0) a0 = x; if (x > a1) a1 = x; if (y < b0) b0 = y; if (y > b1) b1 = y; }
    return Math.max(a1 - a0, b1 - b0);
  }
  function span(P, idx, d) { let lo = Infinity, hi = -Infinity; for (const i of idx) { const t = dot(pt(P, i), d); if (t < lo) lo = t; if (t > hi) hi = t; } return hi - lo; }

  // the prop cut in slices along its line: each slice's thickness (for the guess)
  function slices(P, d, step) {
    const n = P.length / 3; let lo = Infinity, hi = -Infinity; const t = new Float64Array(n);
    for (let i = 0; i < n; i++) { t[i] = dot(pt(P, i), d); if (t[i] < lo) lo = t[i]; if (t[i] > hi) hi = t[i]; }
    const k = Math.max(1, Math.ceil((hi - lo) / step)), bins = Array.from({ length: k }, () => []);
    for (let i = 0; i < n; i++) bins[Math.min(k - 1, Math.floor((t[i] - lo) / step))].push(i);
    return { lo, hi, k, bins, t, thick: bins.map(b => b.length >= 3 ? thickness(P, b, d) : 0), broad: bins.map(b => b.length >= 3 ? broadness(P, b, d) : 0) };
  }
  // a stretch of the prop one hand wide around a place along the line
  function stretch(S, at, handLen) { const idx = []; for (let i = 0; i < S.t.length; i++) if (Math.abs(S.t[i] - at) <= 0.45 * handLen) idx.push(i); return idx; }

  // with no Handle piece: the long weapon's narrow end that fits a hand, the staff's middle, the cup's body. sure is how
  // different the two ends are and how well the guessed part fits a hand (break guessend: always the first end;
  // break alwayssure: never unsure)
  function guessHandle(P, recipe, handLen) {
    const id = recipe ? recipe.id : "sword", range = recipe && recipe.seat ? recipe.seat.thickRange : [15, 45];
    const d = axisOf(P, null).d, S = slices(P, d, 0.01), lenAll = S.hi - S.lo;
    const fit = th => th > 0 && th <= 2.2 * range[1] / 1000 && th >= 0.4 * range[0] / 1000;
    if (id === "staff" || id === "wrap") { const at = (S.lo + S.hi) / 2, idx = stretch(S, at, handLen); return { idx, sure: BRK === "alwayssure" || id === "wrap" || lenAll > 4 * handLen, why: id === "wrap" ? "its body" : "the middle of the shaft", at }; }
    // the two ends, one hand wide each: how thick on average, how much of it fits a hand
    const w = Math.max(1, Math.round(handLen / 0.01)), ends = [];
    for (const from of [0, 1]) { const ks = []; for (let j = 0; j < Math.min(w, S.k); j++) ks.push(from ? S.k - 1 - j : j);
      const th = ks.map(k => S.thick[k]).filter(x => x > 0), big = Math.max(0, ...ks.map(k => S.broad[k]));
      ends.push({ from, big, fit: th.filter(fit).length / Math.max(1, th.length), at: from ? S.hi - 0.5 * handLen : S.lo + 0.5 * handLen }); }
    // the handle's end is the one with no fat head (its broadest slice the smaller), as long as it fits a hand
    let pick = (ends[0].fit >= 0.6) !== (ends[1].fit >= 0.6) ? (ends[0].fit >= 0.6 ? ends[0] : ends[1]) : ends[0].big <= ends[1].big ? ends[0] : ends[1];
    if (BRK === "guessend") pick = ends[0].big > ends[1].big ? ends[0] : ends[1];
    const other = pick === ends[0] ? ends[1] : ends[0], differ = Math.abs(ends[0].big - ends[1].big) / Math.max(ends[0].big, ends[1].big, 1e-9);
    const sure = BRK === "alwayssure" || (differ > 0.25 && pick.fit >= 0.6);
    return { idx: stretch(S, pick.at, handLen), sure, why: sure ? "the narrow end that fits a hand" : "both ends look alike (" + Math.round(differ * 100) + "% apart)", at: pick.at, other: other.at };
  }
  // points along a prop's faces: a low-poly handle has corners only at its two ends, so neither a guess nor a click finds
  // any handle between them. T: 9 numbers a face. Returns [face, u, v] a point, the same whatever the prop is turned to
  // when T is the mesh's own shape (break corners: none)
  function fill(T) {
    const out = []; if (BRK === "corners") return out; let far = 0; for (let i = 0; i < T.length; i += 3) far = Math.max(far, Math.hypot(T[i] - T[0], T[i + 1] - T[1], T[i + 2] - T[2])); const step = far / 90 || 1;
    for (let i = 0; i < T.length && out.length < 30000; i += 9) { const e = (a, b) => Math.hypot(T[i + a] - T[i + b], T[i + a + 1] - T[i + b + 1], T[i + a + 2] - T[i + b + 2]), n = Math.min(60, Math.ceil(Math.max(e(0, 3), e(3, 6), e(6, 0)) / step)); if (n < 2) continue;
      for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) if (!((u === 0 || u === n) && (v === 0 || v === n))) out.push([i / 9, u / n, v / n]); }
    return out;
  }
  const filled = (T, F) => { const o = []; for (const [f, u, v] of F) for (let r = 0; r < 3; r++) { const a = T[f * 9 + r]; o.push(a + (T[f * 9 + 3 + r] - a) * u + (T[f * 9 + 6 + r] - a) * v); } return o; };
  // a guessed handle taken to its whole length: from the hand-wide stretch at the prop's end on until something broader
  // comes (a guard, a head); with nothing broader within three hands, the stretch stays as it was
  function wholeHandle(P, g, handLen) {
    const d = axisOf(P, null).d, S = slices(P, d, 0.01), up = g.other > g.at ? 1 : -1, k0 = Math.max(0, Math.min(S.k - 1, Math.floor((g.at - S.lo) / 0.01))), ref = S.broad[k0]; if (!(ref > 0)) return g.idx;
    let k = k0; while (k >= 0 && k < S.k && !(S.broad[k] > 1.4 * ref)) { k += up; if (Math.abs(k - k0) * 0.01 > 3 * handLen) return g.idx; } if (k < 0 || k >= S.k) return g.idx;
    let e = k0; while (e - up >= 0 && e - up < S.k && !(S.broad[e - up] > 1.4 * ref)) e -= up;
    const a = S.lo + Math.min(k - up, e) * 0.01, b = S.lo + (Math.max(k - up, e) + 1) * 0.01, idx = []; for (let i = 0; i < S.t.length; i++) if (S.t[i] >= a && S.t[i] <= b) idx.push(i); return b - a > 0.5 * handLen && idx.length >= 8 ? idx : g.idx;
  }
  // the one-click repair: the handle is the stretch one hand wide around the clicked point, along the prop's line
  function handleAt(P, point, handLen) { const d = axisOf(P, null).d, S = slices(P, d, 0.01); return stretch(S, dot(point, d), handLen); }

  // a rotation (3x3 rows) taking unit a onto unit b, the shortest way
  function turnOnto(a, b) {
    const v = cross(a, b), c = dot(a, b);
    if (c < -0.999999) { const [e] = across(a); return rot(e, Math.PI); }
    const k = 1 / (1 + c), [x, y, z] = v;
    return [[c + k * x * x, k * x * y - z, k * x * z + y], [k * x * y + z, c + k * y * y, k * y * z - x], [k * x * z - y, k * y * z + x, c + k * z * z]];
  }
  function rot(u, ang) { const [x, y, z] = nz(u), c = Math.cos(ang), s = Math.sin(ang), t = 1 - c;
    return [[t * x * x + c, t * x * y - s * z, t * x * z + s * y], [t * x * y + s * z, t * y * y + c, t * y * z - s * x], [t * x * z - s * y, t * y * z + s * x, t * z * z + c]]; }
  const ap = (R, v) => [dot(R[0], v), dot(R[1], v), dot(R[2], v)];

  // the palm's frame from the hand's joints (wrist, index, middle and little-finger knuckles) and its normal (the side the
  // fingers curl to): a across toward the index finger, f up toward the fingers, n out of the palm
  function palmFrame(hand) {
    const a = nz(sub(hand.index, hand.pinky)), f0 = sub(hand.middle, hand.wrist), L = len(f0), f = nz(sub(f0, mul(a, dot(f0, a))));
    let n = cross(a, f); if (dot(n, hand.normal) < 0) n = mul(n, -1);
    return { a, f, n, L, centre: mul(add(hand.wrist, hand.middle), 0.5) };
  }

  // the cells of the palm's skin, for the depth test
  function grid(S, cell) { const g = new Map(); for (let i = 0; i < S.length / 3; i++) { const k = Math.floor(S[i * 3] / cell) + "," + Math.floor(S[i * 3 + 1] / cell) + "," + Math.floor(S[i * 3 + 2] / cell); if (!g.has(k)) g.set(k, []); g.get(k).push(i); } return g; }
  function nearest(g, S, p, cell) { const cx = Math.floor(p[0] / cell), cy = Math.floor(p[1] / cell), cz = Math.floor(p[2] / cell); let best = Infinity;
    for (let x = cx - 1; x <= cx + 1; x++) for (let y = cy - 1; y <= cy + 1; y++) for (let z = cz - 1; z <= cz + 1; z++) { const l = g.get(x + "," + y + "," + z); if (!l) continue; for (const i of l) { const dd = (S[i * 3] - p[0]) ** 2 + (S[i * 3 + 1] - p[1]) ** 2 + (S[i * 3 + 2] - p[2]) ** 2; if (dd < best) best = dd; } }
    return Math.sqrt(best); }

  // seat the prop. hand: { wrist, index, middle, pinky (knuckle points), normal, palmSkin (Float32Array of the palm's skin),
  // side }; P: the prop's world points; handleIdx: its Handle piece's points (or null: guessed); recipe: from the grip table
  function seat(hand, P, handleIdx, recipe, opts) {
    opts = opts || {}; const sr = recipe.seat, F = palmFrame(hand), report = { recipe: recipe.id };
    let idx = handleIdx, from = handleIdx && handleIdx.length >= 8 ? "piece" : null;
    if (!from) { const g = guessHandle(P, recipe, F.L); idx = g.idx; from = "guess"; report.sure = g.sure; report.why = g.why; } else report.sure = true;
    report.from = opts.clicked ? "click" : from; if (opts.clicked) report.sure = true;
    const pr = readProp(P, idx); report.thick = pr.thick; report.broad = broadness(P, idx, pr.d); report.length = pr.length;
    // size: a handle more than three times off the measured handles is sized to their median (break nosize)
    let s = 1; const ref = sr.thick / 1000;
    if (BRK !== "nosize" && (pr.thick > 3 * ref || pr.thick < ref / 3)) s = ref / pr.thick;
    report.scale = s;
    // turn: the handle's line onto the recipe's line in the palm (slant from across toward the fingers, tilt out of the
    // palm), working end toward the index side; a cup may face either way, so it keeps the nearer one
    // a tight fist (sword, knife, spear, shield): the handle square to the fingers, depth on the handle alone (break loosefist:
    // the median measured slant, every point)
    const loose = BRK === "loosefist" && sr.fist;
    let sl = (loose ? sr.slantMedian : sr.slant) * DEG; const tl = sr.tilt * DEG;
    // a fist round a handle, as in the owner's photos: the handle square to the fingers (to the middle finger as it rests,
    // seen on the palm), so they stack round it and do not curl up it into a guard; without the finger's tip given, the
    // tight end of the measured range
    if (sr.fist && !loose && hand.middleTip) {
      const aim = sub(hand.middleTip, hand.middle), fl = nz(sub(aim, mul(F.n, dot(aim, F.n)))); let best = null;
      for (let a = -40; a <= 45; a += 1) { const r = a * DEG, Dv = add(mul(F.a, Math.cos(r)), mul(F.f, Math.sin(r))), e = Math.abs(dot(nz(Dv), fl)); if (!best || e < best.e) best = { e, a }; }
      sl = best.a * DEG; report.slant = best.a; report.square = best.a;
      // (the hold's line-up step may ask for its own slant: the grip along the closed fingers' middle joints)
      if (opts.slant !== undefined) { sl = opts.slant * DEG; report.slant = opts.slant; }
    }
    // a pistol: of the slants measured hands hold a handle at (5th to 95th percentile), the one that lets the frame lie
    // along the index finger (the frame's angle to the grip is the pistol's own)
    if (sr.roll === "index" && sr.slantRange && hand.indexTip && BRK !== "pistolroll") {
      const n = P.length / 3, hs = idx.map(i => dot(sub(pt(P, i), pr.c), pr.d)), top = Math.max(...hs), beyond = []; for (let i = 0; i < n; i++) if (dot(sub(pt(P, i), pr.c), pr.d) > top) beyond.push(i);
      if (beyond.length >= 4) { let u = axisOf(P, beyond).d, lo = Infinity, hi = -Infinity; for (const i of beyond) { const t = dot(sub(pt(P, i), pr.c), u); if (t < lo) lo = t; if (t > hi) hi = t; } if (-lo > hi) u = mul(u, -1);
        const aim = nz(sub(hand.indexTip, hand.index)), fu = dot(u, pr.d); let best = null;
        // with the frame turned about the grip's line as close to the index as it goes, the angle left is the difference
        // between the frame's angle to the grip and the index finger's angle to the grip
        for (let a = sr.slantRange[0]; a <= sr.slantRange[1] + 1e-9; a += 1) { const r = a * DEG, Dv = nz(add(mul(add(mul(F.a, Math.cos(r)), mul(F.f, Math.sin(r))), Math.cos(tl)), mul(F.n, Math.sin(tl))));
          const e = Math.abs(Math.acos(Math.max(-1, Math.min(1, fu))) - Math.acos(Math.max(-1, Math.min(1, dot(aim, Dv))))); if (!best || e < best.e) best = { e, a }; }
        sl = best.a * DEG; report.slant = best.a; } }
    let D = add(mul(add(mul(F.a, Math.cos(sl)), mul(F.f, Math.sin(sl))), Math.cos(tl)), mul(F.n, Math.sin(tl)));
    if (sr.end === "either" && dot(pr.d, D) < 0) D = mul(D, -1);
    let R = turnOnto(pr.d, D); if (BRK === "seataxis") R = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    // a turn about the handle's own line, after the shortest turn: the recipe's rule (a pistol's frame along the index
    // finger, a shield's back along the forearm), then the automatic repair's turn
    const turnAbout = deg => { const Q = rot(D, deg * DEG); R = [0, 1, 2].map(i => [0, 1, 2].map(k => Q[i][0] * R[0][k] + Q[i][1] * R[1][k] + Q[i][2] * R[2][k])); };
    const flat = v => sub(v, mul(D, dot(v, D))), angleAbout = (u, w) => Math.atan2(dot(cross(nz(flat(u)), nz(flat(w))), D), dot(nz(flat(u)), nz(flat(w)))) / DEG;
    report.rule = null;
    if (sr.roll && !(BRK === "shieldcurl" && sr.roll === "forearm") && !(BRK === "pistolroll" && sr.roll === "index")) {
      const n = P.length / 3, hs = idx.map(i => dot(sub(pt(P, i), pr.c), pr.d)), top = Math.max(...hs);
      if (sr.roll === "index") {
        // the part beyond the handle's top (a pistol's frame and barrel) points where the index finger points
        // (its line: the long axis of the points beyond the handle's top, pointing to the end farther from the handle,
        // the muzzle)
        const beyond = []; for (let i = 0; i < n; i++) if (dot(sub(pt(P, i), pr.c), pr.d) > top) beyond.push(i);
        if (beyond.length >= 4) { let u = axisOf(P, beyond).d, far = -Infinity, near = Infinity;
          for (const i of beyond) { const q = sub(pt(P, i), pr.c), t = dot(q, u), off = len(sub(q, mul(pr.d, dot(q, pr.d)))); if (t > 0 && off > far) far = off; if (t < 0 && off > -near) near = -off; }
          let lo = Infinity, hi = -Infinity; for (const i of beyond) { const t = dot(sub(pt(P, i), pr.c), u); if (t < lo) lo = t; if (t > hi) hi = t; } if (-lo > hi) u = mul(u, -1);
          // (where the index finger points: its knuckle to its resting tip when the hand gives it, else up the palm)
          const aim = hand.indexTip ? sub(hand.indexTip, hand.index) : F.f, deg = angleAbout(ap(R, u), aim); turnAbout(deg); report.rule = { roll: "index", deg }; }
      } else if (sr.roll === "forearm") {
        // a shield: its plate's normal (the axis it is thinnest along), on the side of the handle the plate is on. A handle
        // off the plate's middle (a strap shield): the plate behind the back of the hand, along the forearm. A handle at
        // the middle (a buckler): the plate square to the forearm, in front of the fist (section 12)
        // (read on the shield without its handle; its middle is the middle of its outline, not the mean of its points,
        // which a finely cut handle would pull toward itself)
        const inH = new Set(idx), rest = []; for (let i = 0; i < n; i++) if (!inH.has(i)) rest.push(pt(P, i));
        const RP = rest.length >= 8 ? new Float32Array(rest.flat()) : P, ax = thinAxis(RP), [u1, u2] = across(ax), m = RP.length / 3;
        let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity, z = 0;
        for (let i = 0; i < m; i++) { const q = pt(RP, i), x = dot(q, u1), y = dot(q, u2); if (x < a0) a0 = x; if (x > a1) a1 = x; if (y < b0) b0 = y; if (y > b1) b1 = y; z += dot(q, ax) / m; }
        const all = add(add(mul(u1, (a0 + a1) / 2), mul(u2, (b0 + b1) / 2)), mul(ax, z)), o = sub(all, pr.c), side = dot(o, ax) >= 0 ? ax : mul(ax, -1);
        const radius = Math.min(a1 - a0, b1 - b0) / 2;
        // (the forearm's line: from the wrist to the elbow when the hand gives it, else back along the palm)
        const arm = hand.elbow ? nz(sub(hand.elbow, hand.wrist)) : mul(F.f, -1), back = mul(F.n, -1);
        const centred = len(sub(o, mul(ax, dot(o, ax)))) < 0.25 * radius, want = centred ? mul(arm, -1) : sub(back, mul(arm, dot(back, arm)));
        let deg = angleAbout(ap(R, side), want); turnAbout(deg);
        // a strap shield's plate runs from the handle back along the forearm, not out past the fingers: if it went the
        // other way, the handle is taken end for end
        if (!centred && dot(ap(R, sub(o, mul(ax, dot(o, ax)))), arm) < 0) { D = mul(D, -1); R = turnOnto(pr.d, D); deg = angleAbout(ap(R, side), want); turnAbout(deg); }
        report.rule = { roll: "forearm", centred, deg, radius };
      } else if (sr.roll === "edge" && BRK !== "edgeroll") {
        // a blade (a sword's, a knife's) or a hammer's head: the parts off the handle are wide one way across the handle's
        // line (the blade's edges, the cross; the head's two faces). That way lies along the forearm, as a sword is held
        // with its edges in line with the arm (the owner's review of stage 7). Parts about as wide both ways (round) are
        // left to the automatic repair's turn
        const inH = new Set(idx), [e1, e2] = across(pr.d); let sxx = 0, sxy = 0, syy = 0, k = 0;
        for (let i = 0; i < n; i++) { if (inH.has(i)) continue; const q = sub(pt(P, i), pr.c), x = dot(q, e1), y = dot(q, e2); sxx += x * x; sxy += x * y; syy += y * y; k++; }
        const th = 0.5 * Math.atan2(2 * sxy, sxx - syy), wide = add(mul(e1, Math.cos(th)), mul(e2, Math.sin(th))), tr = sxx + syy, det = sxx * syy - sxy * sxy;
        const l1 = tr / 2 + Math.sqrt(Math.max(0, tr * tr / 4 - det)), l2 = tr / 2 - Math.sqrt(Math.max(0, tr * tr / 4 - det)), aspect = Math.sqrt(l1 / Math.max(l2, 1e-12));
        if (k >= 8 && aspect > 1.3) {
          const arm = hand.elbow ? nz(sub(hand.elbow, hand.wrist)) : mul(F.f, -1);
          let deg = angleAbout(ap(R, wide), arm); if (deg > 90) deg -= 180; if (deg < -90) deg += 180; turnAbout(deg);
          report.rule = { roll: "edge", deg, aspect };
        }
      }
    }
    if (opts.roll) turnAbout(opts.roll);
    report.roll = opts.roll || 0;
    // place: the handle's centre on the recipe's place in the palm, then in along n until the palm's skin touches it
    let T0 = add(F.centre, mul(add(mul(F.a, sr.where[0]), mul(F.f, sr.where[1])), F.L));
    // the guard: anything wider than the handle on its working-end side (a sword's cross, a hammer's head) must sit out
    // past the index finger's side, not on the fingers; the hand slides down the handle until it does (break guardclear)
    { const r0 = 0.7 * pr.thick * s, at = p => add(ap(R, mul(sub(p, pr.c), s)), T0), dir = D; let tg = Infinity;
      if (sr.guard === false) tg = Infinity; else
      for (let i = 0; i < P.length / 3; i++) { const q = sub(at(pt(P, i)), T0), t = dot(q, dir); if (t <= 0) continue; const side = len(sub(q, mul(dir, t))); if (side > r0 * 1.4 && t < tg) tg = t; }
      // (the index finger's side of its knuckle, and how far along the handle the slanted finger reaches as it wraps the
      // handle: its first two bones, about a quarter of a hand length past the handle's thickness)
      // (a finger kept out of the wrap, the pistol's index, lies along the frame: only its knuckle must be clear)
      const ti = sr.indexOut ? dot(sub(hand.index, T0), dir) : dot(sub(hand.index, T0), dir) + 0.12 * F.L + Math.abs(Math.sin(sl)) * Math.cos(tl) * (pr.thick * s + 0.25 * F.L); report.slid = 0;
      if (isFinite(tg) && ti > tg && BRK !== "guardclear") { T0 = add(T0, mul(dir, ti - tg)); report.slid = ti - tg; }
      // the automatic repair's slide: further toward the butt, by a set amount
      if (opts.slide) { T0 = add(T0, mul(dir, opts.slide)); report.slid += opts.slide; }
      // how far the handle reaches past the little finger's side (the room the repair may slide into), and its two ends
      const hs = idx.map(i => dot(sub(at(pt(P, i)), T0), dir)), tp = dot(sub(hand.pinky, T0), dir) - 0.12 * F.L;
      report.span = [Math.min(...hs), Math.max(...hs)]; report.room = tp - report.span[0]; report.pinkyAt = tp; }
    const placed = (depth) => { const t = add(T0, mul(F.n, depth)); return p => add(ap(R, mul(sub(p, pr.c), s)), t); };
    const cell = 0.01, S = hand.palmSkin, g = grid(S, cell), n = P.length / 3;
    // only the points near the hand can touch it
    // (a shield's plate lies behind the hand: only its handle is pushed to the palm)
    // (with the prop's faces given, faces longer than 5 mm are filled in with points: a low-poly handle has its points
    // only at its two ends, which can both lie past the palm; break facefill: the points alone)
    const near = []; { const f = placed(0), from = sr.depthOn === "handle" && !(loose && !sr.roll) ? idx : null, m = from ? from.length : n, inFrom = from ? new Set(from) : null;
      for (let k = 0; k < m; k++) { const i = from ? from[k] : k, p = pt(P, i); if (len(sub(f(p), F.centre)) < 1.2 * F.L) near.push(p); }
      const T = opts.faces; if (T && BRK !== "facefill") for (let k = 0; k + 2 < T.length; k += 3) {
        const a = T[k], b = T[k + 1], c = T[k + 2]; if (inFrom && !(inFrom.has(a) && inFrom.has(b) && inFrom.has(c))) continue;
        const A = pt(P, a), B = pt(P, b), Cc = pt(P, c), e = Math.max(len(sub(A, B)), len(sub(B, Cc)), len(sub(Cc, A))) * s; if (e <= 0.005) continue;
        const mid = f(mul(add(add(A, B), Cc), 1 / 3)); if (len(sub(mid, F.centre)) > 1.2 * F.L + e) continue;
        const q = Math.min(60, Math.ceil(e / 0.005)); for (let i = 0; i <= q; i++) for (let j = 0; j <= q - i; j++) { const u = i / q, v = j / q, w = 1 - u - v, p = [A[0] * w + B[0] * u + Cc[0] * v, A[1] * w + B[1] * u + Cc[1] * v, A[2] * w + B[2] * u + Cc[2] * v]; if (len(sub(f(p), F.centre)) < 1.2 * F.L) near.push(p); } } }
    const gapAt = depth => { const f = placed(depth); let m = Infinity; for (const p of near) { const q = f(p); if (dot(sub(q, F.centre), F.n) < -0.5 * F.L) continue; const dd = nearest(g, S, q, cell); if (dd < m) m = dd; } return m; };
    const AIR = 0.0005; let depth = sr.where[2] * F.L + Math.max(pr.thick * s, 0.02);
    // step in toward the palm: by the gap less what is left to close (nothing moves closer than it is moved, so this
    // never passes the skin), then half a millimetre at a time
    if (BRK !== "seatdepth") { for (let k = 0, gp = gapAt(depth); k < 400 && gp > AIR + 0.0005; k++) { depth -= Math.min(cell, Math.max(0.0005, gp - AIR - 0.0005)); gp = gapAt(depth); } }
    else depth = 0;
    // (the fist's last pose squeezes the handle a little further into the palm's soft skin: opts.press, metres)
    if (opts.press && sr.fist) depth -= opts.press;
    report.gap = gapAt(depth); report.depth = depth;
    // the matrix: p -> R (s (p - c)) + t
    const t = add(T0, mul(F.n, depth)), Rs = R.map(r => mul(r, s)), off = sub(t, ap(Rs, pr.c));
    const M = [Rs[0][0], Rs[1][0], Rs[2][0], 0, Rs[0][1], Rs[1][1], Rs[2][1], 0, Rs[0][2], Rs[1][2], Rs[2][2], 0, off[0], off[1], off[2], 1];
    report.axis = ap(R, pr.d); report.target = D; report.frame = F; report.handleCentre = t;
    return { M, report, handleIdx: idx };
  }

  // the palm's skin as points about 2 mm apart: every triangle with a corner led by the hand bone, filled in (its corners
  // alone are a centimetre apart, and a handle could pass between them)
  function palmSkinOf(meshes, handBone, leadOf, step) {
    step = step || 0.002; const out = [];
    for (const m of meshes) { const lead = leadOf(m), P = m.P, T = m.T;
      for (let f = 0; f < T.length; f += 3) { const a = T[f], b = T[f + 1], c = T[f + 2]; if (lead[a] !== handBone && lead[b] !== handBone && lead[c] !== handBone) continue;
        const A = pt(P, a), B = pt(P, b), Cc = pt(P, c), k = Math.max(1, Math.ceil(Math.max(len(sub(A, B)), len(sub(B, Cc)), len(sub(Cc, A))) / step));
        for (let i = 0; i <= k; i++) for (let j = 0; j <= k - i; j++) { const u = i / k, v = j / k, w = 1 - u - v; out.push(A[0] * w + B[0] * u + Cc[0] * v, A[1] * w + B[1] * u + Cc[1] * v, A[2] * w + B[2] * u + Cc[2] * v); } } }
    return new Float32Array(out);
  }

  const api = { readProp, broadness, palmSkinOf, guessHandle, wholeHandle, fill, filled, handleAt, seat, palmFrame, axisOf, thickness };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.PropCore = api;
})(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : this);
