// Holding a prop (stage 7): seat it (prop_core), close the hand on it (pose_core), and when a finger is stopped or
// misses, try the automatic repairs in order: slide the hand along the handle (within the room under the little
// finger), then turn a round handle about its own line. Whatever still misses is named, finger by finger, in plain
// words, so the page opens only that finger's row. Pure numbers: no three.js.
//   hold(body, side, hand, prop, recipe, table, opts) -> { seat, pose, tris, repairs, misses, notes, tries }
//     prop: { P (Float32Array, world), tris (flat world corners, 9 a face), handle (point indices or null), faces (index triples) }
//     opts: { clicked, set (fingers set by hand: { finger: { curl, spread } }) }
// MESHGRIP_BREAK names: norepair missquiet jointline
(function gripCoreSource(root) {
  "use strict";
  const BRK = (typeof process !== "undefined" && process.env && process.env.MESHGRIP_BREAK) || (root && root.MESHGRIP_BREAK) || "";
  const isNode = typeof module !== "undefined" && module.exports;
  const P = isNode ? require("./pose_core.js") : root.PoseCore, C = isNode ? require("./prop_core.js") : root.PropCore, H = isNode ? require("./hand_core.js") : root.HandCore;
  const WRAP = ["index", "middle", "ring", "pinky"], NAME = { thumb: "thumb", index: "index finger", middle: "middle finger", ring: "ring finger", pinky: "little finger" };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], len = a => Math.sqrt(dot(a, a)), nz = a => mul(a, 1 / (len(a) || 1));
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  function moved(M, tris) { const out = new Array(tris.length); for (let i = 0; i < tris.length; i += 3) { const x = tris[i], y = tris[i + 1], z = tris[i + 2]; out[i] = M[0] * x + M[4] * y + M[8] * z + M[12]; out[i + 1] = M[1] * x + M[5] * y + M[9] * z + M[13]; out[i + 2] = M[2] * x + M[6] * y + M[10] * z + M[14]; } return out; }
  // one try: seat with these settings, close the hand, judge it
  function attempt(body, side, hand, prop, recipe, table, seatOpts, opts) {
    const seat = C.seat(hand, prop.P, prop.handle, recipe, Object.assign({ faces: prop.faces, clicked: opts.clicked }, seatOpts));
    // (the fist's last pose is told the handle's centre and how far its end on the little finger's side lies from it, 1 mm
    // short of the end: past there is the pommel)
    const r = seat.report, end = opts.envelop && r.span ? (Math.abs(r.span[0] - r.pinkyAt) < Math.abs(r.span[1] - r.pinkyAt) ? r.span[0] + 0.001 : r.span[1] - 0.001) : undefined;
    const tris = moved(seat.M, prop.tris), pose = P.poseHand(body, side, recipe.id, table, null, { prop: { tris, axis: r.axis, centre: opts.envelop ? r.handleCentre : undefined, end }, set: opts.set });
    return { seat, tris, pose, judge: judge(body, side, pose, seat, recipe, opts), settings: seatOpts };
  }
  // a fist on a handle thicker than the measured hands' keeps its shape and opens to fit (the owner on the mallet, 5 Dec:
  // the fingers and thumb keep their places relative to one another, the gaps between them widen). Returns the opened
  // hold, or null where the handle is not 40% thicker than theirs (the spear's 37 mm shaft takes the plain fist)
  function openFist(body, side, prop, recipe, table, a, opts) {
    const r = a.seat.report, D = nz(r.axis), C = r.handleCentre, M = a.seat.M, r0 = (recipe.seat.thick || 29) / 2000;
    const ap = i => { const x = prop.P[i * 3], y = prop.P[i * 3 + 1], z = prop.P[i * 3 + 2]; return [M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]]; };
    const ax = p => { const w = sub(p, C), t = dot(w, D); return [t, len(sub(w, mul(D, t)))]; };
    // the real handle's skin: its Handle piece's points' median distance from the axis, every 4 mm along it and overall
    const bins = new Map(); for (const i of (prop.handle || [])) { const [t, q] = ax(ap(i)), k = Math.round(t / 0.004); if (!bins.has(k)) bins.set(k, []); bins.get(k).push(q); }
    if (!bins.size) return null; const R = new Map(), all = []; for (const [k, v] of bins) { v.sort((x, y) => x - y); R.set(k, v[v.length >> 1]); all.push(...v); }
    all.sort((x, y) => x - y); const R0 = all[all.length >> 1]; if (!(R0 > 1.4 * r0)) return null;
    const Rat = t => { const k = Math.round(t / 0.004); return R.has(k) ? R.get(k) : R.has(k - 1) ? R.get(k - 1) : R.has(k + 1) ? R.get(k + 1) : null; };
    // 1. the fist closed on a round handle of the measured hands' thickness on the same line, its skin touching the palm
    //    where the real handle's does
    const toPalm = nz((w => sub(w, mul(D, dot(w, D))))(sub(r.frame.centre, C))), Cv = add(C, mul(toPalm, R0 - r0));
    const u = nz(cross(D, Math.abs(D[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0])), v = cross(D, u), N = 32, half = Math.max(0.06, r.span ? (r.span[1] - r.span[0]) / 2 : 0.06), cyl = [];
    const ring = (k, s) => { const t = k / N * 2 * Math.PI; return add(add(Cv, mul(D, s * half)), add(mul(u, r0 * Math.cos(t)), mul(v, r0 * Math.sin(t)))); };
    for (let k = 0; k < N; k++) { const p0 = ring(k, -1), p1 = ring(k + 1, -1), p2 = ring(k, 1), p3 = ring(k + 1, 1); cyl.push(...p0, ...p1, ...p2, ...p1, ...p3, ...p2); }
    const V = P.poseHand(body, side, recipe.id, table, null, { prop: { tris: cyl, axis: r.axis, centre: Cv }, set: opts.set });
    const skel = body.skel, shape = V.shape, turns = new Map(V.turns), ch = body.hands[side].chains, set = opts.set || {}, bends = {}, share = {}, ALL = ["index", "middle", "ring", "pinky", "thumb"];
    const tb = shape.fingers.thumb.bones[0], q0 = V.turns.get(tb), qq = q0 && P.quatOf(q0), ang = qq ? 2 * Math.acos(Math.max(-1, Math.min(1, qq[3]))) * 180 / Math.PI : 0, axq = qq && ang > 1e-6 ? nz([qq[0], qq[1], qq[2]]) : null;
    // (a finger a share k of the way from rest to where it closed on the round handle, every joint alike; the thumb's base too)
    const put = (f, k) => { const rest = shape.fingers[f].rest; bends[f] = V.bends[f].map((x, i) => rest[i] + (x - rest[i]) * k); share[f] = k;
      P.turnsFor(skel, shape, { [f]: bends[f] }, turns, V.spreads); if (f === "thumb") { if (axq) turns.set(tb, P.turnMatrix(axq, ang * k)); else turns.delete(tb); } };
    // (how far a finger's skin is inside the real handle, seen as a bar of its measured skin: 0 when clear)
    const inside = f => { let d = 0; const own = new Set(ch[f]); for (const p of P.fingerSkin(body, side, turns)) { if (!own.has(p.lead)) continue; const [t, q] = ax(p.at), Rh = Rat(t); if (Rh !== null && Rh - q > d) d = Rh - q; } return d; };
    // 2. each finger opens back toward rest, a fiftieth of the way at a time, until clear of the real handle (or as clear as it gets)
    for (const f of ALL) { if (set[f]) { bends[f] = V.bends[f]; continue; } let at = -1, low = Infinity, lowK = 0;
      for (let k = 1; k >= -1e-9; k -= 0.02) { put(f, k); const d = inside(f); if (d <= 0.0005) { at = k; break; } if (d < low) { low = d; lowK = k; } }
      put(f, at >= 0 ? at : lowK); }
    // 3. then closes again until its skin meets the real handle as it really is, and opens again while it is in it
    const scale = shape.width / 0.08, propOb = P.propObstacle(a.tris, r.frame.centre, 0.25 * scale, 0.002 * scale), eps = 0.001 * scale;
    for (const f of ALL) { if (set[f]) continue; let k = share[f];
      for (let s = 0; s < 60 && k < 1 - 1e-9; s++) { const fit = P.fitScore(body, shape, turns, propOb, eps); if (fit.touch[f] || (fit.deepAt && fit.deepAt.finger === f && fit.deepest > 0.0005)) break; k += 0.02; put(f, k); }
      if (f === "thumb") continue;
      for (let s = 0; s < 60 && k > 0; s++) { const fit = P.fitScore(body, shape, turns, propOb, eps); if (!(fit.deepAt && fit.deepAt.finger === f && fit.deepest > 0.0005)) break; k -= 0.02; put(f, k); } }
    // 4. the thumb: aimed where its tip lay on the round handle, moved straight out from the axis onto the real handle's
    //    skin, and laid round it (its last joint a thumb's half-thickness off the skin, counted twice; its tip just off it,
    //    four times), by the thumb's own search, clear of the handle and toward the fingertips (pose_core)
    if (!set.thumb && V.thumbBase && V.thumbBase.stop === "placed") {
      const tipV = P.tipAt(body, side, "thumb", V.turns), w = sub(tipV, C), t = dot(w, D), rd = nz(sub(w, mul(D, t))), goal = add(add(C, mul(D, t)), mul(rd, (Rat(t) || R0) + 0.006 * scale));
      const onto = (ip, tp) => { const [ti, qi] = ax(ip), [tt, qt] = ax(tp); return 2 * Math.abs(qi - ((Rat(ti) || R0) + 0.011 * scale)) + 4 * Math.abs(qt - ((Rat(tt) || R0) + 0.006 * scale)); };
      const wt = P.wrapThumb(body, side, shape, turns, propOb, recipe, eps, 0.006 * scale, table, r.axis, C, goal, onto);
      if (wt) { turns.set(tb, wt.m); bends.thumb = wt.open; } }
    const fit = P.fitScore(body, shape, turns, propOb, eps), pose = Object.assign({}, V, { turns, bends, fit, thumbBase: Object.assign({}, V.thumbBase, { opened: true }) });
    return Object.assign({}, a, { pose, judge: judge(body, side, pose, a.seat, recipe, opts), opened: { R0, r0 } });
  }
  // what is wrong with a hold: a wrapping finger stopped at its knuckle before it could bend round the handle (a guard
  // in its way), a finger that missed the prop, skin left inside the prop. Fingers set by hand and fingers the recipe keeps
  // out (the pistol's index) are not judged as wrapping.
  function judge(body, side, pose, seat, recipe, opts) {
    const out = { blocked: [], miss: [], deep: pose.fit ? pose.fit.deepest : 0 }, set = (opts && opts.set) || {};
    for (const f of WRAP.concat(["thumb"])) {
      if (set[f]) continue;
      const kept = recipe.out && recipe.out[f];
      // (a thumb folded over the fingers that hold the handle, as in a fist, holds too: it rests on them, not on the handle)
      if (!pose.fit.touch[f] && !(f === "thumb" && recipe.thumbBase && pose.stops.thumb.includes("touch") && WRAP.some(g => pose.fit.touch[g]))) out.miss.push(f);
      else if (f !== "thumb" && !kept && pose.stops[f][0] === "touch" && pose.bends[f][0] - pose.rest[f][0] < 3 && pose.bends[f][1] - pose.rest[f][1] < 15) out.blocked.push(f);
    }
    out.score = 3 * out.blocked.length + 2 * out.miss.length + (out.deep > 0.0005 ? 2 : 0);
    return out;
  }
  // How far the closed fingers' middle joints, the index finger's to the little finger's, run off the handle's line, in
  // degrees across the palm (signed, as the seat's slant counts): a fist's handle lies along that line (the owner's
  // review of sword try 2, pins on the middle joints of the index and little fingers)
  function jointLineOff(body, side, a) {
    const F = a.seat.report.frame, ch = body.hands[side].chains, W = H.poseWorlds(body.skel, P.turnsArray(body.skel, a.pose.turns));
    const at = j => [W[j][12], W[j][13], W[j][14]], l = sub(at(ch.pinky[1]), at(ch.index[1])), D0 = a.seat.report.axis || a.seat.report.target, D = (n => [D0[0] / n, D0[1] / n, D0[2] / n])(Math.sqrt(dot(D0, D0)));
    const ang = v => Math.atan2(dot(v, F.f), dot(v, F.a)) * 180 / Math.PI;
    let d = ang(l) - ang(D); while (d > 90) d -= 180; while (d < -90) d += 180;
    const ll = Math.sqrt(dot(l, l)), across = Math.acos(Math.min(1, Math.abs(dot(l, D)) / ll)) * 180 / Math.PI;
    return { off: d, across };
  }
  // one hold at a given seat setting, with the automatic repairs
  function holdAt(body, side, hand, prop, recipe, table, base, opts) {
    const tries = [attempt(body, side, hand, prop, recipe, table, base, opts)]; let best = tries[0];
    const better = a => a.judge.score < best.judge.score;
    // (a finger beside the end of a handle shorter than the hand cannot be helped by sliding or turning: no repair is
    // tried for that alone)
    const fixable = a => a.judge.blocked.length || misses(body, side, a, recipe, opts).some(m => m.kind !== "short") || a.judge.deep > 0.0005 && !a.judge.miss.length;
    if (best.judge.score > 0 && fixable(best) && BRK !== "norepair") {
      // 1. slide the hand toward the butt, within the room the handle leaves under the little finger
      const room = best.seat.report.room;
      for (const k of [0.5, 1]) { if (!(room > 0.004) || best.judge.score === 0) break; const a = attempt(body, side, hand, prop, recipe, table, Object.assign({}, base, { slide: room * k }), opts); tries.push(a); if (better(a)) best = a; }
      // 2. turn a round handle about its own line (a recipe that sets the turn itself, a pistol or a shield, keeps it)
      const r = best.seat.report, round = r.thick > 0 && (r.broad || r.thick) < 1.3 * r.thick;
      if (best.judge.score > 0 && !recipe.seat.roll && round) for (const deg of [90, 45, 135]) {
        const a = attempt(body, side, hand, prop, recipe, table, Object.assign({}, best.settings, { roll: deg }), opts); tries.push(a); if (better(a)) best = a; if (best.judge.score === 0) break; }
    }
    return { best, tries };
  }
  function hold(body, side, hand, prop, recipe, table, opts) {
    opts = opts || {};
    let { best, tries } = holdAt(body, side, hand, prop, recipe, table, {}, opts); const first = tries[0];
    // a fist: the handle turned across the palm to lie along the closed fingers' middle joints, index to little finger
    // (the owner's pins on sword try 2), kept where the hold is no worse and the joints lie closer to the line (break
    // jointline: the handle stays square to the middle finger)
    if (recipe.seat && recipe.seat.fist && BRK !== "jointline" && BRK !== "loosefist") {
      const j0 = jointLineOff(body, side, best), s0 = best.seat.report.slant; best.seat.report.jointLine = j0.across; let bestLine = j0.across;
      // (turned by the whole difference, by half or by a third; where the turned hand's index finger is then stopped by a
      // guard, slid further down the handle by half or all of the room the turned seat leaves; done within 6 degrees)
      // (and a thumb that had come over to the index finger, within a third of the hand's length, must still do so)
      const L3 = best.seat.report.frame.L / 3, over = a => { const t = a.pose.thumbBase; return !!t && t.stop === "placed" && t.dist < L3; }, thumbWas = over(best);
      const take = a => { tries.push(a); const j = jointLineOff(body, side, a).across; if (a.judge.score > best.judge.score || j >= bestLine || (thumbWas && !over(a))) return; a.seat.report.jointLine = j; best = a; bestLine = j; };
      if (j0.across >= 6) for (const part of [1, 0.5, 0.35]) {
        const set = { slant: s0 + j0.off * part }, a = attempt(body, side, hand, prop, recipe, table, set, opts); take(a);
        const room = a.seat.report.room; if (a.judge.score > 0 && room > 0.004) for (const k of [0.5, 1]) take(attempt(body, side, hand, prop, recipe, table, Object.assign({ slide: room * k }, set), opts));
        if (bestLine < 6) break; }
    }
    // the fist's last pose (the owner's photos and review of sword tries 4 to 9, 5 Dec: the hand stays exactly where it
    // is): the thumb wraps the handle the other way from the fingers, round the side they leave open, its end over the
    // handle just past the index finger; the fingers close knuckle first on a handle squeezed 2 mm deeper into the palm,
    // and the little finger closes on the handle beside the ring finger. Kept where the hold is no worse, or where nothing
    // is blocked or missed and no skin is more than 2 mm in (the little finger's side on a pommel); break thumbsameway or
    // loosefist: not done
    if (recipe.seat && recipe.seat.fist && BRK !== "thumbsameway" && BRK !== "loosefist") {
      const e = attempt(body, side, hand, prop, recipe, table, Object.assign({}, best.settings, { press: BRK === "loosewrap" ? 0 : 0.002 }), Object.assign({}, opts, { envelop: true })), t = e.pose.thumbBase;
      tries.push(e);
      if (t && t.stop === "placed" && t.envelop && (e.judge.score <= best.judge.score || !e.judge.blocked.length && !e.judge.miss.length && e.judge.deep < 0.002)) { e.seat.report.jointLine = best.seat.report.jointLine; e.settings = best.settings; best = e; } }
    // a handle thicker than the measured hands' (a mallet's 60 mm, against their 29): the fist keeps its shape and opens
    // to fit (openFist); break fistfixed: not done
    if (recipe.seat && recipe.seat.fist && BRK !== "fistfixed" && BRK !== "loosefist" && best.seat.report.handleCentre) { const o = openFist(body, side, prop, recipe, table, best, opts); if (o) { tries.push(o); best = o; } }
    const repairs = [];
    if (best !== first) { const s = best.settings; if (s.slide) repairs.push("I moved the hand " + Math.round(s.slide * 1000) + " mm down the handle"); if (s.roll) repairs.push("I turned the prop " + s.roll + " degrees about its handle"); }
    return Object.assign({}, best, { repairs, tries: tries.length, misses: misses(body, side, best, recipe, opts), notes: notes(best, recipe, table) });
  }
  // the misses left, each with its plain message (break missquiet: none are reported)
  function misses(body, side, a, recipe, opts) {
    if (BRK === "missquiet") return [];
    const out = [], j = a.judge, r = a.seat.report, sk = body.skel, ch = body.hands[side].chains;
    for (const f of j.blocked) out.push({ finger: f, kind: "blocked", text: "The " + NAME[f] + " is stopped by another part of the prop before it can close round the handle." });
    for (const f of j.miss) {
      if (f === "thumb") { out.push({ finger: f, kind: "thumb", text: "The thumb did not reach the handle." }); continue; }
      const W = sk.world[ch[f][0]], t = dot(sub([W[12], W[13], W[14]], r.handleCentre), r.target), gap = a.pose.fit.gap[f];
      if (r.span && t < r.span[0] - 0.004) out.push({ finger: f, kind: "short", text: "The handle is shorter than the hand. The " + NAME[f] + " closed beside it." });
      else out.push({ finger: f, kind: "air", text: "The " + NAME[f] + " closed fully without touching" + (isFinite(gap) ? " (gap " + Math.max(1, Math.round(gap * 1000)) + " mm)." : ".") });
    }
    return out;
  }
  // the thin and thick handle cases (docs/plan.md section 12): said once, for the whole hand
  function notes(a, recipe, table) {
    const r = a.seat.report, mm = Math.round(r.thick * r.scale * 1000), F = r.frame, out = [];
    // the thinnest and thickest things measured hands hold in this grip's reference objects, for this hand's size
    // (the thickest: the cup, the wrap grip's own reference, 95th percentile; both scaled by hand length against the
    // measured hands' median, 84.5 mm in tools/measure_seat.py)
    // the thinnest: the thinnest handle any measured grasp holds (the 5th percentile over the seat's objects)
    const wrap = table.recipes.find(x => x.id === "wrap"), handMm = F.L * 1000, thinnest = Math.min(...table.recipes.filter(x => x.seat).map(x => x.seat.thickRange[0]));
    const lo = thinnest * handMm / 84.5, hi = (wrap && wrap.seat ? wrap.seat.thickRange[1] : 74) * handMm / 84.5;
    if (mm < lo) out.push({ kind: "thin", text: "The handle (" + mm + " mm) is thinner than this hand can close on. It may look loose." });
    if (mm > hi) out.push({ kind: "thick", text: "The handle (" + mm + " mm) is thicker than this hand can wrap (about " + Math.round(hi) + " mm). It rests on the palm. Make the prop smaller, or hold it in two hands." });
    return out;
  }
  // a pose changed on the page (a finger set by hand, or let go to Automatic) judged again on the same seat
  function review(body, side, pose, seat, recipe, table, opts) { const a = { seat, pose, judge: judge(body, side, pose, seat, recipe, opts) }; return { judge: a.judge, misses: misses(body, side, a, recipe, opts), notes: notes(a, recipe, table) }; }
  const api = { hold, review, judge, NAME };
  if (isNode) module.exports = api;
  if (root) root.GripCore = api;
})(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : this);
