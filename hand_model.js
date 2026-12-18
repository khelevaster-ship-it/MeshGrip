// Hand model: a few plain controls give every joint's bend, inside measured limits and with the joints moving together
// as real ones do (stage 2 of the hands plan, docs/hands_plan.md). Controls, each 0 to 1 unless said:
//   thumb: { bend, out, across, wide }   bend curls its two outer joints; out opens its base out of the palm; across
//                                  reaches it over the palm (opposition; 1 to the middle and ring fingers, up to 1.2 on
//                                  to the little finger); wide spreads it
//                                  away from the index finger in the palm's plane (the base's flexion run backward)
//   index, middle, ring, pinky: { curl, spread (-1 to 1, toward the thumb's side positive) }
//   cup: 0 to 1, the palm's ring and little-finger side folding (hand_frames turns the palm's two bones, where the
//        skeleton has them: MeshTailor's ring_metacarpal and pinky_metacarpal)
// The result is the angles hand_frames.turnsFor takes: { thumb: [baseFlex, baseOut, knuckle, end], index: [mcp, pip,
// dip, spread], ... }, in degrees. Every step is plain arithmetic in a fixed order: the same controls always give the
// same angles (lockstep). Sources: docs/hands_research.md (the deep research report); each number names its source.
(function handModelSource(root) {
  "use strict";
  const BRK = (typeof process !== "undefined" && process.env && process.env.MESHGRIP_BREAK) || (root && root.MESHGRIP_BREAK) || "";
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), c01 = v => clamp(+v || 0, 0, 1);
  // Limits from the figure's rest pose, degrees (report, "Ranges and coupling ratios": measured arcs, placed as rig
  // limits; the figure rests with a flat hand and the thumb beside the palm). The base's two limits were widened past the
  // report's first guess (flexion 25 -> 30, opening 50 -> 60, still inside the measured arcs: flexion 53-76, opening 67
  // in circumduction, Goto) so the pad can meet the little fingertip, as a real thumb does (16 Dec, on the boy)
  // spread flat (the base run back, 'wide'): -40, so the base bone opens about 63 degrees from the index's, the measured
  // radial abduction (Barakat 2013: 62.9 +- 4.3, 100 hands; was -25, 49 degrees; the owner's photos, 18 Dec)
  const LIMITS = {
    thumb: { baseFlex: [-40, 30], baseOut: [-10, 60], knuckle: [-10, 60], end: [-15, 85], roll: [0, 20] },   // CMC FE, CMC AA, MCP, IP
    finger: { mcp: [0, 90], pip: [0, 110], dip: [0, 80], spread: 15, spreadFist: 3 },         // Choi 2015 / Lin 2000; taper a design choice
  };
  // the tip joint's share of the middle joint's bend, per finger (report: free motion, PMC9541616)
  const DIP_SHARE = { index: 0.52, middle: 0.75, ring: 0.52, pinky: 0.8 };
  // opposition: base, knuckle and end bend about 51 : 42 : 44 degrees (Li & Tang 2007); the base also opens out
  const OPP = { baseOut: 45, baseFlex: 25, knuckle: 42, end: 44 };
  // the thumb's curl: the end joint about 7/5 of the knuckle (Choi 2015; Imperial: MCP and IP move together, R2 > 0.8)
  const IP_PER_MCP = 1.4;
  // the base's turn on its own length at full opposition, degrees (Cooney 1981: 17; Chang & Pollard 2008: 23)
  const PRON = 20;
  // across past 1 reaches on toward the little finger (the hand surgeon's thumb test, its last spots): measured on the boy
  // with the palm's bones, the pad meets the little fingertip with the palm cupped at about 1.1 (docs/findings.md)
  const ACROSS_MAX = 1.2;
  // 'wide' runs the base back 25 degrees a unit (so grips made with wide up to 1 are unchanged); past 1 it reaches on to
  // the spread-flat limit, -40 at 1.6
  const WIDE_STEP = 25, WIDE_MAX = BRK === "nospread" ? 1 : 1.6;
  // a finger's curl, 0 to 1, shared over its joints: knuckle, middle joint (the tip joint follows the middle one)
  const CURL = { mcp: 85, pip: 105 };
  // the ring finger is the least independent (Hager-Ross & Schieber 2000): its neighbours follow it by this share, and it
  // follows them, of any difference in curl
  const DRAG = 0.3;

  function anglesFor(controls) {
    const c = controls || {}, out = {};
    // ---- the four fingers: curls, with the neighbours dragged together
    const raw = {}; for (const f of ["index", "middle", "ring", "pinky"]) raw[f] = c01(c[f] && c[f].curl);
    const curl = Object.assign({}, raw);
    if (BRK !== "nodrag") {
      curl.middle = raw.middle + DRAG * (raw.ring - raw.middle) * 0.5 + DRAG * (raw.index - raw.middle) * 0.25;
      curl.pinky = raw.pinky + DRAG * (raw.ring - raw.pinky);
      curl.ring = raw.ring + DRAG * ((raw.middle + raw.pinky) / 2 - raw.ring);
      curl.index = raw.index + DRAG * 0.5 * (raw.middle - raw.index);
    }
    for (const f of ["index", "middle", "ring", "pinky"]) {
      const k = clamp(curl[f], 0, 1), L = LIMITS.finger;
      const mcp = clamp(CURL.mcp * k, L.mcp[0], L.mcp[1]), pip = clamp(CURL.pip * k, L.pip[0], L.pip[1]);
      const dip = clamp((BRK === "nodipshare" ? 1 : DIP_SHARE[f]) * pip, L.dip[0], L.dip[1]);
      // spread narrows as the knuckle bends: full at a straight knuckle, a few degrees in a fist; the middle finger is
      // the line the others spread from
      const room = BRK === "notaper" ? L.spread : L.spread + (L.spreadFist - L.spread) * Math.min(1, mcp / CURL.mcp);
      const sp = f === "middle" ? 0 : clamp(+(c[f] && c[f].spread) || 0, -1, 1) * room;
      out[f] = [mcp, pip, dip, sp];
    }
    // ---- the thumb
    const t = c.thumb || {}, bend = c01(t.bend), opn = c01(t.out), acr = clamp(+t.across || 0, 0, ACROSS_MAX), wide = clamp(+t.wide || 0, 0, WIDE_MAX), T = LIMITS.thumb;
    const baseOut = OPP.baseOut * acr + T.baseOut[1] * opn, baseFlex = OPP.baseFlex * acr - WIDE_STEP * wide;
    const knuckle = OPP.knuckle * acr + T.knuckle[1] * bend, end = OPP.end * acr + IP_PER_MCP * T.knuckle[1] * bend;
    const bf = clamp(baseFlex, T.baseFlex[0], T.baseFlex[1]), bo = clamp(baseOut, T.baseOut[0], T.baseOut[1]);
    // the base turns on its own length only as it bends and opens (its two hinges are oblique: Hollister 1992), never on
    // its own, up to about 20 degrees at full opposition (Cooney 1981: 17; Chang & Pollard 2008: 23)
    const roll = BRK === "noroll" ? 0 : clamp(PRON * (Math.max(0, bf) / OPP.baseFlex + Math.max(0, bo) / OPP.baseOut) / 2, 0, T.roll[1]);
    out.thumb = [bf, bo, clamp(knuckle, T.knuckle[0], T.knuckle[1]), clamp(end, T.end[0], T.end[1]), roll];
    out.cup = c01(c.cup);
    return out;
  }

  const api = { anglesFor, ACROSS_MAX, WIDE_MAX, PRON, LIMITS, DIP_SHARE, OPP, IP_PER_MCP, CURL, DRAG };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.HandModel = api;
})(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : this);
