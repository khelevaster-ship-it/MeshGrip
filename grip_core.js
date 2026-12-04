// Holding a prop (stage 7): seat it (prop_core), close the hand on it (pose_core), and when a finger is stopped or
// misses, try the automatic repairs in order: slide the hand along the handle (within the room under the little
// finger), then turn a round handle about its own line. Whatever still misses is named, finger by finger, in plain
// words, so the page opens only that finger's row. Pure numbers: no three.js.
//   hold(body, side, hand, prop, recipe, table, opts) -> { seat, pose, tris, repairs, misses, notes, tries }
//     prop: { P (Float32Array, world), tris (flat world corners, 9 a face), handle (point indices or null), faces (index triples) }
//     opts: { clicked, set (fingers set by hand: { finger: { curl, spread } }) }
// MESHGRIP_BREAK names: norepair missquiet
(function gripCoreSource(root) {
  "use strict";
  const BRK = (typeof process !== "undefined" && process.env && process.env.MESHGRIP_BREAK) || (root && root.MESHGRIP_BREAK) || "";
  const isNode = typeof module !== "undefined" && module.exports;
  const P = isNode ? require("./pose_core.js") : root.PoseCore, C = isNode ? require("./prop_core.js") : root.PropCore;
  const WRAP = ["index", "middle", "ring", "pinky"], NAME = { thumb: "thumb", index: "index finger", middle: "middle finger", ring: "ring finger", pinky: "little finger" };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  function moved(M, tris) { const out = new Array(tris.length); for (let i = 0; i < tris.length; i += 3) { const x = tris[i], y = tris[i + 1], z = tris[i + 2]; out[i] = M[0] * x + M[4] * y + M[8] * z + M[12]; out[i + 1] = M[1] * x + M[5] * y + M[9] * z + M[13]; out[i + 2] = M[2] * x + M[6] * y + M[10] * z + M[14]; } return out; }
  // one try: seat with these settings, close the hand, judge it
  function attempt(body, side, hand, prop, recipe, table, seatOpts, opts) {
    const seat = C.seat(hand, prop.P, prop.handle, recipe, Object.assign({ faces: prop.faces, clicked: opts.clicked }, seatOpts));
    const tris = moved(seat.M, prop.tris), pose = P.poseHand(body, side, recipe.id, table, null, { prop: { tris }, set: opts.set });
    return { seat, tris, pose, judge: judge(body, side, pose, seat, recipe, opts), settings: seatOpts };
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
  function hold(body, side, hand, prop, recipe, table, opts) {
    opts = opts || {};
    const tries = [attempt(body, side, hand, prop, recipe, table, {}, opts)]; let best = tries[0];
    const better = a => a.judge.score < best.judge.score;
    // (a finger beside the end of a handle shorter than the hand cannot be helped by sliding or turning: no repair is
    // tried for that alone)
    const fixable = a => a.judge.blocked.length || misses(body, side, a, recipe, opts).some(m => m.kind !== "short") || a.judge.deep > 0.0005 && !a.judge.miss.length;
    if (best.judge.score > 0 && fixable(best) && BRK !== "norepair") {
      // 1. slide the hand toward the butt, within the room the handle leaves under the little finger
      const room = best.seat.report.room;
      for (const k of [0.5, 1]) { if (!(room > 0.004) || best.judge.score === 0) break; const a = attempt(body, side, hand, prop, recipe, table, { slide: room * k }, opts); tries.push(a); if (better(a)) best = a; }
      // 2. turn a round handle about its own line (a recipe that sets the turn itself, a pistol or a shield, keeps it)
      const r = best.seat.report, round = r.thick > 0 && (r.broad || r.thick) < 1.3 * r.thick;
      if (best.judge.score > 0 && !recipe.seat.roll && round) for (const deg of [90, 45, 135]) {
        const a = attempt(body, side, hand, prop, recipe, table, Object.assign({}, best.settings, { roll: deg }), opts); tries.push(a); if (better(a)) best = a; if (best.judge.score === 0) break; }
    }
    const repairs = [];
    if (best !== tries[0]) { const s = best.settings; if (s.slide) repairs.push("I moved the hand " + Math.round(s.slide * 1000) + " mm down the handle"); if (s.roll) repairs.push("I turned the prop " + s.roll + " degrees about its handle"); }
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
