// Two hands on one shaft (docs/plan.md section 8; the owner liked the first try's pose, 17 Dec): a spear or staff held
// ready to thrust. The main hand keeps its own fist on the shaft and its arm takes the ready pose; the other hand gets the
// same fist further along the shaft and its arm reaches there: upper arm and forearm solved exactly from their lengths, the
// hand turned so its palm line lies on the shaft. A round shaft may turn in both hands: the turn that bends the two wrists
// least wins, with the elbows searched too and the shaft kept off the body. Too far: the second point slides toward the
// first hand, and then the prop stays in one hand with a message. Pure numbers: no three.js.
//   twoHand(body, mainSide, prop, opts) -> { ok, message, turns (every bone turned, arms and fingers), prop (4x4: where the
//        prop goes in the world, from where it is), main, off (each hand's fist, wrist bend, forearm turn, elbow), gap,
//        grip2 (the second point, in the prop's own space), slid (m the second point came nearer), short (m), elbow, state }
//     prop: as FistCore.hold's; opts: { handle (true: both hands on the prop's own handle, as a long
  //        sword or an axe), elbow (degrees from the found place), gap (m, a man's size), holds: { r, l } }
//   elbowTo(result, degrees) -> the same with the other arm's elbow swung round the line from shoulder to wrist; the
//        hands, the prop and the first arm do not move, and the swing stops where the wrist would bend too far
//   offLine(body, result) -> how far the second hand's palm line is off the shaft { mm, degrees }, read from the pose
// MESHGRIP_BREAK names: reachshort elbowwrist noreachlimit wristfree throughbody sameplace edgelean noroom buttin
(function reachCoreSource(root) {
  "use strict";
  const BRK = (typeof process !== "undefined" && process.env && process.env.MESHGRIP_BREAK) || (root && root.MESHGRIP_BREAK) || "";
  const isNode = typeof module !== "undefined" && module.exports;
  const G = isNode ? require("./glb_core.js") : root.GlbCore, H = isNode ? require("./hand_core.js") : root.HandCore, P = isNode ? require("./pose_core.js") : root.PoseCore, FC = isNode ? require("./fist_core.js") : root.FistCore;
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sc = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => Math.sqrt(dot(a, a)), nz = a => sc(a, 1 / (len(a) || 1)), RAD = Math.PI / 180;
  const pos = m => [m[12], m[13], m[14]], trans = v => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, v[0], v[1], v[2], 1], rotOnly = m => { const o = Array.from(m); o[12] = o[13] = o[14] = 0; return o; };
  const at = (m, p) => [0, 1, 2].map(r => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]), along = (m, d) => [0, 1, 2].map(r => m[r] * d[0] + m[4 + r] * d[1] + m[8 + r] * d[2]);
  const rotM = (ax, ang) => { const [x, y, z] = nz(ax), c = Math.cos(ang), s = Math.sin(ang), t = 1 - c; return [t * x * x + c, t * x * y + s * z, t * x * z - s * y, 0, t * x * y - s * z, t * y * y + c, t * y * z + s * x, 0, t * x * z + s * y, t * y * z - s * x, t * z * z + c, 0, 0, 0, 0, 1]; };
  const about = (p, R) => G.mul(G.mul(trans(p), R), trans(sc(p, -1)));
  const vecTo = (a, b) => { const u = nz(a), v = nz(b), c = cross(u, v), s = len(c), d = dot(u, v); if (s < 1e-9) return d > 0 ? rotM([1, 0, 0], 0) : rotM(cross(u, Math.abs(u[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]), Math.PI); return rotM(c, Math.atan2(s, d)); };
  const angOf = R => Math.acos(Math.max(-1, Math.min(1, (R[0] + R[5] + R[10] - 1) / 2))) / RAD;
  // the numbers: distances for a man's hand (wrist to middle knuckle 90.4 mm), scaled to the figure's own hand
  const K = {
    side: 0.10, front: 0.25, height: 0.15,  // the first hand, from the hips: out to its side, in front, up
    rise: 20, inward: 30,                   // the shaft rises this much toward its point, and crosses inward this much
    gap: 0.30, gapMin: 0.16, gapStep: 0.02, // between the hands; the second slides in to no less than this
    wrist: 45,                              // no wrist bends more than this (degrees, the forearm's own turn taken out)
    twist: 90,                              // the forearm turns this far either way
    clear: 0.005,                           // the body's skin stays this far (m) off the shaft
    // a long sword's or an axe's own handle (opts.handle): both hands on it, the first nearest the working end, the second
    // near the butt; held ready in front of the body, the blade up and forward
    guard: { side: 0.02, front: 0.34, height: 0.16, rise: 50, inward: 8 },
    edge: 0.052, room: 0.10,                // each hand's middle at least this far from the handle's end; and from the other's
    firm: 2, wrap: 0.4,                     // each fist's thumb: laid onto the shaft (fist_core.js), found on the test spear
  };
  const other = s => (s === "r" ? "l" : "r"), SIDE = { r: "right", l: "left" };

  // the figure's own directions (hips to head, foot to toe) and its two arms
  function frameOf(body) {
    const skel = body.skel, W = skel.world, J = n => skel.byName.get(n), hp = n => pos(W[J(n)]);
    H.poseWorlds(skel, []);  // (the rest places from parent to child are made once, there)
    const up = nz(sub(hp("head"), hp("pelvis"))), right = nz(sub(hp("upperarm_r"), hp("upperarm_l"))), f = nz(cross(right, up)), toe = J("ball_r") !== undefined ? sub(hp("ball_r"), hp("foot_r")) : f;
    return { skel, W, J, hp, up, fwd: dot(f, toe) >= 0 ? f : sc(f, -1), out: { r: right, l: sc(right, -1) }, RL: skel._restLocal };
  }
  // one arm's two-bone reach: the turns that put its hand at Hw, elbow swung by deg round the line from shoulder to wrist
  // (from straight down and a little out)
  function reach(F, s, Hw, deg) {
    const { W, J, RL, skel } = F, ua = J("upperarm_" + s), la = J("lowerarm_" + s), ha = J("hand_" + s), turns = new Map();
    const Wp = W[skel.parent[ua]], S = pos(W[ua]), l1 = len(sub(pos(W[la]), S)), l2 = len(sub(pos(W[ha]), pos(W[la]))), max = (l1 + l2) * 0.999, to = sub(pos(Hw), S);
    const short = BRK === "noreachlimit" ? 0 : Math.max(0, len(to) - max), d = Math.min(len(to), max), u = nz(to), down = add(sc(F.up, -1), sc(F.out[s], 0.3));
    const pole = along(rotM(u, deg * RAD), nz(sub(down, sc(u, dot(u, down))))), a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const E = add(add(S, sc(u, a)), sc(pole, h)), T = add(S, sc(u, BRK === "reachshort" ? d - 0.01 : d));
    const local = (j, Wn, Wpar) => rotOnly(G.mul(G.invert(RL[j]), G.mul(G.invert(Wpar), Wn)));
    const Wua = G.mul(about(S, vecTo(sub(pos(W[la]), S), sub(E, S))), W[ua]); turns.set(ua, local(ua, Wua, Wp));
    const la0 = G.mul(Wua, RL[la]), E2 = pos(la0), Wla0 = G.mul(about(E2, vecTo(sub(pos(G.mul(la0, RL[ha])), E2), sub(T, E2))), la0); turns.set(la, local(la, Wla0, Wua));
    const Wla = G.mul(Wua, G.mul(RL[la], turns.get(la))), Wh0 = G.mul(Wla, RL[ha]);
    // the forearm's own turn: the one that leaves the wrist the least to bend (its twist bones and the hand carry it)
    const ax = nz(sub(T, E2)); let best = null;
    for (let tw = -K.twist; tw <= K.twist; tw += 3) { const bend = angOf(G.mul(G.invert(rotOnly(G.mul(about(E2, rotM(ax, tw * RAD)), Wh0))), rotOnly(Hw))); if (!best || bend < best.bend) best = { tw, bend }; }
    turns.set(ha, local(ha, G.mul(trans(pos(Wh0)), rotOnly(Hw)), Wla));
    // (the shares of the skeleton's own twist rule: SKELETON.md, Twist bones)
    const axL = along(G.invert(rotOnly(Wla)), ax); [["lowerarm_twist_01_", 0.4], ["lowerarm_twist_02_", 0.8]].forEach(([n, k]) => { const j = J(n + s); if (j !== undefined) turns.set(j, rotM(axL, best.tw * RAD * k)); });
    return { turns, short, wrist: best.bend, twist: best.tw, elbow: E };
  }
  const within = w => BRK === "wristfree" || w <= K.wrist;

  // the body's skin (not the hands) near the shaft: how many points nearer than its surface plus K.clear
  function nearShaft(F, body, turns, line) {
    const { skel } = F, m = body.meshes.find(x => /body/i.test(x.name)) || body.meshes[0];
    if (!m._notHand) { const hand = new Set(); for (const s of ["l", "r"]) { const top = F.J("hand_" + s); for (let j = 0; j < skel.count; j++) for (let q = j; q >= 0; q = skel.parent[q]) if (q === top) { hand.add(j); break; } }
      const lead = H.leadBones(m).lead, out = []; for (let v = 0; v < m.n; v++) if (!hand.has(lead[v])) out.push(v); Object.defineProperty(m, "_notHand", { value: out, configurable: true, enumerable: false }); }
    const Q = H.skinPoints(m, skel, H.poseWorlds(skel, P.turnsArray(skel, turns))); let n = 0, deep = 0;
    for (const v of m._notHand) { const q = sub([Q[v * 3], Q[v * 3 + 1], Q[v * 3 + 2]], line.o), t = dot(q, line.d); if (t < line.t0 || t > line.t1) continue; const r = len(sub(q, sc(line.d, t))), lim = line.r + K.clear; if (r < lim) { n++; deep = Math.max(deep, lim - r); } }
    return { n, deep };
  }

  // a handle's own line (toward the working end), its two ends on it and its thickness (from the prop's Handle piece)
  function handleSpan(prop) { const f = FC.propFrame(prop); return { c: f.c, d: f.d, lo: f.lo, hi: f.hi, thick: f.thick, edge: f.edge }; }
  // room for two hands on a handle: the first hand's middle and how far below it the second goes; null when it is too short
  function roomOf(body, side, span) {
    const skel = body.skel, hd = n => pos(skel.world[skel.byName.get(n + side)]), k = len(sub(hd("middle_01_"), hd("hand_"))) / 0.0904, lo = span.lo + K.edge * k, hi = span.hi - K.edge * k;
    if (hi - lo < K.room * k && BRK !== "noroom") return null; const gap = Math.min(K.gap, (hi - lo) / k); return { c: add(span.c, sc(span.d, lo + gap * k)), gap, edge: span.edge };
  }
  const roomFor = (body, side, prop) => !!roomOf(body, side, handleSpan(prop));

  function twoHand(body, mainSide, prop, opts) {
    opts = opts || {}; const t0 = Date.now(), F = frameOf(body), offSide = other(mainSide), o = { firm: K.firm, wrap: K.wrap, even: !!opts.handle };
    const span = opts.handle ? handleSpan(prop) : null, ends = span && roomOf(body, mainSide, span), low = ends ? K.room : K.gapMin, sg = ends ? -1 : 1;
    if (span && !ends) return { ok: false, short: 0, hold: {}, message: "The handle is too short for two hands. Held in one hand.", ms: Date.now() - t0 };
    if (ends) o.at = { c: ends.c, d: span.d, thick: span.thick };
    const h1 = (opts.holds && opts.holds[mainSide]) || FC.hold(body, mainSide, prop, o), hold = { [mainSide]: h1 };
    const k = h1.seat.handLength / 0.0904, b1 = G.invert(h1.M), gm = at(b1, h1.seat.centre), dP = nz(along(b1, h1.seat.dir));
    const ptsOf = []; for (let i = 0; i < prop.P.length; i += prop.P[0].length ? 1 : 3) ptsOf.push(prop.P[0].length ? prop.P[i] : [prop.P[i], prop.P[i + 1], prop.P[i + 2]]);
    let t0p = 1e9, t1p = -1e9; for (const p of ptsOf) { const t = dot(sub(p, gm), dP); t0p = Math.min(t0p, t); t1p = Math.max(t1p, t); }
    // a cut across the shaft this far from the first hand (m): its middle and half its width
    const cuts = new Map(), cut = t => { t = Math.round(t * 1e6) / 1e6; if (cuts.has(t)) return cuts.get(t); const X = []; for (let i = 0; i < prop.tris.length; i += 9) for (let e = 0; e < 3; e++) { const p = [0, 1, 2].map(q => prop.tris[i + e * 3 + q]), q2 = [0, 1, 2].map(q => prop.tris[i + (e + 1) % 3 * 3 + q]), a = dot(sub(p, gm), dP) - t, b = dot(sub(q2, gm), dP) - t; if ((a > 0) !== (b > 0)) X.push(add(p, sc(sub(q2, p), a / (a - b)))); }
      let r = null; if (X.length) { const lo = [0, 1, 2].map(q => Math.min(...X.map(x => x[q]))), hi = [0, 1, 2].map(q => Math.max(...X.map(x => x[q]))), c = sc(add(lo, hi), 0.5); r = { c, r: Math.max(...X.map(x => len(sub(x, c)))) }; } cuts.set(t, r); return r; };
    const here = cut(0), rHere = here ? here.r : h1.thick / 2, fits = gap => [-0.045, 0, 0.045].every(d => { const c = cut((gap + d) * k); return c && c.r > 0.6 * rHere && c.r < 1.25 * rHere; });
    // the second hand's place: the shaft's own middle, line and thickness there (a real shaft is a little bent and uneven)
    const spot = gap => { const s = sg * gap; if (ends || BRK === "sameplace") return { c: add(gm, sc(dP, s * k)), d: dP, thick: h1.thick }; const c = cut(s * k), a = cut((s - 0.045) * k), b = cut((s + 0.045) * k); return c && a && b ? { c: c.c, d: nz(sub(b.c, a.c)), thick: 2 * c.r } : { c: add(gm, sc(dP, s * k)), d: dP, thick: h1.thick }; };
    const fistAt = gap => FC.hold(body, offSide, prop, BRK === "sameplace" ? Object.assign({}, o, { at: undefined }) : Object.assign({ at: spot(gap) }, o));
    // where the shaft is held: the first hand in front of its hip, the shaft forward, up and inward
    const Q0 = ends ? K.guard : K, rise = Q0.rise * RAD, inw = Q0.inward * RAD, out = F.out[mainSide], D = nz(add(add(sc(F.fwd, Math.cos(rise) * Math.cos(inw)), sc(F.up, Math.sin(rise))), sc(out, -Math.cos(rise) * Math.sin(inw))));
    // (a handle that reaches far behind the first hand is held further out, so that its butt stays off the belly)
    const front = Math.max(Q0.front * k, ends && BRK !== "buttin" ? -t0p * Math.cos(rise) * Math.cos(inw) + 0.17 * k : 0);
    const rear = add(add(add(F.hp("pelvis"), sc(out, Q0.side * k)), sc(F.fwd, front)), sc(F.up, Q0.height * k)), R0 = vecTo(dP, D);
    const place = th => G.mul(trans(rear), G.mul(rotM(D, th * RAD), G.mul(R0, trans(sc(gm, -1)))));
    const offAt = (h, PW, sp, ph) => { const bk = G.invert(h.M), g = at(bk, h.seat.centre), d = nz(along(bk, h.seat.dir)); return G.mul(PW, G.mul(trans(sp.c), G.mul(rotM(sp.d, ph * RAD), G.mul(vecTo(d, sp.d), G.mul(trans(sc(g, -1)), G.mul(bk, F.W[F.J("hand_" + offSide)])))))); };
    const line = { o: rear, d: D, t0: t0p, t1: t1p, r: h1.thick / 2 };
    const TH = [...Array(24).keys()].map(i => i * 15), EL = [-45, -30, -15, 0, 15, 30, 45], cost = a => (BRK === "wristfree" ? -a.wrist : a.wrist) + 1e5 * a.short + 0.1 * Math.abs(a.deg);
    const best = (s, Hw) => { let b = null; for (const deg of EL) { const a = reach(F, s, Hw, deg); a.deg = deg; if (!b || cost(a) < cost(b)) b = a; } return b; };
    // the first hand keeps its own seat on the prop: the prop's turn about its shaft turns that hand with it
    // (a long sword or an axe: its edge in the upright plane it is swung in counts too, twice as much as the wrists)
    const flat = nz(cross(D, F.up)), lean = PW => !ends || BRK === "edgelean" ? 0 : Math.asin(Math.min(1, Math.abs(dot(nz(along(PW, ends.edge)), flat)))) / RAD, mcost = a => cost(a) + 2 * a.lean;
    const mains = (ends ? [...Array(72).keys()].map(i => i * 5) : TH).map(th => { const PW = place(th), Hw = G.mul(PW, G.mul(b1, F.W[F.J("hand_" + mainSide)])); return Object.assign(best(mainSide, Hw), { PW, Hw, th, lean: lean(PW) }); }).filter(a => a.short < 1e-6 && within(a.wrist)).sort((a, b) => mcost(a) - mcost(b));
    let want = ends ? ends.gap : opts.gap || K.gap; if (!ends) while (want - K.gapStep >= K.gapMin - 1e-9 && !fits(want)) want -= K.gapStep;
    const hs = (opts.holds && opts.holds[offSide]) || (mains.length ? fistAt(want) : null); hold[offSide] = hs; let found = null, least = 1e9, near = null;
    for (let gap = want; gap >= low - 1e-9 && !found && mains.length; gap -= K.gapStep) {
      // (the off hand's turn on the shaft is its own, so every turn is tried once, against the best first arm)
      const sp = spot(gap), offs = TH.map(ph => { const Hw = offAt(hs, mains[0].PW, sp, ph); return Object.assign(best(offSide, Hw), { Hw, ph }); }).sort((a, b) => cost(a) - cost(b));
      least = Math.min(least, offs[0].short); const good = offs.filter(a => a.short < 1e-6 && within(a.wrist)); if (!good.length) continue;
      const pairs = []; for (const m of mains.slice(0, 6)) for (const f of good.slice(0, 6)) for (const de of EL) pairs.push({ m, f, de, c: mcost(m) + f.wrist + 0.1 * Math.abs(de) });
      pairs.sort((a, b) => a.c - b.c); const seen = new Set();
      for (const p of pairs) { // the first pair whose shaft clears the body
        const a = reach(F, offSide, p.m === mains[0] ? p.f.Hw : offAt(hs, p.m.PW, sp, p.f.ph), p.de); a.deg = p.de; const key = [p.m.th, p.f.ph, p.de].join(); if (seen.has(key) || !within(a.wrist) || a.short > 1e-6) continue; seen.add(key);
        const turns = new Map([...hold[mainSide].turns, ...hold[offSide].turns, ...p.m.turns, ...a.turns]), c = BRK === "throughbody" ? { n: 0 } : nearShaft(F, body, turns, line);
        if (!near || c.n < near.n) near = c; if (c.n) { if (seen.size > 60) break; continue; }
        found = { m: p.m, f: Object.assign(a, { ph: p.f.ph }), turns, gap, sp }; break; }
    }
    // the second point slid nearer: its fist made again on the shaft there; and the hand on the prop where the first arm holds it
    if (found) { if (Math.abs(found.gap - want) > 1e-9) hold[offSide] = fistAt(found.gap);
      const Hw = offAt(hold[offSide], found.m.PW, found.sp, found.f.ph), a = reach(F, offSide, Hw, found.f.deg); a.deg = found.f.deg; a.Hw = Hw; found.f = a; found.turns = new Map([...h1.turns, ...hold[offSide].turns, ...found.m.turns, ...a.turns]); }
    const grip2 = (found ? found.sp : spot(want)).c, base = { hold, grip2, axis: dP, k, ms: 0 };
    if (!found) { const cm = Math.max(1, Math.round((least < 1e8 ? least : 0) * 100));
      const why = !mains.length ? "The " + SIDE[mainSide] + " arm cannot hold the shaft ready from here." : least > 1e-6 && least < 1e8 ? "The " + SIDE[offSide] + " hand cannot reach the shaft from here (" + cm + " cm short)." : near && near.n ? "The shaft would go through the body." : "The wrists would have to bend too far.";
      return Object.assign(base, { ok: false, short: least < 1e8 ? least : 0, message: why + " Held in one hand. The second grip point is still saved for your game.", ms: Date.now() - t0 }); }
    const r = Object.assign(base, { ok: true, message: "", short: 0, prop: found.m.PW, turns: found.turns, gap: found.gap * k, slid: (want - found.gap) * k, line: { o: rear, d: D }, axis2: nz(along(found.m.PW, found.sp.d)), second: at(found.m.PW, grip2), elbow: 0,
      main: { side: mainSide, wrist: found.m.wrist, twist: found.m.twist, elbow: found.m.elbow, deg: found.m.deg, lean: found.m.lean }, off: { side: offSide, wrist: found.f.wrist, twist: found.f.twist, elbow: found.f.elbow, deg: found.f.deg },
      state: { F, Hw: found.f.Hw, base: found.turns }, ms: Date.now() - t0 });
    return opts.elbow ? elbowTo(r, opts.elbow) : r;
  }

  // the Elbow control: only the second arm's upper arm, forearm and wrist change (break elbowwrist: the hand goes with it)
  function elbowTo(r, degrees) {
    if (!r.ok) return r; const { F, Hw, base } = r.state, s = r.off.side, step = degrees < 0 ? -1 : 1; let a = null, deg = 0;
    const want = BRK === "elbowwrist" ? G.mul(about(pos(Hw), rotM(r.line.d, degrees * RAD / 4)), Hw) : Hw;
    for (let d = 0; Math.abs(d) <= Math.abs(degrees) + 1e-9; d += step) { const b = reach(F, s, want, r.off.deg + d); if (d && !within(b.wrist)) break; a = b; deg = d; }
    return Object.assign({}, r, { turns: new Map([...base, ...a.turns]), elbow: deg, off: Object.assign({}, r.off, { wrist: a.wrist, twist: a.twist, elbow: a.elbow }) });
  }

  // read back from the posed bones: the line the second hand's fist was made for, against the shaft where it now is
  function offLine(body, r) {
    const s = r.off.side, skel = body.skel, j = skel.byName.get("hand_" + s), Wp = H.poseWorlds(skel, P.turnsArray(skel, r.turns)), M = G.mul(Wp[j], G.invert(skel.world[j])), h = r.hold[s];
    const c = at(M, h.seat.centre), d = nz(along(M, h.seat.dir)), q = sub(c, r.second);
    return { mm: len(q) * 1000, degrees: Math.acos(Math.min(1, Math.abs(dot(d, r.axis2)))) / RAD, across: len(sub(q, sc(r.axis2, dot(q, r.axis2)))) * 1000 };
  }
  // is there an arm to reach with, and are both hands the new ones
  const ready = body => !!body && !!body.skel && FC.ready(body, "r") && FC.ready(body, "l") && ["upperarm_r", "lowerarm_r", "upperarm_l", "lowerarm_l", "pelvis", "head"].every(n => body.skel.byName.has(n));
  const api = { twoHand, roomFor, elbowTo, offLine, ready, K };
  if (isNode) module.exports = api; else root.ReachCore = api;
})(typeof self !== "undefined" ? self : this);
